import type { DominioConcepto, EstudianteDemo, IntentoEnviado, JuegoEnAula, PartidaIniciada, ProgresoEstudiante, ResultadoPartida } from '../../compartido/api-juegos.ts';
import { evaluar } from '../../compartido/evaluar.ts';
import type { Desafio, Juego, ResultadoIntento } from '../../compartido/juego.ts';
import type { Consultas, Fila } from '../bd.ts';
import type { Contexto } from '../contexto.ts';
import { ErrorApi, datosInvalidos, estadoNoPermite, noEncontrado } from '../errores.ts';
import { nivelDe } from '../../compartido/api-estudiante.ts';
import { saldo } from '../estudiante.ts';

// Partidas del estudiante: jugar, registrar intentos, y al terminar actualizar lo que sabe y lo que gana.
//
// No hay inicio de sesión de estudiantes todavía (lo traerá Wiñay STUDENT): el estudiante se
// identifica por su id, elegido de una lista de demostración. No sirve para uso real en un aula.

// Aprendizaje (valores iniciales; los afinará Wiñay AI).
const PASO_DOMINIO = 0.3;
const DOMINADO = 0.85;
const CON_DIFICULTAD = 0.4;
const EVIDENCIAS_MINIMAS = 3;

async function estudianteDe(bd: Consultas, id: string): Promise<Fila> {
  const [e] = await bd.query("select * from winay_core.usuarios where id = $1 and rol = 'estudiante'", [id]);
  if (!e) throw noEncontrado('El estudiante');
  return e;
}

export async function estudiantes(ctx: Contexto): Promise<EstudianteDemo[]> {
  const filas = await ctx.bd.query(
    `select u.id, u.nombre, a.id as aula_id, a.nombre as aula from winay_core.usuarios u
     join winay_core.aula_estudiantes ae on ae.estudiante_id = u.id join winay_core.aulas a on a.id = ae.aula_id
     where u.rol = 'estudiante' order by a.nombre, u.nombre`,
  );
  return Promise.all(filas.map(async (f) => ({ id: f.id, nombre: f.nombre, aula: { id: f.aula_id, nombre: f.aula }, ...(await saldo(ctx.bd, f.id)) })));
}

export async function juegosDe(ctx: Contexto, estudianteId: string): Promise<JuegoEnAula[]> {
  await estudianteDe(ctx.bd, estudianteId);
  const filas = await ctx.bd.query(
    `select p.id as publicacion_id, j.id as juego_id, j.titulo, j.plantilla_clave, j.materia, j.contenido, j.extraccion_id,
       exists (select 1 from winay_scan.partida_jugadores pj join winay_scan.partidas t on t.id = pj.partida_id
          where t.publicacion_id = p.id and pj.estudiante_id = $1 and t.estado <> 'en_curso') as jugado,
       (select row_to_json(m) from (
          select pj.precision_pct, pj.completo from winay_scan.partida_jugadores pj join winay_scan.partidas t on t.id = pj.partida_id
          where t.publicacion_id = p.id and pj.estudiante_id = $1 and pj.precision_pct is not null and t.desafios is null order by pj.completo desc, pj.precision_pct desc limit 1) m) as mejor,
       exists (select 1 from winay_scan.recomendaciones r where r.estudiante_id = $1 and r.juego_id = j.id and r.estado = 'pendiente') as recomendado
     from winay_scan.publicaciones p
     join winay_scan.juegos j on j.id = p.juego_id and j.estado = 'publicado'
     join winay_core.aula_estudiantes ae on ae.aula_id = p.aula_id and ae.estudiante_id = $1
     where p.activa and p.disponible_desde <= now() and (p.disponible_hasta is null or p.disponible_hasta > now())
     order by p.creado_en desc`,
    [estudianteId],
  );
  return Promise.all(filas.map(async (f) => {
    const repaso = f.jugado ? await repasoPara(ctx.bd, estudianteId, f.contenido as Juego, f.extraccion_id) : null;
    return {
    publicacion_id: f.publicacion_id,
    juego_id: f.juego_id,
    titulo: f.titulo,
    descripcion: f.contenido.descripcion ?? null,
    plantilla: f.plantilla_clave,
    nombre_plantilla: ctx.catalogo.plantillas.find((p) => p.clave === f.plantilla_clave)?.nombre ?? f.plantilla_clave,
    materia: f.materia,
    duracion_min: f.contenido.configuracion.duracion_min,
    mejor: f.mejor ? { precision_pct: Math.round(Number(f.mejor.precision_pct)), completo: f.mejor.completo } : null,
    recomendado: f.recomendado,
    refuerzo: repaso?.desafios.length ? { desafios: repaso.desafios.length, conceptos: repaso.conceptos } : null,
    };
  }));
}

