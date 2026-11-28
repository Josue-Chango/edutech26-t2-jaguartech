import {
  ETAPAS, MATERIAS, NIVELES_POR_ETAPA,
  type BloqueRevision, type CambiosExtraccion, type Concepto, type Extraccion, type Incidencia, type NivelBloom, type Objetivo, type PaginaRevision,
} from '../compartido/api.ts';
import { CONFIANZA_SEGURA, type ContenidoDeTrabajo } from './analisis.ts';
import type { Consultas, Fila } from './bd.ts';
import type { Contexto } from './contexto.ts';
import { ErrorApi, datosInvalidos, estadoNoPermite, noEncontrado } from './errores.ts';

// Revisión del contenido extraído: lo que el docente ve, corrige y confirma.

const ID_LOCAL = /^[a-z]{1,4}[0-9]{1,4}$/;
const BLOOM: NivelBloom[] = ['recordar', 'comprender', 'aplicar', 'analizar', 'evaluar', 'crear'];

function aBloque(f: Fila): BloqueRevision {
  const confianza = Number(f.confianza);
  return {
    id: f.clave,
    tipo: f.tipo,
    origen: f.origen,
    nivel: !f.legible ? 'ilegible' : confianza < CONFIANZA_SEGURA ? 'dudoso' : 'seguro',
    confianza,
    texto: f.texto,
    latex: f.latex,
    descripcion_visual: f.descripcion_visual,
    elementos: f.elementos ?? [],
    region: f.region ?? null,
    texto_docente: f.texto_docente,
    utilizable: f.legible || f.texto_docente !== null,
  };
}

async function filaExtraccion(bd: Consultas, docenteId: string, extraccionId: string): Promise<Fila> {
  const [e] = await bd.query(
    `select e.*, m.docente_id, m.estado as estado_material from winay_scan.extracciones e
     join winay_scan.materiales m on m.id = e.material_id
     where e.id = $1 and m.docente_id = $2 and m.estado <> 'archivado'`,
    [extraccionId, docenteId],
  );
  if (!e) throw noEncontrado('El contenido extraído');
  return e;
}

function exigirEnRevision(e: Fila) {
  if (e.estado === 'confirmada') throw estadoNoPermite('Este contenido ya está confirmado y no se puede cambiar.');
  if (e.estado !== 'por_confirmar') throw estadoNoPermite('Este contenido ya no está en revisión. Analiza el material de nuevo.');
}

async function componer(bd: Consultas, e: Fila): Promise<Extraccion> {
  const paginas = await bd.query(
    `select p.*, a.huella_procesada from winay_scan.extraccion_paginas p
     join winay_scan.material_archivos a on a.id = p.archivo_id where p.extraccion_id = $1 order by p.numero`,
    [e.id],
  );
  const bloques = await bd.query('select * from winay_scan.extraccion_bloques where extraccion_id = $1 order by archivo_id, orden', [e.id]);
  const borrador = (e.borrador ?? {}) as ContenidoDeTrabajo;

  const paginasRevision: PaginaRevision[] = paginas.map((p) => ({
    archivo_id: p.archivo_id,
    numero: p.numero,
    legibilidad: Number(p.legibilidad),
    estado: p.estado,
    motivo_ilegible: p.motivo_ilegible,
    imagen_url: `/api/scan/archivos/${p.archivo_id}/imagen?version=procesada&v=${(p.huella_procesada ?? '').slice(0, 12)}`,
    bloques: bloques.filter((b) => b.archivo_id === p.archivo_id).map(aBloque),
  }));

  // Los avisos de bloques sin leer se calculan aquí: desaparecen en cuanto el docente los escribe a mano.
  const paginasIlegibles = new Set(paginasRevision.filter((p) => p.estado === 'ilegible').map((p) => p.numero));
  const sinLeer: Incidencia[] = paginasRevision
    .filter((p) => !paginasIlegibles.has(p.numero))
    .flatMap((p) => p.bloques.filter((b) => !b.utilizable).map((b) => ({
      tipo: 'bloque_ilegible' as const,
      pagina: p.numero,
      bloque_id: b.id,
      mensaje: `No se pudo leer una parte de la página ${p.numero}. Puedes volver a fotografiarla o escribirla a mano.`,
    })));

  return {
    id: e.id,
    material_id: e.material_id,
    version: e.version,
    estado: e.estado,
    simulada: e.modelo_ia === 'simulada',
    legibilidad_global: e.legibilidad_global === null ? null : Number(e.legibilidad_global),
    clasificacion: borrador.clasificacion,
    paginas: paginasRevision,
    unidades: borrador.unidades ?? [],
    conceptos: borrador.conceptos ?? [],
    ejercicios: borrador.ejercicios ?? [],
    objetivos_aprendizaje: borrador.objetivos_aprendizaje ?? [],
    incidencias: [...(borrador.incidencias ?? []), ...sinLeer],
    propuesta: e.propuesta ?? [],
    confirmado_en: e.confirmado_en ? (e.confirmado_en as Date).toISOString() : null,
  };
}

