// Contrato de la fase 1: generar, revisar, publicar y jugar. Complementa compartido/api.ts
// (mismas convenciones: JSON, errores { error: { codigo, mensaje, detalles? } }).

import type { Grado, Materia } from './api.ts';
import type { Nivel, SubidaDeNivel } from './api-estudiante.ts';
import type { EstadoJuego, EstadoValidacion, Juego, MecanicaClave, PlantillaClave, Respuesta, ResultadoIntento } from './juego.ts';

// ------------------------------------------------------------------ docente

export interface PlantillaDisponible {
  clave: PlantillaClave;
  nombre: string;
  como_ensena: string;
  mecanicas: MecanicaClave[];
  /** false = todavía no programada: se muestra como "próximamente" y no se puede elegir. */
  disponible: boolean;
}

/** Lo que el docente elige antes de generar. La IA sugiere la plantilla; el docente puede cambiarla. */
export interface ConfiguracionJuego {
  plantilla: PlantillaClave;
  /** 1 (muy fácil) a 5 (muy difícil). */
  dificultad: number;
  /** De 5 a 30 minutos. */
  duracion_min: number;
  /** De 1 a 5. */
  numero_niveles: number;
  /** De 2 a 6. */
  desafios_por_nivel: number;
  /** Objetivos del contenido confirmado que el juego debe trabajar. Vacío = todos. */
  objetivo_ids: string[];
  /** Clave de ESCENARIOS (compartido/juego.ts). */
  escenario: string;
  /** Nombre del personaje que guía al estudiante. Opcional. */
  nombre_guia: string | null;
  recompensas: { xp_base: number; monedas_base: number };
  /** Grado para el que se adapta. Por defecto, el del contenido confirmado. */
  grado: Grado;
}
// En la fase 1 todos los juegos son individuales; el multijugador llega con Wiñay BATTLE.

export interface JuegoResumen {
  id: string;
  /** Agrupa las versiones del mismo juego para distintos grados. */
  familia_id: string;
  material_id: string;
  titulo: string;
  plantilla: PlantillaClave;
  nombre_plantilla: string;
  materia: Materia;
  grado: Grado;
  estado: EstadoJuego;
  /** Explicación cuando el estado es generacion_fallida. */
  mensaje_estado: string | null;
  /** Desafíos que el docente debe mirar antes de poder aprobar. */
  observaciones_pendientes: number;
  probado_por_docente: boolean;
  /** true si lo generó el modo de demostración (por reglas, sin IA). */
  simulado: boolean;
  aulas_publicadas: { id: string; nombre: string }[];
  creado_en: string;
  actualizado_en: string;
}

export interface ProblemaJuego {
  /** null = problema del juego entero. */
  desafio_id: string | null;
  mensaje: string;
}

export interface JuegoDetalle extends JuegoResumen {
  configuracion: ConfiguracionJuego;
  /** null mientras se genera o si la generación falló. */
  contenido: Juego | null;
  /** Lo que impide aprobar: reglas incumplidas y desafíos con observaciones. */
  problemas: ProblemaJuego[];
  /** Las otras versiones de este juego para distintos grados (fase 2). */
  versiones: { id: string; grado: Grado; estado: EstadoJuego; titulo: string }[];
  /** Conceptos y bloques del contenido confirmado, para que el editor pueda mostrarlos y enlazarlos. */
  fuente: {
    conceptos: { id: string; nombre: string }[];
    objetivos: { id: string; descripcion: string; concepto_ids: string[] }[];
    bloques: { id: string; texto: string; archivo_id: string; pagina: number }[];
  };
}

export interface Aula {
  id: string;
  nombre: string;
  grado: Grado;
  estudiantes: number;
}

export interface ResultadosJuego {
  aulas: {
    aula: { id: string; nombre: string };
    estudiantes_que_jugaron: number;
    estudiantes_total: number;
    precision_media: number | null;
    conceptos: { id: string; nombre: string; dominado: number; en_progreso: number; con_dificultad: number }[];
    confusiones: { confusion: string; veces: number; desafio_id: string }[];
    /** Cómo le fue a cada estudiante del aula (fase 2). */
    estudiantes: { id: string; nombre: string; partidas: number; mejor_precision: number | null; conceptos_con_dificultad: string[]; conceptos_dominados: number }[];
  }[];
}

// ------------------------------------------------------------------ estudiante (modo de demostración, sin inicio de sesión)

export interface EstudianteDemo {
  id: string;
  nombre: string;
  aula: { id: string; nombre: string };
  xp: number;
  monedas: number;
}

export interface JuegoEnAula {
  publicacion_id: string;
  juego_id: string;
  titulo: string;
  descripcion: string | null;
  plantilla: PlantillaClave;
  nombre_plantilla: string;
  materia: Materia;
  duracion_min: number;
  /** Mejor resultado del estudiante en este juego, si ya lo jugó. */
  mejor: { precision_pct: number; completo: boolean } | null;
  /** Lo recomienda el sistema para reforzar algo que le cuesta. */
  recomendado: boolean;
  /**
   * Ya lo jugó y aún tiene conceptos sin dominar: puede jugar un repaso a su medida, solo con los
   * desafíos de esos conceptos (fase 2). null si no aplica.
   */
  refuerzo: { desafios: number; conceptos: string[] } | null;
}

