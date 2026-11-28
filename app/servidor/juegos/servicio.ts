import { createHash, randomUUID } from 'node:crypto';
import { ETAPAS, NIVELES_POR_ETAPA, type Grado } from '../../compartido/api.ts';
import type { Aula, ConfiguracionJuego, JuegoDetalle, JuegoResumen, PlantillaDisponible, ProblemaJuego, ResultadosJuego } from '../../compartido/api-juegos.ts';
import { ESCENARIOS, PLANTILLAS, type Desafio, type Juego, type MecanicaClave, type PlantillaClave } from '../../compartido/juego.ts';
import type { Consultas, Fila, PlantillaCatalogo } from '../bd.ts';
import type { Contexto } from '../contexto.ts';
import { ErrorApi, datosInvalidos, estadoNoPermite, noEncontrado } from '../errores.ts';
import { ErrorGeneracion, type Encargo, type JuegoGenerado } from './tipos.ts';
import { repararDesafio } from './reparar.ts';
import { fuenteDesdeDocumento, problemasDeDesafio, validarJuego } from './validador.ts';

// Juegos del docente: configurar, generar (tramo B), editar, aprobar y publicar (tramo C).

const corto = (valor: unknown, max: number) => (typeof valor === 'string' ? valor.trim().slice(0, max) : '');
const entero = (valor: unknown, min: number, max: number, que: string): number => {
  if (!Number.isInteger(valor) || (valor as number) < min || (valor as number) > max) throw datosInvalidos(`${que} debe estar entre ${min} y ${max}.`);
  return valor as number;
};

/** Huella del juego sin su estado ni su revisión: lo que el docente aprueba es exactamente esto. */
export function huellaDeJuego(juego: Juego): string {
  const { estado: _e, revision: _r, ...resto } = juego;
  const ordenar = (v: any): any =>
    Array.isArray(v) ? v.map(ordenar) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v;
  return createHash('sha256').update(JSON.stringify(ordenar(resto))).digest('hex');
}

const sinValidacion = (d: Desafio) => {
  const { validacion: _v, ...resto } = d;
  return JSON.stringify(resto);
};

function plantillaDe(ctx: Contexto, clave: string): PlantillaCatalogo {
  const p = ctx.catalogo.plantillas.find((x) => x.clave === clave);
  if (!p) throw datosInvalidos('Ese tipo de juego no existe.');
  return p;
}

// ------------------------------------------------------------------ consultas

export async function plantillas(ctx: Contexto): Promise<PlantillaDisponible[]> {
  const activas = new Set((await ctx.bd.query('select clave from winay_scan.plantillas where activa')).map((f) => f.clave));
  return ctx.catalogo.plantillas.map((p) => ({
    clave: p.clave as PlantillaClave, nombre: p.nombre, como_ensena: p.como_ensena, mecanicas: p.mecanicas as MecanicaClave[], disponible: activas.has(p.clave),
  }));
}

export async function aulas(ctx: Contexto, docenteId: string): Promise<Aula[]> {
  const filas = await ctx.bd.query(
    `select a.*, (select count(*)::int from winay_core.aula_estudiantes e where e.aula_id = a.id) as estudiantes
     from winay_core.aulas a where a.docente_id = $1 order by a.nombre`,
    [docenteId],
  );
  return filas.map((a) => ({ id: a.id, nombre: a.nombre, grado: { etapa: a.grado_etapa, nivel: a.grado_nivel }, estudiantes: a.estudiantes }));
}

async function aResumen(ctx: Contexto, bd: Consultas, f: Fila): Promise<JuegoResumen> {
  const publicadas = await bd.query(
    'select a.id, a.nombre from winay_scan.publicaciones p join winay_core.aulas a on a.id = p.aula_id where p.juego_id = $1 and p.activa order by a.nombre',
    [f.id],
  );
  return {
    id: f.id,
    familia_id: f.familia_id,
    material_id: f.material_id,
    titulo: f.titulo,
    plantilla: f.plantilla_clave,
    nombre_plantilla: plantillaDe(ctx, f.plantilla_clave).nombre,
    materia: f.materia,
    grado: { etapa: f.grado_etapa, nivel: f.grado_nivel },
    estado: f.estado,
    mensaje_estado: f.mensaje_estado,
    observaciones_pendientes: f.observaciones_pendientes,
    probado_por_docente: f.probado_por_docente,
    simulado: f.modelo_ia === 'reglas',
    aulas_publicadas: publicadas.map((a) => ({ id: a.id, nombre: a.nombre })),
    creado_en: (f.creado_en as Date).toISOString(),
    actualizado_en: (f.actualizado_en as Date).toISOString(),
  };
}

/** Minutos tras los que una generación se da por perdida (en la nube, la función se corta a los 5). */
const MINUTOS_MAXIMOS_GENERANDO = 7;

/** Las generaciones que se cortaron sin terminar pasan a fallidas, para que el docente pueda reintentar. */
async function cerrarGeneracionesPerdidas(bd: Consultas, docenteId: string): Promise<void> {
  await bd.query(
    `update winay_scan.juegos set estado = 'generacion_fallida', mensaje_estado = 'La IA tardó demasiado y no terminó. Genera de nuevo; si vuelve a pasar, prueba con menos niveles o desafíos.', actualizado_en = now()
      where docente_id = $1 and estado = 'generando' and actualizado_en < now() - interval '${MINUTOS_MAXIMOS_GENERANDO} minutes'`,
    [docenteId],
  );
}

