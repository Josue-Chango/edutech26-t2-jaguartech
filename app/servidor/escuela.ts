import { randomUUID } from 'node:crypto';
import { ETAPAS, MATERIAS, NIVELES_POR_ETAPA, type Grado, type Materia } from '../compartido/api.ts';
import {
  LIMITES_ENTREGA,
  type AulaDetalle, type Entrega, type EstadoTareaEstudiante, type EstudianteResumen, type NotaSeguimiento, type PerfilDocente, type PinNuevo,
  type Seguimiento, type Tarea, type TareaDetalle, type TareaEstudiante,
} from '../compartido/api-escuela.ts';
import { nivelDe } from '../compartido/api-estudiante.ts';
import type { Consultas, Fila } from './bd.ts';
import type { Contexto } from './contexto.ts';
import { codigoDeAula, huellaDeClave, pinAleatorio } from './cuentas.ts';
import { ErrorApi, datosInvalidos, estadoNoPermite, noEncontrado } from './errores.ts';
import { saldo } from './estudiante.ts';
import { huella, prepararOriginal, reducir } from './imagenes.ts';

// Vida escolar: perfil del docente, cursos, tareas con entregas y seguimiento de cada estudiante.

const texto = (valor: unknown, max: number) => (typeof valor === 'string' ? valor.trim().slice(0, max) : '');
const iso = (fecha: Date | null) => (fecha ? fecha.toISOString() : null);

function gradoValido(valor: unknown): Grado {
  const g = valor as Grado;
  if (!g || !ETAPAS.includes(g.etapa) || !Number.isInteger(g.nivel) || g.nivel < 1 || g.nivel > NIVELES_POR_ETAPA[g.etapa]) throw datosInvalidos('El grado no es válido.');
  return { etapa: g.etapa, nivel: g.nivel };
}

// ------------------------------------------------------------------ perfil del docente

export async function perfil(ctx: Contexto, docenteId: string): Promise<PerfilDocente> {
  const [f] = await ctx.bd.query(
    `select u.id, u.nombre, c.correo, p.institucion, p.cargo, p.materias, p.presentacion, p.foto_huella,
       (select count(*)::int from winay_core.aulas a where a.docente_id = u.id) as aulas,
       (select count(distinct ae.estudiante_id)::int from winay_core.aulas a join winay_core.aula_estudiantes ae on ae.aula_id = a.id where a.docente_id = u.id) as estudiantes,
       (select count(*)::int from winay_scan.materiales m where m.docente_id = u.id and m.estado <> 'archivado') as materiales,
       (select count(*)::int from winay_scan.juegos j where j.docente_id = u.id and j.estado = 'publicado') as publicados
     from winay_core.usuarios u
     left join winay_core.cuentas c on c.usuario_id = u.id
     left join winay_core.perfiles_docente p on p.docente_id = u.id
     where u.id = $1 and u.rol = 'docente'`,
    [docenteId],
  );
  if (!f) throw noEncontrado('El perfil');
  return {
    id: f.id, nombre: f.nombre, correo: f.correo ?? '', institucion: f.institucion ?? null, cargo: f.cargo ?? null,
    materias: (f.materias ?? []).filter((m: string) => (MATERIAS as readonly string[]).includes(m)),
    presentacion: f.presentacion ?? null,
    foto_url: f.foto_huella ? `/api/scan/perfil/foto?v=${String(f.foto_huella).slice(0, 12)}` : null,
    aulas: f.aulas, estudiantes: f.estudiantes, materiales: f.materiales, juegos_publicados: f.publicados,
  };
}

export async function guardarPerfil(ctx: Contexto, docenteId: string, cuerpo: unknown): Promise<PerfilDocente> {
  const c = (cuerpo ?? {}) as Record<string, unknown>;
  if (c.nombre !== undefined) {
    const nombre = texto(c.nombre, 80);
    if (!nombre) throw datosInvalidos('Escribe tu nombre.');
    await ctx.bd.query('update winay_core.usuarios set nombre = $2 where id = $1', [docenteId, nombre]);
  }
  if (c.materias !== undefined && (!Array.isArray(c.materias) || c.materias.some((m) => !(MATERIAS as readonly string[]).includes(m as string)))) {
    throw datosInvalidos('Alguna de las materias no es válida.');
  }
  await ctx.bd.query('insert into winay_core.perfiles_docente (docente_id) values ($1) on conflict do nothing', [docenteId]);
  const campos: [string, unknown][] = [];
  if (c.institucion !== undefined) campos.push(['institucion', texto(c.institucion, 120) || null]);
  if (c.cargo !== undefined) campos.push(['cargo', texto(c.cargo, 80) || null]);
  if (c.presentacion !== undefined) campos.push(['presentacion', texto(c.presentacion, 600) || null]);
  if (c.materias !== undefined) campos.push(['materias', [...new Set(c.materias as string[])]]);
  if (campos.length) {
    await ctx.bd.query(
      `update winay_core.perfiles_docente set ${campos.map(([k], i) => `${k} = $${i + 2}`).join(', ')}, actualizado_en = now() where docente_id = $1`,
      [docenteId, ...campos.map(([, v]) => v)],
    );
  }
  return perfil(ctx, docenteId);
}