export async function obtenerDeMaterial(ctx: Contexto, docenteId: string, materialId: string): Promise<Extraccion> {
  const [material] = await ctx.bd.query("select estado from winay_scan.materiales where id = $1 and docente_id = $2 and estado <> 'archivado'", [materialId, docenteId]);
  if (!material) throw noEncontrado('El material');
  const estado = material.estado === 'contenido_por_confirmar' ? 'por_confirmar' : material.estado === 'contenido_confirmado' ? 'confirmada' : null;
  const [e] = estado
    ? await ctx.bd.query('select * from winay_scan.extracciones where material_id = $1 and estado = $2 order by version desc limit 1', [materialId, estado])
    : [];
  if (!e) throw new ErrorApi(404, 'no_encontrado', 'Este material todavía no tiene contenido extraído para revisar.');
  return componer(ctx.bd, e);
}

export async function corregirBloque(ctx: Contexto, docenteId: string, extraccionId: string, clave: string, cuerpo: unknown): Promise<BloqueRevision> {
  const e = await filaExtraccion(ctx.bd, docenteId, extraccionId);
  exigirEnRevision(e);
  const valor = (cuerpo as { texto?: unknown } | null)?.texto;
  let texto: string | null = null;
  if (valor !== null) {
    if (typeof valor !== 'string' || !valor.trim()) throw datosInvalidos('Escribe el texto del bloque o deshaz la corrección.');
    if (valor.length > 4000) throw datosInvalidos('El texto es demasiado largo (máximo 4000 caracteres).');
    texto = valor.trim();
  }
  const [f] = await ctx.bd.query(
    `update winay_scan.extraccion_bloques
     set texto_docente = $3, corregido_por = case when $3::text is null then null else $4::uuid end, corregido_en = case when $3::text is null then null else now() end
     where extraccion_id = $1 and clave = $2 returning *`,
    [extraccionId, clave, texto, docenteId],
  );
  if (!f) throw noEncontrado('El bloque');
  return aBloque(f);
}

const texto = (valor: unknown, max: number) => (typeof valor === 'string' ? valor.trim().slice(0, max) : '');

/** Da a cada elemento un identificador válido y único, conservando los que ya lo son. */
function asignarIds<T extends { id: string }>(elementos: T[], prefijo: string): T[] {
  const usados = new Set<string>();
  let siguiente = 1;
  return elementos.map((el) => {
    let id = el.id;
    if (typeof id !== 'string' || !ID_LOCAL.test(id) || usados.has(id)) {
      const ocupados = new Set([...usados, ...elementos.map((x) => x.id)]);
      while (ocupados.has(`${prefijo}${siguiente}`)) siguiente++;
      id = `${prefijo}${siguiente++}`;
    }
    usados.add(id);
    return { ...el, id };
  });
}