async function filaJuego(bd: Consultas, docenteId: string, id: string): Promise<Fila> {
  await cerrarGeneracionesPerdidas(bd, docenteId);
  const [f] = await bd.query("select * from winay_scan.juegos where id = $1 and docente_id = $2 and estado <> 'archivado'", [id, docenteId]);
  if (!f) throw noEncontrado('El juego');
  return f;
}

async function documentoDe(bd: Consultas, extraccionId: string): Promise<any> {
  const [e] = await bd.query('select contenido from winay_scan.extracciones where id = $1', [extraccionId]);
  return e!.contenido;
}

export async function listar(ctx: Contexto, docenteId: string, materialId: string | null): Promise<JuegoResumen[]> {
  await cerrarGeneracionesPerdidas(ctx.bd, docenteId);
  const filas = await ctx.bd.query(
    "select * from winay_scan.juegos where docente_id = $1 and estado <> 'archivado' and ($2::uuid is null or material_id = $2) order by creado_en desc",
    [docenteId, materialId],
  );
  return Promise.all(filas.map((f) => aResumen(ctx, ctx.bd, f)));
}

async function aDetalle(ctx: Contexto, bd: Consultas, f: Fila): Promise<JuegoDetalle> {
  const doc = await documentoDe(bd, f.extraccion_id);
  const versiones = await bd.query(
    "select id, titulo, estado, grado_etapa, grado_nivel from winay_scan.juegos where familia_id = $1 and id <> $2 and estado <> 'archivado' order by grado_etapa, grado_nivel",
    [f.familia_id, f.id],
  );
  return {
    ...(await aResumen(ctx, bd, f)),
    versiones: versiones.map((v) => ({ id: v.id, titulo: v.titulo, estado: v.estado, grado: { etapa: v.grado_etapa, nivel: v.grado_nivel } })),
    configuracion: f.configuracion,
    contenido: f.contenido,
    problemas: f.problemas ?? [],
    fuente: {
      conceptos: doc.conceptos.map((c: any) => ({ id: c.id, nombre: c.nombre })),
      objetivos: doc.objetivos_aprendizaje.map((o: any) => ({ id: o.id, descripcion: o.descripcion, concepto_ids: o.concepto_ids })),
      bloques: doc.paginas.flatMap((p: any) =>
        p.bloques.filter((b: any) => b.legible || b.correccion_docente).map((b: any) => ({
          id: b.id, texto: b.correccion_docente?.texto ?? b.texto ?? b.descripcion_visual ?? '', archivo_id: p.archivo_id, pagina: p.numero,
        }))),
    },
  };
}

export async function obtener(ctx: Contexto, docenteId: string, id: string): Promise<JuegoDetalle> {
  return aDetalle(ctx, ctx.bd, await filaJuego(ctx.bd, docenteId, id));
}

// ------------------------------------------------------------------ configurar y generar

function validarConfiguracion(ctx: Contexto, cuerpo: unknown, doc: any, gradoPorDefecto: Grado): ConfiguracionJuego {
  const c = (cuerpo ?? {}) as Partial<ConfiguracionJuego>;
  if (!(PLANTILLAS as readonly string[]).includes(c.plantilla as string)) throw datosInvalidos('Elige un tipo de juego.');
  const objetivos = new Set(doc.objetivos_aprendizaje.map((o: any) => o.id));
  const objetivo_ids = Array.isArray(c.objetivo_ids) ? [...new Set(c.objetivo_ids.filter((id) => objetivos.has(id)))] : [];
  const grado = (c.grado ?? gradoPorDefecto) as Grado;
  if (!ETAPAS.includes(grado.etapa) || !Number.isInteger(grado.nivel) || grado.nivel < 1 || grado.nivel > NIVELES_POR_ETAPA[grado.etapa]) throw datosInvalidos('El grado no es válido.');
  if (!(ESCENARIOS as readonly string[]).includes(c.escenario as string)) throw datosInvalidos('Elige un escenario.');
  return {
    plantilla: c.plantilla as PlantillaClave,
    dificultad: entero(c.dificultad, 1, 5, 'La dificultad'),
    duracion_min: entero(c.duracion_min, 5, 30, 'La duración'),
    numero_niveles: entero(c.numero_niveles, 1, 5, 'El número de niveles'),
    desafios_por_nivel: entero(c.desafios_por_nivel, 2, 6, 'El número de desafíos por nivel'),
    objetivo_ids,
    escenario: c.escenario as string,
    nombre_guia: corto(c.nombre_guia, 40) || null,
    recompensas: { xp_base: entero(c.recompensas?.xp_base, 0, 1000, 'La experiencia'), monedas_base: entero(c.recompensas?.monedas_base, 0, 500, 'Las monedas') },
    grado: { etapa: grado.etapa, nivel: grado.nivel },
  };
}

