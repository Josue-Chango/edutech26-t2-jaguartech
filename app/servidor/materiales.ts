import { randomUUID } from 'node:crypto';
import {
  AJUSTES_INICIALES, ETAPAS, MATERIAS, NIVELES_POR_ETAPA,
  type Ajustes, type Archivo, type DatosMaterial, type FiltrosBiblioteca, type Grado, type Materia,
  type MaterialDetalle, type MaterialResumen, type OrigenArchivo, type RespuestaBiblioteca,
} from '../compartido/api.ts';
import type { Consultas, Fila } from './bd.ts';
import type { Contexto } from './contexto.ts';
import { ErrorApi, datosInvalidos, estadoNoPermite, noEncontrado } from './errores.ts';
import { aplicarAjustes, huella, prepararOriginal, reducir, validarAjustes } from './imagenes.ts';

// Biblioteca docente: materiales y sus páginas.

const ORIGENES: OrigenArchivo[] = ['camara', 'imagen', 'pdf'];

function urlImagen(id: string, version: 'original' | 'procesada', marca: string | null) {
  return `/api/scan/archivos/${id}/imagen?version=${version}&v=${(marca ?? '').slice(0, 12)}`;
}

function aArchivo(f: Fila): Archivo {
  return {
    id: f.id,
    pagina: f.pagina,
    origen: f.origen,
    ancho_px: f.ancho_px,
    alto_px: f.alto_px,
    bytes: f.bytes,
    ajustes: { ...AJUSTES_INICIALES, ...(f.ajustes ?? {}) },
    avisos: f.avisos ?? [],
    url_original: urlImagen(f.id, 'original', f.sha256),
    url_procesada: urlImagen(f.id, 'procesada', f.huella_procesada),
  };
}

function aResumen(f: Fila): MaterialResumen {
  const [primerId, primeraHuella] = typeof f.primera === 'string' ? f.primera.split(':') : [];
  return {
    id: f.id,
    titulo: f.titulo,
    materia: f.materia,
    grado: f.grado_etapa ? { etapa: f.grado_etapa, nivel: f.grado_nivel } : null,
    unidad: f.unidad,
    estado: f.estado,
    mensaje_estado: f.mensaje_estado,
    paginas: f.paginas ?? 0,
    miniatura_url: primerId ? urlImagen(primerId, 'procesada', primeraHuella ?? '') : null,
    creado_en: (f.creado_en as Date).toISOString(),
    actualizado_en: (f.actualizado_en as Date).toISOString(),
  };
}

const CONSULTA_MATERIAL = `
  select m.*,
    (select count(*)::int from winay_scan.material_archivos a where a.material_id = m.id) as paginas,
    (select a.id || ':' || coalesce(a.huella_procesada, '') from winay_scan.material_archivos a where a.material_id = m.id order by a.pagina limit 1) as primera
  from winay_scan.materiales m`;

// ------------------------------------------------------------------ validación de datos

function limpiarGrado(valor: unknown): Grado | null {
  if (valor == null) return null;
  const g = valor as Grado;
  if (!ETAPAS.includes(g.etapa) || !Number.isInteger(g.nivel) || g.nivel < 1 || g.nivel > NIVELES_POR_ETAPA[g.etapa]) {
    throw datosInvalidos('El grado no es válido.');
  }
  return { etapa: g.etapa, nivel: g.nivel };
}

function limpiarDatos(cuerpo: unknown, parcial: boolean): Partial<Record<'titulo' | 'materia' | 'grado_etapa' | 'grado_nivel' | 'unidad', unknown>> {
  const d = (cuerpo ?? {}) as Partial<DatosMaterial>;
  if (typeof d !== 'object') throw datosInvalidos('Faltan los datos del material.');
  const cambios: Record<string, unknown> = {};
  if (d.titulo !== undefined || !parcial) {
    const titulo = typeof d.titulo === 'string' ? d.titulo.trim() : '';
    if (!titulo) throw datosInvalidos('Escribe un título para el material.');
    if (titulo.length > 120) throw datosInvalidos('El título es demasiado largo (máximo 120 caracteres).');
    cambios.titulo = titulo;
  }
  if (d.materia !== undefined) {
    if (d.materia !== null && !MATERIAS.includes(d.materia as Materia)) throw datosInvalidos('La materia no es válida.');
    cambios.materia = d.materia;
  }
  if (d.grado !== undefined) {
    const grado = limpiarGrado(d.grado);
    cambios.grado_etapa = grado?.etapa ?? null;
    cambios.grado_nivel = grado?.nivel ?? null;
  }
  if (d.unidad !== undefined) {
    const unidad = typeof d.unidad === 'string' ? d.unidad.trim() : '';
    if (unidad.length > 120) throw datosInvalidos('El nombre de la unidad es demasiado largo (máximo 120 caracteres).');
    cambios.unidad = unidad || null;
  }
  return cambios;
}