export async function guardarFoto(ctx: Contexto, docenteId: string, subida: Buffer | undefined): Promise<PerfilDocente> {
  await ctx.bd.query('insert into winay_core.perfiles_docente (docente_id) values ($1) on conflict do nothing', [docenteId]);
  const clave = `perfiles/${docenteId}/foto.jpg`;
  if (subida) {
    const { imagen } = await prepararOriginal(subida); // comprueba que es JPG o PNG y quita metadatos
    const cuadrada = await reducir(imagen, 512);
    await ctx.almacen.guardar(clave, cuadrada);
    await ctx.bd.query('update winay_core.perfiles_docente set foto_clave = $2, foto_huella = $3 where docente_id = $1', [docenteId, clave, huella(cuadrada)]);
  } else {
    await ctx.almacen.borrar(clave);
    await ctx.bd.query('update winay_core.perfiles_docente set foto_clave = null, foto_huella = null where docente_id = $1', [docenteId]);
  }
  return perfil(ctx, docenteId);
}

export async function leerFoto(ctx: Contexto, docenteId: string): Promise<Buffer> {
  const [f] = await ctx.bd.query('select foto_clave from winay_core.perfiles_docente where docente_id = $1', [docenteId]);
  if (!f?.foto_clave) throw noEncontrado('La foto');
  return ctx.almacen.leer(f.foto_clave);
}

// ------------------------------------------------------------------ cursos

async function aulaDe(bd: Consultas, docenteId: string, aulaId: string): Promise<Fila> {
  const [a] = await bd.query('select * from winay_core.aulas where id = $1 and docente_id = $2', [aulaId, docenteId]);
  if (!a) throw noEncontrado('El curso');
  return a;
}

async function aDetalleAula(bd: Consultas, a: Fila): Promise<AulaDetalle> {
  const estudiantes = await bd.query(
    `select u.id, u.nombre, exists (select 1 from winay_core.cuentas c where c.usuario_id = u.id) as tiene_pin
     from winay_core.aula_estudiantes ae join winay_core.usuarios u on u.id = ae.estudiante_id where ae.aula_id = $1 order by u.nombre`,
    [a.id],
  );
  return {
    id: a.id, nombre: a.nombre, grado: { etapa: a.grado_etapa, nivel: a.grado_nivel }, codigo: a.codigo,
    estudiantes: estudiantes.map((e) => ({ id: e.id, nombre: e.nombre, tiene_pin: e.tiene_pin })),
  };
}

export async function cursos(ctx: Contexto, docenteId: string): Promise<AulaDetalle[]> {
  const filas = await ctx.bd.query('select * from winay_core.aulas where docente_id = $1 order by nombre', [docenteId]);
  return Promise.all(filas.map((a) => aDetalleAula(ctx.bd, a)));
}

export async function crearCurso(ctx: Contexto, docenteId: string, cuerpo: unknown): Promise<AulaDetalle> {
  const c = (cuerpo ?? {}) as { nombre?: unknown; grado?: unknown };
  const nombre = texto(c.nombre, 60);
  if (!nombre) throw datosInvalidos('Escribe un nombre para el curso.');
  const grado = gradoValido(c.grado);
  // El código es aleatorio; si coincidiera con otro, se prueba de nuevo.
  for (let intento = 0; intento < 5; intento++) {
    const [a] = await ctx.bd.query(
      'insert into winay_core.aulas (docente_id, nombre, grado_etapa, grado_nivel, codigo) values ($1, $2, $3, $4, $5) on conflict (codigo) do nothing returning *',
      [docenteId, nombre, grado.etapa, grado.nivel, codigoDeAula()],
    );
    if (a) return aDetalleAula(ctx.bd, a);
  }
  throw new Error('No se pudo generar un código de curso único');
}