export async function crear(ctx: Contexto, docenteId: string, cuerpo: unknown): Promise<JuegoDetalle> {
  const { material_id, configuracion } = (cuerpo ?? {}) as { material_id?: string; configuracion?: unknown };
  const [material] = await ctx.bd.query("select * from winay_scan.materiales where id = $1::uuid and docente_id = $2 and estado <> 'archivado'", [material_id ?? null, docenteId]).catch(() => []);
  if (!material) throw noEncontrado('El material');
  if (material.estado !== 'contenido_confirmado') throw estadoNoPermite('Confirma primero el contenido del material: los juegos se generan a partir de lo que tú diste por bueno.');
  const [extraccion] = await ctx.bd.query("select id, contenido from winay_scan.extracciones where material_id = $1 and estado = 'confirmada' order by version desc limit 1", [material.id]);
  if (!extraccion) throw estadoNoPermite('Este material no tiene contenido confirmado.');
  if (!ctx.generador) throw new ErrorApi(409, 'ia_sin_configurar', 'La IA no está configurada en el servidor. Pide a quien lo administra que añada la clave.');

  const cfg = validarConfiguracion(ctx, configuracion, extraccion.contenido, { etapa: material.grado_etapa, nivel: material.grado_nivel });
  const [activa] = await ctx.bd.query('select 1 from winay_scan.plantillas where clave = $1 and activa', [cfg.plantilla]);
  if (!activa) throw new ErrorApi(409, 'plantilla_no_disponible', 'Ese tipo de juego todavía no está disponible.');

  const [f] = await ctx.bd.query(
    `insert into winay_scan.juegos (familia_id, material_id, extraccion_id, docente_id, plantilla_clave, titulo, materia, grado_etapa, grado_nivel, configuracion, modelo_ia)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning *`,
    [randomUUID(), material.id, extraccion.id, docenteId, cfg.plantilla, `${plantillaDe(ctx, cfg.plantilla).nombre}: ${material.titulo}`.slice(0, 120),
      material.materia, cfg.grado.etapa, cfg.grado.nivel, JSON.stringify(cfg), ctx.generador.nombre],
  );
  await lanzarGeneracion(ctx, f!.id);
  return aDetalle(ctx, ctx.bd, f!);
}

async function lanzarGeneracion(ctx: Contexto, juegoId: string) {
  if (ctx.lanzador) {
    try {
      await ctx.lanzador({ tipo: 'juego', id: juegoId });
    } catch {
      await ctx.bd.query("update winay_scan.juegos set estado = 'generacion_fallida', mensaje_estado = 'No se pudo iniciar la generación. Inténtalo de nuevo.', actualizado_en = now() where id = $1 and estado = 'generando'", [juegoId]);
    }
    return;
  }
  const tarea = generar(ctx, juegoId).finally(() => ctx.tareas.delete(tarea));
  ctx.tareas.add(tarea);
}

function edadesDe(grado: Grado): { edad_min: number; edad_max: number } {
  const base = grado.etapa === 'INICIAL' ? 2 + grado.nivel : grado.etapa === 'EGB' ? 4 + grado.nivel : 14 + grado.nivel;
  return { edad_min: Math.min(Math.max(base, 3), 18), edad_max: Math.min(Math.max(base + 1, 4), 19) };
}