export async function cambiar(ctx: Contexto, docenteId: string, extraccionId: string, cuerpo: unknown): Promise<Extraccion> {
  const e = await filaExtraccion(ctx.bd, docenteId, extraccionId);
  exigirEnRevision(e);
  const cambios = (cuerpo ?? {}) as CambiosExtraccion;
  const borrador = { ...(e.borrador as ContenidoDeTrabajo) };
  const problemas: string[] = [];

  if (cambios.clasificacion !== undefined) {
    const c = cambios.clasificacion;
    const grado = c?.grado;
    if (!c || !MATERIAS.includes(c.materia)) throw datosInvalidos('La materia no es válida.');
    if (!grado || !ETAPAS.includes(grado.etapa) || !Number.isInteger(grado.nivel) || grado.nivel < 1 || grado.nivel > NIVELES_POR_ETAPA[grado.etapa]) {
      throw datosInvalidos('El grado no es válido.');
    }
    // Lo que fija el docente deja de ser una suposición de la IA.
    borrador.clasificacion = {
      materia: { valor: c.materia, confianza: 1 },
      grado: { valor: { etapa: grado.etapa, nivel: grado.nivel }, confianza: 1 },
      unidad_sugerida: texto(c.unidad_sugerida, 120) || null,
    };
  }

  if (cambios.conceptos !== undefined) {
    if (!Array.isArray(cambios.conceptos) || cambios.conceptos.length > 60) throw datosInvalidos('La lista de conceptos no es válida.');
    const utilizables = new Set(
      (await ctx.bd.query('select clave from winay_scan.extraccion_bloques where extraccion_id = $1 and (legible or texto_docente is not null)', [extraccionId])).map((f) => f.clave),
    );
    const conceptos: Concepto[] = asignarIds(cambios.conceptos, 'c').map((c) => {
      const nombre = texto(c.nombre, 120);
      const fuentes = [...new Set((Array.isArray(c.bloques_fuente) ? c.bloques_fuente : []).filter((id) => utilizables.has(id)))];
      if (!nombre) problemas.push('Hay un concepto sin nombre.');
      else if (!fuentes.length) problemas.push(`Elige al menos un bloque del material para el concepto «${nombre}».`);
      return { id: c.id, nombre, definicion: texto(c.definicion, 600) || null, prerrequisitos: Array.isArray(c.prerrequisitos) ? c.prerrequisitos : [], bloques_fuente: fuentes };
    });
    const ids = new Set(conceptos.map((c) => c.id));
    for (const c of conceptos) c.prerrequisitos = [...new Set(c.prerrequisitos.filter((id) => ids.has(id) && id !== c.id))];
    borrador.conceptos = conceptos;
    // Las referencias a conceptos eliminados se limpian; un objetivo que se quede sin concepto se avisará al confirmar.
    if (cambios.objetivos_aprendizaje === undefined) {
      borrador.objetivos_aprendizaje = (borrador.objetivos_aprendizaje ?? []).map((o) => ({ ...o, concepto_ids: o.concepto_ids.filter((id) => ids.has(id)) }));
    }
    borrador.ejercicios = (borrador.ejercicios ?? []).map((ej) => ({ ...ej, concepto_ids: ej.concepto_ids.filter((id) => ids.has(id)) }));
  }

  if (cambios.objetivos_aprendizaje !== undefined) {
    if (!Array.isArray(cambios.objetivos_aprendizaje) || cambios.objetivos_aprendizaje.length > 40) throw datosInvalidos('La lista de objetivos no es válida.');
    const ids = new Set((borrador.conceptos ?? []).map((c) => c.id));
    borrador.objetivos_aprendizaje = asignarIds(cambios.objetivos_aprendizaje, 'obj').map((o): Objetivo => {
      const descripcion = texto(o.descripcion, 300);
      const conceptoIds = [...new Set((Array.isArray(o.concepto_ids) ? o.concepto_ids : []).filter((id) => ids.has(id)))];
      if (!descripcion) problemas.push('Hay un objetivo sin descripción.');
      else if (!conceptoIds.length) problemas.push(`Elige al menos un concepto para el objetivo «${descripcion}».`);
      return {
        id: o.id,
        descripcion,
        nivel_bloom: BLOOM.includes(o.nivel_bloom as NivelBloom) ? o.nivel_bloom : null,
        origen: o.origen === 'inferido' ? 'inferido' : 'explicito',
        concepto_ids: conceptoIds,
      };
    });
  }

  if (problemas.length) throw datosInvalidos('Revisa los datos antes de guardar.', [...new Set(problemas)]);
  const [actualizada] = await ctx.bd.query('update winay_scan.extracciones set borrador = $2 where id = $1 returning *', [extraccionId, JSON.stringify(borrador)]);
  return componer(ctx.bd, actualizada!);
}