export async function cambiarCurso(ctx: Contexto, docenteId: string, aulaId: string, cuerpo: unknown): Promise<AulaDetalle> {
  const a = await aulaDe(ctx.bd, docenteId, aulaId);
  const c = (cuerpo ?? {}) as { nombre?: unknown; grado?: unknown };
  const nombre = c.nombre === undefined ? a.nombre : texto(c.nombre, 60);
  if (!nombre) throw datosInvalidos('Escribe un nombre para el curso.');
  const grado = c.grado === undefined ? { etapa: a.grado_etapa, nivel: a.grado_nivel } : gradoValido(c.grado);
  const [nueva] = await ctx.bd.query('update winay_core.aulas set nombre = $2, grado_etapa = $3, grado_nivel = $4 where id = $1 returning *', [aulaId, nombre, grado.etapa, grado.nivel]);
  return aDetalleAula(ctx.bd, nueva!);
}

async function ponerPin(bd: Consultas, estudianteId: string): Promise<string> {
  const pin = pinAleatorio();
  await bd.query(
    `insert into winay_core.cuentas (usuario_id, clave_hash) values ($1, $2)
     on conflict (usuario_id) do update set clave_hash = excluded.clave_hash, actualizada_en = now()`,
    [estudianteId, await huellaDeClave(pin)],
  );
  // Un PIN nuevo cierra las sesiones abiertas con el anterior.
  await bd.query('delete from winay_core.sesiones where usuario_id = $1', [estudianteId]);
  return pin;
}

export async function agregarEstudiante(ctx: Contexto, docenteId: string, aulaId: string, cuerpo: unknown): Promise<PinNuevo> {
  await aulaDe(ctx.bd, docenteId, aulaId);
  const nombre = texto((cuerpo as { nombre?: unknown } | null)?.nombre, 80);
  if (!nombre) throw datosInvalidos('Escribe el nombre del estudiante.');
  return ctx.bd.transaccion(async (tx) => {
    const [{ n }] = (await tx.query('select count(*)::int as n from winay_core.aula_estudiantes where aula_id = $1', [aulaId])) as [Fila];
    if (n >= 60) throw estadoNoPermite('Un curso admite hasta 60 estudiantes.');
    const [u] = await tx.query("insert into winay_core.usuarios (rol, nombre) values ('estudiante', $1) returning id, nombre", [nombre]);
    await tx.query('insert into winay_core.aula_estudiantes (aula_id, estudiante_id) values ($1, $2)', [aulaId, u!.id]);
    return { estudiante: { id: u!.id, nombre: u!.nombre, tiene_pin: true }, pin: await ponerPin(tx, u!.id) };
  });
}

/** Comprueba que el estudiante está en un curso de este docente. */
async function estudianteDelDocente(bd: Consultas, docenteId: string, estudianteId: string): Promise<Fila> {
  const [e] = await bd.query(
    `select u.id, u.nombre, a.id as aula_id, a.nombre as aula from winay_core.usuarios u
     join winay_core.aula_estudiantes ae on ae.estudiante_id = u.id join winay_core.aulas a on a.id = ae.aula_id
     where u.id = $1 and a.docente_id = $2 limit 1`,
    [estudianteId, docenteId],
  );
  if (!e) throw noEncontrado('El estudiante');
  return e;
}

export async function renovarPin(ctx: Contexto, docenteId: string, estudianteId: string): Promise<PinNuevo> {
  const e = await estudianteDelDocente(ctx.bd, docenteId, estudianteId);
  return { estudiante: { id: e.id, nombre: e.nombre, tiene_pin: true }, pin: await ponerPin(ctx.bd, estudianteId) };
}

export async function sacarEstudiante(ctx: Contexto, docenteId: string, aulaId: string, estudianteId: string): Promise<void> {
  await aulaDe(ctx.bd, docenteId, aulaId);
  const quitado = await ctx.bd.query('delete from winay_core.aula_estudiantes where aula_id = $1 and estudiante_id = $2 returning estudiante_id', [aulaId, estudianteId]);
  if (!quitado.length) throw noEncontrado('El estudiante');
  await ctx.bd.query('delete from winay_core.sesiones where usuario_id = $1', [estudianteId]);
}

// ------------------------------------------------------------------ tareas

function datosDeTarea(cuerpo: unknown, parcial: boolean) {
  const c = (cuerpo ?? {}) as Record<string, unknown>;
  const d: Record<string, unknown> = {};
  if (c.titulo !== undefined || !parcial) {
    d.titulo = texto(c.titulo, 120);
    if (!d.titulo) throw datosInvalidos('Escribe un título para la tarea.');
  }
  if (c.instrucciones !== undefined || !parcial) d.instrucciones = texto(c.instrucciones, 4000);
  if (c.materia !== undefined || !parcial) {
    if (!(MATERIAS as readonly string[]).includes(c.materia as string)) throw datosInvalidos('Elige la materia.');
    d.materia = c.materia as Materia;
  }
  if (c.entrega_hasta !== undefined || !parcial) {
    if (c.entrega_hasta == null || c.entrega_hasta === '') d.entrega_hasta = null;
    else {
      const fecha = new Date(String(c.entrega_hasta));
      if (Number.isNaN(fecha.getTime())) throw datosInvalidos('La fecha de entrega no es válida.');
      d.entrega_hasta = fecha;
    }
  }
  return d;
}

