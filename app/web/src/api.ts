// Todas las llamadas al servidor, tipadas con el contrato de compartido/api.ts.
import { nombreTrasReducir, reducirImagen } from './reducir.ts';
import type {
  Ajustes,
  Archivo,
  BloqueRevision,
  CambiosExtraccion,
  CorreccionBloque,
  DatosMaterial,
  ErrorApi,
  Extraccion,
  FiltrosBiblioteca,
  Grado,
  MaterialDetalle,
  OrigenArchivo,
  RespuestaBiblioteca,
  Sesion,
} from '../../compartido/api.ts';
import type {
  Aula,
  ConfiguracionJuego,
  JuegoDetalle,
  JuegoResumen,
  PlantillaDisponible,
  ResultadosJuego,
} from '../../compartido/api-juegos.ts';
import type { ResumenDocente } from '../../compartido/api-estudiante.ts';
import type {
  BandejaPsicologo,
  Derivacion,
  EstadoSolicitud,
  MotivoAyuda,
  SolicitudParaPsicologo,
} from '../../compartido/api-bienestar.ts';
import type {
  AulaDetalle,
  CambiosPerfil,
  DatosTarea,
  Entrega,
  EstudianteResumen,
  NotaSeguimiento,
  PerfilDocente,
  PinNuevo,
  Seguimiento,
  Sesion as SesionCuenta,
  Tarea,
  TareaDetalle,
  UsuarioSesion,
} from '../../compartido/api-escuela.ts';
import type { Juego, Recurso } from '../../compartido/juego.ts';

const BASE = '/api/scan';

/** Error devuelto por el servidor. `message` es siempre el `error.mensaje` del contrato. */
export class FalloApi extends Error {
  codigo: string;
  estado: number;
  detalles: string[];

  constructor(mensaje: string, codigo: string, estado: number, detalles: string[] = []) {
    super(mensaje);
    this.name = 'FalloApi';
    this.codigo = codigo;
    this.estado = estado;
    this.detalles = detalles;
  }
}

/** Problema detectado en el navegador cuyo mensaje ya está escrito para el docente. */
export class Problema extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'Problema';
  }
}

export function mensajeDeError(error: unknown): string {
  if (error instanceof FalloApi || error instanceof Problema) return error.message;
  return 'Ocurrió un problema inesperado. Vuelve a intentarlo.';
}

/** Lista de `error.detalles` cuando el servidor la envía (por ejemplo en 400 y 422). */
export function detallesDeError(error: unknown): string[] {
  return error instanceof FalloApi ? error.detalles : [];
}

export interface ErrorVisible {
  mensaje: string;
  detalles: string[];
}

export function errorVisible(error: unknown): ErrorVisible {
  return { mensaje: mensajeDeError(error), detalles: detallesDeError(error) };
}

/** Las URL de imagen admiten "&ancho=" para pedir una versión reducida: se usa en las listas. */
export function imagenReducida(url: string, ancho = 480): string {
  return `${url}${url.includes('?') ? '&' : '?'}ancho=${ancho}`;
}

function esErrorApi(cuerpo: unknown): cuerpo is ErrorApi {
  if (typeof cuerpo !== 'object' || cuerpo === null || !('error' in cuerpo)) return false;
  const error = (cuerpo as { error: unknown }).error;
  return typeof error === 'object' && error !== null && typeof (error as { mensaje?: unknown }).mensaje === 'string';
}

/** A quién avisar cuando el servidor responde 401 `sin_sesion`: la aplicación lleva a la pantalla de entrada. */
let alQuedarSinSesion: (() => void) | null = null;

export function avisarSinSesion(aviso: (() => void) | null): void {
  alQuedarSinSesion = aviso;
}

async function pedir<T>(ruta: string, opciones: RequestInit = {}, base: string = BASE): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(base + ruta, opciones);
  } catch {
    throw new FalloApi(
      'No se pudo conectar con el servidor. Revisa la conexión y vuelve a intentarlo.',
      'sin_conexion',
      0,
    );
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
    if (esErrorApi(cuerpo)) {
      const { codigo, mensaje, detalles } = cuerpo.error;
      if (respuesta.status === 401 && codigo === 'sin_sesion') alQuedarSinSesion?.();
      throw new FalloApi(mensaje, codigo, respuesta.status, Array.isArray(detalles) ? detalles : []);
    }
    throw new FalloApi(
      `El servidor no respondió como se esperaba (código ${respuesta.status}). Comprueba que esté en marcha.`,
      'respuesta_inesperada',
      respuesta.status,
    );
  }
  return cuerpo as T;
}

