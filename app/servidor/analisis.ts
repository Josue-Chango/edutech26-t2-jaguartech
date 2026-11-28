import {
  ETAPAS, MATERIAS, NIVELES_POR_ETAPA,
  type Clasificacion, type Concepto, type Ejercicio, type Grado, type Incidencia, type Materia, type MotivoIlegible,
  type NivelBloom, type Objetivo, type PropuestaJuego, type Region, type TipoBloque, type Unidad,
} from '../compartido/api.ts';
import type { Consultas, Fila, PlantillaCatalogo } from './bd.ts';
import type { Contexto } from './contexto.ts';
import { ErrorApi, estadoNoPermite, noEncontrado } from './errores.ts';
import { ErrorIA, type BloqueParaIA, type EstructuraIA, type Indicaciones, type PaginaLeida, type PropuestaIA, type UsoIA } from './ia/tipos.ts';

// Tramo A: del material subido al contenido listo para que el docente lo revise.
//
// Este archivo tiene las piezas (iniciar, guardar una página, evaluar legibilidad, guardar el
// contenido…) y un orquestador local que las encadena. n8n (WF15) usa las mismas piezas a través
// de las rutas /internal, así que las reglas viven aquí y no en quien dirige el flujo.

// Reglas de legibilidad. Valores iniciales: hay que calibrarlos con cuadernos reales.
export const CONFIANZA_MINIMA = 0.5;      // por debajo, el bloque es ilegible y se deja vacío
export const CONFIANZA_SEGURA = 0.8;      // por debajo, el bloque se muestra como dudoso
export const PROPORCION_MINIMA = 0.6;     // parte de los bloques que debe ser utilizable para seguir

const TIPOS: TipoBloque[] = ['titulo', 'texto', 'definicion', 'formula', 'ejercicio', 'ejemplo', 'diagrama', 'tabla', 'lista', 'nota'];
const ORIGENES = ['manuscrito', 'impreso', 'dibujo'] as const;
const MOTIVOS: MotivoIlegible[] = ['borrosa', 'oscura', 'recortada', 'inclinada', 'baja_resolucion', 'tachada', 'reflejo', 'otro'];
const BLOOM: NivelBloom[] = ['recordar', 'comprender', 'aplicar', 'analizar', 'evaluar', 'crear'];
const MAX_BLOQUES_POR_PAGINA = 60;

const recortar = (valor: unknown, max: number) => (typeof valor === 'string' ? valor.trim().slice(0, max) : '');
const entre01 = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(Math.max(n, 0), 1) : 0);
const lista = (valor: unknown): unknown[] => (Array.isArray(valor) ? valor : []);

// ------------------------------------------------------------------ normalizar una página

export interface BloqueNormalizado {
  orden: number;
  clave: string;
  tipo: TipoBloque;
  origen: (typeof ORIGENES)[number];
  legible: boolean;
  confianza: number;
  texto: string | null;
  latex: string | null;
  descripcion_visual: string | null;
  elementos: { etiqueta: string; region?: Region }[];
  region: Region | null;
}

export interface PaginaNormalizada {
  bloques: BloqueNormalizado[];
  legibilidad: number;
  estado: 'legible' | 'parcial' | 'ilegible';
  motivo_ilegible: MotivoIlegible | null;
  datos_personales: boolean;
}

function regionValida(r: unknown): Region | null {
  const g = r as Region | null;
  if (!g || typeof g !== 'object') return null;
  const x = entre01(g.x);
  const y = entre01(g.y);
  const ancho = Math.min(entre01(g.ancho), 1 - x);
  const alto = Math.min(entre01(g.alto), 1 - y);
  return ancho > 0 && alto > 0 ? { x, y, ancho, alto } : null;
}

/**
 * Aplica las reglas que no se le confían a la IA: los identificadores los pone el servidor, y un
 * bloque con poca confianza o sin texto queda como ilegible y vacío, diga lo que diga la respuesta.
 */