/** Convierte lo que entregó el generador en un juego completo, descartando los desafíos que no cumplen. */
export function armarJuego(ctx: Contexto, fila: Fila, encargo: Encargo, generado: JuegoGenerado): { juego: Juego; descartados: number } {
  const cfg = encargo.configuracion;
  const doc = encargo.documento;
  const fuente = fuenteDesdeDocumento(doc);
  const objetivosDoc: { id: string; descripcion: string; concepto_ids: string[] }[] = doc.objetivos_aprendizaje;
  const idsObjetivo = new Set(objetivosDoc.map((o) => o.id));
  let descartados = 0;
  let numero = 0;
  /** Motivos de descarte, para el registro del servidor (sin contenido de estudiantes). */
  const motivos: string[] = [];

  const niveles = generado.niveles.slice(0, cfg.numero_niveles).flatMap((n, i) => {
    const desafios: Desafio[] = [];
    for (const crudo of (Array.isArray(n.desafios) ? n.desafios : []).slice(0, cfg.desafios_por_nivel)) {
      const d = { ...(crudo as any), id: `d${numero + 1}` } as Desafio;
      delete (d as any).validacion;
      repararDesafio(d, encargo.plantilla.mecanicas);
      if (!Number.isInteger(d.dificultad)) d.dificultad = cfg.dificultad;
      d.dificultad = Math.min(Math.max(d.dificultad, 1), 5);
      // Un objetivo desconocido se cambia por el que corresponde a su concepto; si no hay, el desafío no vale.
      if (!idsObjetivo.has(d.objetivo_id)) d.objetivo_id = objetivosDoc.find((o) => (d.concepto_ids ?? []).some((c) => o.concepto_ids.includes(c)))?.id ?? '';
      const objetivosNivel = [d.objetivo_id];
      // Las reglas propias solo se miran si el desafío ya tiene la forma del esquema (si no, le faltan campos).
      const deForma = ctx.validarDesafio(d);
      const fallos = deForma.length ? deForma : problemasDeDesafio(d, encargo.plantilla, fuente, objetivosNivel);
      if (fallos.length) {
        descartados++;
        motivos.push(`${(d as any).mecanica ?? '?'}: ${fallos.slice(0, 2).join('; ')}`.slice(0, 200));
        continue;
      }
      numero++;
      desafios.push(d);
    }
    // Un nivel sin ningún desafío válido se deja fuera; el juego sigue con los demás niveles.
    if (!desafios.length) return [];
    const objetivo_ids = [...new Set([...(Array.isArray(n.objetivo_ids) ? n.objetivo_ids.filter((id) => idsObjetivo.has(id)) : []), ...desafios.map((d) => d.objetivo_id)])];
    return {
      numero: i + 1,
      titulo: corto(n.titulo, 80) || `Nivel ${i + 1}`,
      ...(corto(n.introduccion, 300) ? { introduccion: corto(n.introduccion, 300) } : {}),
      objetivo_ids,
      desafios,
      criterio_superacion: { aciertos_min_pct: 60 },
    };
  });
  if (motivos.length) console.warn(`[winay] desafíos descartados (${descartados}): ${motivos.slice(0, 6).join(' | ')}`);
  if (!niveles.length) throw new ErrorGeneracion('No se pudo armar un nivel con desafíos válidos a partir de este contenido. Genera de nuevo o elige otro tipo de juego.');
  // Si se dejó fuera un nivel, los que quedan se numeran seguidos.
  niveles.forEach((nivel, i) => { nivel.numero = i + 1; });

  const usados = new Set(niveles.flatMap((n) => n.objetivo_ids));
  const edades = edadesDe(cfg.grado);
  const juego: Juego = {
    version_esquema: '1.0',
    id: fila.id,
    familia_id: fila.familia_id,
    titulo: corto(generado.titulo, 80) || fila.titulo.slice(0, 80),
    ...(corto(generado.descripcion, 300) ? { descripcion: corto(generado.descripcion, 300) } : {}),
    estado: 'en_revision',
    origen: { material_id: fila.material_id, extraccion_id: fila.extraccion_id, generado_por: 'ia' },
    variante: {
      materia: fila.materia, grado: cfg.grado, ...edades,
      nivel_lectura: edades.edad_min < 8 ? 'inicial' : edades.edad_min < 11 ? 'basico' : edades.edad_min < 14 ? 'intermedio' : 'avanzado',
    },
    plantilla: { clave: cfg.plantilla, version: '1.0' },
    configuracion: {
      dificultad: cfg.dificultad,
      duracion_min: cfg.duracion_min,
      numero_niveles: niveles.length,
      desafios_por_nivel: Math.max(...niveles.map((n) => n.desafios.length)),
      jugadores: { min: 1, max: 1 },
      modalidad: 'individual',
      escenario: `biblioteca:escenarios/${cfg.escenario}`,
      ...(cfg.nombre_guia ? { personajes: [{ rol: 'guia' as const, nombre: cfg.nombre_guia, recurso: 'biblioteca:personajes/guia' }] } : {}),
      usa_avatar_estudiante: true,
      recompensas: { ...cfg.recompensas, bono_dominio: Math.round(cfg.recompensas.xp_base / 2) },
      accesibilidad: { lectura_en_voz_alta: edades.edad_min < 9, sin_limite_de_tiempo: true },
    },
    puntuacion: { pesos: { precision: 0.6, dominio: 0.35, tiempo: 0.05 }, intentos_por_desafio: 3, pistas_restan: false },
    objetivos: objetivosDoc.filter((o) => usados.has(o.id)).map((o) => ({ id: o.id, descripcion: o.descripcion, concepto_ids: o.concepto_ids })),
    narrativa: { premisa: corto(generado.premisa, 400) || 'Un reto para practicar lo que está en tu cuaderno.', ...(corto(generado.cierre, 400) ? { cierre: corto(generado.cierre, 400) } : {}) },
    niveles,
  };
  return { juego, descartados };
}

function contar(juego: Juego, problemas: ProblemaJuego[]) {
  const pendientes = juego.niveles.flatMap((n) => n.desafios).filter((d) => d.validacion?.estado === 'con_observaciones' || d.validacion?.estado === 'invalido').length;
  return { pendientes, problemas };
}

async function guardarContenido(bd: Consultas, id: string, juego: Juego, problemas: ProblemaJuego[], extra = '') {
  const { pendientes } = contar(juego, problemas);
  const [f] = await bd.query(
    `update winay_scan.juegos
     set contenido = $2, contenido_sha256 = $3, problemas = $4, observaciones_pendientes = $5, titulo = $6, estado = 'en_revision', mensaje_estado = null,
         aprobado_por = null, aprobado_en = null, aprobado_sha256 = null, publicado_en = null, actualizado_en = now() ${extra}
     where id = $1 returning *`,
    [id, JSON.stringify(juego), huellaDeJuego(juego), JSON.stringify(problemas), pendientes, juego.titulo],
  );
  return f!;
}