function conJson(metodo: string, cuerpo: unknown): RequestInit {
  return { method: metodo, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) };
}

const seg = encodeURIComponent;

/** Peso máximo de una página al subirla; las más pesadas se reducen antes en el navegador. */
const MAX_BYTES_PAGINA = 2_500_000;

export interface ArchivoParaSubir {
  contenido: Blob;
  nombre: string;
}

// ------------------------------------------------------------------ sesión y biblioteca

export function obtenerSesion(): Promise<Sesion> {
  return pedir<Sesion>('/sesion');
}

export function listarMateriales(filtros: FiltrosBiblioteca): Promise<RespuestaBiblioteca> {
  const consulta = new URLSearchParams();
  if (filtros.etapa) consulta.set('etapa', filtros.etapa);
  if (filtros.nivel !== undefined) consulta.set('nivel', String(filtros.nivel));
  if (filtros.materia) consulta.set('materia', filtros.materia);
  if (filtros.unidad) consulta.set('unidad', filtros.unidad);
  if (filtros.q) consulta.set('q', filtros.q);
  const cola = consulta.toString();
  return pedir<RespuestaBiblioteca>(`/materiales${cola ? `?${cola}` : ''}`);
}

// ------------------------------------------------------------------ materiales

export function crearMaterial(datos: DatosMaterial): Promise<MaterialDetalle> {
  return pedir<MaterialDetalle>('/materiales', conJson('POST', datos));
}

export function obtenerMaterial(id: string): Promise<MaterialDetalle> {
  return pedir<MaterialDetalle>(`/materiales/${seg(id)}`);
}

export function actualizarMaterial(id: string, datos: Partial<DatosMaterial>): Promise<MaterialDetalle> {
  return pedir<MaterialDetalle>(`/materiales/${seg(id)}`, conJson('PATCH', datos));
}

export function archivarMaterial(id: string): Promise<void> {
  return pedir<void>(`/materiales/${seg(id)}`, { method: 'DELETE' });
}

export function analizarMaterial(id: string): Promise<MaterialDetalle> {
  return pedir<MaterialDetalle>(`/materiales/${seg(id)}/analizar`, { method: 'POST' });
}

// ------------------------------------------------------------------ páginas

/** El campo "origen" va antes que los archivos, como pide el contrato. */
export async function subirPaginas(
  materialId: string,
  origen: OrigenArchivo,
  archivos: ArchivoParaSubir[],
): Promise<Archivo[]> {
  // Una página por petición y ya reducida: así cabe también cuando el servidor admite pocos megas por petición.
  const subidos: Archivo[] = [];
  for (const archivo of archivos) {
    const contenido = await reducirImagen(archivo.contenido, MAX_BYTES_PAGINA);
    const formulario = new FormData();
    formulario.append('origen', origen);
    formulario.append('archivo', contenido, nombreTrasReducir(archivo.nombre, archivo.contenido, contenido));
    const respuesta = await pedir<{ archivos: Archivo[] }>(`/materiales/${seg(materialId)}/archivos`, { method: 'POST', body: formulario });
    subidos.push(...respuesta.archivos);
  }
  return subidos;
}

export function ordenarPaginas(materialId: string, archivoIds: string[]): Promise<MaterialDetalle> {
  return pedir<MaterialDetalle>(`/materiales/${seg(materialId)}/orden`, conJson('PUT', { archivo_ids: archivoIds }));
}

export function guardarAjustes(archivoId: string, ajustes: Ajustes): Promise<Archivo> {
  return pedir<Archivo>(`/archivos/${seg(archivoId)}/ajustes`, conJson('PATCH', ajustes));
}

export async function reemplazarPagina(archivoId: string, archivo: ArchivoParaSubir): Promise<Archivo> {
  const contenido = await reducirImagen(archivo.contenido, MAX_BYTES_PAGINA);
  const formulario = new FormData();
  formulario.append('archivo', contenido, nombreTrasReducir(archivo.nombre, archivo.contenido, contenido));
  return pedir<Archivo>(`/archivos/${seg(archivoId)}/contenido`, { method: 'PUT', body: formulario });
}