export function normalizarPagina(numero: number, leida: PaginaLeida): PaginaNormalizada {
  const bloques: BloqueNormalizado[] = lista(leida?.bloques)
    .slice(0, MAX_BLOQUES_POR_PAGINA)
    .map((crudo, i) => {
      const b = (crudo ?? {}) as Record<string, unknown>;
      const tipo = TIPOS.includes(b.tipo as TipoBloque) ? (b.tipo as TipoBloque) : 'texto';
      const confianza = entre01(b.confianza);
      const texto = recortar(b.texto, 4000);
      const descripcion = recortar(b.descripcion_visual, 600) || null;
      // Un diagrama puede no tener texto y aun así ser utilizable si se pudo describir.
      const tieneContenido = texto !== '' || (tipo === 'diagrama' && descripcion !== null);
      const legible = b.legible === true && confianza >= CONFIANZA_MINIMA && tieneContenido;
      return {
        orden: i + 1,
        clave: `p${numero}-b${i + 1}`,
        tipo,
        origen: ORIGENES.includes(b.origen as any) ? (b.origen as BloqueNormalizado['origen']) : 'manuscrito',
        legible,
        confianza,
        texto: legible ? texto : null,
        latex: legible ? recortar(b.latex, 2000) || null : null,
        descripcion_visual: legible ? descripcion : null,
        elementos: legible
          ? lista(b.elementos).slice(0, 30).map((e) => {
              const region = regionValida((e as any)?.region);
              return { etiqueta: recortar((e as any)?.etiqueta, 120), ...(region ? { region } : {}) };
            }).filter((e) => e.etiqueta)
          : [],
        region: regionValida(b.region),
      };
    });

  const utilizables = bloques.filter((b) => b.legible).length;
  const legibilidad = bloques.length ? utilizables / bloques.length : 0;
  const estado = utilizables === 0 ? 'ilegible' : utilizables === bloques.length ? 'legible' : 'parcial';
  const motivo = MOTIVOS.includes(leida?.motivo_ilegible as MotivoIlegible) ? (leida.motivo_ilegible as MotivoIlegible) : null;
  return {
    bloques,
    legibilidad,
    estado,
    motivo_ilegible: estado === 'ilegible' ? motivo ?? 'otro' : null,
    datos_personales: leida?.contiene_datos_personales === true,
  };
}

// ------------------------------------------------------------------ piezas del tramo A

async function materialDe(bd: Consultas, materialId: string): Promise<Fila> {
  const [m] = await bd.query("select * from winay_scan.materiales where id = $1 and estado <> 'archivado'", [materialId]);
  if (!m) throw noEncontrado('El material');
  return m;
}

async function extraccionEnProceso(bd: Consultas, materialId: string): Promise<Fila> {
  const [e] = await bd.query(
    "select * from winay_scan.extracciones where material_id = $1 and estado = 'en_proceso' order by version desc limit 1",
    [materialId],
  );
  if (!e) throw estadoNoPermite('Este material no tiene un análisis en curso.');
  return e;
}

/** Pasa el material a 'analizando' y abre una extracción nueva. */
export async function iniciarAnalisis(ctx: Contexto, materialId: string, ejecucionN8n: string | null = null): Promise<void> {
  await ctx.bd.transaccion(async (tx) => {
    const material = await materialDe(tx, materialId);
    if (material.estado === 'analizando') throw estadoNoPermite('El material ya se está analizando.');
    const [{ total }] = await tx.query('select count(*)::int as total from winay_scan.material_archivos where material_id = $1', [materialId]) as [Fila];
    if (total === 0) throw estadoNoPermite('Añade al menos una página antes de analizar.');

    await tx.query("update winay_scan.extracciones set estado = 'descartada' where material_id = $1 and estado in ('en_proceso', 'por_confirmar')", [materialId]);
    await tx.query(
      `insert into winay_scan.extracciones (material_id, version, modelo_ia)
       values ($1, (select coalesce(max(version), 0) + 1 from winay_scan.extracciones where material_id = $1), $2)`,
      [materialId, ctx.analizador?.nombre ?? 'n8n'],
    );
    await tx.query(
      "update winay_scan.materiales set estado = 'analizando', mensaje_estado = null, paginas_por_repetir = '{}', ejecucion_n8n = $2, actualizado_en = now() where id = $1",
      [materialId, ejecucionN8n],
    );
  });
}