const CONSULTA_TAREA = `
  select t.*, a.nombre as aula,
    (select count(*)::int from winay_core.aula_estudiantes ae where ae.aula_id = t.aula_id) as estudiantes,
    (select count(*)::int from winay_scan.tarea_entregas e where e.tarea_id = t.id) as entregadas,
    (select count(*)::int from winay_scan.tarea_entregas e where e.tarea_id = t.id and e.estado = 'entregada') as por_revisar
  from winay_scan.tareas t join winay_core.aulas a on a.id = t.aula_id`;

const aTarea = (f: Fila): Tarea => ({
  id: f.id, aula: { id: f.aula_id, nombre: f.aula }, titulo: f.titulo, instrucciones: f.instrucciones, materia: f.materia,
  entrega_hasta: iso(f.entrega_hasta), creada_en: iso(f.creada_en)!, estudiantes: f.estudiantes, entregadas: f.entregadas, por_revisar: f.por_revisar,
});

async function aEntrega(bd: Consultas, f: Fila, urlArchivo: (id: string) => string): Promise<Entrega> {
  const archivos = await bd.query('select id, huella from winay_scan.entrega_archivos where entrega_id = $1 order by orden', [f.id]);
  return {
    id: f.id, estudiante: { id: f.estudiante_id, nombre: f.nombre }, estado: f.estado, texto: f.texto,
    archivos: archivos.map((a) => ({ id: a.id, url: `${urlArchivo(a.id)}?v=${String(a.huella).slice(0, 12)}` })),
    entregada_en: iso(f.entregada_en)!, a_tiempo: f.a_tiempo, comentario_docente: f.comentario_docente, nota: f.nota === null ? null : Number(f.nota),
  };
}

async function tareaDelDocente(bd: Consultas, docenteId: string, id: string): Promise<Fila> {
  const [f] = await bd.query(`${CONSULTA_TAREA} where t.id = $1 and t.docente_id = $2 and not t.archivada`, [id, docenteId]);
  if (!f) throw noEncontrado('La tarea');
  return f;
}

export async function tareas(ctx: Contexto, docenteId: string, aulaId: string | null): Promise<Tarea[]> {
  const filas = await ctx.bd.query(
    `${CONSULTA_TAREA} where t.docente_id = $1 and not t.archivada and ($2::uuid is null or t.aula_id = $2) order by t.creada_en desc`,
    [docenteId, aulaId],
  );
  return filas.map(aTarea);
}

export async function tareaDetalle(ctx: Contexto, docenteId: string, id: string): Promise<TareaDetalle> {
  const f = await tareaDelDocente(ctx.bd, docenteId, id);
  const entregas = await ctx.bd.query(
    'select e.*, u.nombre from winay_scan.tarea_entregas e join winay_core.usuarios u on u.id = e.estudiante_id where e.tarea_id = $1 order by (e.estado <> \'entregada\'), e.entregada_en',
    [id],
  );
  const pendientes = await ctx.bd.query(
    `select u.id, u.nombre from winay_core.aula_estudiantes ae join winay_core.usuarios u on u.id = ae.estudiante_id
     where ae.aula_id = $1 and not exists (select 1 from winay_scan.tarea_entregas e where e.tarea_id = $2 and e.estudiante_id = u.id) order by u.nombre`,
    [f.aula_id, id],
  );
  return {
    ...aTarea(f),
    entregas: await Promise.all(entregas.map((e) => aEntrega(ctx.bd, e, (a) => `/api/scan/entregas/archivos/${a}`))),
    pendientes: pendientes.map((p) => ({ id: p.id, nombre: p.nombre })),
  };
}

export async function crearTarea(ctx: Contexto, docenteId: string, cuerpo: unknown): Promise<TareaDetalle> {
  const aulaId = String((cuerpo as { aula_id?: unknown } | null)?.aula_id ?? '');
  const [aula] = await ctx.bd.query('select id from winay_core.aulas where id::text = $1 and docente_id = $2', [aulaId.toLowerCase(), docenteId]);
  if (!aula) throw datosInvalidos('Elige uno de tus cursos.');
  const d = datosDeTarea(cuerpo, false);
  const [f] = await ctx.bd.query(
    'insert into winay_scan.tareas (aula_id, docente_id, titulo, instrucciones, materia, entrega_hasta) values ($1, $2, $3, $4, $5, $6) returning id',
    [aula.id, docenteId, d.titulo, d.instrucciones, d.materia, d.entrega_hasta],
  );
  await ctx.bd.query(
    "insert into winay_core.notificaciones (para, tipo, datos) select estudiante_id, 'tarea.nueva', $2 from winay_core.aula_estudiantes where aula_id = $1",
    [aula.id, JSON.stringify({ tarea_id: f!.id })],
  );
  return tareaDetalle(ctx, docenteId, f!.id);
}

