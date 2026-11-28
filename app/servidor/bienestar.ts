import { avisarAutomatizacion } from './avisos.ts';
import {
  MOTIVOS_AYUDA,
  type AyudaEstudiante, type BandejaPsicologo, type Derivacion, type EstadoSolicitud, type Logro, type MotivoAyuda, type SolicitudParaPsicologo,
} from '../compartido/api-bienestar.ts';
import { nivelDe } from '../compartido/api-estudiante.ts';
import type { Consultas, Fila } from './bd.ts';
import type { Contexto } from './contexto.ts';
import { datosInvalidos, estadoNoPermite, noEncontrado } from './errores.ts';
import { saldo } from './estudiante.ts';

// Pedir ayuda al psicólogo del colegio y logros del estudiante.
//
// Reglas de privacidad que este archivo hace cumplir:
//   · El mensaje del estudiante y las notas del psicólogo solo salen por las rutas del psicólogo.
//   · El estudiante ve de sus solicitudes el motivo y el estado, nada más.
//   · El docente ve solo las derivaciones que hizo él, y de ellas solo el estado.

export const PSICOLOGO_DEMO = '00000000-0000-4000-8000-0000000000d1';
const ESTADOS: EstadoSolicitud[] = ['nueva', 'vista', 'en_seguimiento', 'cerrada'];

function validarMotivo(valor: unknown): MotivoAyuda {
  if (!MOTIVOS_AYUDA.includes(valor as MotivoAyuda)) throw datosInvalidos('Elige de qué quieres hablar.');
  return valor as MotivoAyuda;
}

function validarMensaje(valor: unknown): string | null {
  if (valor == null || valor === '') return null;
  if (typeof valor !== 'string') throw datosInvalidos('El mensaje no es válido.');
  if (valor.length > 1000) throw datosInvalidos('El mensaje es demasiado largo (máximo 1000 caracteres).');
  return valor.trim() || null;
}

async function psicologo(bd: Consultas): Promise<Fila | null> {
  const [p] = await bd.query("select id, nombre from winay_core.usuarios where rol = 'psicologo' order by creado_en limit 1");
  return p ?? null;
}

// ------------------------------------------------------------------ estudiante

export async function ayudaDe(ctx: Contexto, estudianteId: string): Promise<AyudaEstudiante> {
  const [e] = await ctx.bd.query("select 1 from winay_core.usuarios where id = $1 and rol = 'estudiante'", [estudianteId]);
  if (!e) throw noEncontrado('El estudiante');
  const p = await psicologo(ctx.bd);
  // Solo las que pidió él o ella: una derivación del docente no se le muestra al estudiante.
  const filas = await ctx.bd.query(
    "select id, motivo, estado, creada_en from winay_scan.solicitudes_ayuda where estudiante_id = $1 and origen = 'estudiante' order by creada_en desc limit 10",
    [estudianteId],
  );
  return {
    psicologo: p ? { nombre: p.nombre } : null,
    emergencias: ctx.config.emergencias,
    solicitudes: filas.map((f) => ({ id: f.id, motivo: f.motivo, estado: f.estado, creada_en: (f.creada_en as Date).toISOString() })),
    puede_pedir: !filas.some((f) => f.estado !== 'cerrada'),
  };
}

export async function pedirAyuda(ctx: Contexto, estudianteId: string, cuerpo: unknown): Promise<AyudaEstudiante> {
  const c = (cuerpo ?? {}) as { motivo?: unknown; mensaje?: unknown; pronto?: unknown };
  const motivo = validarMotivo(c.motivo);
  const mensaje = validarMensaje(c.mensaje);
  const [e] = await ctx.bd.query("select 1 from winay_core.usuarios where id = $1 and rol = 'estudiante'", [estudianteId]);
  if (!e) throw noEncontrado('El estudiante');
  const creada = await ctx.bd.query(
    `insert into winay_scan.solicitudes_ayuda (estudiante_id, origen, motivo, mensaje, pronto) values ($1, 'estudiante', $2, $3, $4)
     on conflict do nothing returning id`,
    [estudianteId, motivo, mensaje, c.pronto === true],
  );
  if (!creada.length) throw estadoNoPermite('Ya enviaste un aviso y lo están atendiendo. Si es urgente, habla con un adulto de confianza.');
  avisarAutomatizacion(ctx, 'ayuda_nueva', { solicitud_id: creada[0]!.id });
  return ayudaDe(ctx, estudianteId);
}