/** Tramo B: genera, valida, revisa y deja el juego 'en revisión'. Nunca lo publica. */
export async function generar(ctx: Contexto, juegoId: string): Promise<void> {
  const [fila] = await ctx.bd.query('select * from winay_scan.juegos where id = $1', [juegoId]);
  if (!fila || fila.estado !== 'generando') return;
  try {
    if (!ctx.generador) throw new ErrorGeneracion('La IA no está configurada en el servidor.');
    const [material] = await ctx.bd.query('select titulo from winay_scan.materiales where id = $1', [fila.material_id]);
    const confusiones = await ctx.bd.query(
      `select i.confusion, count(*)::int as veces from winay_scan.intentos i
       join winay_scan.juego_desafios d on d.id = i.desafio_id join winay_scan.juegos j on j.id = d.juego_id
       where j.docente_id = $1 and i.confusion is not null group by i.confusion order by veces desc limit 5`,
      [fila.docente_id],
    );
    // Aprendizaje adaptativo: los conceptos de este contenido que más cuestan en las aulas del docente.
    const conDificultad = await ctx.bd.query(
      `select c.clave, count(*)::int as n from winay_scan.dominio_conceptos d join winay_scan.conceptos c on c.id = d.concepto_id
       join winay_core.aula_estudiantes ae on ae.estudiante_id = d.estudiante_id join winay_core.aulas a on a.id = ae.aula_id
       where c.extraccion_id = $1 and a.docente_id = $2 and d.estado = 'con_dificultad' group by c.clave order by n desc`,
      [fila.extraccion_id, fila.docente_id],
    );
    const encargo: Encargo = {
      configuracion: fila.configuracion,
      plantilla: plantillaDe(ctx, fila.plantilla_clave),
      documento: await documentoDe(ctx.bd, fila.extraccion_id),
      titulo_material: material!.titulo,
      dificultades_del_grupo: confusiones.map((c) => c.confusion),
      conceptos_con_dificultad: conDificultad.map((c) => c.clave),
    };

    const generado = await ctx.generador.generar(encargo);
    const { juego, descartados } = armarJuego(ctx, fila, encargo, generado);

    // Segunda pasada: lo que despierte dudas queda marcado para que el docente lo mire.
    const desafios = juego.niveles.flatMap((n) => n.desafios);
    let revisiones = new Map<string, { veredicto: string; nota: string | null }>();
    let revisionFallida = false;
    try {
      revisiones = new Map((await ctx.generador.revisar(desafios, encargo)).map((r) => [r.desafio_id, r]));
    } catch {
      revisionFallida = true;
    }
    for (const d of desafios) {
      const r = revisiones.get(d.id);
      if (revisionFallida) d.validacion = { estado: 'con_observaciones', observaciones: ['No se pudo hacer la verificación automática. Revísalo con cuidado.'] };
      else if (r && r.veredicto !== 'correcto') d.validacion = { estado: 'con_observaciones', observaciones: [corto(r.nota, 240) || 'La verificación automática tiene dudas sobre este desafío.'] };
      else d.validacion = { estado: 'verificado' };
    }

    const errores = ctx.validarEsquemaJuego(juego);
    if (errores.length) throw new ErrorGeneracion('El juego generado no tiene la forma esperada. Genera de nuevo.', new Error(errores.slice(0, 5).join('; ')));
    const problemas = validarJuego(juego, encargo.plantilla, fuenteDesdeDocumento(encargo.documento));

    await ctx.bd.transaccion(async (tx) => {
      await guardarContenido(tx, juegoId, juego, problemas);
      await tx.query(
        'insert into winay_scan.juego_versiones (juego_id, version, autor, contenido, contenido_sha256, resumen_cambios) values ($1, 1, $2, $3, $4, $5) on conflict (juego_id, version) do update set contenido = excluded.contenido, contenido_sha256 = excluded.contenido_sha256',
        [juegoId, 'ia', JSON.stringify(juego), huellaDeJuego(juego), descartados ? `Se descartaron ${descartados} desafíos que no cumplían las reglas.` : null],
      );
      await tx.query("insert into winay_scan.trabajos_ia (juego_id, tramo, paso, modelo_ia, estado, detalle) values ($1, 'generacion', 'juego', $2, 'ok', $3)", [juegoId, ctx.generador!.nombre, `descartados: ${descartados}`]);
      await tx.query('insert into winay_core.notificaciones (para, tipo, datos) values ($1, $2, $3)', [fila.docente_id, 'scan.juego_en_revision', JSON.stringify({ juego_id: juegoId, observaciones: contar(juego, problemas).pendientes })]);
    });
  } catch (error) {
    const mensaje = error instanceof ErrorGeneracion ? error.paraElDocente : 'No se pudo generar el juego. Inténtalo de nuevo.';
    const causa = error instanceof Error ? `${error.message}${error.cause instanceof Error ? ` (${error.cause.message})` : ''}` : String(error);
    console.error('[winay] generación fallida:', causa.slice(0, 600));
    await ctx.bd.query("update winay_scan.juegos set estado = 'generacion_fallida', mensaje_estado = $2, actualizado_en = now() where id = $1 and estado = 'generando'", [juegoId, mensaje]);
    await ctx.bd.query("insert into winay_scan.trabajos_ia (juego_id, tramo, paso, estado, detalle) values ($1, 'generacion', 'juego', 'error', $2)", [juegoId, causa.slice(0, 1000)]);
  }
}

/** Otra versión del mismo juego para otro grado. Es un juego aparte: se revisa, se prueba y se aprueba como cualquiera. */
export async function crearVariante(ctx: Contexto, docenteId: string, id: string, cuerpo: unknown): Promise<JuegoDetalle> {
  const base = await filaJuego(ctx.bd, docenteId, id);
  if (!ctx.generador) throw new ErrorApi(409, 'ia_sin_configurar', 'La IA no está configurada en el servidor.');
  const grado = (cuerpo as { grado?: Grado } | null)?.grado;
  if (!grado || !ETAPAS.includes(grado.etapa) || !Number.isInteger(grado.nivel) || grado.nivel < 1 || grado.nivel > NIVELES_POR_ETAPA[grado.etapa]) throw datosInvalidos('Elige un grado válido.');
  const [repetida] = await ctx.bd.query(
    "select 1 from winay_scan.juegos where familia_id = $1 and grado_etapa = $2 and grado_nivel = $3 and estado <> 'archivado'",
    [base.familia_id, grado.etapa, grado.nivel],
  );
  if (repetida) throw estadoNoPermite('Ya hay una versión de este juego para ese grado.');
  const cfg: ConfiguracionJuego = { ...(base.configuracion as ConfiguracionJuego), grado: { etapa: grado.etapa, nivel: grado.nivel } };
  const [f] = await ctx.bd.query(
    `insert into winay_scan.juegos (familia_id, material_id, extraccion_id, docente_id, plantilla_clave, titulo, materia, grado_etapa, grado_nivel, configuracion, modelo_ia)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning *`,
    [base.familia_id, base.material_id, base.extraccion_id, docenteId, base.plantilla_clave, base.titulo, base.materia, grado.etapa, grado.nivel, JSON.stringify(cfg), ctx.generador.nombre],
  );
  await lanzarGeneracion(ctx, f!.id);
  return aDetalle(ctx, ctx.bd, f!);
}