export async function cambiarTarea(ctx: Contexto, docenteId: string, id: string, cuerpo: unknown): Promise<TareaDetalle> {
  await tareaDelDocente(ctx.bd, docenteId, id);
  const cambios = Object.entries(datosDeTarea(cuerpo, true));
  if (cambios.length) {
    await ctx.bd.query(`update winay_scan.tareas set ${cambios.map(([k], i) => `${k} = $${i + 2}`).join(', ')} where id = $1`, [id, ...cambios.map(([, v]) => v)]);
  }
  return tareaDetalle(ctx, docenteId, id);
}

export async function archivarTarea(ctx: Contexto, docenteId: string, id: string): Promise<void> {
  await tareaDelDocente(ctx.bd, docenteId, id);
  await ctx.bd.query('update winay_scan.tareas set archivada = true where id = $1', [id]);
}

export async function revisarEntrega(ctx: Contexto, docenteId: string, entregaId: string, cuerpo: unknown): Promise<Entrega> {
  const c = (cuerpo ?? {}) as { estado?: unknown; comentario?: unknown; nota?: unknown };
  if (c.estado !== 'revisada' && c.estado !== 'devuelta') throw datosInvalidos('Indica si la das por revisada o la devuelves para corregir.');
  let nota: number | null = null;
  if (c.nota != null && c.nota !== '') {
    nota = Number(c.nota);
    if (!Number.isFinite(nota) || nota < 0 || nota > 10) throw datosInvalidos('La nota va de 0 a 10.');
    nota = Math.round(nota * 10) / 10;
  }
  const [f] = await ctx.bd.query(
    `update winay_scan.tarea_entregas e set estado = $3, comentario_docente = $4, nota = $5, revisada_en = now()
     from winay_scan.tareas t where e.id = $1 and t.id = e.tarea_id and t.docente_id = $2 and not t.archivada returning e.*`,
    [entregaId, docenteId, c.estado, texto(c.comentario, 2000) || null, c.estado === 'devuelta' ? null : nota],
  );
  if (!f) throw noEncontrado('La entrega');
  const [u] = await ctx.bd.query('select nombre from winay_core.usuarios where id = $1', [f.estudiante_id]);
  await ctx.bd.query("insert into winay_core.notificaciones (para, tipo, datos) values ($1, 'tarea.revisada', $2)", [f.estudiante_id, JSON.stringify({ tarea_id: f.tarea_id, estado: c.estado })]);
  return aEntrega(ctx.bd, { ...f, nombre: u!.nombre }, (a) => `/api/scan/entregas/archivos/${a}`);
}

export async function archivoParaDocente(ctx: Contexto, docenteId: string, archivoId: string): Promise<Buffer> {
  const [f] = await ctx.bd.query(
    `select a.clave from winay_scan.entrega_archivos a join winay_scan.tarea_entregas e on e.id = a.entrega_id
     join winay_scan.tareas t on t.id = e.tarea_id where a.id = $1 and t.docente_id = $2`,
    [archivoId, docenteId],
  );
  if (!f) throw noEncontrado('Esa imagen');
  return ctx.almacen.leer(f.clave);
}

// ---- lado del estudiante

function estadoParaEstudiante(f: Fila): EstadoTareaEstudiante {
  if (f.entrega_estado) return f.entrega_estado;
  return f.entrega_hasta && (f.entrega_hasta as Date).getTime() < Date.now() ? 'atrasada' : 'pendiente';
}

async function aTareaEstudiante(bd: Consultas, f: Fila, estudianteId: string): Promise<TareaEstudiante> {
  let mia: TareaEstudiante['mi_entrega'] = null;
  if (f.entrega_id) {
    const [e] = await bd.query('select e.*, $2::text as nombre from winay_scan.tarea_entregas e where e.id = $1', [f.entrega_id, '']);
    const { estudiante: _e, ...resto } = await aEntrega(bd, e!, (a) => `/api/aula/estudiantes/${estudianteId}/entregas/archivos/${a}`);
    mia = resto;
  }
  return {
    id: f.id, titulo: f.titulo, instrucciones: f.instrucciones, materia: f.materia, docente: f.docente,
    entrega_hasta: iso(f.entrega_hasta), estado: estadoParaEstudiante(f), mi_entrega: mia,
  };
}

