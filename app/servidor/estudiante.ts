import {
  ARTICULOS, AVATAR_INICIAL, COLORES_PELO, MAX_ACCESORIOS, PEINADOS, PIELES, nivelDe,
  type Avatar, type InicioEstudiante, type Mision, type ResumenDocente, type Tienda,
} from '../compartido/api-estudiante.ts';
import type { DominioConcepto } from '../compartido/api-juegos.ts';
import type { Consultas } from './bd.ts';
import type { Contexto } from './contexto.ts';
import { ErrorApi, datosInvalidos, estadoNoPermite, noEncontrado } from './errores.ts';

// Lo que rodea al juego en la app del estudiante: nivel, monedas, avatar, tienda y misiones diarias.
// Y el resumen con el que abre el panel del docente.

const ARTICULO = new Map(ARTICULOS.map((a) => [a.id, a]));

async function estudianteDe(bd: Consultas, id: string) {
  const [e] = await bd.query(
    `select u.id, u.nombre, a.id as aula_id, a.nombre as aula from winay_core.usuarios u
     left join winay_core.aula_estudiantes ae on ae.estudiante_id = u.id left join winay_core.aulas a on a.id = ae.aula_id
     where u.id = $1 and u.rol = 'estudiante' limit 1`,
    [id],
  );
  if (!e) throw noEncontrado('El estudiante');
  return e;
}

/** Experiencia y monedas: lo ganado jugando y en misiones, menos lo gastado en la tienda. */
export async function saldo(bd: Consultas, estudianteId: string): Promise<{ xp: number; monedas: number }> {
  const [s] = await bd.query(
    `select
       (select coalesce(sum(xp), 0) from winay_scan.recompensas where estudiante_id = $1)
         + (select coalesce(sum(xp), 0) from winay_scan.misiones_reclamadas where estudiante_id = $1) as xp,
       (select coalesce(sum(monedas), 0) from winay_scan.recompensas where estudiante_id = $1)
         + (select coalesce(sum(monedas), 0) from winay_scan.misiones_reclamadas where estudiante_id = $1)
         - (select coalesce(sum(precio), 0) from winay_scan.inventario where estudiante_id = $1) as monedas`,
    [estudianteId],
  );
  return { xp: Number(s!.xp), monedas: Number(s!.monedas) };
}

// ------------------------------------------------------------------ inventario y avatar

/** Lo que tiene: la ropa inicial, lo comprado y los accesorios ganados en juegos. */
async function inventario(bd: Consultas, estudianteId: string): Promise<Set<string>> {
  const propios = await bd.query('select articulo_id from winay_scan.inventario where estudiante_id = $1', [estudianteId]);
  // Los accesorios de recompensa llegan como "biblioteca:accesorios/<id>".
  const ganados = await bd.query('select distinct unnest(accesorios) as recurso from winay_scan.recompensas where estudiante_id = $1', [estudianteId]);
  const ids = new Set<string>([AVATAR_INICIAL.ropa, ...propios.map((f) => f.articulo_id as string)]);
  for (const g of ganados) {
    const id = String(g.recurso).split('/').pop()!;
    if (ARTICULO.has(id)) ids.add(id);
  }
  return ids;
}

async function avatarDe(bd: Consultas, estudianteId: string, suyo: Set<string>): Promise<Avatar> {
  const [f] = await bd.query('select config from winay_scan.avatares where estudiante_id = $1', [estudianteId]);
  const a = { ...AVATAR_INICIAL, ...(f?.config ?? {}) } as Avatar;
  // Si algo guardado ya no es suyo, se quita en vez de fallar.
  return {
    ...a,
    ropa: suyo.has(a.ropa) ? a.ropa : AVATAR_INICIAL.ropa,
    accesorios: (a.accesorios ?? []).filter((x) => suyo.has(x)).slice(0, MAX_ACCESORIOS),
    mascota: a.mascota && suyo.has(a.mascota) ? a.mascota : null,
  };
}

export async function tienda(ctx: Contexto, estudianteId: string): Promise<Tienda> {
  await estudianteDe(ctx.bd, estudianteId);
  const suyo = await inventario(ctx.bd, estudianteId);
  const avatar = await avatarDe(ctx.bd, estudianteId, suyo);
  const puestos = new Set([avatar.ropa, ...avatar.accesorios, ...(avatar.mascota ? [avatar.mascota] : [])]);
  return {
    monedas: (await saldo(ctx.bd, estudianteId)).monedas,
    articulos: ARTICULOS.map((a) => ({ ...a, tiene: suyo.has(a.id), puesto: puestos.has(a.id) })),
  };
}