export async function regenerar(ctx: Contexto, docenteId: string, id: string): Promise<JuegoDetalle> {
  const f = await filaJuego(ctx.bd, docenteId, id);
  if (f.estado === 'generando') throw estadoNoPermite('El juego ya se está generando.');
  if (!ctx.generador) throw new ErrorApi(409, 'ia_sin_configurar', 'La IA no está configurada en el servidor.');
  const [nueva] = await ctx.bd.transaccion(async (tx) => {
    await tx.query('update winay_scan.publicaciones set activa = false where juego_id = $1', [id]);
    return tx.query(
      `update winay_scan.juegos set estado = 'generando', contenido = null, contenido_sha256 = null, problemas = '[]', observaciones_pendientes = 0, probado_por_docente = false,
         mensaje_estado = null, aprobado_por = null, aprobado_en = null, aprobado_sha256 = null, publicado_en = null, modelo_ia = $2, actualizado_en = now() where id = $1 returning *`,
      [id, ctx.generador!.nombre],
    );
  });
  await lanzarGeneracion(ctx, id);
  return aDetalle(ctx, ctx.bd, nueva!);
}

// ------------------------------------------------------------------ editar

export async function guardar(ctx: Contexto, docenteId: string, id: string, cuerpo: unknown): Promise<JuegoDetalle> {
  const f = await filaJuego(ctx.bd, docenteId, id);
  if (!f.contenido || f.estado === 'generando') throw estadoNoPermite('Este juego todavía no se puede editar.');
  const entrante = (cuerpo as { contenido?: Juego } | null)?.contenido;
  if (!entrante || typeof entrante !== 'object' || !Array.isArray(entrante.niveles)) throw datosInvalidos('Falta el contenido del juego.');
  const actual = f.contenido as Juego;
  const previos = new Map(actual.niveles.flatMap((n) => n.desafios).map((d) => [d.id, d]));

  const niveles = entrante.niveles.map((n, i) => ({
    ...n,
    numero: i + 1,
    desafios: (Array.isArray(n.desafios) ? n.desafios : []).map((d) => {
      const previo = previos.get(d.id);
      const cambio = !previo || sinValidacion(previo) !== sinValidacion(d);
      // Lo que el docente toca, o da por bueno, deja de ser una observación de la IA.
      const validacion = cambio || d.validacion?.estado === 'corregido_por_docente' && previo?.validacion?.estado !== 'invalido'
        ? { estado: 'corregido_por_docente' as const }
        : previo!.validacion ?? { estado: 'verificado' as const };
      return { ...d, validacion } as Desafio;
    }),
  }));

  // El docente edita el contenido del juego; la identidad, la plantilla y la configuración las conserva el servidor.
  const nuevo: Juego = {
    ...actual,
    titulo: entrante.titulo,
    ...(entrante.descripcion !== undefined ? { descripcion: entrante.descripcion } : {}),
    ...(entrante.narrativa !== undefined ? { narrativa: entrante.narrativa } : {}),
    estado: 'en_revision',
    origen: { ...actual.origen, generado_por: 'ia_editado_por_docente' },
    configuracion: { ...actual.configuracion, numero_niveles: niveles.length, desafios_por_nivel: Math.max(1, ...niveles.map((n) => n.desafios.length)) },
    niveles,
  };
  delete nuevo.revision;
  if (entrante.descripcion === undefined) delete nuevo.descripcion;

  const errores = ctx.validarEsquemaJuego(nuevo);
  if (errores.length) throw datosInvalidos('Hay datos del juego que no se pueden guardar. Revisa los campos señalados.', errores.slice(0, 12));

  const plantilla = plantillaDe(ctx, f.plantilla_clave);
  const problemas = validarJuego(nuevo, plantilla, fuenteDesdeDocumento(await documentoDe(ctx.bd, f.extraccion_id)));
  const cambio = huellaDeJuego(nuevo) !== f.contenido_sha256;

  const fila = await ctx.bd.transaccion(async (tx) => {
    // Un juego publicado que cambia deja de estar en las aulas hasta que se apruebe de nuevo.
    if (cambio) await tx.query('update winay_scan.publicaciones set activa = false where juego_id = $1', [id]);
    const guardada = await guardarContenido(tx, id, nuevo, problemas, cambio ? ', probado_por_docente = false' : '');
    if (cambio) {
      await tx.query(
        `insert into winay_scan.juego_versiones (juego_id, version, autor, autor_id, contenido, contenido_sha256)
         values ($1, (select coalesce(max(version), 0) + 1 from winay_scan.juego_versiones where juego_id = $1), 'docente', $2, $3, $4)`,
        [id, docenteId, JSON.stringify(nuevo), huellaDeJuego(nuevo)],
      );
      await tx.query("insert into winay_scan.auditoria (actor_id, accion, entidad, entidad_id) values ($1, 'editar_juego', 'juego', $2)", [docenteId, id]);
    }
    return guardada;
  });
  return aDetalle(ctx, ctx.bd, fila);
}