const CONSULTA_TAREA_ESTUDIANTE = `
  select t.*, d.nombre as docente, e.id as entrega_id, e.estado as entrega_estado
  from winay_scan.tareas t
  join winay_core.aula_estudiantes ae on ae.aula_id = t.aula_id and ae.estudiante_id = $1
  join winay_core.usuarios d on d.id = t.docente_id
  left join winay_scan.tarea_entregas e on e.tarea_id = t.id and e.estudiante_id = $1
  where not t.archivada`;

export async function tareasDeEstudiante(ctx: Contexto, estudianteId: string): Promise<TareaEstudiante[]> {
  const filas = await ctx.bd.query(`${CONSULTA_TAREA_ESTUDIANTE} order by (e.id is not null), t.entrega_hasta nulls last, t.creada_en desc`, [estudianteId]);
  return Promise.all(filas.map((f) => aTareaEstudiante(ctx.bd, f, estudianteId)));
}

export async function entregar(ctx: Contexto, estudianteId: string, tareaId: string, escrito: unknown, subidos: Buffer[]): Promise<TareaEstudiante> {
  const contenido = texto(escrito, LIMITES_ENTREGA.max_texto) || null;
  if (!contenido && !subidos.length) throw datosInvalidos('Escribe algo o añade al menos una foto de tu tarea.');
  if (subidos.length > LIMITES_ENTREGA.max_archivos) throw datosInvalidos(`Puedes enviar hasta ${LIMITES_ENTREGA.max_archivos} fotos.`);
  const [tarea] = await ctx.bd.query(`${CONSULTA_TAREA_ESTUDIANTE} and t.id = $2`, [estudianteId, tareaId]);
  if (!tarea) throw noEncontrado('La tarea');
  if (tarea.entrega_estado === 'revisada') throw estadoNoPermite('Tu docente ya revisó esta tarea: no se puede cambiar.');

  // Las fotos se validan y limpian antes de guardar nada: si una falla, no se entrega a medias.
  const imagenes: Buffer[] = [];
  for (const s of subidos) imagenes.push((await prepararOriginal(s)).imagen);
  const aTiempo = !tarea.entrega_hasta || (tarea.entrega_hasta as Date).getTime() >= Date.now();

  const viejas = await ctx.bd.transaccion(async (tx) => {
    const [e] = await tx.query(
      `insert into winay_scan.tarea_entregas (tarea_id, estudiante_id, texto, a_tiempo) values ($1, $2, $3, $4)
       on conflict (tarea_id, estudiante_id) do update set texto = excluded.texto, a_tiempo = excluded.a_tiempo, estado = 'entregada',
         entregada_en = now(), comentario_docente = null, nota = null, revisada_en = null
       returning id`,
      [tareaId, estudianteId, contenido, aTiempo],
    );
    const anteriores = await tx.query('delete from winay_scan.entrega_archivos where entrega_id = $1 returning clave', [e!.id]);
    for (const [i, imagen] of imagenes.entries()) {
      const id = randomUUID();
      const clave = `tareas/${tareaId}/${e!.id}/${id}.jpg`;
      await ctx.almacen.guardar(clave, imagen);
      await tx.query('insert into winay_scan.entrega_archivos (id, entrega_id, orden, clave, huella) values ($1, $2, $3, $4, $5)', [id, e!.id, i + 1, clave, huella(imagen)]);
    }
    return anteriores.map((a) => a.clave as string);
  });
  for (const clave of viejas) await ctx.almacen.borrar(clave);

  const [f] = await ctx.bd.query(`${CONSULTA_TAREA_ESTUDIANTE} and t.id = $2`, [estudianteId, tareaId]);
  return aTareaEstudiante(ctx.bd, f!, estudianteId);
}

export async function archivoParaEstudiante(ctx: Contexto, estudianteId: string, archivoId: string): Promise<Buffer> {
  const [f] = await ctx.bd.query(
    'select a.clave from winay_scan.entrega_archivos a join winay_scan.tarea_entregas e on e.id = a.entrega_id where a.id = $1 and e.estudiante_id = $2',
    [archivoId, estudianteId],
  );
  if (!f) throw noEncontrado('Esa imagen');
  return ctx.almacen.leer(f.clave);
}

// ------------------------------------------------------------------ seguimiento

export interface Visor {
  id: string;
  rol: 'docente' | 'psicologo';
}

