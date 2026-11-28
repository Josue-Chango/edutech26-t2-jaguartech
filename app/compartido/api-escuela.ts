// Contrato de la vida escolar alrededor de los juegos: cuentas e inicio de sesión, perfil del docente,
// cursos (aulas y estudiantes), tareas con entregas, y seguimiento de cada estudiante.
// Mismas convenciones que api.ts: JSON, errores { error: { codigo, mensaje, detalles? } }.

import type { Grado, Materia } from './api.ts';
import type { DominioConcepto } from './api-juegos.ts';
import type { Nivel } from './api-estudiante.ts';
import type { EstadoSolicitud, MotivoAyuda } from './api-bienestar.ts';

// ------------------------------------------------------------------ cuentas y sesión

export type Rol = 'docente' | 'psicologo' | 'estudiante';

export interface UsuarioSesion {
  id: string;
  nombre: string;
  rol: Rol;
  /** Solo estudiantes. */
  aula?: { id: string; nombre: string };
}

/** Lo que devuelve GET /api/sesion. */
export interface Sesion {
  usuario: UsuarioSesion;
}

/*
Sesión. La sesión viaja en una cookie que el navegador envía sola (HttpOnly, SameSite=Strict):
la interfaz no guarda ni lee ningún token. Toda ruta protegida responde 401 { codigo: 'sin_sesion' }
sin sesión, y 403 { codigo: 'sin_permiso' } con una sesión de otro rol.

  GET  /api/sesion                                   -> Sesion   (401 si no hay)
  POST /api/sesion/entrar          { correo, clave, rol? } -> Sesion   (docente o psicólogo)
         Con rol ('docente' | 'psicologo'), la cuenta debe ser de ese rol: si no, 403 rol_distinto (en detalles, el rol de la cuenta) y no se abre sesión.
         401 credenciales_invalidas (mismo mensaje si falla el correo o la clave); 429 demasiados_intentos.
  GET  /api/sesion/aula/:codigo                      -> { aula: { nombre }, estudiantes: { id, nombre }[] }
         Para que el estudiante se elija de la lista de su curso. 404 si el código no existe.
  POST /api/sesion/entrar-estudiante  { codigo_aula, estudiante_id, pin } -> Sesion
  POST /api/sesion/salir                             -> 204
  POST /api/sesion/cambiar-clave   { actual, nueva } -> 204   (docente o psicólogo; la nueva, de 8 caracteres o más)

Qué exige cada grupo de rutas:
  /api/scan/**                      sesión de docente
  /api/aula/estudiantes/:id/**      sesión de ese mismo estudiante
  /api/aula/partidas/**             sesión de estudiante (la partida debe ser suya)
  /api/bienestar/**                 sesión de psicólogo
Las cuentas de demostración se crean al arrancar en modo de demostración; sus datos de acceso están
en app/CUENTAS-DEMO.md (no hay registro público: las cuentas reales las creará la administración del colegio).
*/

// ------------------------------------------------------------------ perfil del docente

export interface PerfilDocente {
  id: string;
  nombre: string;
  correo: string;
  institucion: string | null;
  cargo: string | null;
  /** Materias que enseña. */
  materias: Materia[];
  /** Unas líneas sobre sí mismo, visibles para sus estudiantes. */
  presentacion: string | null;
  /** URL de su foto, o null. Cambia cuando cambia la foto. */
  foto_url: string | null;
  aulas: number;
  estudiantes: number;
  materiales: number;
  juegos_publicados: number;
}

export type CambiosPerfil = Partial<Pick<PerfilDocente, 'nombre' | 'institucion' | 'cargo' | 'materias' | 'presentacion'>>;

// ------------------------------------------------------------------ cursos

export interface EstudianteDeAula {
  id: string;
  nombre: string;
  /** false si todavía no tiene PIN para entrar. */
  tiene_pin: boolean;
}

