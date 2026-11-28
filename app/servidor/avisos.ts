import type { FastifyInstance } from 'fastify';
import type { Aviso, AvisoPorRepartir, Avisos } from '../compartido/api-avisos.ts';
import type { Fila } from './bd.ts';
import type { Contexto } from './contexto.ts';
import { usuarioActual } from './cuentas.ts';
import { datosInvalidos, exigirUuid } from './errores.ts';

// Avisos: la campana de cada cuenta y lo que la automatización (n8n, WF16) necesita para repartirlos.
// Reparto del trabajo: este servidor sabe A QUIÉN y QUÉ (consulta la base y aplica la privacidad);
// n8n decide CUÁNDO (reloj, insistencias) y POR DÓNDE (campana, y correo u otro canal si el colegio lo conecta).

// ------------------------------------------------------------------ avisar a n8n

/** Avisa a n8n de algo que no puede esperar al reloj. No bloquea ni hace fallar la acción que lo provoca. */
export function avisarAutomatizacion(ctx: Contexto, que: string, datos: Record<string, unknown>): void {
  if (!ctx.config.n8nUrl) return;
  const envio: Promise<void> = fetch(`${ctx.config.n8nUrl}/webhook/winay/avisos`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(ctx.config.tokenN8n ? { 'x-winay-token': ctx.config.tokenN8n } : {}) },
    body: JSON.stringify({ que, ...datos }),
    signal: AbortSignal.timeout(8000),
  })
    .then((r) => { if (!r.ok) console.warn(`[winay] n8n respondió ${r.status} al aviso "${que}"`); })
    .catch(() => console.warn(`[winay] n8n no está disponible: el aviso "${que}" no se repartió`))
    .finally(() => ctx.tareas.delete(envio));
  ctx.tareas.add(envio);
}

// ------------------------------------------------------------------ qué hay que repartir

const psicologos = (ctx: Contexto) => ctx.bd.query("select id from winay_core.usuarios where rol = 'psicologo'");