/** Estudiantes que puede ver cada quien: el docente, los de sus cursos; el psicólogo, todos. */
const ALCANCE = `
  from winay_core.usuarios u
  join winay_core.aula_estudiantes ae on ae.estudiante_id = u.id
  join winay_core.aulas a on a.id = ae.aula_id
  where u.rol = 'estudiante' and ($1::text = 'psicologo' or a.docente_id = $2)`;

async function resumenes(bd: Consultas, visor: Visor, soloId: string | null): Promise<EstudianteResumen[]> {
  const filas = await bd.query(
    `select distinct on (u.id) u.id, u.nombre, a.id as aula_id, a.nombre as aula,
       (select count(*)::int from winay_scan.partida_jugadores pj join winay_scan.partidas t on t.id = pj.partida_id where pj.estudiante_id = u.id and t.estado <> 'en_curso') as partidas,
       (select avg(pj.precision_pct)::float from winay_scan.partida_jugadores pj join winay_scan.partidas t on t.id = pj.partida_id where pj.estudiante_id = u.id and t.estado <> 'en_curso') as precision,
       (select count(*)::int from winay_scan.dominio_conceptos d where d.estudiante_id = u.id and d.estado = 'con_dificultad') as con_dificultad,
       (select count(*)::int from winay_scan.tareas t where t.aula_id = a.id and not t.archivada
          and not exists (select 1 from winay_scan.tarea_entregas e where e.tarea_id = t.id and e.estudiante_id = u.id and e.estado <> 'devuelta')) as tareas_pendientes,
       greatest(
         (select max(t.terminada_en) from winay_scan.partidas t join winay_scan.partida_jugadores pj on pj.partida_id = t.id where pj.estudiante_id = u.id),
         (select max(e.entregada_en) from winay_scan.tarea_entregas e where e.estudiante_id = u.id)) as ultima
     ${ALCANCE} and ($3::uuid is null or u.id = $3) order by u.id, a.nombre`,
    [visor.rol, visor.id, soloId],
  );
  const salida: EstudianteResumen[] = [];
  for (const f of filas) {
    const inactivo = !f.ultima || Date.now() - (f.ultima as Date).getTime() > 7 * 24 * 3600 * 1000;
    salida.push({
      id: f.id, nombre: f.nombre, aula: { id: f.aula_id, nombre: f.aula },
      nivel: nivelDe((await saldo(bd, f.id)).xp).numero,
      partidas: f.partidas, precision_media: f.precision === null ? null : Math.round(f.precision),
      conceptos_con_dificultad: f.con_dificultad, tareas_pendientes: f.tareas_pendientes, ultima_actividad: iso(f.ultima),
      alerta: f.con_dificultad > 0 ? 'refuerzo' : inactivo ? 'inactivo' : 'ninguna',
    });
  }
  return salida.sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
}

export const estudiantesDe = (ctx: Contexto, visor: Visor) => resumenes(ctx.bd, visor, null);

const aNota = (f: Fila, visor: Visor): NotaSeguimiento => ({
  id: f.id, autor: { nombre: f.autor, rol: f.autor_rol }, texto: f.texto,
  compartida_con_psicologo: f.compartida_con_psicologo, propia: f.autor_id === visor.id, creada_en: iso(f.creada_en)!,
});

