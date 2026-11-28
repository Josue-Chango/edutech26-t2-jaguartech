// Llamadas del estudiante al servidor: la sesión (/api/sesion) y su aula (/api/aula),
// tipadas con compartido/api-juegos.ts, api-estudiante.ts, api-bienestar.ts y api-escuela.ts.
import { nombreTrasReducir, reducirImagen } from '../reducir.ts';
import type {
  IntentoEnviado,
  JuegoEnAula,
  PartidaIniciada,
  ProgresoEstudiante,
  ResultadoIntento,
  ResultadoPartida,
} from '../../../compartido/api-juegos.ts';
import type { Avatar, InicioEstudiante, Mision, Tienda } from '../../../compartido/api-estudiante.ts';
import type { AyudaEstudiante, Logro, NuevaSolicitud } from '../../../compartido/api-bienestar.ts';
import type { ArchivoEntrega, Sesion, TareaEstudiante } from '../../../compartido/api-escuela.ts';

const BASE = '/api/aula';
const BASE_SESION = '/api/sesion';

/** Error de una llamada. `message` es el `error.mensaje` de la API cuando el servidor lo envía. */
export class ErrorAula extends Error {
  codigo: string;
  estado: number;

  constructor(mensaje: string, codigo: string, estado: number) {
    super(mensaje);
    this.name = 'ErrorAula';
    this.codigo = codigo;
    this.estado = estado;
  }
}

export function mensajeDeError(error: unknown): string {
  if (error instanceof ErrorAula) return error.message;
  return 'Algo no salió bien. Vuelve a intentarlo.';
}

function leerError(cuerpo: unknown): { codigo: string; mensaje: string } | null {
  if (typeof cuerpo !== 'object' || cuerpo === null || !('error' in cuerpo)) return null;
  const error = (cuerpo as { error: unknown }).error;
  if (typeof error !== 'object' || error === null) return null;
  const { codigo, mensaje } = error as { codigo?: unknown; mensaje?: unknown };
  if (typeof mensaje !== 'string' || !mensaje) return null;
  return { codigo: typeof codigo === 'string' ? codigo : 'desconocido', mensaje };
}

// Cualquier llamada que el servidor rechace con 401 "sin_sesion" avisa aquí: la app vuelve a la entrada.
let avisarSinSesion: (() => void) | null = null;

/** Registra quién se entera de que la sesión ya no vale. Devuelve cómo dejar de escuchar. */
export function alPerderSesion(aviso: () => void): () => void {
  avisarSinSesion = aviso;
  return () => {
    if (avisarSinSesion === aviso) avisarSinSesion = null;
  };
}

interface Opciones {
  metodo?: 'GET' | 'POST' | 'PUT';
  /** Objeto: se envía como JSON. FormData: se envía como multipart (el navegador pone la cabecera). */
  cuerpo?: unknown;
  /** La respuesta correcta puede venir vacía (204). */
  sinDatos?: boolean;
  /** Llamadas de la propia entrada: un 401 ahí es una respuesta normal y no debe avisar a nadie. */
  silencioso?: boolean;
}

async function llamar<T>(url: string, { metodo, cuerpo, sinDatos = false, silencioso = false }: Opciones = {}): Promise<T> {
  // La sesión viaja en una cookie del mismo origen: el navegador la envía sola.
  const opciones: RequestInit = { method: metodo ?? (cuerpo === undefined ? 'GET' : 'POST'), credentials: 'same-origin' };
  if (cuerpo instanceof FormData) {
    opciones.body = cuerpo;
  } else if (cuerpo !== undefined) {
    opciones.headers = { 'Content-Type': 'application/json' };
    opciones.body = JSON.stringify(cuerpo);
  }

  let respuesta: Response;
  try {
    respuesta = await fetch(url, opciones);
  } catch {
    throw new ErrorAula('No hay conexión con el servidor. Revisa tu internet y vuelve a intentarlo.', 'sin_conexion', 0);
  }

  const texto = await respuesta.text().catch(() => '');
  let datos: unknown = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    datos = null;
  }

  if (!respuesta.ok) {
    const error = leerError(datos);
    if (respuesta.status === 401 && error?.codigo === 'sin_sesion' && !silencioso) avisarSinSesion?.();
    if (error) throw new ErrorAula(error.mensaje, error.codigo, respuesta.status);
    throw new ErrorAula(
      `El servidor no respondió como se esperaba (código ${respuesta.status}). Vuelve a intentarlo en un momento.`,
      'respuesta_inesperada',
      respuesta.status,
    );
  }
  if (sinDatos) return undefined as T;
  if (datos === null) {
    throw new ErrorAula('El servidor respondió sin datos. Vuelve a intentarlo en un momento.', 'respuesta_inesperada', respuesta.status);
  }
  return datos as T;
}