// ------------------------------------------------------------------ materiales

export async function listar(ctx: Contexto, docenteId: string, filtros: FiltrosBiblioteca): Promise<RespuestaBiblioteca> {
  const condiciones = ["m.docente_id = $1", "m.estado <> 'archivado'"];
  const params: unknown[] = [docenteId];
  const agregar = (sql: string, valor: unknown) => {
    params.push(valor);
    condiciones.push(sql.replace('?', `$${params.length}`));
  };
  if (filtros.etapa) {
    if (!ETAPAS.includes(filtros.etapa)) throw datosInvalidos('La etapa no es válida.');
    agregar('m.grado_etapa = ?', filtros.etapa);
  }
  if (filtros.nivel !== undefined) {
    if (!Number.isInteger(filtros.nivel)) throw datosInvalidos('El nivel no es válido.');
    agregar('m.grado_nivel = ?', filtros.nivel);
  }
  if (filtros.materia) {
    if (!MATERIAS.includes(filtros.materia)) throw datosInvalidos('La materia no es válida.');
    agregar('m.materia = ?', filtros.materia);
  }
  if (filtros.unidad) agregar('m.unidad = ?', filtros.unidad);
  if (filtros.q?.trim()) agregar("m.titulo ilike '%' || ? || '%'", filtros.q.trim().replace(/[\\%_]/g, '\\$&'));

  const filas = await ctx.bd.query(`${CONSULTA_MATERIAL} where ${condiciones.join(' and ')} order by m.actualizado_en desc`, params);
  const unidades = await ctx.bd.query(
    "select distinct unidad from winay_scan.materiales where docente_id = $1 and estado <> 'archivado' and unidad is not null order by unidad",
    [docenteId],
  );
  return { materiales: filas.map(aResumen), unidades: unidades.map((u) => u.unidad) };
}

async function filaMaterial(bd: Consultas, docenteId: string, id: string): Promise<Fila> {
  const [f] = await bd.query(`${CONSULTA_MATERIAL} where m.id = $1 and m.docente_id = $2 and m.estado <> 'archivado'`, [id, docenteId]);
  if (!f) throw noEncontrado('El material');
  return f;
}

export async function obtener(ctx: Contexto, docenteId: string, id: string): Promise<MaterialDetalle> {
  // Una lectura que se cortó sin terminar (en la nube, por el tiempo máximo de la función) pasa a error, para reintentar.
  await ctx.bd.query(
    `update winay_scan.materiales set estado = 'error_analisis', mensaje_estado = 'La lectura tardó demasiado y no terminó. Vuelve a analizar el material.'
      where id = $1 and docente_id = $2 and estado = 'analizando' and actualizado_en < now() - interval '7 minutes'`,
    [id, docenteId],
  );
  const f = await filaMaterial(ctx.bd, docenteId, id);
  const archivos = await ctx.bd.query('select * from winay_scan.material_archivos where material_id = $1 order by pagina', [id]);
  return {
    ...aResumen(f),
    archivos: archivos.map(aArchivo),
    progreso: f.estado === 'analizando' ? ctx.progreso.get(id) ?? { paginas_leidas: 0, paginas_total: archivos.length } : null,
    paginas_por_repetir: f.paginas_por_repetir ?? [],
    tiene_extraccion: f.estado === 'contenido_por_confirmar' || f.estado === 'contenido_confirmado',
  };
}

export async function crear(ctx: Contexto, docenteId: string, cuerpo: unknown): Promise<MaterialDetalle> {
  const d = limpiarDatos(cuerpo, false);
  const [f] = await ctx.bd.query(
    'insert into winay_scan.materiales (docente_id, titulo, materia, grado_etapa, grado_nivel, unidad) values ($1, $2, $3, $4, $5, $6) returning id',
    [docenteId, d.titulo, d.materia ?? null, d.grado_etapa ?? null, d.grado_nivel ?? null, d.unidad ?? null],
  );
  return obtener(ctx, docenteId, f!.id);
}

export async function actualizar(ctx: Contexto, docenteId: string, id: string, cuerpo: unknown): Promise<MaterialDetalle> {
  await filaMaterial(ctx.bd, docenteId, id);
  const cambios = Object.entries(limpiarDatos(cuerpo, true));
  if (cambios.length) {
    const asignaciones = cambios.map(([campo], i) => `${campo} = $${i + 2}`).join(', ');
    await ctx.bd.query(`update winay_scan.materiales set ${asignaciones}, actualizado_en = now() where id = $1`, [id, ...cambios.map(([, v]) => v)]);
  }
  return obtener(ctx, docenteId, id);
}