export async function listarPaginas(ctx: Contexto, materialId: string): Promise<{ archivo_id: string; pagina: number }[]> {
  await materialDe(ctx.bd, materialId);
  const filas = await ctx.bd.query('select id, pagina from winay_scan.material_archivos where material_id = $1 order by pagina', [materialId]);
  return filas.map((f) => ({ archivo_id: f.id, pagina: f.pagina }));
}

async function registrarTrabajo(bd: Consultas, materialId: string, paso: string, uso: UsoIA | null, estado: 'ok' | 'error', detalle: string | null = null) {
  await bd.query(
    `insert into winay_scan.trabajos_ia (material_id, tramo, paso, modelo_ia, tokens_entrada, tokens_salida, motivo_parada, estado, detalle)
     values ($1, 'analisis', $2, $3, $4, $5, $6, $7, $8)`,
    [materialId, paso, uso?.modelo ?? null, uso?.tokens_entrada ?? null, uso?.tokens_salida ?? null, uso?.motivo_parada ?? null, estado, detalle],
  );
}

/** Guarda lo leído en una página, ya normalizado. Sustituye cualquier lectura anterior de esa página en este análisis. */
export async function guardarPaginaLeida(ctx: Contexto, materialId: string, archivoId: string, leida: PaginaLeida, uso: UsoIA | null): Promise<PaginaNormalizada> {
  return ctx.bd.transaccion(async (tx) => {
    const extraccion = await extraccionEnProceso(tx, materialId);
    const [archivo] = await tx.query('select id, pagina, huella_procesada from winay_scan.material_archivos where id = $1 and material_id = $2', [archivoId, materialId]);
    if (!archivo) throw noEncontrado('La página');
    const pagina = normalizarPagina(archivo.pagina, leida);
    await escribirPagina(tx, extraccion.id, archivo, pagina, new Map());
    await registrarTrabajo(tx, materialId, 'extraccion_pagina', uso, 'ok');
    return pagina;
  });
}

async function escribirPagina(tx: Consultas, extraccionId: string, archivo: Fila, pagina: PaginaNormalizada, correcciones: Map<number, Fila>) {
  await tx.query('delete from winay_scan.extraccion_bloques where extraccion_id = $1 and archivo_id = $2', [extraccionId, archivo.id]);
  await tx.query('delete from winay_scan.extraccion_paginas where extraccion_id = $1 and archivo_id = $2', [extraccionId, archivo.id]);
  await tx.query(
    `insert into winay_scan.extraccion_paginas (extraccion_id, archivo_id, numero, legibilidad, estado, motivo_ilegible, datos_personales, huella_imagen)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [extraccionId, archivo.id, archivo.pagina, pagina.legibilidad, pagina.estado, pagina.motivo_ilegible, pagina.datos_personales, archivo.huella_procesada],
  );
  for (const b of pagina.bloques) {
    const previa = correcciones.get(b.orden);
    await tx.query(
      `insert into winay_scan.extraccion_bloques
         (extraccion_id, archivo_id, orden, clave, tipo, origen, legible, confianza, texto, latex, descripcion_visual, elementos, region, texto_docente, corregido_por, corregido_en)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
      [extraccionId, archivo.id, b.orden, b.clave, b.tipo, b.origen, b.legible, b.confianza, b.texto, b.latex, b.descripcion_visual,
        JSON.stringify(b.elementos), b.region ? JSON.stringify(b.region) : null,
        previa?.texto_docente ?? null, previa?.corregido_por ?? null, previa?.corregido_en ?? null],
    );
  }
}

/**
 * Si la imagen de una página no cambió desde un análisis anterior, reutiliza aquella lectura con las
 * correcciones del docente. Evita pagar otra lectura y, sobre todo, perder lo que el docente escribió a mano.
 */