export async function comprar(ctx: Contexto, estudianteId: string, cuerpo: unknown): Promise<Tienda> {
  const articulo = ARTICULO.get(String((cuerpo as { articulo_id?: unknown } | null)?.articulo_id ?? ''));
  if (!articulo) throw noEncontrado('Ese artículo');
  await ctx.bd.transaccion(async (tx) => {
    await estudianteDe(tx, estudianteId);
    // Bloquea al estudiante mientras dura la compra: dos compras a la vez no pueden gastar las mismas monedas.
    await tx.query('select 1 from winay_core.usuarios where id = $1 for update', [estudianteId]);
    if (articulo.precio === null) throw estadoNoPermite('Ese artículo no se vende: se gana jugando.');
    if ((await inventario(tx, estudianteId)).has(articulo.id)) throw estadoNoPermite('Ya tienes ese artículo.');
    const { monedas } = await saldo(tx, estudianteId);
    if (monedas < articulo.precio) {
      throw new ErrorApi(409, 'saldo_insuficiente', `Te faltan ${articulo.precio - monedas} monedas. Juega o completa misiones para conseguirlas.`);
    }
    const nuevo = await tx.query(
      "insert into winay_scan.inventario (estudiante_id, articulo_id, precio, origen) values ($1, $2, $3, 'compra') on conflict do nothing returning articulo_id",
      [estudianteId, articulo.id, articulo.precio],
    );
    if (!nuevo.length) throw estadoNoPermite('Ya tienes ese artículo.');
  });
  return tienda(ctx, estudianteId);
}

export async function guardarAvatar(ctx: Contexto, estudianteId: string, cuerpo: unknown): Promise<Avatar> {
  await estudianteDe(ctx.bd, estudianteId);
  const a = (cuerpo ?? {}) as Partial<Avatar>;
  const suyo = await inventario(ctx.bd, estudianteId);
  const tipoDe = (id: unknown) => ARTICULO.get(String(id))?.tipo;
  if (!PIELES.includes(a.piel as any) || !PEINADOS.includes(a.peinado as any) || !COLORES_PELO.includes(a.color_pelo as any)) throw datosInvalidos('El aspecto del avatar no es válido.');
  if (tipoDe(a.ropa) !== 'ropa' || !suyo.has(a.ropa!)) throw datosInvalidos('Esa ropa todavía no es tuya.');
  const accesorios = Array.isArray(a.accesorios) ? [...new Set(a.accesorios)] : [];
  if (accesorios.length > MAX_ACCESORIOS) throw datosInvalidos(`Puedes llevar hasta ${MAX_ACCESORIOS} accesorios a la vez.`);
  if (accesorios.some((x) => tipoDe(x) !== 'accesorio' || !suyo.has(x))) throw datosInvalidos('Alguno de esos accesorios todavía no es tuyo.');
  if (a.mascota != null && (tipoDe(a.mascota) !== 'mascota' || !suyo.has(a.mascota))) throw datosInvalidos('Esa mascota todavía no es tuya.');
  const avatar: Avatar = { piel: a.piel!, peinado: a.peinado!, color_pelo: a.color_pelo!, ropa: a.ropa!, accesorios, mascota: a.mascota ?? null };
  await ctx.bd.query(
    'insert into winay_scan.avatares (estudiante_id, config) values ($1, $2) on conflict (estudiante_id) do update set config = excluded.config, actualizado_en = now()',
    [estudianteId, JSON.stringify(avatar)],
  );
  return avatar;
}

// ------------------------------------------------------------------ misiones diarias

const MISIONES: Pick<Mision, 'clave' | 'titulo' | 'meta' | 'monedas' | 'xp'>[] = [
  { clave: 'jugar_un_juego', titulo: 'Termina un juego', meta: 1, monedas: 20, xp: 10 },
  { clave: 'acertar_desafios', titulo: 'Acierta 5 desafíos', meta: 5, monedas: 25, xp: 15 },
  { clave: 'sin_pistas', titulo: 'Acierta 3 desafíos a la primera y sin pistas', meta: 3, monedas: 30, xp: 20 },
  { clave: 'hacer_un_repaso', titulo: 'Haz un repaso de lo que te cuesta', meta: 1, monedas: 30, xp: 20 },
];