export async function marcarProbado(ctx: Contexto, docenteId: string, id: string): Promise<JuegoDetalle> {
  const f = await filaJuego(ctx.bd, docenteId, id);
  if (!f.contenido) throw estadoNoPermite('Este juego todavía no se puede probar.');
  const [fila] = await ctx.bd.query('update winay_scan.juegos set probado_por_docente = true where id = $1 returning *', [id]);
  return aDetalle(ctx, ctx.bd, fila!);
}

// ------------------------------------------------------------------ aprobar y publicar (tramo C)

export async function aprobar(ctx: Contexto, docenteId: string, id: string, cuerpo: unknown): Promise<JuegoDetalle> {
  const aulaIds = [...new Set(((cuerpo as { aula_ids?: unknown })?.aula_ids as string[] | undefined) ?? [])];
  return ctx.bd.transaccion(async (tx) => {
    const f = await filaJuego(tx, docenteId, id);
    if (!f.contenido || !['en_revision', 'aprobado', 'publicado'].includes(f.estado)) throw estadoNoPermite('Este juego todavía no se puede publicar.');

    const falta: string[] = (f.problemas as ProblemaJuego[]).map((p) => p.mensaje);
    if (!f.probado_por_docente) falta.push('Juega el juego completo en la vista previa antes de publicarlo.');
    const propias = await tx.query('select id from winay_core.aulas where docente_id = $1', [docenteId]);
    if (!aulaIds.length) falta.push('Elige al menos un aula.');
    else if (!aulaIds.every((a) => propias.some((p) => p.id === a))) falta.push('Alguna de las aulas elegidas no es tuya.');
    if (falta.length) throw new ErrorApi(422, 'contenido_incompleto', 'Todavía no se puede publicar.', [...new Set(falta)]);

    const ahora = new Date();
    const huella = f.contenido_sha256 as string;
    const publicado: Juego = {
      ...(f.contenido as Juego),
      estado: 'publicado',
      revision: { aprobado_por: docenteId, aprobado_en: ahora.toISOString(), contenido_sha256: huella, probado_por_docente: true, observaciones_pendientes: 0 },
    };
    const errores = ctx.validarEsquemaJuego(publicado);
    if (errores.length) throw new ErrorApi(422, 'contenido_incompleto', 'El juego no tiene la forma esperada.', errores.slice(0, 10));

    // Primero queda aprobado (la base de datos exige la firma del docente sobre este contenido exacto)…
    await tx.query(
      "update winay_scan.juegos set estado = 'aprobado', aprobado_por = $2, aprobado_en = $3, aprobado_sha256 = $4, actualizado_en = now() where id = $1",
      [id, docenteId, ahora, huella],
    );

    // …se registran sus desafíos para poder guardar intentos y medir el aprendizaje…
    const conceptos = new Map((await tx.query('select id, clave from winay_scan.conceptos where extraccion_id = $1', [f.extraccion_id])).map((c) => [c.clave as string, c.id as string]));
    const objetivos = new Map((await tx.query('select id, clave from winay_scan.objetivos where extraccion_id = $1', [f.extraccion_id])).map((o) => [o.clave as string, o.id as string]));
    for (const nivel of publicado.niveles) {
      for (const d of nivel.desafios) {
        await tx.query(
          `insert into winay_scan.juego_desafios (juego_id, clave, nivel, mecanica, integracion, dificultad, concepto_id, objetivo_id, bloques_fuente, validacion)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           on conflict (juego_id, clave) do update set nivel = excluded.nivel, mecanica = excluded.mecanica, integracion = excluded.integracion, dificultad = excluded.dificultad,
             concepto_id = excluded.concepto_id, objetivo_id = excluded.objetivo_id, bloques_fuente = excluded.bloques_fuente, validacion = excluded.validacion`,
          [id, d.id, nivel.numero, d.mecanica, d.integracion, d.dificultad, conceptos.get(d.concepto_ids[0]!), objetivos.get(d.objetivo_id) ?? null, d.fuente_bloques, d.validacion?.estado ?? 'verificado'],
        );
      }
    }

    // …y solo entonces aparece en las aulas elegidas.
    await tx.query('update winay_scan.publicaciones set activa = false where juego_id = $1 and not (aula_id = any($2::uuid[]))', [id, aulaIds]);
    for (const aula of aulaIds) {
      await tx.query(
        'insert into winay_scan.publicaciones (juego_id, aula_id, publicado_por) values ($1, $2, $3) on conflict (juego_id, aula_id) do update set activa = true, publicado_por = excluded.publicado_por',
        [id, aula, docenteId],
      );
      await tx.query(
        `insert into winay_core.notificaciones (para, tipo, datos) select estudiante_id, 'scan.juego_disponible', $2 from winay_core.aula_estudiantes where aula_id = $1`,
        [aula, JSON.stringify({ juego_id: id })],
      );
    }
    const [fila] = await tx.query("update winay_scan.juegos set estado = 'publicado', publicado_en = $2, contenido = $3 where id = $1 returning *", [id, ahora, JSON.stringify(publicado)]);
    await tx.query("insert into winay_scan.auditoria (actor_id, accion, entidad, entidad_id, detalle) values ($1, 'aprobar_y_publicar', 'juego', $2, $3)", [docenteId, id, JSON.stringify({ aulas: aulaIds, huella })]);
    return aDetalle(ctx, tx, fila!);
  });
}