function pedir<T>(ruta: string, cuerpo?: unknown, metodo: 'POST' | 'PUT' = 'POST'): Promise<T> {
  return llamar<T>(BASE + ruta, cuerpo === undefined ? {} : { metodo, cuerpo });
}

const seg = encodeURIComponent;

// ------------------------------------------------------------------ sesión

/** Lo que el estudiante ve de su curso antes de entrar: el nombre del curso y la lista de nombres. */
export interface AulaParaEntrar {
  aula: { nombre: string };
  estudiantes: { id: string; nombre: string }[];
}

/**
 * Quién tiene la sesión abierta. null si nadie (401). Cualquier otro fallo se lanza como ErrorAula.
 */
export async function obtenerSesion(): Promise<Sesion | null> {
  try {
    return await llamar<Sesion>(BASE_SESION, { silencioso: true });
  } catch (error) {
    if (error instanceof ErrorAula && error.estado === 401) return null;
    throw error;
  }
}

/** 404 con su mensaje si el código no existe. */
export function buscarAula(codigo: string): Promise<AulaParaEntrar> {
  return llamar<AulaParaEntrar>(`${BASE_SESION}/aula/${seg(codigo)}`, { silencioso: true });
}

/** 401 si el PIN no es el suyo; 429 si hubo demasiados intentos. El mensaje viene del servidor. */
export function entrarEstudiante(codigoAula: string, estudianteId: string, pin: string): Promise<Sesion> {
  return llamar<Sesion>(`${BASE_SESION}/entrar-estudiante`, { cuerpo: { codigo_aula: codigoAula, estudiante_id: estudianteId, pin }, silencioso: true });
}

export function salirDeSesion(): Promise<void> {
  return llamar<void>(`${BASE_SESION}/salir`, { metodo: 'POST', sinDatos: true, silencioso: true });
}

// ------------------------------------------------------------------ juegos y progreso

export async function listarJuegos(estudianteId: string): Promise<JuegoEnAula[]> {
  return (await pedir<{ juegos: JuegoEnAula[] }>(`/estudiantes/${seg(estudianteId)}/juegos`)).juegos;
}

export function obtenerProgreso(estudianteId: string): Promise<ProgresoEstudiante> {
  return pedir<ProgresoEstudiante>(`/estudiantes/${seg(estudianteId)}/progreso`);
}

// ------------------------------------------------------------------ inicio, misiones, avatar y tienda

export function obtenerInicio(estudianteId: string): Promise<InicioEstudiante> {
  return pedir<InicioEstudiante>(`/estudiantes/${seg(estudianteId)}/inicio`);
}

/** Recoge el premio de una misión cumplida. Devuelve el inicio al día (monedas, nivel y misiones). */
export function reclamarMision(estudianteId: string, clave: Mision['clave']): Promise<InicioEstudiante> {
  return pedir<InicioEstudiante>(`/estudiantes/${seg(estudianteId)}/misiones/${seg(clave)}/reclamar`, {});
}

export function obtenerTienda(estudianteId: string): Promise<Tienda> {
  return pedir<Tienda>(`/estudiantes/${seg(estudianteId)}/tienda`);
}

/** 409 saldo_insuficiente si no le alcanzan las monedas (ErrorAula con ese código y su mensaje). */
export function comprarArticulo(estudianteId: string, articuloId: string): Promise<Tienda> {
  return pedir<Tienda>(`/estudiantes/${seg(estudianteId)}/tienda/comprar`, { articulo_id: articuloId });
}

export function guardarAvatar(estudianteId: string, avatar: Avatar): Promise<Avatar> {
  return pedir<Avatar>(`/estudiantes/${seg(estudianteId)}/avatar`, avatar, 'PUT');
}