/** Lo que n8n debe repartir ahora. Nunca incluye el mensaje del estudiante ni el motivo: eso solo se lee dentro de la bandeja. */
export async function avisosPendientes(ctx: Contexto, que: string, consulta: { solicitud_id?: string }): Promise<AvisoPorRepartir[]> {
  if (que === 'ayuda_nueva') {
    // Con solicitud_id, esa (el evento al momento). Sin él, todas las que siguen sin abrir: así la pasada de cada
    // hora recupera las que se pidieron mientras n8n estaba apagado. La clave impide avisar dos veces.
    const filas = consulta.solicitud_id
      ? await ctx.bd.query("select id, pronto, origen from winay_scan.solicitudes_ayuda where id = $1 and estado = 'nueva'", [exigirUuid(consulta.solicitud_id, 'La solicitud')])
      : await ctx.bd.query("select id, pronto, origen from winay_scan.solicitudes_ayuda where estado = 'nueva'");
    const quienes = await psicologos(ctx);
    return filas.flatMap((s) => quienes.map((p) => ({ para: p.id, tipo: 'ayuda.nueva', clave: `ayuda:${s.id}`, datos: { solicitud_id: s.id, pronto: s.pronto, origen: s.origen } })));
  }

  if (que === 'ayuda_sin_atender') {
    // Insistencia: lo urgente, si lleva más de una hora sin abrirse; lo demás, más de un día. Como mucho una vez al día por solicitud.
    const filas = await ctx.bd.query(
      `select id, pronto, to_char(now(), 'YYYY-MM-DD') as dia, floor(extract(epoch from now() - creada_en) / 3600)::int as horas
         from winay_scan.solicitudes_ayuda
        where estado = 'nueva' and creada_en < now() - (case when pronto then interval '1 hour' else interval '24 hours' end)`,
    );
    const quienes = await psicologos(ctx);
    return filas.flatMap((s) => quienes.map((p) => ({
      para: p.id, tipo: 'ayuda.sin_atender', clave: `ayuda-espera:${s.id}:${s.dia}`, datos: { solicitud_id: s.id, pronto: s.pronto, horas: s.horas },
    })));
  }

  if (que === 'tareas_por_vencer') {
    const filas = await ctx.bd.query(
      `select t.id, t.titulo, t.entrega_hasta, ae.estudiante_id
         from winay_scan.tareas t join winay_core.aula_estudiantes ae on ae.aula_id = t.aula_id
        where not t.archivada and t.entrega_hasta between now() and now() + interval '24 hours'
          and not exists (select 1 from winay_scan.tarea_entregas e where e.tarea_id = t.id and e.estudiante_id = ae.estudiante_id)`,
    );
    return filas.map((f) => ({
      para: f.estudiante_id, tipo: 'tarea.por_vencer', clave: `vence:${f.id}`,
      datos: { tarea_id: f.id, titulo: f.titulo, entrega_hasta: (f.entrega_hasta as Date).toISOString() },
    }));
  }

  if (que === 'resumen_semanal') {
    const filas = await ctx.bd.query(
      `select d.id, to_char(now(), 'IYYY-"S"IW') as semana,
              (select count(distinct ae.estudiante_id)::int from winay_core.aulas a join winay_core.aula_estudiantes ae on ae.aula_id = a.id where a.docente_id = d.id) as estudiantes,
              (select count(distinct pj.estudiante_id)::int from winay_core.aulas a join winay_core.aula_estudiantes ae on ae.aula_id = a.id
                 join winay_scan.partida_jugadores pj on pj.estudiante_id = ae.estudiante_id join winay_scan.partidas p on p.id = pj.partida_id
                where a.docente_id = d.id and p.iniciada_en > now() - interval '7 days') as jugaron,
              (select count(*)::int from winay_core.aulas a join winay_core.aula_estudiantes ae on ae.aula_id = a.id
                 join winay_scan.partida_jugadores pj on pj.estudiante_id = ae.estudiante_id join winay_scan.partidas p on p.id = pj.partida_id
                where a.docente_id = d.id and p.iniciada_en > now() - interval '7 days') as partidas,
              (select count(*)::int from winay_scan.tareas t join winay_scan.tarea_entregas e on e.tarea_id = t.id where t.docente_id = d.id and e.estado = 'entregada') as por_revisar
         from winay_core.usuarios d
        where d.rol = 'docente' and exists (select 1 from winay_core.aulas a where a.docente_id = d.id)`,
    );
    return filas.map((f) => ({
      para: f.id, tipo: 'resumen.semanal', clave: `resumen:${f.semana}`,
      datos: { estudiantes: f.estudiantes, jugaron: f.jugaron, sin_jugar: Math.max(0, f.estudiantes - f.jugaron), partidas: f.partidas, por_revisar: f.por_revisar },
    }));
  }

  throw datosInvalidos('Ese reparto no existe.');
}

/** Guarda un aviso. Con clave, repetirlo para la misma persona no lo duplica. Devuelve si se creó. */
export async function guardarAviso(ctx: Contexto, para: string, tipo: string, clave: string | null, datos: Record<string, unknown>): Promise<boolean> {
  const creada = await ctx.bd.query(
    'insert into winay_core.notificaciones (para, tipo, clave, datos) values ($1, $2, $3, $4) on conflict do nothing returning id',
    [para, tipo, clave, JSON.stringify(datos)],
  );
  return creada.length > 0;
}

// ------------------------------------------------------------------ la campana

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