async function reutilizarLectura(ctx: Contexto, materialId: string, archivoId: string): Promise<boolean> {
  return ctx.bd.transaccion(async (tx) => {
    const extraccion = await extraccionEnProceso(tx, materialId);
    const [archivo] = await tx.query('select id, pagina, huella_procesada from winay_scan.material_archivos where id = $1', [archivoId]);
    const [anterior] = await tx.query(
      `select p.* from winay_scan.extraccion_paginas p join winay_scan.extracciones e on e.id = p.extraccion_id
       where e.material_id = $1 and e.id <> $2 and p.archivo_id = $3 and p.huella_imagen = $4 and e.modelo_ia = $5
       order by e.version desc limit 1`,
      [materialId, extraccion.id, archivoId, archivo.huella_procesada, extraccion.modelo_ia],
    );
    if (!anterior) return false;
    const filas = await tx.query('select * from winay_scan.extraccion_bloques where extraccion_id = $1 and archivo_id = $2 order by orden', [anterior.extraccion_id, archivoId]);
    const pagina: PaginaNormalizada = {
      bloques: filas.map((f) => ({
        orden: f.orden, clave: `p${archivo.pagina}-b${f.orden}`, tipo: f.tipo, origen: f.origen, legible: f.legible, confianza: Number(f.confianza),
        texto: f.texto, latex: f.latex, descripcion_visual: f.descripcion_visual, elementos: f.elementos ?? [], region: f.region ?? null,
      })),
      legibilidad: Number(anterior.legibilidad),
      estado: anterior.estado,
      motivo_ilegible: anterior.motivo_ilegible,
      datos_personales: anterior.datos_personales,
    };
    await escribirPagina(tx, extraccion.id, archivo, pagina, new Map(filas.map((f) => [f.orden as number, f])));
    return true;
  });
}

export interface Legibilidad {
  apto: boolean;
  legibilidad_global: number;
  paginas_ilegibles: number[];
  bloques_utilizables: BloqueParaIA[];
  indicaciones_docente: Indicaciones;
}

/** Decide si lo leído alcanza para seguir y devuelve lo que se puede usar. */
export async function evaluarLegibilidad(ctx: Contexto, materialId: string): Promise<Legibilidad> {
  const material = await materialDe(ctx.bd, materialId);
  const extraccion = await extraccionEnProceso(ctx.bd, materialId);
  const paginas = await ctx.bd.query('select numero, estado, legibilidad from winay_scan.extraccion_paginas where extraccion_id = $1 order by numero', [extraccion.id]);
  const bloques = await ctx.bd.query(
    `select b.*, p.numero from winay_scan.extraccion_bloques b
     join winay_scan.extraccion_paginas p on p.extraccion_id = b.extraccion_id and p.archivo_id = b.archivo_id
     where b.extraccion_id = $1 order by p.numero, b.orden`,
    [extraccion.id],
  );
  const utilizables = bloques.filter((b) => b.legible || b.texto_docente !== null);
  const legibilidad = bloques.length ? utilizables.length / bloques.length : 0;
  const conContenido = utilizables.some((b) => b.tipo !== 'titulo');

  return {
    apto: legibilidad >= PROPORCION_MINIMA && conContenido,
    legibilidad_global: legibilidad,
    paginas_ilegibles: paginas.filter((p) => p.estado === 'ilegible' || Number(p.legibilidad) < CONFIANZA_MINIMA).map((p) => p.numero),
    bloques_utilizables: utilizables.map((b) => ({
      id: b.clave,
      tipo: b.tipo,
      texto: b.texto_docente ?? b.texto ?? '',
      latex: b.texto_docente !== null ? null : b.latex,
      descripcion_visual: b.descripcion_visual,
      corregido_por_docente: b.texto_docente !== null,
    })),
    indicaciones_docente: {
      titulo: material.titulo,
      materia: material.materia,
      grado: material.grado_etapa ? { etapa: material.grado_etapa, nivel: material.grado_nivel } : null,
      unidad: material.unidad,
    },
  };
}