export interface AulaDetalle {
  id: string;
  nombre: string;
  grado: Grado;
  /** Código de 6 letras y números con el que los estudiantes encuentran su curso al entrar. */
  codigo: string;
  estudiantes: EstudianteDeAula[];
}

/** El PIN de un estudiante solo se muestra una vez, al crearlo o al renovarlo: el servidor no lo guarda legible. */
export interface PinNuevo {
  estudiante: EstudianteDeAula;
  pin: string;
}

// ------------------------------------------------------------------ tareas

export type EstadoEntrega = 'entregada' | 'revisada' | 'devuelta';
/** Cómo ve el estudiante una tarea suya. */
export type EstadoTareaEstudiante = 'pendiente' | 'atrasada' | EstadoEntrega;

export interface ArchivoEntrega {
  id: string;
  url: string;
}

export interface Entrega {
  id: string;
  estudiante: { id: string; nombre: string };
  estado: EstadoEntrega;
  texto: string | null;
  archivos: ArchivoEntrega[];
  entregada_en: string;
  a_tiempo: boolean;
  comentario_docente: string | null;
  /** De 0 a 10, con un decimal. null si el docente no puso nota. */
  nota: number | null;
}

export interface Tarea {
  id: string;
  aula: { id: string; nombre: string };
  titulo: string;
  instrucciones: string;
  materia: Materia;
  /** Fecha y hora límite, o null si no tiene. */
  entrega_hasta: string | null;
  creada_en: string;
  estudiantes: number;
  entregadas: number;
  por_revisar: number;
}

export interface TareaDetalle extends Tarea {
  entregas: Entrega[];
  /** Quienes aún no entregan. */
  pendientes: { id: string; nombre: string }[];
}

export interface DatosTarea {
  aula_id: string;
  titulo: string;
  instrucciones: string;
  materia: Materia;
  entrega_hasta: string | null;
}

export interface TareaEstudiante {
  id: string;
  titulo: string;
  instrucciones: string;
  materia: Materia;
  docente: string;
  entrega_hasta: string | null;
  estado: EstadoTareaEstudiante;
  mi_entrega: Omit<Entrega, 'estudiante'> | null;
}

export const LIMITES_ENTREGA = { max_archivos: 5, max_texto: 4000 } as const;

// ------------------------------------------------------------------ seguimiento

export interface EstudianteResumen {
  id: string;
  nombre: string;
  aula: { id: string; nombre: string };
  nivel: number;
  partidas: number;
  /** De 0 a 100. null si no ha jugado. */
  precision_media: number | null;
  conceptos_con_dificultad: number;
  tareas_pendientes: number;
  ultima_actividad: string | null;
  /** refuerzo: tiene conceptos con dificultad. inactivo: más de 7 días sin actividad (o nunca). */
  alerta: 'ninguna' | 'refuerzo' | 'inactivo';
}

export interface NotaSeguimiento {
  id: string;
  autor: { nombre: string; rol: 'docente' | 'psicologo' };
  texto: string;
  /** Solo en notas del docente: si la puede leer el psicólogo. */
  compartida_con_psicologo: boolean;
  /** La escribió quien la está viendo (puede borrarla). */
  propia: boolean;
  creada_en: string;
}

export interface Seguimiento {
  estudiante: { id: string; nombre: string; aula: { id: string; nombre: string } };
  nivel: Nivel;
  resumen: EstudianteResumen;
  /** Últimos 14 días, del más antiguo al más reciente. */
  actividad: { dia: string; partidas: number; aciertos: number; intentos: number }[];
  conceptos: DominioConcepto[];
  /** Errores típicos en los que más cae. */
  confusiones: { confusion: string; veces: number }[];
  juegos: { titulo: string; partidas: number; mejor_precision: number | null }[];
  tareas: { titulo: string; estado: EstadoTareaEstudiante; nota: number | null; entrega_hasta: string | null }[];
  /**
   * Avisos al psicólogo. El docente ve solo sus derivaciones, con motivo y estado.
   * El psicólogo ve todas, también las que pidió el estudiante.
   */
  ayuda: { id: string; origen: 'estudiante' | 'docente'; motivo: MotivoAyuda; estado: EstadoSolicitud; creada_en: string }[];
  /**
   * El docente ve las notas que escribió él. El psicólogo ve las suyas y las del docente
   * marcadas "compartida_con_psicologo". Las notas del psicólogo no las ve nadie más.
   */
  notas: NotaSeguimiento[];
}