export interface PartidaIniciada {
  partida_id: string;
  /** En un repaso a medida, el juego trae solo los desafíos que le toca practicar a este estudiante. */
  juego: Juego;
  refuerzo: boolean;
}

export interface IntentoEnviado {
  desafio_id: string;
  respuesta: Respuesta;
  pistas_usadas: number;
  tiempo_ms: number;
}

export interface DominioConcepto {
  concepto_id: string;
  nombre: string;
  /** 0 a 1. */
  dominio: number;
  estado: 'en_progreso' | 'dominado' | 'con_dificultad';
}

export interface ResultadoPartida {
  completo: boolean;
  aciertos: number;
  desafios: number;
  precision_pct: number;
  puntaje: number;
  xp_ganado: number;
  monedas_ganadas: number;
  accesorios: string[];
  /** Totales del estudiante después de esta partida. */
  xp_total: number;
  monedas_total: number;
  /** Su nivel después de esta partida, y si subió con ella. */
  nivel: Nivel;
  subida: SubidaDeNivel | null;
  conceptos: DominioConcepto[];
  /** Qué hacer después: reforzar un concepto o seguir con el siguiente. */
  recomendaciones: { motivo: 'reforzar_dificultad' | 'siguiente_concepto' | 'repaso'; concepto: string; publicacion_id: string | null }[];
}

export interface ProgresoEstudiante {
  estudiante: EstudianteDemo;
  conceptos: DominioConcepto[];
  partidas_jugadas: number;
}

export type { EstadoValidacion, ResultadoIntento };

/*
Rutas de la fase 1

Docente (prefijo /api/scan)
  GET    /plantillas                                 -> { plantillas: PlantillaDisponible[] }
  GET    /aulas                                      -> { aulas: Aula[] }
  GET    /juegos?material_id=                        -> { juegos: JuegoResumen[] }   (sin material_id: todos los del docente)
  POST   /juegos   { material_id, configuracion: ConfiguracionJuego } -> JuegoDetalle (202), estado 'generando'
           El material debe estar en 'contenido_confirmado'. Consultar GET /juegos/:id cada 2 s hasta que cambie el estado.
  GET    /juegos/:id                                 -> JuegoDetalle
  PUT    /juegos/:id   { contenido: Juego }          -> JuegoDetalle
           Guarda una edición del docente. El servidor vuelve a validar todo; un juego aprobado vuelve a 'en_revision'.
           Los desafíos que cambian quedan como 'corregido_por_docente' y dejan de contar como observación.
           400 datos_invalidos con detalles[] si el juego no cumple el esquema.
  POST   /juegos/:id/probado                         -> JuegoDetalle   (el docente lo jugó en la vista previa)
  POST   /juegos/:id/regenerar                       -> JuegoDetalle (202)  (descarta el contenido y genera de nuevo)
  POST   /juegos/:id/aprobar   { aula_ids: string[] } -> JuegoDetalle, estado 'publicado'
           422 contenido_incompleto con detalles[] si quedan problemas u observaciones, o si no lo ha probado.
  POST   /juegos/:id/variantes   { grado: Grado }    -> JuegoDetalle (202)   (fase 2)
           Crea otra versión del mismo juego adaptada a otro grado: mismo contenido y plantilla, misma familia_id.
           Es un juego nuevo en 'generando': hay que revisarlo, probarlo y aprobarlo como cualquier otro.
           409 estado_no_permite si ya existe una versión para ese grado.
  DELETE /juegos/:id                                 -> 204 (lo archiva y lo retira de las aulas)
  GET    /juegos/:id/resultados                      -> ResultadosJuego
  GET    /archivos/:id/imagen                        -> (ya existe) sirve los recursos "material:<archivo_id>" al docente

Estudiante (prefijo /api/aula). No hay inicio de sesión: el estudiante se elige de una lista de demostración.
  GET    /estudiantes                                -> { estudiantes: EstudianteDemo[] }
  GET    /estudiantes/:id/juegos                     -> { juegos: JuegoEnAula[] }
  GET    /estudiantes/:id/progreso                   -> ProgresoEstudiante
  POST   /partidas   { publicacion_id, estudiante_id, refuerzo?: boolean } -> PartidaIniciada (201)
           Con refuerzo: true empieza un repaso a medida (fase 2). 409 estado_no_permite si ese estudiante no tiene nada que reforzar ahí.
  POST   /partidas/:id/intentos   IntentoEnviado     -> ResultadoIntento   (el servidor decide si es correcto)
  POST   /partidas/:id/terminar   { completo: boolean } -> ResultadoPartida
  GET    /recursos/:archivo_id?publicacion_id=       -> imagen de un recurso "material:<archivo_id>" de un juego publicado

Códigos de error nuevos: plantilla_no_disponible (409), partida_terminada (409).
*/