async function dominioDe(bd: Consultas, estudianteId: string, conceptoIds?: string[]): Promise<DominioConcepto[]> {
  const filas = await bd.query(
    `select c.clave, c.nombre, d.dominio, d.estado from winay_scan.dominio_conceptos d join winay_scan.conceptos c on c.id = d.concepto_id
     where d.estudiante_id = $1 and ($2::uuid[] is null or d.concepto_id = any($2::uuid[])) order by d.actualizado_en desc`,
    [estudianteId, conceptoIds ?? null],
  );
  return filas.map((f) => ({ concepto_id: f.clave, nombre: f.nombre, dominio: Number(f.dominio), estado: f.estado }));
}

export async function progreso(ctx: Contexto, estudianteId: string): Promise<ProgresoEstudiante> {
  const e = await estudianteDe(ctx.bd, estudianteId);
  const [aula] = await ctx.bd.query('select a.id, a.nombre from winay_core.aulas a join winay_core.aula_estudiantes ae on ae.aula_id = a.id where ae.estudiante_id = $1 limit 1', [estudianteId]);
  const [jugadas] = await ctx.bd.query("select count(*)::int as n from winay_scan.partida_jugadores pj join winay_scan.partidas t on t.id = pj.partida_id where pj.estudiante_id = $1 and t.estado <> 'en_curso'", [estudianteId]);
  return {
    estudiante: { id: e.id, nombre: e.nombre, aula: { id: aula?.id ?? '', nombre: aula?.nombre ?? '' }, ...(await saldo(ctx.bd, estudianteId)) },
    conceptos: await dominioDe(ctx.bd, estudianteId),
    partidas_jugadas: jugadas!.n,
  };
}

/**
 * Qué desafíos de un juego le toca repasar a un estudiante: los de conceptos que ya trabajó y aún no domina.
 * Solo sale contenido que el docente ya aprobó; el repaso no genera nada nuevo.
 */
async function repasoPara(bd: Consultas, estudianteId: string, juego: Juego, extraccionId: string): Promise<{ desafios: string[]; conceptos: string[] }> {
  const pendientes = await bd.query(
    `select c.clave, c.nombre from winay_scan.dominio_conceptos d join winay_scan.conceptos c on c.id = d.concepto_id
     where d.estudiante_id = $1 and c.extraccion_id = $2 and d.estado <> 'dominado' order by d.dominio`,
    [estudianteId, extraccionId],
  );
  const claves = new Set(pendientes.map((p) => p.clave as string));
  const desafios = desafiosDe(juego).filter((d) => d.concepto_ids.some((c) => claves.has(c)));
  const usados = new Set(desafios.flatMap((d) => d.concepto_ids));
  return { desafios: desafios.map((d) => d.id), conceptos: pendientes.filter((p) => usados.has(p.clave)).map((p) => p.nombre as string) };
}

// ------------------------------------------------------------------ jugar