// ------------------------------------------------------------------ confirmar

/** Construye el documento final con la forma de contenido-extraido.schema.json. */
function aDocumento(e: Fila, revision: Extraccion, bloquesBD: Fila[], docenteId: string, fecha: Date) {
  const utilizables = new Set(revision.paginas.flatMap((p) => p.bloques.filter((b) => b.utilizable).map((b) => b.id)));
  const soloUtilizables = (ids: string[]) => ids.filter((id) => utilizables.has(id));
  const filaDe = new Map(bloquesBD.map((f) => [f.clave as string, f]));
  const conceptoIds = new Set(revision.conceptos.map((c) => c.id));
  const c = revision.clasificacion;

  return {
    version_esquema: '1.0',
    material_id: e.material_id,
    extraccion_id: e.id,
    idioma: (e.borrador as ContenidoDeTrabajo).idioma ?? 'es',
    clasificacion: {
      materia: c.materia,
      grado: c.grado,
      ...(c.unidad_sugerida ? { unidad_sugerida: c.unidad_sugerida } : {}),
    },
    paginas: revision.paginas.map((p) => ({
      archivo_id: p.archivo_id,
      numero: p.numero,
      legibilidad: p.legibilidad,
      estado: p.estado,
      ...(p.estado === 'ilegible' ? { motivo_ilegible: p.motivo_ilegible ?? 'otro' } : {}),
      bloques: p.bloques.map((b) => {
        const f = filaDe.get(b.id)!;
        return {
          id: b.id,
          tipo: b.tipo,
          origen: b.origen,
          legible: b.nivel !== 'ilegible',
          confianza: b.confianza,
          texto: b.nivel === 'ilegible' ? null : b.texto ?? '',
          ...(b.latex ? { latex: b.latex } : {}),
          ...(b.descripcion_visual ? { descripcion_visual: b.descripcion_visual } : {}),
          ...(b.elementos.length ? { elementos: b.elementos } : {}),
          ...(b.region ? { region: b.region } : {}),
          ...(b.texto_docente !== null
            ? { correccion_docente: { texto: b.texto_docente, por: f.corregido_por, en: (f.corregido_en as Date).toISOString() } }
            : {}),
        };
      }),
    })),
    unidades: revision.unidades
      .map((u) => ({
        id: u.id,
        titulo: u.titulo,
        temas: u.temas
          .map((t) => ({ id: t.id, titulo: t.titulo, ...(t.subtemas.length ? { subtemas: t.subtemas } : {}), bloques_fuente: soloUtilizables(t.bloques_fuente) }))
          .filter((t) => t.bloques_fuente.length),
      }))
      .filter((u) => u.temas.length),
    conceptos: revision.conceptos.map((k) => ({
      id: k.id,
      nombre: k.nombre,
      ...(k.definicion ? { definicion: k.definicion } : {}),
      ...(k.prerrequisitos.length ? { prerrequisitos: k.prerrequisitos } : {}),
      bloques_fuente: soloUtilizables(k.bloques_fuente),
    })),
    ejercicios: revision.ejercicios
      .map((ej) => ({
        id: ej.id,
        enunciado: ej.enunciado,
        tipo: ej.tipo,
        concepto_ids: ej.concepto_ids.filter((id) => conceptoIds.has(id)),
        ...(ej.solucion ? { solucion: ej.solucion } : {}),
        bloques_fuente: soloUtilizables(ej.bloques_fuente),
      }))
      .filter((ej) => ej.bloques_fuente.length),
    objetivos_aprendizaje: revision.objetivos_aprendizaje.map((o) => ({
      id: o.id,
      descripcion: o.descripcion,
      ...(o.nivel_bloom ? { nivel_bloom: o.nivel_bloom } : {}),
      origen: o.origen,
      concepto_ids: o.concepto_ids.filter((id) => conceptoIds.has(id)),
    })),
    incidencias: revision.incidencias.map((i) => ({
      tipo: i.tipo,
      ...(i.pagina ? { pagina: i.pagina } : {}),
      ...(i.bloque_id ? { bloque_id: i.bloque_id } : {}),
      mensaje: i.mensaje,
    })),
    revision: { estado: 'confirmado', confirmado_por: docenteId, confirmado_en: fecha.toISOString() },
  };
}