/*
Rutas

Docente (sesión de docente)
  GET    /api/scan/perfil                               -> PerfilDocente
  PUT    /api/scan/perfil            CambiosPerfil      -> PerfilDocente
  PUT    /api/scan/perfil/foto       multipart ("archivo", JPG o PNG) -> PerfilDocente
  DELETE /api/scan/perfil/foto                          -> PerfilDocente
  GET    /api/scan/perfil/foto                          -> imagen

  GET    /api/scan/cursos                               -> { aulas: AulaDetalle[] }
  POST   /api/scan/cursos            { nombre, grado }  -> AulaDetalle (201)
  PATCH  /api/scan/cursos/:id        { nombre?, grado? } -> AulaDetalle
  POST   /api/scan/cursos/:id/estudiantes   { nombre }  -> PinNuevo (201)
  POST   /api/scan/estudiantes/:id/pin                  -> PinNuevo        (PIN nuevo; el anterior deja de servir)
  DELETE /api/scan/cursos/:id/estudiantes/:estudiante   -> 204             (lo saca del curso; no borra su historial)

  GET    /api/scan/tareas?aula_id=                      -> { tareas: Tarea[] }
  POST   /api/scan/tareas            DatosTarea         -> TareaDetalle (201)
  GET    /api/scan/tareas/:id                           -> TareaDetalle
  PATCH  /api/scan/tareas/:id        Partial<DatosTarea sin aula_id> -> TareaDetalle
  DELETE /api/scan/tareas/:id                           -> 204
  PATCH  /api/scan/entregas/:id      { estado: 'revisada' | 'devuelta', comentario?: string | null, nota?: number | null } -> Entrega
           'devuelta' = el docente pide corregirla: el estudiante puede volver a entregar.
  GET    /api/scan/entregas/archivos/:id                -> imagen

  GET    /api/scan/estudiantes                          -> { estudiantes: EstudianteResumen[] }
  GET    /api/scan/estudiantes/:id/seguimiento          -> Seguimiento
  POST   /api/scan/estudiantes/:id/notas   { texto, compartir_con_psicologo: boolean } -> NotaSeguimiento (201)
  DELETE /api/scan/notas/:id                            -> 204  (solo las propias)

Estudiante (sesión de ese estudiante)
  GET    /api/aula/estudiantes/:id/tareas               -> { tareas: TareaEstudiante[] }
  PUT    /api/aula/estudiantes/:id/tareas/:tarea/entrega   multipart: campo "texto" (opcional) y hasta 5 "archivo" (JPG o PNG) -> TareaEstudiante
           Entrega o reemplaza su entrega. 409 estado_no_permite si ya está revisada. Hace falta texto o al menos una imagen.
  GET    /api/aula/estudiantes/:id/entregas/archivos/:archivo -> imagen

Psicólogo (sesión de psicólogo). Además de su bandeja (api-bienestar.ts):
  GET    /api/bienestar/estudiantes                     -> { estudiantes: EstudianteResumen[] }   (todos los del colegio)
  GET    /api/bienestar/estudiantes/:id/seguimiento     -> Seguimiento
  POST   /api/bienestar/estudiantes/:id/notas  { texto } -> NotaSeguimiento (201)   (privadas del psicólogo)
  DELETE /api/bienestar/notas/:id                       -> 204

Códigos de error nuevos: sin_sesion (401), credenciales_invalidas (401), sin_permiso (403), demasiados_intentos (429).
*/