export function eliminarPagina(archivoId: string): Promise<void> {
  return pedir<void>(`/archivos/${seg(archivoId)}`, { method: 'DELETE' });
}

// ------------------------------------------------------------------ contenido extraído

/** Devuelve null si el material todavía no tiene contenido extraído (404). */
export async function obtenerExtraccion(materialId: string): Promise<Extraccion | null> {
  try {
    return await pedir<Extraccion>(`/materiales/${seg(materialId)}/extraccion`);
  } catch (error) {
    if (error instanceof FalloApi && error.estado === 404) return null;
    throw error;
  }
}

export function corregirBloque(
  extraccionId: string,
  bloqueId: string,
  correccion: CorreccionBloque,
): Promise<BloqueRevision> {
  return pedir<BloqueRevision>(
    `/extracciones/${seg(extraccionId)}/bloques/${seg(bloqueId)}`,
    conJson('PATCH', correccion),
  );
}

export function cambiarExtraccion(extraccionId: string, cambios: CambiosExtraccion): Promise<Extraccion> {
  return pedir<Extraccion>(`/extracciones/${seg(extraccionId)}`, conJson('PATCH', cambios));
}

/** Si falta algo responde 422: FalloApi con `detalles`. */
export function confirmarExtraccion(extraccionId: string): Promise<Extraccion> {
  return pedir<Extraccion>(`/extracciones/${seg(extraccionId)}/confirmar`, { method: 'POST' });
}

// ------------------------------------------------------------------ juegos (fase 1)

export async function listarPlantillas(): Promise<PlantillaDisponible[]> {
  return (await pedir<{ plantillas: PlantillaDisponible[] }>('/plantillas')).plantillas;
}

export async function listarAulas(): Promise<Aula[]> {
  return (await pedir<{ aulas: Aula[] }>('/aulas')).aulas;
}

export async function listarJuegos(materialId: string): Promise<JuegoResumen[]> {
  return (await pedir<{ juegos: JuegoResumen[] }>(`/juegos?material_id=${seg(materialId)}`)).juegos;
}

/** Todos los juegos del docente, de cualquier material. */
export async function listarTodosLosJuegos(): Promise<JuegoResumen[]> {
  return (await pedir<{ juegos: JuegoResumen[] }>('/juegos')).juegos;
}

export function obtenerResumen(): Promise<ResumenDocente> {
  return pedir<ResumenDocente>('/resumen');
}

/** Responde enseguida con el juego en estado 'generando'. */
export function crearJuego(materialId: string, configuracion: ConfiguracionJuego): Promise<JuegoDetalle> {
  return pedir<JuegoDetalle>('/juegos', conJson('POST', { material_id: materialId, configuracion }));
}

export function obtenerJuego(id: string): Promise<JuegoDetalle> {
  return pedir<JuegoDetalle>(`/juegos/${seg(id)}`);
}

/** Envía el juego completo. Si no cumple el esquema responde 400: FalloApi con `detalles`. */
export function guardarJuego(id: string, contenido: Juego): Promise<JuegoDetalle> {
  return pedir<JuegoDetalle>(`/juegos/${seg(id)}`, conJson('PUT', { contenido }));
}

export function marcarJuegoProbado(id: string): Promise<JuegoDetalle> {
  return pedir<JuegoDetalle>(`/juegos/${seg(id)}/probado`, { method: 'POST' });
}

export function regenerarJuego(id: string): Promise<JuegoDetalle> {
  return pedir<JuegoDetalle>(`/juegos/${seg(id)}/regenerar`, { method: 'POST' });
}

/** Si quedan problemas o no se ha probado responde 422: FalloApi con `detalles`. */
export function aprobarJuego(id: string, aulaIds: string[]): Promise<JuegoDetalle> {
  return pedir<JuegoDetalle>(`/juegos/${seg(id)}/aprobar`, conJson('POST', { aula_ids: aulaIds }));
}

/**
 * Crea otra versión del mismo juego para otro grado. Responde enseguida con el juego nuevo en 'generando'.
 * Si ya existe una versión para ese grado responde 409: FalloApi con su mensaje.
 */