export async function archivar(ctx: Contexto, docenteId: string, id: string): Promise<void> {
  const f = await filaJuego(ctx.bd, docenteId, id);
  if (f.estado === 'generando') throw estadoNoPermite('Espera a que termine de generarse para archivarlo.');
  await ctx.bd.transaccion(async (tx) => {
    await tx.query('update winay_scan.publicaciones set activa = false where juego_id = $1', [id]);
    await tx.query("update winay_scan.juegos set estado = 'archivado', actualizado_en = now() where id = $1", [id]);
  });
}

// ------------------------------------------------------------------ resultados

async function porEstudiante(ctx: Contexto, publicacionId: string, aulaId: string, conceptoIds: string[]): Promise<ResultadosJuego['aulas'][number]['estudiantes']> {
  const filas = await ctx.bd.query(
    `select u.id, u.nombre,
       (select count(*)::int from winay_scan.partida_jugadores pj join winay_scan.partidas t on t.id = pj.partida_id
          where pj.estudiante_id = u.id and t.publicacion_id = $1 and t.estado <> 'en_curso') as partidas,
       (select max(pj.precision_pct)::float from winay_scan.partida_jugadores pj join winay_scan.partidas t on t.id = pj.partida_id
          where pj.estudiante_id = u.id and t.publicacion_id = $1 and t.desafios is null) as mejor,
       (select coalesce(array_agg(c.nombre order by c.clave), '{}') from winay_scan.dominio_conceptos d join winay_scan.conceptos c on c.id = d.concepto_id
          where d.estudiante_id = u.id and d.concepto_id = any($3::uuid[]) and d.estado = 'con_dificultad') as cuestan,
       (select count(*)::int from winay_scan.dominio_conceptos d where d.estudiante_id = u.id and d.concepto_id = any($3::uuid[]) and d.estado = 'dominado') as dominados
     from winay_core.aula_estudiantes ae join winay_core.usuarios u on u.id = ae.estudiante_id where ae.aula_id = $2 order by u.nombre`,
    [publicacionId, aulaId, conceptoIds],
  );
  return filas.map((f) => ({
    id: f.id, nombre: f.nombre, partidas: f.partidas, mejor_precision: f.mejor === null ? null : Math.round(f.mejor),
    conceptos_con_dificultad: f.cuestan, conceptos_dominados: f.dominados,
  }));
}

export async function resultados(ctx: Contexto, docenteId: string, id: string): Promise<ResultadosJuego> {
  const f = await filaJuego(ctx.bd, docenteId, id);
  const publicaciones = await ctx.bd.query(
    `select p.id, a.id as aula_id, a.nombre, (select count(*)::int from winay_core.aula_estudiantes e where e.aula_id = a.id) as total
     from winay_scan.publicaciones p join winay_core.aulas a on a.id = p.aula_id where p.juego_id = $1 order by a.nombre`,
    [id],
  );
  const conceptosJuego = await ctx.bd.query(
    'select distinct c.id, c.clave, c.nombre from winay_scan.juego_desafios d join winay_scan.conceptos c on c.id = d.concepto_id where d.juego_id = $1 order by c.clave',
    [id],
  );
  const salida: ResultadosJuego = { aulas: [] };
  for (const p of publicaciones) {
    const [jugaron] = await ctx.bd.query(
      `select count(distinct j.estudiante_id)::int as estudiantes, avg(j.precision_pct)::float as precision
       from winay_scan.partida_jugadores j join winay_scan.partidas t on t.id = j.partida_id where t.publicacion_id = $1 and t.estado <> 'en_curso'`,
      [p.id],
    );
    const conceptos = [];
    for (const c of conceptosJuego) {
      const estados = await ctx.bd.query(
        `select d.estado, count(*)::int as n from winay_scan.dominio_conceptos d
         join winay_core.aula_estudiantes e on e.estudiante_id = d.estudiante_id and e.aula_id = $2 where d.concepto_id = $1 group by d.estado`,
        [c.id, p.aula_id],
      );
      const n = (estado: string) => estados.find((x) => x.estado === estado)?.n ?? 0;
      conceptos.push({ id: c.clave, nombre: c.nombre, dominado: n('dominado'), en_progreso: n('en_progreso'), con_dificultad: n('con_dificultad') });
    }
    const confusiones = await ctx.bd.query(
      `select i.confusion, d.clave, count(*)::int as veces from winay_scan.intentos i
       join winay_scan.partidas t on t.id = i.partida_id join winay_scan.juego_desafios d on d.id = i.desafio_id
       where t.publicacion_id = $1 and i.confusion is not null group by i.confusion, d.clave order by veces desc limit 8`,
      [p.id],
    );
    salida.aulas.push({
      aula: { id: p.aula_id, nombre: p.nombre },
      estudiantes_que_jugaron: jugaron!.estudiantes,
      estudiantes_total: p.total,
      precision_media: jugaron!.precision === null ? null : Math.round(jugaron!.precision),
      conceptos,
      confusiones: confusiones.map((x) => ({ confusion: x.confusion, veces: x.veces, desafio_id: x.clave })),
      estudiantes: await porEstudiante(ctx, p.id, p.aula_id, conceptosJuego.map((c) => c.id)),
    });
  }
  void f;
  return salida;
}