export async function archivar(ctx: Contexto, docenteId: string, id: string): Promise<void> {
  const f = await filaMaterial(ctx.bd, docenteId, id);
  if (f.estado === 'analizando') throw estadoNoPermite('Espera a que termine el análisis para archivar el material.');
  await ctx.bd.query("update winay_scan.materiales set estado = 'archivado', actualizado_en = now() where id = $1", [id]);
}

// ------------------------------------------------------------------ páginas

/**
 * Cualquier cambio en las páginas deja sin valor el análisis hecho: el material vuelve a 'subido'.
 * Las lecturas de las páginas que no cambiaron se reutilizan al analizar de nuevo (ver analisis.ts).
 */
async function paginasCambiaron(tx: Consultas, material: Fila): Promise<void> {
  if (material.estado === 'analizando') throw estadoNoPermite('Espera a que termine el análisis para cambiar las páginas.');
  const habiaAnalisis = material.estado !== 'subido';
  await tx.query(
    "update winay_scan.materiales set estado = 'subido', mensaje_estado = $2, paginas_por_repetir = '{}', actualizado_en = now() where id = $1",
    [material.id, habiaAnalisis ? 'Las páginas cambiaron. Analiza el material de nuevo para actualizar el contenido.' : null],
  );
}

async function filaArchivo(bd: Consultas, docenteId: string, archivoId: string): Promise<{ archivo: Fila; material: Fila }> {
  const [archivo] = await bd.query(
    `select a.* from winay_scan.material_archivos a join winay_scan.materiales m on m.id = a.material_id
     where a.id = $1 and m.docente_id = $2 and m.estado <> 'archivado'`,
    [archivoId, docenteId],
  );
  if (!archivo) throw noEncontrado('La página');
  const [material] = await bd.query('select * from winay_scan.materiales where id = $1', [archivo.material_id]);
  return { archivo, material: material! };
}

const claves = (materialId: string, archivoId: string) => ({
  original: `${materialId}/${archivoId}/original.jpg`,
  procesada: `${materialId}/${archivoId}/procesada.jpg`,
});