export function crearVariante(id: string, grado: Grado): Promise<JuegoDetalle> {
  return pedir<JuegoDetalle>(`/juegos/${seg(id)}/variantes`, conJson('POST', { grado }));
}

export function archivarJuego(id: string): Promise<void> {
  return pedir<void>(`/juegos/${seg(id)}`, { method: 'DELETE' });
}

export function obtenerResultados(id: string): Promise<ResultadosJuego> {
  return pedir<ResultadosJuego>(`/juegos/${seg(id)}/resultados`);
}

// ------------------------------------------------------------------ bienestar: derivaciones y bandeja del psicólogo

/** El docente avisa al psicólogo del colegio. Después solo verá el estado, no lo que el psicólogo anote. */
export function derivarEstudiante(estudianteId: string, motivo: MotivoAyuda, mensaje: string): Promise<Derivacion> {
  const texto = mensaje.trim();
  return pedir<Derivacion>(`/estudiantes/${seg(estudianteId)}/derivar`, conJson('POST', texto ? { motivo, mensaje: texto } : { motivo }));
}

export async function listarDerivaciones(): Promise<Derivacion[]> {
  return (await pedir<{ derivaciones: Derivacion[] }>('/derivaciones')).derivaciones;
}

const BASE_BIENESTAR = '/api/bienestar';

export function obtenerBandeja(): Promise<BandejaPsicologo> {
  return pedir<BandejaPsicologo>('/solicitudes', {}, BASE_BIENESTAR);
}

export function actualizarSolicitud(
  id: string,
  cambios: { estado?: EstadoSolicitud; nota_privada?: string | null },
): Promise<SolicitudParaPsicologo> {
  return pedir<SolicitudParaPsicologo>(`/solicitudes/${seg(id)}`, conJson('PATCH', cambios), BASE_BIENESTAR);
}

// ------------------------------------------------------------------ cuentas y sesión

const BASE_SESION = '/api/sesion';

/**
 * sin_cuentas: el servidor todavía no tiene inicio de sesión (404): se deja pasar como antes.
 * anonima: hay cuentas, pero nadie ha entrado.
 */
export type Cuenta = { tipo: 'sin_cuentas' } | { tipo: 'anonima' } | { tipo: 'usuario'; usuario: UsuarioSesion };

export async function obtenerCuenta(): Promise<Cuenta> {
  try {
    return { tipo: 'usuario', usuario: (await pedir<SesionCuenta>('', {}, BASE_SESION)).usuario };
  } catch (error) {
    if (error instanceof FalloApi && error.estado === 401) return { tipo: 'anonima' };
    if (error instanceof FalloApi && error.estado === 404) return { tipo: 'sin_cuentas' };
    throw error;
  }
}

/** Docente o psicólogo. 401 y 429 llegan como FalloApi con el mensaje del servidor. */
/** `rol` es el formulario por el que se entra: el servidor rechaza una cuenta del otro rol. */
export async function entrar(correo: string, clave: string, rol?: 'docente' | 'psicologo'): Promise<UsuarioSesion> {
  return (await pedir<SesionCuenta>('/entrar', conJson('POST', { correo, clave, ...(rol ? { rol } : {}) }), BASE_SESION)).usuario;
}

export function salir(): Promise<void> {
  return pedir<void>('/salir', { method: 'POST' }, BASE_SESION);
}

export function cambiarClave(actual: string, nueva: string): Promise<void> {
  return pedir<void>('/cambiar-clave', conJson('POST', { actual, nueva }), BASE_SESION);
}

// ------------------------------------------------------------------ perfil del docente

export function obtenerPerfil(): Promise<PerfilDocente> {
  return pedir<PerfilDocente>('/perfil');
}

export function guardarPerfil(cambios: CambiosPerfil): Promise<PerfilDocente> {
  return pedir<PerfilDocente>('/perfil', conJson('PUT', cambios));
}

export async function subirFotoDePerfil(archivo: File): Promise<PerfilDocente> {
  const contenido = await reducirImagen(archivo, 1_000_000);
  const formulario = new FormData();
  formulario.append('archivo', contenido, nombreTrasReducir(archivo.name, archivo, contenido));
  return pedir<PerfilDocente>('/perfil/foto', { method: 'PUT', body: formulario });
}