// ------------------------------------------------------------------ pedir ayuda y logros

export function obtenerAyuda(estudianteId: string): Promise<AyudaEstudiante> {
  return pedir<AyudaEstudiante>(`/estudiantes/${seg(estudianteId)}/ayuda`);
}

/** Envía el aviso al psicólogo del colegio. 409 estado_no_permite si ya tiene uno abierto. */
export function pedirAyuda(estudianteId: string, solicitud: NuevaSolicitud): Promise<AyudaEstudiante> {
  return pedir<AyudaEstudiante>(`/estudiantes/${seg(estudianteId)}/ayuda`, solicitud);
}

export async function obtenerLogros(estudianteId: string): Promise<Logro[]> {
  return (await pedir<{ logros: Logro[] }>(`/estudiantes/${seg(estudianteId)}/logros`)).logros;
}

// ------------------------------------------------------------------ tareas

export async function listarTareas(estudianteId: string): Promise<TareaEstudiante[]> {
  return (await pedir<{ tareas: TareaEstudiante[] }>(`/estudiantes/${seg(estudianteId)}/tareas`)).tareas;
}

/**
 * Entrega o reemplaza la entrega: texto (opcional) y hasta LIMITES_ENTREGA.max_archivos imágenes JPG o PNG.
 * 409 estado_no_permite si el docente ya la revisó.
 */
export async function entregarTarea(estudianteId: string, tareaId: string, texto: string, archivos: File[]): Promise<TareaEstudiante> {
  const formulario = new FormData();
  if (texto) formulario.append('texto', texto);
  // Hasta cinco fotos en una sola petición: cada una se reduce para que entre todas quepan.
  for (const archivo of archivos) {
    const contenido = await reducirImagen(archivo, 700_000);
    formulario.append('archivo', contenido, nombreTrasReducir(archivo.name, archivo, contenido));
  }
  return llamar<TareaEstudiante>(`${BASE}/estudiantes/${seg(estudianteId)}/tareas/${seg(tareaId)}/entrega`, { metodo: 'PUT', cuerpo: formulario });
}

/** Dónde se ve una imagen de su entrega. Si el servidor ya da una URL del estudiante, se usa tal cual. */
export function urlArchivoEntrega(estudianteId: string, archivo: ArchivoEntrega): string {
  const propia = `${BASE}/estudiantes/${seg(estudianteId)}/entregas/archivos/`;
  if (typeof archivo.url === 'string' && archivo.url.startsWith(propia)) return archivo.url;
  return propia + seg(archivo.id);
}

// ------------------------------------------------------------------ partidas

/**
 * Con `refuerzo`, empieza un repaso a medida. Si ese estudiante no tiene nada que reforzar ahí, el servidor
 * responde 409 (ErrorAula con estado 409 y su mensaje).
 */
export function iniciarPartida(publicacionId: string, estudianteId: string, refuerzo = false): Promise<PartidaIniciada> {
  return pedir<PartidaIniciada>('/partidas', {
    publicacion_id: publicacionId,
    estudiante_id: estudianteId,
    ...(refuerzo ? { refuerzo: true } : {}),
  });
}

/** El servidor decide si es correcto; su respuesta se entrega tal cual al reproductor. */
export function enviarIntento(partidaId: string, intento: IntentoEnviado): Promise<ResultadoIntento> {
  return pedir<ResultadoIntento>(`/partidas/${seg(partidaId)}/intentos`, intento);
}

export function terminarPartida(partidaId: string, completo: boolean): Promise<ResultadoPartida> {
  return pedir<ResultadoPartida>(`/partidas/${seg(partidaId)}/terminar`, { completo });
}

/** URL de imagen de un recurso "material:<archivo_id>" de un juego publicado. null para cualquier otro recurso. */
export function urlRecurso(recurso: string, publicacionId: string): string | null {
  const prefijo = 'material:';
  if (!recurso.startsWith(prefijo)) return null;
  const archivoId = recurso.slice(prefijo.length);
  if (!archivoId) return null;
  return `${BASE}/recursos/${seg(archivoId)}?publicacion_id=${seg(publicacionId)}`;
}