async function misionesDe(bd: Consultas, estudianteId: string): Promise<Mision[]> {
  const [hoy] = await bd.query(
    `select
       (select count(*)::int from winay_scan.partidas t join winay_scan.partida_jugadores pj on pj.partida_id = t.id
          where pj.estudiante_id = $1 and t.estado = 'terminada' and t.terminada_en::date = current_date) as juegos,
       (select count(*)::int from winay_scan.partidas t join winay_scan.partida_jugadores pj on pj.partida_id = t.id
          where pj.estudiante_id = $1 and t.estado <> 'en_curso' and t.desafios is not null and t.terminada_en::date = current_date) as repasos,
       (select count(*)::int from winay_scan.intentos where estudiante_id = $1 and correcto and creado_en::date = current_date) as aciertos,
       (select count(*)::int from winay_scan.intentos where estudiante_id = $1 and correcto and numero = 1 and pistas_usadas = 0 and creado_en::date = current_date) as limpios`,
    [estudianteId],
  );
  const reclamadas = new Set((await bd.query('select clave from winay_scan.misiones_reclamadas where estudiante_id = $1 and dia = current_date', [estudianteId])).map((f) => f.clave));
  const avance: Record<Mision['clave'], number> = { jugar_un_juego: hoy!.juegos, acertar_desafios: hoy!.aciertos, sin_pistas: hoy!.limpios, hacer_un_repaso: hoy!.repasos };
  return MISIONES.map((m) => {
    const progreso = Math.min(avance[m.clave], m.meta);
    return { ...m, progreso, estado: reclamadas.has(m.clave) ? 'reclamada' : progreso >= m.meta ? 'cumplida' : 'en_curso' };
  });
}

export async function reclamarMision(ctx: Contexto, estudianteId: string, clave: string): Promise<InicioEstudiante> {
  await ctx.bd.transaccion(async (tx) => {
    await estudianteDe(tx, estudianteId);
    const mision = (await misionesDe(tx, estudianteId)).find((m) => m.clave === clave);
    if (!mision) throw noEncontrado('Esa misión');
    if (mision.estado === 'reclamada') throw estadoNoPermite('Ya recogiste hoy el premio de esa misión.');
    if (mision.estado !== 'cumplida') throw estadoNoPermite('Todavía no has completado esa misión.');
    const cobrada = await tx.query(
      'insert into winay_scan.misiones_reclamadas (estudiante_id, clave, dia, monedas, xp) values ($1, $2, current_date, $3, $4) on conflict do nothing returning clave',
      [estudianteId, clave, mision.monedas, mision.xp],
    );
    if (!cobrada.length) throw estadoNoPermite('Ya recogiste hoy el premio de esa misión.');
  });
  return inicio(ctx, estudianteId);
}

// ------------------------------------------------------------------ inicio