export async function iniciar(ctx: Contexto, cuerpo: unknown): Promise<PartidaIniciada> {
  const { publicacion_id, estudiante_id, refuerzo } = (cuerpo ?? {}) as { publicacion_id?: string; estudiante_id?: string; refuerzo?: boolean };
  if (typeof publicacion_id !== 'string' || typeof estudiante_id !== 'string') throw datosInvalidos('Falta el juego o el estudiante.');
  return ctx.bd.transaccion(async (tx) => {
    const [p] = await tx.query(
      `select p.id, j.contenido, j.extraccion_id from winay_scan.publicaciones p
       join winay_scan.juegos j on j.id = p.juego_id and j.estado = 'publicado'
       join winay_core.aula_estudiantes ae on ae.aula_id = p.aula_id and ae.estudiante_id = $2::uuid
       where p.id = $1::uuid and p.activa`,
      [publicacion_id, estudiante_id],
    ).catch(() => []);
    if (!p) throw noEncontrado('Ese juego');
    let juego = p.contenido as Juego;
    let soloEstos: string[] | null = null;
    if (refuerzo === true) {
      soloEstos = (await repasoPara(tx, estudiante_id, juego, p.extraccion_id)).desafios;
      if (!soloEstos.length) throw estadoNoPermite('Ahora mismo no tienes nada que repasar en este juego. Puedes jugarlo completo.');
      const niveles = juego.niveles.map((n) => ({ ...n, desafios: n.desafios.filter((d) => soloEstos!.includes(d.id)) })).filter((n) => n.desafios.length);
      juego = { ...juego, niveles, configuracion: { ...juego.configuracion, numero_niveles: niveles.length } };
    }
    const [partida] = await tx.query("insert into winay_scan.partidas (publicacion_id, modalidad, desafios) values ($1, 'individual', $2) returning id", [p.id, soloEstos]);
    await tx.query('insert into winay_scan.partida_jugadores (partida_id, estudiante_id) values ($1, $2)', [partida!.id, estudiante_id]);
    return { partida_id: partida!.id, juego, refuerzo: soloEstos !== null };
  });
}

async function partidaEnCurso(bd: Consultas, partidaId: string): Promise<Fila> {
  const [t] = await bd.query(
    `select t.*, pj.estudiante_id, j.id as juego_id, j.contenido, j.extraccion_id, p.aula_id from winay_scan.partidas t
     join winay_scan.partida_jugadores pj on pj.partida_id = t.id
     join winay_scan.publicaciones p on p.id = t.publicacion_id join winay_scan.juegos j on j.id = p.juego_id
     where t.id = $1`,
    [partidaId],
  );
  if (!t) throw noEncontrado('La partida');
  if (t.estado !== 'en_curso') throw new ErrorApi(409, 'partida_terminada', 'Esta partida ya terminó.');
  return t;
}

const desafiosDe = (juego: Juego) => juego.niveles.flatMap((n) => n.desafios);

export async function intentar(ctx: Contexto, partidaId: string, cuerpo: unknown): Promise<ResultadoIntento> {
  const envio = (cuerpo ?? {}) as Partial<IntentoEnviado>;
  return ctx.bd.transaccion(async (tx) => {
    const t = await partidaEnCurso(tx, partidaId);
    const juego = t.contenido as Juego;
    const desafio = desafiosDe(juego).find((d) => d.id === envio.desafio_id);
    if (!desafio || (t.desafios && !(t.desafios as string[]).includes(desafio.id))) throw noEncontrado('El desafío');
    const [fila] = await tx.query('select id from winay_scan.juego_desafios where juego_id = $1 and clave = $2', [t.juego_id, desafio.id]);
    const previos = await tx.query('select correcto from winay_scan.intentos where partida_id = $1 and desafio_id = $2 order by numero', [partidaId, fila!.id]);
    const maximo = juego.puntuacion.intentos_por_desafio;
    if (previos.some((i) => i.correcto)) throw estadoNoPermite('Ese desafío ya está resuelto.');
    if (previos.length >= maximo) throw estadoNoPermite('Ya no quedan intentos para ese desafío.');

    // El servidor decide: lo que diga el navegador sobre si acertó no cuenta.
    const evaluacion = evaluar(desafio, envio.respuesta as any);
    const numero = previos.length + 1;
    const pistas = Number.isInteger(envio.pistas_usadas) ? Math.min(Math.max(envio.pistas_usadas!, 0), 10) : 0;
    const tiempo = Number.isFinite(envio.tiempo_ms) ? Math.min(Math.max(Math.round(envio.tiempo_ms!), 0), 3_600_000) : null;
    await tx.query(
      'insert into winay_scan.intentos (partida_id, estudiante_id, desafio_id, numero, correcto, respuesta, confusion, pistas_usadas, tiempo_ms) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
      [partidaId, t.estudiante_id, fila!.id, numero, evaluacion.correcto, JSON.stringify(envio.respuesta ?? null).slice(0, 8000), evaluacion.confusion, pistas, tiempo],
    );
    return { ...evaluacion, intento: numero, intentos_restantes: evaluacion.correcto ? 0 : maximo - numero };
  });
}