export async function agregarArchivos(ctx: Contexto, docenteId: string, materialId: string, origen: unknown, subidos: Buffer[]): Promise<Archivo[]> {
  if (!ORIGENES.includes(origen as OrigenArchivo)) throw datosInvalidos('Indica de dónde vienen las páginas: cámara, imagen o PDF.');
  if (!subidos.length) throw datosInvalidos('No llegó ninguna imagen.');
  const material = await filaMaterial(ctx.bd, docenteId, materialId);
  if (material.estado === 'analizando') throw estadoNoPermite('Espera a que termine el análisis para añadir páginas.');
  const max = ctx.config.limites.max_paginas;
  if (material.paginas + subidos.length > max) {
    throw new ErrorApi(409, 'demasiadas_paginas', `Un material admite hasta ${max} páginas. Este ya tiene ${material.paginas}.`);
  }

  // Primero se validan y preparan todas: si una falla, no se guarda ninguna.
  const listas: { id: string; subido: Buffer; original: Awaited<ReturnType<typeof prepararOriginal>>; procesada: Awaited<ReturnType<typeof aplicarAjustes>> }[] = [];
  for (const subido of subidos) {
    const original = await prepararOriginal(subido);
    const procesada = await aplicarAjustes(original.imagen, AJUSTES_INICIALES);
    listas.push({ id: randomUUID(), subido, original, procesada });
  }
  const ids: string[] = [];
  await ctx.bd.transaccion(async (tx) => {
    await paginasCambiaron(tx, material);
    let pagina = material.paginas;
    for (const p of listas) {
      const k = claves(materialId, p.id);
      await ctx.almacen.guardar(k.original, p.original.imagen);
      await ctx.almacen.guardar(k.procesada, p.procesada.imagen);
      await tx.query(
        `insert into winay_scan.material_archivos
           (id, material_id, pagina, origen, mime, clave_original, clave_procesada, ajustes, avisos, bytes, sha256, huella_procesada, ancho_px, alto_px)
         values ($1, $2, $3, $4, 'image/jpeg', $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [p.id, materialId, ++pagina, origen, k.original, k.procesada, JSON.stringify(AJUSTES_INICIALES), p.original.avisos,
          p.subido.length, huella(p.subido), huella(p.procesada.imagen), p.original.ancho, p.original.alto],
      );
      ids.push(p.id);
    }
  });
  const filas = await ctx.bd.query('select * from winay_scan.material_archivos where id = any($1::uuid[]) order by pagina', [ids]);
  return filas.map(aArchivo);
}

export async function cambiarAjustes(ctx: Contexto, docenteId: string, archivoId: string, cuerpo: unknown): Promise<Archivo> {
  const ajustes: Ajustes = validarAjustes(cuerpo);
  const { archivo, material } = await filaArchivo(ctx.bd, docenteId, archivoId);
  const procesada = await aplicarAjustes(await ctx.almacen.leer(archivo.clave_original), ajustes);
  const nuevaHuella = huella(procesada.imagen);
  await ctx.bd.transaccion(async (tx) => {
    if (nuevaHuella !== archivo.huella_procesada) await paginasCambiaron(tx, material);
    await ctx.almacen.guardar(archivo.clave_procesada, procesada.imagen);
    await tx.query('update winay_scan.material_archivos set ajustes = $2, huella_procesada = $3 where id = $1', [archivoId, JSON.stringify(ajustes), nuevaHuella]);
  });
  const [f] = await ctx.bd.query('select * from winay_scan.material_archivos where id = $1', [archivoId]);
  return aArchivo(f!);
}

/** Repetir la foto de una página: se sustituye la imagen y se vuelve a los ajustes iniciales. */
export async function reemplazarArchivo(ctx: Contexto, docenteId: string, archivoId: string, subido: Buffer | undefined): Promise<Archivo> {
  if (!subido) throw datosInvalidos('No llegó ninguna imagen.');
  const { archivo, material } = await filaArchivo(ctx.bd, docenteId, archivoId);
  const original = await prepararOriginal(subido);
  const procesada = await aplicarAjustes(original.imagen, AJUSTES_INICIALES);
  await ctx.bd.transaccion(async (tx) => {
    await paginasCambiaron(tx, material);
    await ctx.almacen.guardar(archivo.clave_original, original.imagen);
    await ctx.almacen.guardar(archivo.clave_procesada, procesada.imagen);
    await tx.query(
      `update winay_scan.material_archivos
       set ajustes = $2, avisos = $3, bytes = $4, sha256 = $5, huella_procesada = $6, ancho_px = $7, alto_px = $8 where id = $1`,
      [archivoId, JSON.stringify(AJUSTES_INICIALES), original.avisos, subido.length, huella(subido), huella(procesada.imagen), original.ancho, original.alto],
    );
  });
  const [f] = await ctx.bd.query('select * from winay_scan.material_archivos where id = $1', [archivoId]);
  return aArchivo(f!);
}

export async function borrarArchivo(ctx: Contexto, docenteId: string, archivoId: string): Promise<void> {
  const { archivo, material } = await filaArchivo(ctx.bd, docenteId, archivoId);
  await ctx.bd.transaccion(async (tx) => {
    await paginasCambiaron(tx, material);
    await tx.query('delete from winay_scan.material_archivos where id = $1', [archivoId]);
    await tx.query('update winay_scan.material_archivos set pagina = pagina - 1 where material_id = $1 and pagina > $2', [material.id, archivo.pagina]);
  });
  await ctx.almacen.borrar(`${material.id}/${archivoId}`);
}

export async function reordenar(ctx: Contexto, docenteId: string, materialId: string, cuerpo: unknown): Promise<MaterialDetalle> {
  const ids = (cuerpo as { archivo_ids?: unknown })?.archivo_ids;
  const material = await filaMaterial(ctx.bd, docenteId, materialId);
  const actuales = await ctx.bd.query('select id from winay_scan.material_archivos where material_id = $1 order by pagina', [materialId]);
  const esperado = actuales.map((a) => a.id as string);
  if (!Array.isArray(ids) || ids.length !== esperado.length || new Set(ids).size !== ids.length || !ids.every((id) => esperado.includes(id))) {
    throw datosInvalidos('El orden debe incluir todas las páginas del material, una vez cada una.');
  }
  if (ids.some((id, i) => id !== esperado[i])) {
    await ctx.bd.transaccion(async (tx) => {
      await paginasCambiaron(tx, material);
      for (let i = 0; i < ids.length; i++) {
        await tx.query('update winay_scan.material_archivos set pagina = $2 where id = $1', [ids[i], i + 1]);
      }
    });
  }
  return obtener(ctx, docenteId, materialId);
}

export async function leerImagen(ctx: Contexto, docenteId: string, archivoId: string, version: unknown, ancho: unknown): Promise<Buffer> {
  const { archivo } = await filaArchivo(ctx.bd, docenteId, archivoId);
  const imagen = await ctx.almacen.leer(version === 'original' ? archivo.clave_original : archivo.clave_procesada);
  const pedido = Number(ancho);
  return Number.isInteger(pedido) && pedido >= 80 && pedido <= 1600 ? reducir(imagen, pedido) : imagen;
}
