import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Rol, Sesion, UsuarioSesion } from '../compartido/api-escuela.ts';
import { AULA_DEMO, DOCENTE_DEMO, type Consultas } from './bd.ts';
import type { Contexto } from './contexto.ts';
import { ErrorApi, datosInvalidos, exigirUuid, noEncontrado } from './errores.ts';

// Cuentas e inicio de sesión.
//
//   · Docentes y psicólogos entran con correo y contraseña; los estudiantes, con el código de su
//     curso, su nombre y un PIN. Contraseñas y PIN se guardan solo como huella scrypt con sal.
//   · La sesión es un token aleatorio en una cookie HttpOnly y SameSite=Strict; en la base queda
//     únicamente su sha256, así que una copia de la base no sirve para suplantar a nadie.
//   · Cada grupo de rutas exige su rol (ver permisoPara). No hay registro público.

const COOKIE = 'winay_sesion';
const HORAS_SESION = 12;
const PSICOLOGO_DEMO = '00000000-0000-4000-8000-0000000000d1';

// ------------------------------------------------------------------ claves

const sha256 = (texto: string) => createHash('sha256').update(texto).digest('hex');

function derivar(clave: string, sal: Buffer): Promise<Buffer> {
  return new Promise((ok, mal) => scrypt(clave.normalize('NFKC'), sal, 32, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? mal(e) : ok(k))));
}

export async function huellaDeClave(clave: string): Promise<string> {
  const sal = randomBytes(16);
  return `scrypt$${sal.toString('hex')}$${(await derivar(clave, sal)).toString('hex')}`;
}

async function claveCorrecta(clave: string, guardada: string): Promise<boolean> {
  const [, sal, esperada] = guardada.split('$');
  if (!sal || !esperada) return false;
  const obtenida = await derivar(clave, Buffer.from(sal, 'hex'));
  const b = Buffer.from(esperada, 'hex');
  return obtenida.length === b.length && timingSafeEqual(obtenida, b);
}

// Se compara contra esta huella cuando la cuenta no existe, para que responder tarde lo mismo.
const HUELLA_VACIA = huellaDeClave(randomBytes(12).toString('hex'));

export const pinAleatorio = () => String(randomInt(0, 10000)).padStart(4, '0');
const claveAleatoria = () => randomBytes(9).toString('base64url');
export const codigoDeAula = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(0, 32)]).join('');

// ------------------------------------------------------------------ intentos fallidos

const MAX_INTENTOS = 6;
const VENTANA_MS = 10 * 60 * 1000;
const fallos = new Map<string, { n: number; hasta: number }>();

function exigirSinBloqueo(clave: string) {
  const f = fallos.get(clave);
  if (f && f.hasta > Date.now() && f.n >= MAX_INTENTOS) {
    throw new ErrorApi(429, 'demasiados_intentos', 'Demasiados intentos seguidos. Espera unos minutos y vuelve a probar.');
  }
}
function anotarFallo(clave: string) {
  const f = fallos.get(clave);
  if (!f || f.hasta <= Date.now()) fallos.set(clave, { n: 1, hasta: Date.now() + VENTANA_MS });
  else f.n += 1;
  if (fallos.size > 5000) for (const [k, v] of fallos) if (v.hasta <= Date.now()) fallos.delete(k);
}

// ------------------------------------------------------------------ sesión

const contextoDePeticion = new AsyncLocalStorage<{ usuario: UsuarioSesion | null }>();

/** Quién hace la petición en curso. null si no hay sesión (o si el servidor corre sin cuentas). */
export const usuarioActual = (): UsuarioSesion | null => contextoDePeticion.getStore()?.usuario ?? null;
/** Identidades cuando el servidor corre sin cuentas (solo en las pruebas automáticas). */
export const docenteActual = (): string => usuarioActual()?.id ?? DOCENTE_DEMO;
export const psicologoActual = (): string => usuarioActual()?.id ?? PSICOLOGO_DEMO;

function tokenDe(peticion: FastifyRequest): string | null {
  const cabecera = peticion.headers.cookie ?? '';
  for (const parte of cabecera.split(';')) {
    const [nombre, ...valor] = parte.trim().split('=');
    if (nombre === COOKIE) return /^[A-Za-z0-9_-]{20,100}$/.test(valor.join('=')) ? valor.join('=') : null;
  }
  return null;
}