/** Cuánto demuestra un desafío: 1 si salió a la primera y sin pistas, 0.6 si salió con ayuda, 0 si no salió. */
function evidencia(intentos: Fila[]): number {
  const acierto = intentos.find((i) => i.correcto);
  if (!acierto) return 0;
  return acierto.numero === 1 && acierto.pistas_usadas === 0 ? 1 : 0.6;
}

export async function terminar(ctx: Contexto, partidaId: string, cuerpo: unknown): Promise<ResultadoPartida> {
  const completo = (cuerpo as { completo?: unknown } | null)?.completo === true;
  return ctx.bd.transaccion(async (tx) => {
    // Terminar dos veces (por ejemplo, tras un corte de red) devuelve el mismo resultado, sin pagar de nuevo.
    const [ya] = await tx.query(
      "select t.resumen, pj.estudiante_id from winay_scan.partidas t join winay_scan.partida_jugadores pj on pj.partida_id = t.id where t.id = $1 and t.estado <> 'en_curso'",
      [partidaId],
    );
    if (ya?.resumen) {
      const total = await saldo(tx, ya.estudiante_id);
      return { ...(ya.resumen as Omit<ResultadoPartida, 'xp_total' | 'monedas_total' | 'nivel'>), xp_total: total.xp, monedas_total: total.monedas, nivel: nivelDe(total.xp) };
    }
    const t = await partidaEnCurso(tx, partidaId);
    const juego = t.contenido as Juego;
    const estudianteId: string = t.estudiante_id;
    const nivelAntes = nivelDe((await saldo(tx, estudianteId)).xp).numero;
    const esRepaso = Array.isArray(t.desafios);
    const desafios = desafiosDe(juego).filter((d) => !esRepaso || (t.desafios as string[]).includes(d.id));
    const intentos = await tx.query(
      'select i.*, d.clave from winay_scan.intentos i join winay_scan.juego_desafios d on d.id = i.desafio_id where i.partida_id = $1 order by i.numero',
      [partidaId],
    );
    const porDesafio = new Map<string, Fila[]>();
    for (const i of intentos) porDesafio.set(i.clave, [...(porDesafio.get(i.clave) ?? []), i]);

    const aciertos = desafios.filter((d) => porDesafio.get(d.id)?.some((i) => i.correcto)).length;
    const calidad = desafios.reduce((s, d) => s + evidencia(porDesafio.get(d.id) ?? []), 0) / desafios.length;
    const precision = aciertos / desafios.length;
    const pesos = juego.puntuacion.pesos;
    // El tiempo solo cuenta como "terminó el juego": nunca premia ir más rápido.
    const puntaje = Math.round(1000 * (pesos.precision * precision + pesos.dominio * calidad + (pesos.colaboracion ?? 0) + pesos.tiempo * (completo ? 1 : 0)));

    // Lo que demuestra cada desafío jugado actualiza el dominio de sus conceptos.
    const idConcepto = new Map((await tx.query('select id, clave, nombre from winay_scan.conceptos where extraccion_id = $1', [t.extraccion_id])).map((c) => [c.clave as string, c]));
    const tocados = new Set<string>();
    for (const d of desafios as Desafio[]) {
      const suyos = porDesafio.get(d.id);
      if (!suyos?.length) continue;
      const valor = evidencia(suyos);
      const confusion = suyos.find((i) => i.confusion)?.confusion ?? null;
      for (const clave of d.concepto_ids) {
        const concepto = idConcepto.get(clave);
        if (!concepto) continue;
        tocados.add(concepto.id);
        await tx.query(
          `insert into winay_scan.dominio_conceptos (estudiante_id, concepto_id, dominio, evidencias, ultima_confusion)
           values ($1, $2, $3::numeric * $4::numeric, 1, $5)
           on conflict (estudiante_id, concepto_id) do update set
             dominio = winay_scan.dominio_conceptos.dominio + $3::numeric * ($4::numeric - winay_scan.dominio_conceptos.dominio),
             evidencias = winay_scan.dominio_conceptos.evidencias + 1,
             ultima_confusion = coalesce($5, winay_scan.dominio_conceptos.ultima_confusion), actualizado_en = now()`,
          [estudianteId, concepto.id, PASO_DOMINIO, valor, confusion],
        );
      }
    }
    if (tocados.size) {
      await tx.query(
        `update winay_scan.dominio_conceptos set estado = case
           when dominio >= $3 and evidencias >= $5 then 'dominado'
           when dominio <= $4 and evidencias >= $5 then 'con_dificultad' else 'en_progreso' end
         where estudiante_id = $1 and concepto_id = any($2::uuid[])`,
        [estudianteId, [...tocados], DOMINADO, CON_DIFICULTAD, EVIDENCIAS_MINIMAS],
      );
    }
    const conceptos = await dominioDe(tx, estudianteId, [...tocados]);

    // Recompensas. Repetir un juego ya completado da una cuarta parte: se premia aprender, no repetir.
    const recompensas = juego.configuracion.recompensas;
    const [antes] = await tx.query(
      `select count(*)::int as n from winay_scan.recompensas r join winay_scan.partidas p on p.id = r.partida_id
       join winay_scan.publicaciones pub on pub.id = p.publicacion_id where r.estudiante_id = $1 and pub.juego_id = $2 and r.motivo = 'partida_completada'`,
      [estudianteId, t.juego_id],
    );
    // Un repaso a medida vale la mitad y no cuenta como "juego completado": practicar lo difícil siempre suma.
    const factor = esRepaso ? 0.5 : (antes!.n > 0 ? 0.25 : 1) * (completo ? 1 : 0.5);
    let xp = aciertos ? Math.round(recompensas.xp_base * (0.5 + 0.5 * precision) * factor) : 0;
    const monedas = aciertos ? Math.round(recompensas.monedas_base * (0.5 + 0.5 * precision) * factor) : 0;
    const accesorios: string[] = !esRepaso && completo && antes!.n === 0 && precision >= 0.8 ? recompensas.accesorios ?? [] : [];
    if (xp || monedas) {
      await tx.query(
        "insert into winay_scan.recompensas (partida_id, estudiante_id, xp, monedas, accesorios, motivo) values ($1, $2, $3, $4, $5, $6)",
        [partidaId, estudianteId, xp, monedas, accesorios, completo && !esRepaso ? 'partida_completada' : 'mejora'],
      );
    }
    const todosDominados = conceptos.length > 0 && conceptos.every((c) => c.estado === 'dominado');
    const [bonoPrevio] = await tx.query(
      `select count(*)::int as n from winay_scan.recompensas r join winay_scan.partidas p on p.id = r.partida_id
       join winay_scan.publicaciones pub on pub.id = p.publicacion_id where r.estudiante_id = $1 and pub.juego_id = $2 and r.motivo = 'dominio_de_conceptos'`,
      [estudianteId, t.juego_id],
    );
    if (todosDominados && bonoPrevio!.n === 0 && recompensas.bono_dominio) {
      await tx.query("insert into winay_scan.recompensas (partida_id, estudiante_id, xp, motivo) values ($1, $2, $3, 'dominio_de_conceptos')", [partidaId, estudianteId, recompensas.bono_dominio]);
      xp += recompensas.bono_dominio;
    }

    // Recomendaciones: reforzar lo que cuesta; si todo va bien, pasar a un juego que aún no jugó.
    const recomendaciones: ResultadoPartida['recomendaciones'] = [];
    await tx.query("update winay_scan.recomendaciones set estado = 'completada' where estudiante_id = $1 and juego_id = $2 and estado = 'pendiente'", [estudianteId, t.juego_id]);
    for (const c of conceptos.filter((x) => x.estado === 'con_dificultad')) {
      await tx.query("insert into winay_scan.recomendaciones (estudiante_id, concepto_id, juego_id, motivo) values ($1, $2, $3, 'reforzar_dificultad')", [estudianteId, idConcepto.get(c.concepto_id)!.id, t.juego_id]);
      recomendaciones.push({ motivo: 'reforzar_dificultad', concepto: c.nombre, publicacion_id: t.publicacion_id });
    }
    if (!recomendaciones.length && completo) {
      const [otro] = await tx.query(
        `select p.id, j.titulo from winay_scan.publicaciones p join winay_scan.juegos j on j.id = p.juego_id and j.estado = 'publicado'
         where p.aula_id = $1 and p.activa and p.id <> $2 and not exists (
           select 1 from winay_scan.partidas t2 join winay_scan.partida_jugadores pj on pj.partida_id = t2.id where t2.publicacion_id = p.id and pj.estudiante_id = $3)
         order by p.creado_en limit 1`,
        [t.aula_id, t.publicacion_id, estudianteId],
      );
      if (otro) recomendaciones.push({ motivo: 'siguiente_concepto', concepto: otro.titulo, publicacion_id: otro.id });
    }

    const resultado: Omit<ResultadoPartida, 'xp_total' | 'monedas_total' | 'nivel'> = {
      completo, aciertos, desafios: desafios.length, precision_pct: Math.round(precision * 100), puntaje,
      xp_ganado: xp, monedas_ganadas: monedas, accesorios, conceptos, recomendaciones,
      subida: null,
    };
    await tx.query("update winay_scan.partidas set estado = $2, terminada_en = now(), resumen = $3 where id = $1", [partidaId, completo ? 'terminada' : 'abandonada', JSON.stringify(resultado)]);
    await tx.query('update winay_scan.partida_jugadores set precision_pct = $3, puntaje = $4, completo = $5 where partida_id = $1 and estudiante_id = $2', [partidaId, estudianteId, resultado.precision_pct, puntaje, completo]);
    const total = await saldo(tx, estudianteId);
    const nivel = nivelDe(total.xp);
    if (nivel.numero > nivelAntes) {
      resultado.subida = { nivel_antes: nivelAntes, nivel_despues: nivel.numero };
      await tx.query('update winay_scan.partidas set resumen = $2 where id = $1', [partidaId, JSON.stringify(resultado)]);
    }
    return { ...resultado, xp_total: total.xp, monedas_total: total.monedas, nivel };
  });
}

/** Imagen de una página del material usada como recurso en un juego publicado. */
export async function recurso(ctx: Contexto, archivoId: string, publicacionId: string): Promise<Buffer> {
  const [f] = await ctx.bd.query(
    `select a.clave_procesada, j.contenido from winay_scan.publicaciones p
     join winay_scan.juegos j on j.id = p.juego_id and j.estado = 'publicado'
     join winay_scan.material_archivos a on a.material_id = j.material_id and a.id = $1
     where p.id = $2 and p.activa`,
    [archivoId, publicacionId],
  );
  // Solo se sirven las páginas que el juego usa de verdad, no todo el material del docente.
  if (!f || !JSON.stringify(f.contenido).includes(`"material:${archivoId}"`)) throw noEncontrado('Esa imagen');
  return ctx.almacen.leer(f.clave_procesada);
}