const enumerar = (n: number[]) => (n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`);

export async function notificar(bd: Consultas, para: string, tipo: string, datos: Record<string, unknown>) {
  await bd.query('insert into winay_core.notificaciones (para, tipo, datos) values ($1, $2, $3)', [para, tipo, JSON.stringify(datos)]);
}

export async function marcarRequiereImagenClara(ctx: Contexto, materialId: string, paginas: number[]): Promise<void> {
  const numeros = [...new Set(paginas.filter((n) => Number.isInteger(n) && n >= 1))].sort((a, b) => a - b);
  const mensaje = numeros.length
    ? `No se pudo leer lo suficiente de ${numeros.length === 1 ? 'la página' : 'las páginas'} ${enumerar(numeros)}. Vuelve a fotografiar${numeros.length === 1 ? 'la' : 'las'} con buena luz, de frente y sin sombras.`
    : 'No se pudo leer lo suficiente del material. Vuelve a fotografiarlo con buena luz, de frente y sin sombras.';
  await ctx.bd.transaccion(async (tx) => {
    await materialDe(tx, materialId);
    await tx.query("update winay_scan.extracciones set estado = 'descartada' where material_id = $1 and estado = 'en_proceso'", [materialId]);
    await tx.query(
      "update winay_scan.materiales set estado = 'requiere_imagen_clara', mensaje_estado = $2, paginas_por_repetir = $3, actualizado_en = now() where id = $1",
      [materialId, mensaje, numeros],
    );
  });
}

export async function marcarError(ctx: Contexto, materialId: string, mensaje: string, detalle: string | null = null): Promise<void> {
  await ctx.bd.transaccion(async (tx) => {
    await tx.query("update winay_scan.extracciones set estado = 'descartada' where material_id = $1 and estado = 'en_proceso'", [materialId]);
    await tx.query("update winay_scan.materiales set estado = 'error_analisis', mensaje_estado = $2, actualizado_en = now() where id = $1 and estado = 'analizando'", [materialId, mensaje]);
    await registrarTrabajo(tx, materialId, 'tramo_a', null, 'error', detalle ?? mensaje);
  });
}

// ------------------------------------------------------------------ armar el contenido

export interface ContenidoDeTrabajo {
  idioma: string;
  clasificacion: Clasificacion;
  unidades: Unidad[];
  conceptos: Concepto[];
  ejercicios: Ejercicio[];
  objetivos_aprendizaje: Objetivo[];
  incidencias: Incidencia[];
}

const paginaDe = (clave: string) => Number(/^p(\d+)-/.exec(clave)?.[1] ?? 0) || null;

/**
 * Convierte la respuesta de la IA en el contenido que revisará el docente. Aquí se hace cumplir que
 * todo salga de bloques reales: lo que cita bloques inexistentes o ilegibles se descarta y se avisa.
 */
export function armarContenido(estructura: EstructuraIA, legibilidad: Legibilidad, paginas: Fila[]): ContenidoDeTrabajo {
  const validos = new Set(legibilidad.bloques_utilizables.map((b) => b.id));
  const fuentes = (valor: unknown) => [...new Set(lista(valor).filter((id): id is string => typeof id === 'string' && validos.has(id)))];
  const incidencias: Incidencia[] = [];
  const indicado = legibilidad.indicaciones_docente;
  const c = estructura?.clasificacion ?? ({} as EstructuraIA['clasificacion']);

  // Lo que el docente indicó al subir manda sobre lo que deduzca la IA.
  const materia: Materia = indicado.materia ?? (MATERIAS.includes(c.materia) ? c.materia : 'otra');
  let grado: Grado;
  if (indicado.grado) grado = indicado.grado;
  else {
    const etapa = ETAPAS.includes(c.grado_etapa) ? c.grado_etapa : 'EGB';
    const nivel = Number.isInteger(c.grado_nivel) ? Math.min(Math.max(c.grado_nivel, 1), NIVELES_POR_ETAPA[etapa]) : 1;
    grado = { etapa, nivel };
  }
  const clasificacion: Clasificacion = {
    materia: { valor: materia, confianza: indicado.materia ? 1 : entre01(c.materia_confianza) },
    grado: { valor: grado, confianza: indicado.grado ? 1 : entre01(c.grado_confianza) },
    unidad_sugerida: indicado.unidad ?? (recortar(c.unidad_sugerida, 120) || null),
  };

  // Conceptos: la IA usa sus propias claves; aquí se renumeran y se guardan las equivalencias.
  const idDeClave = new Map<string, string>();
  const conceptos: Concepto[] = [];
  for (const crudo of lista(estructura?.conceptos) as EstructuraIA['conceptos']) {
    const nombre = recortar(crudo?.nombre, 120);
    const bloques = fuentes(crudo?.bloques_fuente);
    if (!nombre) continue;
    if (!bloques.length) {
      incidencias.push({ tipo: 'otro', pagina: null, bloque_id: null, mensaje: `Se descartó el concepto «${nombre}» porque no se apoya en ningún bloque legible del material.`.slice(0, 300) });
      continue;
    }
    const id = `c${conceptos.length + 1}`;
    if (typeof crudo.clave === 'string') idDeClave.set(crudo.clave, id);
    conceptos.push({ id, nombre, definicion: recortar(crudo.definicion, 600) || null, prerrequisitos: lista(crudo.prerrequisitos) as string[], bloques_fuente: bloques });
  }
  const aIds = (claves: unknown) => [...new Set(lista(claves).map((k) => idDeClave.get(k as string)).filter((id): id is string => !!id))];
  for (const concepto of conceptos) concepto.prerrequisitos = aIds(concepto.prerrequisitos).filter((id) => id !== concepto.id);

  const unidades: Unidad[] = [];
  let numeroTema = 0;
  for (const u of lista(estructura?.unidades) as EstructuraIA['unidades']) {
    const temas = (lista(u?.temas) as EstructuraIA['unidades'][number]['temas'])
      .map((t) => ({ titulo: recortar(t?.titulo, 160), subtemas: lista(t?.subtemas).map((s) => recortar(s, 160)).filter(Boolean), bloques_fuente: fuentes(t?.bloques_fuente) }))
      .filter((t) => t.titulo && t.bloques_fuente.length)
      .map((t) => ({ id: `t${++numeroTema}`, ...t }));
    if (temas.length) unidades.push({ id: `u${unidades.length + 1}`, titulo: recortar(u?.titulo, 160) || 'Unidad', temas });
  }

  const ejercicios: Ejercicio[] = [];
  for (const e of lista(estructura?.ejercicios) as EstructuraIA['ejercicios']) {
    const enunciado = recortar(e?.enunciado, 2000);
    const bloques = fuentes(e?.bloques_fuente);
    if (!enunciado || !bloques.length) continue;
    const valor = recortar(e.solucion_valor, 400);
    ejercicios.push({
      id: `ej${ejercicios.length + 1}`,
      enunciado,
      tipo: ['ejercicio', 'ejemplo_resuelto', 'problema', 'pregunta_abierta'].includes(e.tipo) ? e.tipo : 'ejercicio',
      concepto_ids: aIds(e.conceptos),
      // Una solución que no estaba escrita en el material nunca se da por verificada aquí.
      solucion: valor ? { valor, pasos: lista(e.solucion_pasos).map((p) => recortar(p, 300)).filter(Boolean), origen: e.solucion_en_material ? 'material' : 'calculada', verificada: false } : null,
      bloques_fuente: bloques,
    });
  }

  const objetivos: Objetivo[] = [];
  for (const o of lista(estructura?.objetivos) as EstructuraIA['objetivos']) {
    const descripcion = recortar(o?.descripcion, 300);
    const ids = aIds(o?.conceptos);
    if (!descripcion || !ids.length) continue;
    objetivos.push({
      id: `obj${objetivos.length + 1}`,
      descripcion,
      nivel_bloom: BLOOM.includes(o.nivel_bloom as NivelBloom) ? (o.nivel_bloom as NivelBloom) : null,
      origen: o.origen === 'explicito' ? 'explicito' : 'inferido',
      concepto_ids: ids,
    });
  }

  // Avisos automáticos: lo que no se pudo leer y lo que parece contener datos personales.
  for (const p of paginas) {
    if (p.estado === 'ilegible') incidencias.push({ tipo: 'pagina_ilegible', pagina: p.numero, bloque_id: null, mensaje: `No se pudo leer la página ${p.numero}. Puedes volver a fotografiarla.` });
    if (p.datos_personales) incidencias.push({ tipo: 'datos_personales', pagina: p.numero, bloque_id: null, mensaje: `La página ${p.numero} parece mostrar datos personales de estudiantes. No se usarán en los juegos; si puedes, recórtalos.` });
  }
  const TIPOS_IA = ['formula_dudosa', 'diagrama_incompleto', 'contenido_contradictorio', 'datos_personales', 'otro'];
  for (const i of lista(estructura?.incidencias) as EstructuraIA['incidencias']) {
    const mensaje = recortar(i?.mensaje, 300);
    if (!mensaje) continue;
    const bloque = typeof i.bloque_id === 'string' && /^p\d{1,3}-b\d{1,3}$/.test(i.bloque_id) ? i.bloque_id : null;
    incidencias.push({ tipo: (TIPOS_IA.includes(i.tipo) ? i.tipo : 'otro') as Incidencia['tipo'], pagina: bloque ? paginaDe(bloque) : null, bloque_id: bloque, mensaje });
  }

  const idioma = /^[a-z]{2}(-[A-Z]{2})?$/.test(estructura?.idioma ?? '') ? estructura.idioma : 'es';
  return { idioma, clasificacion, unidades, conceptos, ejercicios, objetivos_aprendizaje: objetivos, incidencias };
}

/** Catálogo que se le entrega a la IA: todas las plantillas, indicando cuáles ya están programadas. */
export async function catalogoParaIA(ctx: Contexto): Promise<(PlantillaCatalogo & { disponible: boolean })[]> {
  const activas = new Set((await ctx.bd.query('select clave from winay_scan.plantillas where activa')).map((f) => f.clave));
  return ctx.catalogo.plantillas.map((p) => ({ ...p, disponible: activas.has(p.clave) }));
}

export function armarPropuesta(ctx: Contexto, propuesta: PropuestaIA, activas: Set<string>): PropuestaJuego[] {
  const vistas = new Set<string>();
  const salida: PropuestaJuego[] = [];
  for (const p of lista(propuesta?.propuestas) as PropuestaIA['propuestas']) {
    const plantilla = ctx.catalogo.plantillas.find((x) => x.clave === p?.plantilla);
    if (!plantilla || vistas.has(plantilla.clave)) continue; // solo plantillas del catálogo
    vistas.add(plantilla.clave);
    salida.push({ plantilla: plantilla.clave, nombre: plantilla.nombre, motivo: recortar(p.motivo, 400) || plantilla.como_ensena, disponible: activas.has(plantilla.clave) });
    if (salida.length === 3) break;
  }
  return salida;
}

/** Cierra el tramo A: guarda contenido y propuesta y deja el material esperando al docente. */
export async function guardarContenidoYPropuesta(ctx: Contexto, materialId: string, estructura: EstructuraIA, propuesta: PropuestaIA): Promise<void> {
  const legibilidad = await evaluarLegibilidad(ctx, materialId);
  if (!legibilidad.apto) throw estadoNoPermite('El material no tiene suficiente contenido legible.');
  await ctx.bd.transaccion(async (tx) => {
    await materialDe(tx, materialId);
    const extraccion = await extraccionEnProceso(tx, materialId);
    const paginas = await tx.query('select numero, estado, legibilidad, datos_personales from winay_scan.extraccion_paginas where extraccion_id = $1 order by numero', [extraccion.id]);
    const activas = await tx.query('select clave from winay_scan.plantillas where activa');

    const contenido = armarContenido(estructura, legibilidad, paginas);
    await tx.query(
      "update winay_scan.extracciones set estado = 'por_confirmar', borrador = $2, propuesta = $3, legibilidad_global = $4 where id = $1",
      [extraccion.id, JSON.stringify(contenido), JSON.stringify(armarPropuesta(ctx, propuesta, new Set(activas.map((f) => f.clave)))), legibilidad.legibilidad_global],
    );
    await tx.query(
      "update winay_scan.materiales set estado = 'contenido_por_confirmar', mensaje_estado = null, paginas_por_repetir = $2, actualizado_en = now() where id = $1",
      [materialId, legibilidad.paginas_ilegibles],
    );
  });
}

// ------------------------------------------------------------------ orquestador local

/** Encadena el tramo A dentro de este servidor. Equivale a lo que hace WF15 en n8n. */
export async function ejecutarTramoA(ctx: Contexto, materialId: string): Promise<void> {
  const analizador = ctx.analizador;
  if (!analizador) throw new ErrorApi(409, 'ia_sin_configurar', 'La IA no está configurada en el servidor.');
  try {
    const paginas = await listarPaginas(ctx, materialId);
    const avance = { paginas_leidas: 0, paginas_total: paginas.length };
    ctx.progreso.set(materialId, avance);

    for (const { archivo_id, pagina } of paginas) {
      if (!(await reutilizarLectura(ctx, materialId, archivo_id))) {
        const [archivo] = await ctx.bd.query('select clave_procesada from winay_scan.material_archivos where id = $1', [archivo_id]);
        const imagen = await ctx.almacen.leer(archivo!.clave_procesada);
        const { resultado, uso } = await analizador.leerPagina(imagen, pagina);
        await guardarPaginaLeida(ctx, materialId, archivo_id, resultado, uso);
      }
      avance.paginas_leidas += 1;
    }

    const legibilidad = await evaluarLegibilidad(ctx, materialId);
    const [material] = await ctx.bd.query('select docente_id from winay_scan.materiales where id = $1', [materialId]);
    if (!legibilidad.apto) {
      await marcarRequiereImagenClara(ctx, materialId, legibilidad.paginas_ilegibles);
      await notificar(ctx.bd, material!.docente_id, 'scan.requiere_imagen_clara', { material_id: materialId, paginas: legibilidad.paginas_ilegibles });
      return;
    }
    const estructura = await analizador.estructurar(legibilidad.bloques_utilizables, legibilidad.indicaciones_docente);
    await registrarTrabajo(ctx.bd, materialId, 'estructuracion', estructura.uso, 'ok');
    const propuesta = await analizador.proponer(estructura.resultado, await catalogoParaIA(ctx));
    await registrarTrabajo(ctx.bd, materialId, 'propuesta', propuesta.uso, 'ok');
    await guardarContenidoYPropuesta(ctx, materialId, estructura.resultado, propuesta.resultado);
    await notificar(ctx.bd, material!.docente_id, 'scan.contenido_por_confirmar', { material_id: materialId });
  } catch (error) {
    const mensaje = error instanceof ErrorIA ? error.paraElDocente : 'El análisis no pudo terminar. Inténtalo de nuevo.';
    const causa = error instanceof Error ? `${error.message}${error.cause instanceof Error ? ` (${error.cause.message})` : ''}` : String(error);
    await marcarError(ctx, materialId, mensaje, causa);
  } finally {
    ctx.progreso.delete(materialId);
  }
}

/** Arranca el análisis: lo entrega a n8n si está configurado; si no, lo hace este servidor en segundo plano. */
export async function lanzarAnalisis(ctx: Contexto, materialId: string, docenteId: string): Promise<void> {
  // WF15 dirige la lectura solo con Claude; con otro proveedor o en demostración, n8n solo reparte avisos (WF16).
  if (ctx.config.n8nUrl && ctx.config.ia === 'claude') {
    await iniciarAnalisis(ctx, materialId);
    const respuesta = await fetch(`${ctx.config.n8nUrl}/webhook/winay/scan/material-subido`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(ctx.config.tokenN8n ? { 'x-winay-token': ctx.config.tokenN8n } : {}) },
      body: JSON.stringify({ material_id: materialId, docente_id: docenteId }),
    }).catch(() => null);
    if (!respuesta?.ok) {
      const mensaje = 'No se pudo iniciar el análisis. Inténtalo de nuevo en unos minutos.';
      await marcarError(ctx, materialId, mensaje, `n8n respondió ${respuesta?.status ?? 'sin conexión'}`);
      throw new ErrorApi(502, 'automatizacion_no_disponible', mensaje);
    }
    return;
  }
  if (!ctx.analizador) throw new ErrorApi(409, 'ia_sin_configurar', 'La IA no está configurada en el servidor. Pide a quien lo administra que añada la clave.');
  await iniciarAnalisis(ctx, materialId);
  if (ctx.lanzador) {
    try {
      await ctx.lanzador({ tipo: 'analisis', id: materialId });
    } catch (error) {
      await marcarError(ctx, materialId, 'No se pudo iniciar el análisis. Inténtalo de nuevo en unos minutos.', `lanzador: ${String(error)}`.slice(0, 300));
    }
    return;
  }
  const tarea = ejecutarTramoA(ctx, materialId).finally(() => ctx.tareas.delete(tarea));
  ctx.tareas.add(tarea);
}