/** El docente da por bueno el contenido. A partir de aquí puede usarse para generar juegos. */
export async function confirmar(ctx: Contexto, docenteId: string, extraccionId: string): Promise<Extraccion> {
  return ctx.bd.transaccion(async (tx) => {
    const e = await filaExtraccion(tx, docenteId, extraccionId);
    exigirEnRevision(e);
    const revision = await componer(tx, e);
    const bloquesBD = await tx.query('select * from winay_scan.extraccion_bloques where extraccion_id = $1', [extraccionId]);
    const fecha = new Date();
    const documento = aDocumento(e, revision, bloquesBD, docenteId, fecha);

    const falta: string[] = [];
    if (!documento.conceptos.length) falta.push('Añade al menos un concepto: es lo que enseñarán los juegos.');
    if (!documento.objetivos_aprendizaje.length) falta.push('Añade al menos un objetivo de aprendizaje.');
    for (const k of documento.conceptos) {
      if (!k.bloques_fuente.length) falta.push(`El concepto «${k.nombre}» solo se apoya en partes que no se pudieron leer. Escríbelas a mano, elige otros bloques o elimina el concepto.`);
    }
    for (const o of documento.objetivos_aprendizaje) {
      if (!o.concepto_ids.length) falta.push(`El objetivo «${o.descripcion}» no está unido a ningún concepto.`);
    }
    if (falta.length) throw new ErrorApi(422, 'contenido_incompleto', 'Falta completar algunas cosas antes de confirmar.', falta);

    const errores = ctx.validarContenido(documento);
    if (errores.length) throw new ErrorApi(422, 'contenido_incompleto', 'El contenido no tiene la forma esperada.', errores.slice(0, 10));

    const [confirmada] = await tx.query(
      "update winay_scan.extracciones set estado = 'confirmada', contenido = $2, confirmado_por = $3, confirmado_en = $4 where id = $1 returning *",
      [extraccionId, JSON.stringify(documento), docenteId, fecha],
    );
    const c = revision.clasificacion;
    await tx.query(
      `update winay_scan.materiales
       set estado = 'contenido_confirmado', materia = $2, grado_etapa = $3, grado_nivel = $4, unidad = coalesce(unidad, $5), mensaje_estado = null, actualizado_en = now()
       where id = $1`,
      [e.material_id, c.materia.valor, c.grado.valor.etapa, c.grado.valor.nivel, c.unidad_sugerida],
    );

    // Conceptos y objetivos pasan a tablas propias: los usarán los juegos y el aprendizaje adaptativo.
    await tx.query('delete from winay_scan.conceptos where extraccion_id = $1', [extraccionId]);
    await tx.query('delete from winay_scan.objetivos where extraccion_id = $1', [extraccionId]);
    for (const k of documento.conceptos) {
      await tx.query(
        'insert into winay_scan.conceptos (extraccion_id, clave, nombre, definicion, bloques_fuente) values ($1, $2, $3, $4, $5)',
        [extraccionId, k.id, k.nombre, 'definicion' in k ? k.definicion : null, k.bloques_fuente],
      );
    }
    for (const o of documento.objetivos_aprendizaje) {
      await tx.query(
        'insert into winay_scan.objetivos (extraccion_id, clave, descripcion, nivel_bloom, origen) values ($1, $2, $3, $4, $5)',
        [extraccionId, o.id, o.descripcion, 'nivel_bloom' in o ? o.nivel_bloom : null, o.origen],
      );
    }
    await tx.query(
      "insert into winay_scan.auditoria (actor_id, accion, entidad, entidad_id, detalle) values ($1, 'confirmar_contenido', 'extraccion', $2, $3)",
      [docenteId, extraccionId, JSON.stringify({ material_id: e.material_id, conceptos: documento.conceptos.length, objetivos: documento.objetivos_aprendizaje.length })],
    );
    return componer(tx, confirmada!);
  });
}