async function aUsuario(bd: Consultas, id: string): Promise<UsuarioSesion | null> {
  const [u] = await bd.query(
    `select u.id, u.nombre, u.rol, a.id as aula_id, a.nombre as aula from winay_core.usuarios u
     left join winay_core.aula_estudiantes ae on ae.estudiante_id = u.id and u.rol = 'estudiante'
     left join winay_core.aulas a on a.id = ae.aula_id where u.id = $1 limit 1`,
    [id],
  );
  if (!u || !['docente', 'psicologo', 'estudiante'].includes(u.rol)) return null;
  return { id: u.id, nombre: u.nombre, rol: u.rol as Rol, ...(u.rol === 'estudiante' && u.aula_id ? { aula: { id: u.aula_id, nombre: u.aula } } : {}) };
}

async function usuarioDeSesion(ctx: Contexto, peticion: FastifyRequest): Promise<UsuarioSesion | null> {
  const token = tokenDe(peticion);
  if (!token) return null;
  const [s] = await ctx.bd.query('select usuario_id from winay_core.sesiones where token_hash = $1 and expira_en > now()', [sha256(token)]);
  return s ? aUsuario(ctx.bd, s.usuario_id) : null;
}

async function abrirSesion(ctx: Contexto, peticion: FastifyRequest, respuesta: FastifyReply, usuarioId: string): Promise<Sesion> {
  const token = randomBytes(32).toString('base64url');
  await ctx.bd.query("delete from winay_core.sesiones where expira_en <= now()");
  await ctx.bd.query(`insert into winay_core.sesiones (token_hash, usuario_id, expira_en) values ($1, $2, now() + interval '${HORAS_SESION} hours')`, [sha256(token), usuarioId]);
  // "Secure" siempre que la petición llegue por https (directo o tras un proxy).
  const segura = peticion.protocol === 'https' || peticion.headers['x-forwarded-proto'] === 'https';
  respuesta.header('set-cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${HORAS_SESION * 3600}${segura ? '; Secure' : ''}`);
  return { usuario: (await aUsuario(ctx.bd, usuarioId))! };
}

const CREDENCIALES = () => new ErrorApi(401, 'credenciales_invalidas', 'Los datos no coinciden. Revísalos y vuelve a intentarlo.');

// ------------------------------------------------------------------ permisos

/** Qué rol exige una ruta. null = pública. */
function permisoPara(url: string): Rol | 'cualquiera' | null {
  if (url.startsWith('/api/sesion/cambiar-clave') || url.startsWith('/api/avisos')) return 'cualquiera';
  if (url.startsWith('/api/sesion') || url.startsWith('/internal')) return null;
  if (url.startsWith('/api/scan')) return 'docente';
  if (url.startsWith('/api/bienestar')) return 'psicologo';
  if (url.startsWith('/api/aula')) return 'estudiante';
  return null;
}

const SIN_SESION = () => new ErrorApi(401, 'sin_sesion', 'Tu sesión terminó. Vuelve a entrar.');
const SIN_PERMISO = () => new ErrorApi(403, 'sin_permiso', 'Esta cuenta no tiene permiso para eso.');

export function registrarCuentas(app: FastifyInstance, ctx: Contexto) {
  const conCuentas = !ctx.config.sinCuentas;

  // Cada petición lleva consigo quién la hace; los servicios lo leen con usuarioActual().
  app.addHook('onRequest', (peticion, _respuesta, hecho) => {
    contextoDePeticion.run({ usuario: null }, hecho);
    void peticion;
  });

  app.addHook('preHandler', async (peticion) => {
    if (!conCuentas) return;
    const ruta = peticion.url.split('?')[0]!;

    // Una petición que cambia datos debe venir de la propia aplicación, no de otra página.
    const origen = peticion.headers.origin;
    if (origen && peticion.method !== 'GET' && peticion.method !== 'HEAD') {
      let mismo = false;
      try {
        mismo = new URL(origen).host === (peticion.headers['x-forwarded-host'] ?? peticion.headers.host);
      } catch { /* origen ilegible: se rechaza */ }
      if (!mismo) throw SIN_PERMISO();
    }

    const exigido = permisoPara(ruta);
    const usuario = await usuarioDeSesion(ctx, peticion);
    contextoDePeticion.getStore()!.usuario = usuario;
    if (!exigido) return;
    if (!usuario) throw SIN_SESION();
    if (exigido !== 'cualquiera' && usuario.rol !== exigido) throw SIN_PERMISO();

    if (usuario.rol === 'estudiante') {
      // Un estudiante solo llega a lo suyo.
      const propio = /^\/api\/aula\/estudiantes\/([^/]+)/.exec(ruta);
      if (propio && propio[1]!.toLowerCase() !== usuario.id) throw SIN_PERMISO();
      if (ruta === '/api/aula/estudiantes') throw SIN_PERMISO();
      const partida = /^\/api\/aula\/partidas\/([^/]+)/.exec(ruta);
      if (partida) {
        const [suya] = await ctx.bd.query('select 1 from winay_scan.partida_jugadores where partida_id = $1 and estudiante_id = $2', [exigirUuid(partida[1], 'La partida'), usuario.id]);
        if (!suya) throw noEncontrado('La partida');
      } else if (ruta === '/api/aula/partidas' && (peticion.body as { estudiante_id?: string } | null)?.estudiante_id !== usuario.id) {
        throw SIN_PERMISO();
      }
    }
  });

  app.get('/api/sesion', async (): Promise<Sesion> => {
    if (!conCuentas) throw noEncontrado('La sesión'); // sin cuentas, la interfaz usa su modo antiguo
    const usuario = usuarioActual();
    if (!usuario) throw SIN_SESION();
    return { usuario };
  });

  app.post('/api/sesion/entrar', async (peticion, respuesta) => {
    const { correo, clave, rol } = (peticion.body ?? {}) as { correo?: unknown; clave?: unknown; rol?: unknown };
    if (typeof correo !== 'string' || typeof clave !== 'string' || !correo.trim() || !clave) throw datosInvalidos('Escribe tu correo y tu contraseña.');
    const limpio = correo.trim().toLowerCase().slice(0, 200);
    const llave = `c:${limpio}:${peticion.ip}`;
    exigirSinBloqueo(llave);
    const [cuenta] = await ctx.bd.query(
      "select c.usuario_id, c.clave_hash, u.rol from winay_core.cuentas c join winay_core.usuarios u on u.id = c.usuario_id where c.correo = $1 and u.rol in ('docente', 'psicologo')",
      [limpio],
    );
    if (!(await claveCorrecta(clave.slice(0, 200), cuenta?.clave_hash ?? (await HUELLA_VACIA))) || !cuenta) {
      anotarFallo(llave);
      throw CREDENCIALES();
    }
    fallos.delete(llave);
    // Cada cuenta entra por su puerta: con la contraseña correcta pero en el formulario del otro rol no se abre sesión,
    // y se dice por dónde es (ya demostró que la cuenta es suya, así que no se revela nada a un extraño).
    if ((rol === 'docente' || rol === 'psicologo') && cuenta.rol !== rol) {
      throw new ErrorApi(403, 'rol_distinto', cuenta.rol === 'docente'
        ? 'Esta cuenta es de docente. Entra por «Soy docente».'
        : 'Esta cuenta es de psicólogo o psicóloga. Entra por «Soy psicólogo o psicóloga».', [cuenta.rol]);
    }
    return abrirSesion(ctx, peticion, respuesta, cuenta.usuario_id);
  });

  app.get<{ Params: { codigo: string } }>('/api/sesion/aula/:codigo', async (peticion) => {
    const llave = `a:${peticion.ip}`;
    exigirSinBloqueo(llave);
    const [aula] = await ctx.bd.query('select id, nombre from winay_core.aulas where codigo = $1', [String(peticion.params.codigo).trim().toUpperCase().slice(0, 12)]);
    if (!aula) {
      anotarFallo(llave); // para que no se puedan probar códigos al azar
      throw new ErrorApi(404, 'no_encontrado', 'No hay ningún curso con ese código. Revísalo con tu docente.');
    }
    const estudiantes = await ctx.bd.query(
      'select u.id, u.nombre from winay_core.aula_estudiantes ae join winay_core.usuarios u on u.id = ae.estudiante_id where ae.aula_id = $1 order by u.nombre',
      [aula.id],
    );
    return { aula: { nombre: aula.nombre }, estudiantes: estudiantes.map((e) => ({ id: e.id, nombre: e.nombre })) };
  });

  app.post('/api/sesion/entrar-estudiante', async (peticion, respuesta) => {
    const { codigo_aula, estudiante_id, pin } = (peticion.body ?? {}) as { codigo_aula?: unknown; estudiante_id?: unknown; pin?: unknown };
    if (typeof codigo_aula !== 'string' || typeof estudiante_id !== 'string' || typeof pin !== 'string') throw datosInvalidos('Faltan datos para entrar.');
    const llave = `e:${estudiante_id}`;
    exigirSinBloqueo(llave);
    const [cuenta] = await ctx.bd.query(
      `select c.usuario_id, c.clave_hash from winay_core.cuentas c
       join winay_core.aula_estudiantes ae on ae.estudiante_id = c.usuario_id join winay_core.aulas a on a.id = ae.aula_id
       where c.usuario_id::text = $1 and a.codigo = $2`,
      [estudiante_id.toLowerCase().slice(0, 40), codigo_aula.trim().toUpperCase().slice(0, 12)],
    );
    if (!(await claveCorrecta(pin.slice(0, 12), cuenta?.clave_hash ?? (await HUELLA_VACIA))) || !cuenta) {
      anotarFallo(llave);
      throw new ErrorApi(401, 'credenciales_invalidas', 'Ese PIN no es. Prueba otra vez o pídele ayuda a tu docente.');
    }
    fallos.delete(llave);
    return abrirSesion(ctx, peticion, respuesta, cuenta.usuario_id);
  });

  app.post('/api/sesion/salir', async (peticion, respuesta) => {
    const token = tokenDe(peticion);
    if (token) await ctx.bd.query('delete from winay_core.sesiones where token_hash = $1', [sha256(token)]);
    respuesta.header('set-cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`).code(204);
  });

  app.post('/api/sesion/cambiar-clave', async (peticion, respuesta) => {
    const usuario = usuarioActual();
    if (!usuario || usuario.rol === 'estudiante') throw SIN_PERMISO();
    const { actual, nueva } = (peticion.body ?? {}) as { actual?: unknown; nueva?: unknown };
    if (typeof actual !== 'string' || typeof nueva !== 'string') throw datosInvalidos('Escribe tu contraseña actual y la nueva.');
    if (nueva.length < 8 || nueva.length > 200) throw datosInvalidos('La contraseña nueva debe tener al menos 8 caracteres.');
    const llave = `k:${usuario.id}`;
    exigirSinBloqueo(llave);
    const [cuenta] = await ctx.bd.query('select clave_hash from winay_core.cuentas where usuario_id = $1', [usuario.id]);
    if (!cuenta || !(await claveCorrecta(actual, cuenta.clave_hash))) {
      anotarFallo(llave);
      throw new ErrorApi(401, 'credenciales_invalidas', 'La contraseña actual no es correcta.');
    }
    await ctx.bd.query('update winay_core.cuentas set clave_hash = $2, actualizada_en = now() where usuario_id = $1', [usuario.id, await huellaDeClave(nueva)]);
    // Cambiar la contraseña cierra las demás sesiones abiertas de esa cuenta.
    await ctx.bd.query('delete from winay_core.sesiones where usuario_id = $1 and token_hash <> $2', [usuario.id, sha256(tokenDe(peticion) ?? '')]);
    respuesta.code(204);
  });
}

// ------------------------------------------------------------------ cuentas de demostración

/**
 * Crea las cuentas de demostración que falten (docente, psicóloga y los tres estudiantes), con claves
 * aleatorias, y las deja escritas en un archivo dentro de la carpeta de datos. No toca cuentas que ya existan.
 */
export async function sembrarCuentasDemo(ctx: Contexto): Promise<string | null> {
  const crear = async (usuarioId: string, correo: string | null, clave: string) =>
    (await ctx.bd.query(
      'insert into winay_core.cuentas (usuario_id, correo, clave_hash) values ($1, $2, $3) on conflict (usuario_id) do nothing returning usuario_id',
      [usuarioId, correo, await huellaDeClave(clave)],
    )).length > 0;

  const adultos: string[] = [];
  for (const [id, correo, rotulo] of [[DOCENTE_DEMO, 'docente@winay.demo', 'Docente'], [PSICOLOGO_DEMO, 'psicologia@winay.demo', 'Psicóloga']] as const) {
    const clave = claveAleatoria();
    if (await crear(id, correo, clave)) adultos.push(`- ${rotulo}: ${correo} · contraseña: ${clave}`);
  }

  const estudiantes = await ctx.bd.query(
    `select u.id, u.nombre, a.nombre as aula, a.codigo from winay_core.aula_estudiantes ae
     join winay_core.usuarios u on u.id = ae.estudiante_id join winay_core.aulas a on a.id = ae.aula_id
     where ae.aula_id = $1 order by u.nombre`,
    [AULA_DEMO],
  );
  const pines: string[] = [];
  for (const e of estudiantes) {
    const pin = pinAleatorio();
    if (await crear(e.id, null, pin)) pines.push(`- ${e.nombre} · PIN: ${pin}`);
  }

  if ((!adultos.length && !pines.length) || !ctx.config.dirDatos) return null;
  const lineas = [
    '# Cuentas de demostración de Wiñay',
    '',
    'Creadas automáticamente al arrancar en modo de demostración. Son solo para probar en este equipo.',
    'Si borras la carpeta de datos, se crean otras nuevas con claves distintas.',
    '',
    ...(adultos.length ? ['## Docente y psicóloga (entran con correo y contraseña)', '', ...adultos, ''] : []),
    ...(pines.length ? ['## Estudiantes (entran con el código del curso, su nombre y su PIN)', '', `- Curso: ${estudiantes[0]!.aula} · código: ${estudiantes[0]!.codigo}`, ...pines, ''] : []),
  ];
  const ruta = path.join(ctx.config.dirDatos, 'CUENTAS-DEMO.md');
  mkdirSync(ctx.config.dirDatos, { recursive: true });
  writeFileSync(ruta, lineas.join('\n'), { encoding: 'utf8', flag: 'a' });
  return ruta;
}

/** Una cuenta que se deja creada al arrancar. La clave llega ya como huella: nunca en claro. */
export interface CuentaInicial {
  rol: 'docente' | 'psicologo' | 'estudiante';
  correo?: string;
  nombre?: string;
  huella: string;
}

/**
 * Crea (o actualiza) las primeras cuentas de una instalación, a partir de WINAY_CUENTAS_INICIALES.
 * El docente y el psicólogo son los usuarios iniciales; el estudiante se busca por su nombre en el curso inicial.
 */
export async function fijarCuentasIniciales(ctx: Contexto, json: string | undefined): Promise<number> {
  let cuentas: CuentaInicial[];
  try {
    cuentas = JSON.parse(json ?? '[]') as CuentaInicial[];
  } catch {
    return 0;
  }
  let hechas = 0;
  for (const c of Array.isArray(cuentas) ? cuentas : []) {
    if (typeof c?.huella !== 'string' || !c.huella.startsWith('scrypt$')) continue;
    let usuarioId: string | undefined = c.rol === 'docente' ? DOCENTE_DEMO : c.rol === 'psicologo' ? PSICOLOGO_DEMO : undefined;
    if (c.rol === 'estudiante') {
      [{ id: usuarioId } = { id: undefined }] = await ctx.bd.query("select id from winay_core.usuarios where rol = 'estudiante' and nombre = $1 order by id limit 1", [c.nombre ?? '']);
    }
    if (!usuarioId) continue;
    await ctx.bd.query(
      `insert into winay_core.cuentas (usuario_id, correo, clave_hash) values ($1, $2, $3)
       on conflict (usuario_id) do update set correo = excluded.correo, clave_hash = excluded.clave_hash, actualizada_en = now()
       where winay_core.cuentas.clave_hash is distinct from excluded.clave_hash`,
      [usuarioId, c.rol === 'estudiante' ? null : (c.correo ?? '').trim().toLowerCase(), c.huella],
    );
    hechas += 1;
  }
  return hechas;
}