export function quitarFotoDePerfil(): Promise<PerfilDocente> {
  return pedir<PerfilDocente>('/perfil/foto', { method: 'DELETE' });
}

// ------------------------------------------------------------------ cursos

export async function listarCursos(): Promise<AulaDetalle[]> {
  return (await pedir<{ aulas: AulaDetalle[] }>('/cursos')).aulas;
}

export function crearCurso(nombre: string, grado: Grado): Promise<AulaDetalle> {
  return pedir<AulaDetalle>('/cursos', conJson('POST', { nombre, grado }));
}

export function cambiarCurso(id: string, cambios: { nombre?: string; grado?: Grado }): Promise<AulaDetalle> {
  return pedir<AulaDetalle>(`/cursos/${seg(id)}`, conJson('PATCH', cambios));
}

/** El PIN del estudiante nuevo viene en la respuesta y no se vuelve a mostrar. */
export function anadirEstudiante(cursoId: string, nombre: string): Promise<PinNuevo> {
  return pedir<PinNuevo>(`/cursos/${seg(cursoId)}/estudiantes`, conJson('POST', { nombre }));
}

export function renovarPin(estudianteId: string): Promise<PinNuevo> {
  return pedir<PinNuevo>(`/estudiantes/${seg(estudianteId)}/pin`, { method: 'POST' });
}

export function sacarEstudiante(cursoId: string, estudianteId: string): Promise<void> {
  return pedir<void>(`/cursos/${seg(cursoId)}/estudiantes/${seg(estudianteId)}`, { method: 'DELETE' });
}

// ------------------------------------------------------------------ tareas

export async function listarTareas(aulaId?: string): Promise<Tarea[]> {
  return (await pedir<{ tareas: Tarea[] }>(`/tareas${aulaId ? `?aula_id=${seg(aulaId)}` : ''}`)).tareas;
}

export function crearTarea(datos: DatosTarea): Promise<TareaDetalle> {
  return pedir<TareaDetalle>('/tareas', conJson('POST', datos));
}

export function obtenerTarea(id: string): Promise<TareaDetalle> {
  return pedir<TareaDetalle>(`/tareas/${seg(id)}`);
}

export function cambiarTarea(id: string, cambios: Partial<Omit<DatosTarea, 'aula_id'>>): Promise<TareaDetalle> {
  return pedir<TareaDetalle>(`/tareas/${seg(id)}`, conJson('PATCH', cambios));
}

export function eliminarTarea(id: string): Promise<void> {
  return pedir<void>(`/tareas/${seg(id)}`, { method: 'DELETE' });
}

export interface RevisionEntrega {
  estado: 'revisada' | 'devuelta';
  comentario: string | null;
  nota: number | null;
}

export function revisarEntrega(id: string, revision: RevisionEntrega): Promise<Entrega> {
  return pedir<Entrega>(`/entregas/${seg(id)}`, conJson('PATCH', revision));
}

// ------------------------------------------------------------------ seguimiento

export async function listarEstudiantes(): Promise<EstudianteResumen[]> {
  return (await pedir<{ estudiantes: EstudianteResumen[] }>('/estudiantes')).estudiantes;
}

export function obtenerSeguimiento(estudianteId: string): Promise<Seguimiento> {
  return pedir<Seguimiento>(`/estudiantes/${seg(estudianteId)}/seguimiento`);
}

export function crearNota(estudianteId: string, texto: string, compartir: boolean): Promise<NotaSeguimiento> {
  return pedir<NotaSeguimiento>(
    `/estudiantes/${seg(estudianteId)}/notas`,
    conJson('POST', { texto, compartir_con_psicologo: compartir }),
  );
}

export function borrarNota(id: string): Promise<void> {
  return pedir<void>(`/notas/${seg(id)}`, { method: 'DELETE' });
}

/** Imagen de un recurso "material:<archivo_id>" para el docente. null para cualquier otro recurso. */
export function urlDeRecurso(recurso: Recurso): string | null {
  const archivoId = /^material:(.+)$/.exec(recurso)?.[1];
  return archivoId ? `${BASE}/archivos/${seg(archivoId)}/imagen?version=procesada` : null;
}