// ------------------------------------------------------------------ docente

const aDerivacion = (f: Fila): Derivacion => ({
  id: f.id, estudiante: { id: f.estudiante_id, nombre: f.nombre }, motivo: f.motivo, estado: f.estado, creada_en: (f.creada_en as Date).toISOString(),
});

export async function derivar(ctx: Contexto, docenteId: string, estudianteId: string, cuerpo: unknown): Promise<Derivacion> {
  const c = (cuerpo ?? {}) as { motivo?: unknown; mensaje?: unknown };
  const motivo = validarMotivo(c.motivo);
  const mensaje = validarMensaje(c.mensaje);
  const [suyo] = await ctx.bd.query(
    `select u.nombre from winay_core.usuarios u join winay_core.aula_estudiantes ae on ae.estudiante_id = u.id
     join winay_core.aulas a on a.id = ae.aula_id where u.id = $1 and a.docente_id = $2 limit 1`,
    [estudianteId, docenteId],
  );
  if (!suyo) throw noEncontrado('El estudiante');
  const [f] = await ctx.bd.query(
    "insert into winay_scan.solicitudes_ayuda (estudiante_id, origen, derivada_por, motivo, mensaje) values ($1, 'docente', $2, $3, $4) returning *",
    [estudianteId, docenteId, motivo, mensaje],
  );
  avisarAutomatizacion(ctx, 'ayuda_nueva', { solicitud_id: f!.id });
  return aDerivacion({ ...f!, nombre: suyo.nombre });
}

export async function derivaciones(ctx: Contexto, docenteId: string): Promise<Derivacion[]> {
  const filas = await ctx.bd.query(
    `select s.id, s.estudiante_id, u.nombre, s.motivo, s.estado, s.creada_en from winay_scan.solicitudes_ayuda s
     join winay_core.usuarios u on u.id = s.estudiante_id where s.derivada_por = $1 order by s.creada_en desc`,
    [docenteId],
  );
  return filas.map(aDerivacion);
}

// ------------------------------------------------------------------ psicólogo

const CONSULTA_BANDEJA = `
  select s.*, u.nombre, d.nombre as docente,
    (select a.nombre from winay_core.aulas a join winay_core.aula_estudiantes ae on ae.aula_id = a.id where ae.estudiante_id = s.estudiante_id limit 1) as aula
  from winay_scan.solicitudes_ayuda s
  join winay_core.usuarios u on u.id = s.estudiante_id
  left join winay_core.usuarios d on d.id = s.derivada_por`;

const paraPsicologo = (f: Fila): SolicitudParaPsicologo => ({
  id: f.id,
  estudiante: { id: f.estudiante_id, nombre: f.nombre, aula: f.aula ?? '' },
  origen: f.origen,
  derivada_por: f.docente ?? null,
  motivo: f.motivo,
  mensaje: f.mensaje,
  pronto: f.pronto,
  estado: f.estado,
  nota_privada: f.nota_privada,
  creada_en: (f.creada_en as Date).toISOString(),
  actualizada_en: (f.actualizada_en as Date).toISOString(),
});

export async function bandeja(ctx: Contexto, psicologoId: string): Promise<BandejaPsicologo> {
  const [p] = await ctx.bd.query("select id, nombre from winay_core.usuarios where id = $1 and rol = 'psicologo'", [psicologoId]);
  if (!p) throw noEncontrado('El psicólogo');
  const filas = await ctx.bd.query(
    `${CONSULTA_BANDEJA} order by (s.estado = 'cerrada'), (s.estado <> 'nueva'), s.pronto desc, s.creada_en`,
  );
  return { psicologo: { id: p.id, nombre: p.nombre }, solicitudes: filas.map(paraPsicologo), nuevas: filas.filter((f) => f.estado === 'nueva').length };
}

