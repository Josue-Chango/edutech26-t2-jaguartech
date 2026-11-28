// Llamadas del psicólogo al servidor: sesión, bandeja de avisos y seguimiento de estudiantes.
// La sesión viaja en una cookie que el navegador envía sola: aquí no se guarda ni se lee ningún token,
// y nada de lo que llega (avisos, notas, estudiantes) se escribe en el almacenamiento del navegador.
import type { BandejaPsicologo, EstadoSolicitud, SolicitudParaPsicologo } from '../../../compartido/api-bienestar.ts';
import type { EstudianteResumen, NotaSeguimiento, Seguimiento, Sesion } from '../../../compartido/api-escuela.ts';

/** Error devuelto por el servidor. `message` es siempre el `error.mensaje` del contrato. */
export class FalloApi extends Error {
  codigo: string;
  estado: number;

  constructor(mensaje: string, codigo: string, estado: number) {
    super(mensaje);
    this.name = 'FalloApi';
    this.codigo = codigo;
    this.estado = estado;
  }
}

export function mensajeDeError(error: unknown): string {
  if (error instanceof FalloApi) return error.message;
  return 'Ocurrió un problema inesperado. Vuelve a intentarlo.';
}

/** 401 (sin sesión) o 403 (sesión de otro rol): hay que volver a entrar. */
export function esFaltaDeSesion(error: unknown): boolean {
  return error instanceof FalloApi && (error.estado === 401 || error.estado === 403);
}

// Quien pinta la pantalla se entera de cualquier 401 o 403, venga de la llamada que venga.
let avisarSesionPerdida: ((fallo: FalloApi) => void) | null = null;

/** Registra a quién avisar cuando el servidor rechaza una llamada por falta de sesión. Devuelve cómo dejar de escuchar. */
export function alPerderSesion(aviso: (fallo: FalloApi) => void): () => void {
  avisarSesionPerdida = aviso;
  return () => {
    if (avisarSesionPerdida === aviso) avisarSesionPerdida = null;
  };
}

function mensajeDelCuerpo(cuerpo: unknown): { codigo: string; mensaje: string } | null {
  if (typeof cuerpo !== 'object' || cuerpo === null || !('error' in cuerpo)) return null;
  const error = (cuerpo as { error: unknown }).error;
  if (typeof error !== 'object' || error === null) return null;
  const { codigo, mensaje } = error as { codigo?: unknown; mensaje?: unknown };
  if (typeof mensaje !== 'string') return null;
  return { codigo: typeof codigo === 'string' ? codigo : 'desconocido', mensaje };
}

async function pedir<T>(ruta: string, opciones: RequestInit = {}, vigilarSesion = true): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`/api${ruta}`, { credentials: 'same-origin', ...opciones });
  } catch {
    throw new FalloApi('No se pudo conectar con el servidor. Revisa la conexión y vuelve a intentarlo.', 'sin_conexion', 0);
  }
  if (respuesta.status === 204) return undefined as T;

  const texto = await respuesta.text();
  let cuerpo: unknown = null;
  try {
    cuerpo = texto ? JSON.parse(texto) : null;
  } catch {
    cuerpo = null;
  }

  if (!respuesta.ok) {
    const error = mensajeDelCuerpo(cuerpo);
    const fallo = error
      ? new FalloApi(error.mensaje, error.codigo, respuesta.status)
      : new FalloApi(
          `El servidor no respondió como se esperaba (código ${respuesta.status}). Comprueba que esté en marcha.`,
          'respuesta_inesperada',
          respuesta.status,
        );
    if (vigilarSesion && esFaltaDeSesion(fallo)) avisarSesionPerdida?.(fallo);
    throw fallo;
  }
  return cuerpo as T;
}

function conJson(metodo: string, cuerpo: unknown): RequestInit {
  return { method: metodo, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) };
}

const seg = encodeURIComponent;

// ------------------------------------------------------------------ sesión

/** Quien llama decide qué hacer con un 401 (no hay sesión) o un 404 (el servidor de sesión aún no existe). */
export function obtenerSesion(): Promise<Sesion> {
  return pedir<Sesion>('/sesion', {}, false);
}

export function cerrarSesion(): Promise<void> {
  return pedir<void>('/sesion/salir', { method: 'POST' }, false);
}

// ------------------------------------------------------------------ bandeja de avisos

export function obtenerBandeja(): Promise<BandejaPsicologo> {
  return pedir<BandejaPsicologo>('/bienestar/solicitudes');
}

export function actualizarSolicitud(
  id: string,
  cambios: { estado?: EstadoSolicitud; nota_privada?: string | null },
): Promise<SolicitudParaPsicologo> {
  return pedir<SolicitudParaPsicologo>(`/bienestar/solicitudes/${seg(id)}`, conJson('PATCH', cambios));
}

// ------------------------------------------------------------------ estudiantes y seguimiento

export async function listarEstudiantes(): Promise<EstudianteResumen[]> {
  return (await pedir<{ estudiantes: EstudianteResumen[] }>('/bienestar/estudiantes')).estudiantes;
}

export function obtenerSeguimiento(estudianteId: string): Promise<Seguimiento> {
  return pedir<Seguimiento>(`/bienestar/estudiantes/${seg(estudianteId)}/seguimiento`);
}

/** Nota privada del psicólogo sobre un estudiante. */
export function crearNota(estudianteId: string, texto: string): Promise<NotaSeguimiento> {
  return pedir<NotaSeguimiento>(`/bienestar/estudiantes/${seg(estudianteId)}/notas`, conJson('POST', { texto }));
}

export function borrarNota(notaId: string): Promise<void> {
  return pedir<void>(`/bienestar/notas/${seg(notaId)}`, { method: 'DELETE' });
}