export async function seguimiento(ctx: Contexto, visor: Visor, estudianteId: string): Promise<Seguimiento> {
  const bd = ctx.bd;
  const [resumen] = await resumenes(bd, visor, estudianteId);
  if (!resumen) throw noEncontrado('El estudiante');

  const dias = await bd.query(
    `select d::date as dia,
       (select count(*)::int from winay_scan.partidas t join winay_scan.partida_jugadores pj on pj.partida_id = t.id
          where pj.estudiante_id = $1 and t.estado <> 'en_curso' and t.terminada_en::date = d::date) as partidas,
       (select count(*)::int from winay_scan.intentos i where i.estudiante_id = $1 and i.creado_en::date = d::date) as intentos,
       (select count(*)::int from winay_scan.intentos i where i.estudiante_id = $1 and i.correcto and i.creado_en::date = d::date) as aciertos
     from generate_series(current_date - 13, current_date, interval '1 day') d order by d`,
    [estudianteId],
  );
  const conceptos = await bd.query(
    'select c.clave, c.nombre, d.dominio, d.estado from winay_scan.dominio_conceptos d join winay_scan.conceptos c on c.id = d.concepto_id where d.estudiante_id = $1 order by d.dominio',
    [estudianteId],
  );
  const confusiones = await bd.query(
    'select confusion, count(*)::int as veces from winay_scan.intentos where estudiante_id = $1 and confusion is not null group by confusion order by veces desc limit 6',
    [estudianteId],
  );
  const juegos = await bd.query(
    `select j.titulo, count(*)::int as partidas, max(pj.precision_pct) filter (where t.desafios is null)::float as mejor
     from winay_scan.partida_jugadores pj join winay_scan.partidas t on t.id = pj.partida_id
     join winay_scan.publicaciones p on p.id = t.publicacion_id join winay_scan.juegos j on j.id = p.juego_id
     where pj.estudiante_id = $1 and t.estado <> 'en_curso' group by j.id, j.titulo order by max(t.terminada_en) desc limit 12`,
    [estudianteId],
  );
  const tareasSuyas = await bd.query(
    `select t.titulo, t.entrega_hasta, e.estado as entrega_estado, e.nota from winay_scan.tareas t
     join winay_core.aula_estudiantes ae on ae.aula_id = t.aula_id and ae.estudiante_id = $1
     left join winay_scan.tarea_entregas e on e.tarea_id = t.id and e.estudiante_id = $1
     where not t.archivada order by t.creada_en desc limit 20`,
    [estudianteId],
  );
  // El docente ve solo las derivaciones que hizo él; el psicólogo, todos los avisos.
  const ayuda = await bd.query(
    `select id, origen, motivo, estado, creada_en from winay_scan.solicitudes_ayuda
     where estudiante_id = $1 and ($2::text = 'psicologo' or derivada_por = $3) order by creada_en desc limit 20`,
    [estudianteId, visor.rol, visor.id],
  );
  // Notas: cada quien ve las suyas; el psicólogo, además, las que el docente quiso compartir.
  const notas = await bd.query(
    `select n.*, u.nombre as autor from winay_scan.seguimiento_notas n join winay_core.usuarios u on u.id = n.autor_id
     where n.estudiante_id = $1 and (n.autor_id = $2 or ($3::text = 'psicologo' and n.autor_rol = 'docente' and n.compartida_con_psicologo))
     order by n.creada_en desc limit 50`,
    [estudianteId, visor.id, visor.rol],
  );

  return {
    estudiante: { id: resumen.id, nombre: resumen.nombre, aula: resumen.aula },
    nivel: nivelDe((await saldo(bd, estudianteId)).xp),
    resumen,
    actividad: dias.map((d) => ({ dia: (d.dia as Date).toISOString().slice(0, 10), partidas: d.partidas, aciertos: d.aciertos, intentos: d.intentos })),
    conceptos: conceptos.map((c) => ({ concepto_id: c.clave, nombre: c.nombre, dominio: Number(c.dominio), estado: c.estado })),
    confusiones: confusiones.map((c) => ({ confusion: c.confusion, veces: c.veces })),
    juegos: juegos.map((j) => ({ titulo: j.titulo, partidas: j.partidas, mejor_precision: j.mejor === null ? null : Math.round(j.mejor) })),
    tareas: tareasSuyas.map((t) => ({ titulo: t.titulo, estado: estadoParaEstudiante(t), nota: t.nota === null ? null : Number(t.nota), entrega_hasta: iso(t.entrega_hasta) })),
    ayuda: ayuda.map((s) => ({ id: s.id, origen: s.origen, motivo: s.motivo, estado: s.estado, creada_en: iso(s.creada_en)! })),
    notas: notas.map((n) => aNota(n, visor)),
  };
}

export async function anotar(ctx: Contexto, visor: Visor, estudianteId: string, cuerpo: unknown): Promise<NotaSeguimiento> {
  const [alcanza] = await resumenes(ctx.bd, visor, estudianteId);
  if (!alcanza) throw noEncontrado('El estudiante');
  const c = (cuerpo ?? {}) as { texto?: unknown; compartir_con_psicologo?: unknown };
  const contenido = texto(c.texto, 2000);
  if (!contenido) throw datosInvalidos('Escribe la nota.');
  const [f] = await ctx.bd.query(
    'insert into winay_scan.seguimiento_notas (estudiante_id, autor_id, autor_rol, texto, compartida_con_psicologo) values ($1, $2, $3, $4, $5) returning *',
    [estudianteId, visor.id, visor.rol, contenido, visor.rol === 'docente' && c.compartir_con_psicologo === true],
  );
  const [u] = await ctx.bd.query('select nombre from winay_core.usuarios where id = $1', [visor.id]);
  return aNota({ ...f!, autor: u!.nombre }, visor);
}

export async function borrarNota(ctx: Contexto, visor: Visor, notaId: string): Promise<void> {
  const borrada = await ctx.bd.query('delete from winay_scan.seguimiento_notas where id = $1 and autor_id = $2 returning id', [notaId, visor.id]);
  if (!borrada.length) throw noEncontrado('La nota');
}

void ErrorApi;