function redactar(f: Fila, rol: string): Pick<Aviso, 'titulo' | 'texto' | 'enlace' | 'importante'> {
  const d = (f.datos ?? {}) as Record<string, any>;
  const tarea = f.titulo_tarea ? `"${f.titulo_tarea}"` : 'una tarea';
  switch (f.tipo) {
    case 'ayuda.nueva':
      return {
        titulo: d.pronto ? 'Alguien pide ayuda pronto' : 'Nuevo aviso de ayuda',
        texto: d.origen === 'docente' ? 'Un docente te deriva a un estudiante. Ábrelo en tu bandeja.' : 'Un estudiante quiere hablar contigo. Ábrelo en tu bandeja.',
        enlace: '/bienestar', importante: d.pronto === true,
      };
    case 'ayuda.sin_atender':
      return {
        titulo: 'Un aviso de ayuda sigue sin abrir',
        texto: `Lleva ${plural(Number(d.horas) || 1, 'hora', 'horas')} esperando${d.pronto ? ' y está marcado como urgente' : ''}.`,
        enlace: '/bienestar', importante: true,
      };
    case 'tarea.por_vencer':
      return { titulo: 'Una tarea vence pronto', texto: `Te falta entregar "${d.titulo ?? 'una tarea'}". Vence en menos de un día.`, enlace: '/estudiante/tareas', importante: false };
    case 'resumen.semanal':
      return {
        titulo: 'Tu resumen de la semana',
        texto: `${plural(Number(d.partidas) || 0, 'partida', 'partidas')}; jugaron ${d.jugaron ?? 0} de ${plural(Number(d.estudiantes) || 0, 'estudiante', 'estudiantes')}` +
          `${d.sin_jugar ? ` (${d.sin_jugar} sin jugar)` : ''}. ${d.por_revisar ? `Tienes ${plural(Number(d.por_revisar), 'entrega', 'entregas')} por revisar.` : 'No tienes entregas por revisar.'}`,
        enlace: '/estudiantes', importante: false,
      };
    case 'tarea.nueva':
      return { titulo: 'Tienes una tarea nueva', texto: `Tu docente dejó ${tarea}.`, enlace: '/estudiante/tareas', importante: false };
    case 'tarea.revisada':
      return {
        titulo: d.estado === 'devuelta' ? 'Te devolvieron una tarea' : 'Revisaron tu tarea',
        texto: d.estado === 'devuelta' ? `Tu docente pide que corrijas ${tarea}.` : `Tu docente ya revisó ${tarea}.`,
        enlace: '/estudiante/tareas', importante: false,
      };
    case 'scan.juego_disponible':
      return { titulo: 'Hay un juego nuevo', texto: 'Tu docente publicó un juego para tu curso.', enlace: '/estudiante', importante: false };
    case 'scan.juego_en_revision':
      return { titulo: 'Tu juego está listo para revisar', texto: 'Revísalo y apruébalo antes de publicarlo.', enlace: '/juegos', importante: false };
    case 'scan.contenido_por_confirmar':
      return { titulo: 'Ya se leyó tu material', texto: 'Confirma que el contenido está bien antes de generar juegos.', enlace: '/materiales', importante: false };
    case 'scan.requiere_imagen_clara':
      return { titulo: 'Hay páginas que no se leen bien', texto: 'Vuelve a fotografiarlas con más luz y sin sombras.', enlace: '/materiales', importante: false };
    default:
      return { titulo: 'Tienes un aviso', texto: '', enlace: rol === 'psicologo' ? '/bienestar' : null, importante: false };
  }
}

export async function avisosDe(ctx: Contexto, usuario: { id: string; rol: string }): Promise<Avisos> {
  const filas = await ctx.bd.query(
    `select n.id, n.tipo, n.datos, n.leida, n.creada_en, t.titulo as titulo_tarea
       from winay_core.notificaciones n
       left join winay_scan.tareas t on n.tipo like 'tarea.%' and t.id::text = n.datos->>'tarea_id'
      where n.para = $1 order by n.creada_en desc, n.id desc limit 30`,
    [usuario.id],
  );
  const [cuenta] = await ctx.bd.query('select count(*)::int as n from winay_core.notificaciones where para = $1 and not leida', [usuario.id]);
  return {
    avisos: filas.map((f) => ({ id: String(f.id), tipo: f.tipo, ...redactar(f, usuario.rol), leido: f.leida, creado_en: (f.creada_en as Date).toISOString() })),
    sin_leer: cuenta!.n,
  };
}

export function registrarAvisos(app: FastifyInstance, ctx: Contexto) {
  app.get('/api/avisos', async (): Promise<Avisos> => {
    const usuario = usuarioActual();
    return usuario ? avisosDe(ctx, usuario) : { avisos: [], sin_leer: 0 };
  });

  app.post('/api/avisos/leidos', async (_peticion, respuesta) => {
    const usuario = usuarioActual();
    if (usuario) await ctx.bd.query('update winay_core.notificaciones set leida = true where para = $1 and not leida', [usuario.id]);
    return respuesta.code(204).send();
  });
}