export async function atender(ctx: Contexto, psicologoId: string, solicitudId: string, cuerpo: unknown): Promise<SolicitudParaPsicologo> {
  const c = (cuerpo ?? {}) as { estado?: unknown; nota_privada?: unknown };
  if (c.estado !== undefined && !ESTADOS.includes(c.estado as EstadoSolicitud)) throw datosInvalidos('Ese estado no existe.');
  if (c.nota_privada != null && (typeof c.nota_privada !== 'string' || c.nota_privada.length > 4000)) throw datosInvalidos('La nota es demasiado larga (máximo 4000 caracteres).');
  const [actual] = await ctx.bd.query('select id from winay_scan.solicitudes_ayuda where id = $1', [solicitudId]);
  if (!actual) throw noEncontrado('La solicitud');
  await ctx.bd.query(
    `update winay_scan.solicitudes_ayuda set
       estado = coalesce($2, estado),
       nota_privada = case when $3::boolean then $4 else nota_privada end,
       atendida_por = $5, actualizada_en = now()
     where id = $1`,
    [solicitudId, c.estado ?? null, c.nota_privada !== undefined, typeof c.nota_privada === 'string' ? c.nota_privada.trim() || null : null, psicologoId],
  );
  const [f] = await ctx.bd.query(`${CONSULTA_BANDEJA} where s.id = $1`, [solicitudId]);
  return paraPsicologo(f!);
}

// ------------------------------------------------------------------ logros

export async function logrosDe(ctx: Contexto, estudianteId: string): Promise<Logro[]> {
  const [e] = await ctx.bd.query("select 1 from winay_core.usuarios where id = $1 and rol = 'estudiante'", [estudianteId]);
  if (!e) throw noEncontrado('El estudiante');
  const [n] = await ctx.bd.query(
    `select
       (select count(*)::int from winay_scan.partida_jugadores pj join winay_scan.partidas t on t.id = pj.partida_id where pj.estudiante_id = $1 and t.estado = 'terminada') as terminadas,
       (select count(*)::int from winay_scan.partida_jugadores pj join winay_scan.partidas t on t.id = pj.partida_id
          where pj.estudiante_id = $1 and t.estado = 'terminada' and t.desafios is null and pj.precision_pct = 100) as perfectas,
       (select count(*)::int from winay_scan.partida_jugadores pj join winay_scan.partidas t on t.id = pj.partida_id
          where pj.estudiante_id = $1 and t.estado <> 'en_curso' and t.desafios is not null) as repasos,
       (select count(*)::int from winay_scan.dominio_conceptos where estudiante_id = $1 and estado = 'dominado') as dominados,
       (select count(*)::int from winay_scan.inventario where estudiante_id = $1) as articulos,
       (select count(distinct t.terminada_en::date)::int from winay_scan.partidas t join winay_scan.partida_jugadores pj on pj.partida_id = t.id
          where pj.estudiante_id = $1 and t.terminada_en >= current_date - 2) as dias_seguidos`,
    [estudianteId],
  );
  const nivel = nivelDe((await saldo(ctx.bd, estudianteId)).xp).numero;
  const x = n!;
  return [
    { clave: 'primera_partida', titulo: 'Primer paso', descripcion: 'Termina tu primer juego.', conseguido: x.terminadas >= 1 },
    { clave: 'juego_perfecto', titulo: 'Sin un fallo', descripcion: 'Termina un juego acertando todos los desafíos.', conseguido: x.perfectas >= 1 },
    { clave: 'cinco_partidas', titulo: 'Con constancia', descripcion: 'Termina cinco juegos.', conseguido: x.terminadas >= 5 },
    { clave: 'racha_3', titulo: 'Tres días seguidos', descripcion: 'Juega tres días seguidos.', conseguido: x.dias_seguidos >= 3 },
    { clave: 'primer_concepto', titulo: 'Tema dominado', descripcion: 'Domina tu primer tema.', conseguido: x.dominados >= 1 },
    { clave: 'repaso', titulo: 'No me rindo', descripcion: 'Haz un repaso de lo que te cuesta.', conseguido: x.repasos >= 1 },
    { clave: 'nivel_3', titulo: 'Nivel 3', descripcion: 'Llega al nivel 3.', conseguido: nivel >= 3 },
    { clave: 'coleccionista', titulo: 'Coleccionista', descripcion: 'Consigue tres artículos en la tienda.', conseguido: x.articulos >= 3 },
  ];
}