export async function inicio(ctx: Contexto, estudianteId: string): Promise<InicioEstudiante> {
  const bd = ctx.bd;
  const e = await estudianteDe(bd, estudianteId);
  const { xp, monedas } = await saldo(bd, estudianteId);
  const suyo = await inventario(bd, estudianteId);

  const dominio = await bd.query(
    `select c.clave, c.nombre, d.dominio, d.estado from winay_scan.dominio_conceptos d join winay_scan.conceptos c on c.id = d.concepto_id
     where d.estudiante_id = $1 order by d.actualizado_en desc`,
    [estudianteId],
  );
  const conceptos: DominioConcepto[] = dominio.map((f) => ({ concepto_id: f.clave, nombre: f.nombre, dominio: Number(f.dominio), estado: f.estado }));

  const materias = await bd.query(
    `select j.materia, count(*)::int as juegos,
       count(*) filter (where exists (
         select 1 from winay_scan.partidas t join winay_scan.partida_jugadores pj on pj.partida_id = t.id
         where t.publicacion_id = p.id and pj.estudiante_id = $1 and pj.completo))::int as jugados,
       coalesce(avg((select max(pj.precision_pct) from winay_scan.partidas t join winay_scan.partida_jugadores pj on pj.partida_id = t.id
         where t.publicacion_id = p.id and pj.estudiante_id = $1 and t.desafios is null)), 0)::float as mejor
     from winay_scan.publicaciones p join winay_scan.juegos j on j.id = p.juego_id and j.estado = 'publicado'
     join winay_core.aula_estudiantes ae on ae.aula_id = p.aula_id and ae.estudiante_id = $1
     where p.activa group by j.materia order by j.materia`,
    [estudianteId],
  );

  // Racha: días seguidos con alguna partida terminada, hasta hoy (o hasta ayer si hoy aún no jugó).
  const dias = (await bd.query(
    `select distinct (current_date - t.terminada_en::date)::int as hace from winay_scan.partidas t join winay_scan.partida_jugadores pj on pj.partida_id = t.id
     where pj.estudiante_id = $1 and t.estado <> 'en_curso' and t.terminada_en is not null order by hace limit 60`,
    [estudianteId],
  )).map((f) => f.hace as number);
  let racha = 0;
  for (let d = dias[0] === 0 ? 0 : 1; dias.includes(d); d++) racha++;

  return {
    estudiante: { id: e.id, nombre: e.nombre, aula: { id: e.aula_id ?? '', nombre: e.aula ?? '' } },
    nivel: nivelDe(xp),
    monedas,
    avatar: await avatarDe(bd, estudianteId, suyo),
    misiones: await misionesDe(bd, estudianteId),
    materias: materias.map((m) => ({ materia: m.materia, juegos: m.juegos, jugados: m.jugados, progreso_pct: Math.round(m.mejor) })),
    progreso_pct: conceptos.length ? Math.round((conceptos.reduce((s, c) => s + c.dominio, 0) / conceptos.length) * 100) : null,
    conceptos,
    racha_dias: racha,
  };
}

// ------------------------------------------------------------------ inicio del docente

export async function resumenDocente(ctx: Contexto, docenteId: string): Promise<ResumenDocente> {
  const bd = ctx.bd;
  const [docente] = await bd.query('select id, nombre from winay_core.usuarios where id = $1', [docenteId]);
  const aulas = await bd.query(
    `select a.id, a.nombre,
       (select count(*)::int from winay_core.aula_estudiantes ae where ae.aula_id = a.id) as estudiantes,
       (select avg(pj.precision_pct)::float from winay_scan.partida_jugadores pj join winay_scan.partidas t on t.id = pj.partida_id
          join winay_scan.publicaciones p on p.id = t.publicacion_id where p.aula_id = a.id and t.estado <> 'en_curso') as promedio
     from winay_core.aulas a where a.docente_id = $1 order by a.nombre`,
    [docenteId],
  );
  const salida: ResumenDocente['aulas'] = [];
  for (const a of aulas) {
    const refuerzo = await bd.query(
      `select u.id, u.nombre, array_agg(distinct c.nombre) as conceptos from winay_core.aula_estudiantes ae
       join winay_core.usuarios u on u.id = ae.estudiante_id
       join winay_scan.dominio_conceptos d on d.estudiante_id = u.id and d.estado = 'con_dificultad'
       join winay_scan.conceptos c on c.id = d.concepto_id
       where ae.aula_id = $1 group by u.id, u.nombre order by u.nombre`,
      [a.id],
    );
    salida.push({
      id: a.id, nombre: a.nombre, estudiantes: a.estudiantes, promedio: a.promedio === null ? null : Math.round(a.promedio),
      requieren_refuerzo: refuerzo.map((r) => ({ id: r.id, nombre: r.nombre, conceptos: r.conceptos })),
    });
  }
  const [n] = await bd.query(
    `select
       (select count(*)::int from winay_scan.materiales where docente_id = $1 and estado <> 'archivado') as materiales,
       (select count(*)::int from winay_scan.materiales where docente_id = $1 and estado = 'contenido_por_confirmar') as por_revisar,
       (select count(*)::int from winay_scan.juegos where docente_id = $1 and estado = 'en_revision') as en_revision,
       (select count(*)::int from winay_scan.juegos where docente_id = $1 and estado = 'publicado') as publicados`,
    [docenteId],
  );
  return {
    docente: { id: docente!.id, nombre: docente!.nombre }, aulas: salida,
    materiales: n!.materiales, materiales_por_revisar: n!.por_revisar, juegos_en_revision: n!.en_revision, juegos_publicados: n!.publicados,
  };
}
