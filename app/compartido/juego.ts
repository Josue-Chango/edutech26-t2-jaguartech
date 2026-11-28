// Forma de un juego. Es el reflejo en TypeScript de scan-ai/schemas/juego.schema.json:
// si cambia uno, cambia el otro. El servidor valida siempre contra el esquema JSON.

import type { Grado, Materia, Region } from './api.ts';
import { MODELOS } from './modelos.ts';

export const PLANTILLAS = [
  'aventura_3d', 'plataformas', 'rompecabezas', 'escape_room', 'carreras', 'busqueda_tesoro',
  'defensa_torres', 'simulacion', 'experimento_virtual', 'historia_interactiva', 'asociacion',
  'arrastrar_soltar', 'construccion', 'clasificacion', 'resolucion_problemas', 'memoria',
  'secuencias', 'batalla_conocimientos',
] as const;
export type PlantillaClave = (typeof PLANTILLAS)[number];

export const PLANTILLAS_FASE_1: PlantillaClave[] = [
  'rompecabezas', 'escape_room', 'historia_interactiva', 'asociacion', 'arrastrar_soltar',
  'construccion', 'clasificacion', 'memoria', 'secuencias',
];
export const PLANTILLAS_FASE_2: PlantillaClave[] = ['plataformas', 'carreras', 'busqueda_tesoro', 'simulacion', 'experimento_virtual', 'resolucion_problemas'];
/** Plantillas ya programadas. Solo estas se ofrecen al docente y a la IA. */
export const PLANTILLAS_DISPONIBLES: PlantillaClave[] = [...PLANTILLAS_FASE_1, ...PLANTILLAS_FASE_2];

export const MECANICAS = [
  'emparejar', 'clasificar', 'ordenar', 'arrastrar_a_zona', 'construir', 'entrada_numerica',
  'entrada_texto', 'seleccion', 'memoria_pares', 'simulacion', 'dialogo',
] as const;
export type MecanicaClave = (typeof MECANICAS)[number];

/** Modelos de simulación programados: están definidos en compartido/modelos.ts. */
export const MODELOS_DISPONIBLES: string[] = MODELOS.map((m) => m.clave);

/** Escenarios de la biblioteca. Un escenario es un tema visual; el recurso es "biblioteca:escenarios/<clave>". */
export const ESCENARIOS = ['laboratorio', 'selva', 'espacio', 'biblioteca_antigua', 'taller', 'oceano'] as const;
export type Escenario = (typeof ESCENARIOS)[number];
export const NOMBRE_ESCENARIO: Record<Escenario, string> = {
  laboratorio: 'Laboratorio', selva: 'Selva', espacio: 'Espacio', biblioteca_antigua: 'Biblioteca antigua', taller: 'Taller', oceano: 'Océano',
};

/**
 * Referencia a un recurso propio. "biblioteca:..." son temas e iconos de Wiñay;
 * "material:<archivo_id>" es una página del material del docente. Nunca una dirección web.
 */
export type Recurso = string;

/** Lo que muestra una ficha, carta u opción. Siempre texto plano: nunca se interpreta como HTML. */
export interface Contenido {
  texto?: string;
  latex?: string;
  imagen?: Recurso;
  audio?: Recurso;
  texto_alternativo?: string;
}

export type EventoAlAcertar = 'avanzar' | 'abrir_puerta' | 'construir_tramo' | 'colocar_torre' | 'mejorar_torre' | 'impulso' | 'recoger_objeto'
  | 'revelar_pista' | 'desbloquear_zona' | 'completar_pieza' | 'golpe_al_rival' | 'curar_equipo' | 'ninguno';
export type EventoAlFallar = 'reintentar' | 'mostrar_pista' | 'obstaculo' | 'perder_escudo' | 'retroceder' | 'ninguno';

// ------------------------------------------------------------------ datos de cada mecánica

export interface DatosEmparejar {
  pares: { id: string; izquierda: Contenido; derecha: Contenido }[];
  distractores?: Contenido[];
}
export interface DatosClasificar {
  categorias: { id: string; nombre: string; icono?: Recurso }[];
  elementos: { id: string; contenido: Contenido; categoria_id: string }[];
}
export interface DatosOrdenar {
  elementos: { id: string; contenido: Contenido }[];
  orden_correcto: string[];
  criterio?: string;
}
export interface DatosArrastrarAZona {
  fondo: Recurso;
  zonas: { id: string; region: Region; rotulo?: string }[];
  /** zona_id null = ficha distractora que no va en ninguna zona. */
  fichas: { id: string; contenido: Contenido; zona_id: string | null }[];
}
export interface DatosConstruir {
  dominio: 'oracion' | 'ecuacion' | 'fraccion' | 'molecula' | 'figura' | 'circuito' | 'linea_tiempo' | 'palabra' | 'procedimiento';
  piezas: { id: string; contenido: Contenido }[];
  /** Cada solución es una lista de ids de pieza. Puede haber varias correctas. */
  soluciones: string[][];
  importa_el_orden?: boolean;
}
export interface DatosEntradaNumerica {
  enunciado?: Contenido;
  formato: 'entero' | 'decimal' | 'fraccion';
  respuesta: { valor: number; tolerancia?: number; numerador?: number; denominador?: number; acepta_equivalentes?: boolean; unidad?: string };
  /** Aritmética que recalcula la respuesta (solo números, variables y + - * / ^). */
  expresion?: string;
  variables?: Record<string, number>;
}
export interface DatosEntradaTexto {
  enunciado?: Contenido;
  respuestas_aceptadas: string[];
  distingue_mayusculas?: boolean;
  distingue_tildes?: boolean;
}
export interface DatosSeleccion {
  enunciado?: Contenido;
  opciones: { id: string; contenido: Contenido; correcta: boolean; retroalimentacion?: string }[];
}
export interface DatosMemoriaPares {
  pares: { id: string; a: Contenido; b: Contenido }[];
}
export interface DatosSimulacion {
  modelo: string;
  parametros: { clave: string; etiqueta: string; inicial: number; min?: number; max?: number; paso?: number; unidad?: string; controlable: boolean }[];
  meta: {
    condiciones: { variable: string; operador: 'igual' | 'mayor' | 'menor' | 'mayor_igual' | 'menor_igual' | 'entre'; valor: number; valor_max?: number; tolerancia?: number }[];
    descripcion?: string;
  };
}
export interface DatosDialogo {
  inicio: string;
  nodos: {
    id: string;
    hablante: 'guia' | 'aliado' | 'rival' | 'narrador';
    texto: string;
    audio?: Recurso;
    /** Sin opciones: el diálogo sigue al nodo siguiente de la lista o termina si es el último. */
    opciones?: { id: string; texto: string; valoracion: 'correcta' | 'aceptable' | 'incorrecta'; retroalimentacion?: string; siguiente: string | null }[];
  }[];
}

export interface DatosPorMecanica {
  emparejar: DatosEmparejar;
  clasificar: DatosClasificar;
  ordenar: DatosOrdenar;
  arrastrar_a_zona: DatosArrastrarAZona;
  construir: DatosConstruir;
  entrada_numerica: DatosEntradaNumerica;
  entrada_texto: DatosEntradaTexto;
  seleccion: DatosSeleccion;
  memoria_pares: DatosMemoriaPares;
  simulacion: DatosSimulacion;
  dialogo: DatosDialogo;
}

export type EstadoValidacion = 'verificado' | 'con_observaciones' | 'invalido' | 'corregido_por_docente';

interface DesafioBase {
  id: string;
  /** intrinseca: resolver el desafío ES la acción del juego. puerta: solo da paso. */
  integracion: 'intrinseca' | 'puerta';
  instruccion: string;
  concepto_ids: string[];
  objetivo_id: string;
  dificultad: number;
  /** Bloques del material (p1-b2…) de donde sale. */
  fuente_bloques: string[];
  pistas?: string[];
  /** Se muestra al terminar el desafío, acierte o no. */
  explicacion: string;
  errores_comunes?: { respuesta: string; confusion: string; retroalimentacion: string }[];
  evento_juego: { al_acertar: EventoAlAcertar; al_fallar: EventoAlFallar };
  validacion?: { estado: EstadoValidacion; observaciones?: string[] };
}

export type Desafio = { [M in MecanicaClave]: DesafioBase & { mecanica: M; datos: DatosPorMecanica[M] } }[MecanicaClave];
export type DesafioDe<M extends MecanicaClave> = Extract<Desafio, { mecanica: M }>;

export interface Nivel {
  numero: number;
  titulo: string;
  introduccion?: string;
  objetivo_ids: string[];
  escena?: { recurso: Recurso; ambiente?: 'dia' | 'tarde' | 'noche' | 'interior' | 'subacuatico' | 'espacio' };
  desafios: Desafio[];
  criterio_superacion: { aciertos_min_pct: number };
}

export type EstadoJuego = 'generando' | 'generacion_fallida' | 'en_revision' | 'aprobado' | 'publicado' | 'archivado';
export type Modalidad = 'individual' | 'cooperativo' | 'competitivo' | 'equipos';

export interface Juego {
  version_esquema: '1.0';
  id: string;
  familia_id: string;
  titulo: string;
  descripcion?: string;
  estado: EstadoJuego;
  origen: { material_id: string; extraccion_id: string; generado_por?: 'ia' | 'docente' | 'ia_editado_por_docente' };
  variante: { materia: Materia; grado: Grado; edad_min: number; edad_max: number; nivel_lectura?: 'inicial' | 'basico' | 'intermedio' | 'avanzado' };
  plantilla: { clave: PlantillaClave; version: string; sugerida_por_ia?: PlantillaClave };
  configuracion: {
    dificultad: number;
    duracion_min: number;
    numero_niveles: number;
    desafios_por_nivel: number;
    jugadores: { min: number; max: number };
    modalidad: Modalidad;
    escenario?: Recurso;
    personajes?: { rol: 'guia' | 'aliado' | 'rival' | 'narrador'; nombre?: string; recurso: Recurso }[];
    usa_avatar_estudiante?: boolean;
    recompensas: { xp_base: number; monedas_base: number; accesorios?: Recurso[]; bono_dominio?: number };
    accesibilidad?: { lectura_en_voz_alta?: boolean; alto_contraste?: boolean; sin_limite_de_tiempo?: boolean };
  };
  puntuacion: {
    /** Suman 1. El tiempo nunca pesa más de 0.2: se evalúa conocimiento, no velocidad. */
    pesos: { precision: number; dominio: number; colaboracion?: number; tiempo: number };
    intentos_por_desafio: number;
    pistas_restan?: boolean;
  };
  objetivos: { id: string; descripcion: string; concepto_ids: string[] }[];
  narrativa?: { premisa: string; cierre?: string };
  niveles: Nivel[];
  revision?: { aprobado_por?: string; aprobado_en?: string; contenido_sha256?: string; probado_por_docente?: boolean; observaciones_pendientes?: number };
}

// ------------------------------------------------------------------ respuestas del jugador

/** Lo que el jugador entrega al resolver un desafío, según su mecánica. */
export interface RespuestaPorMecanica {
  /** id del par (lado izquierdo) -> id del par cuyo lado derecho eligió, o "x0", "x1"… para un distractor. */
  emparejar: { uniones: Record<string, string> };
  /** id de elemento -> id de categoría. */
  clasificar: { asignacion: Record<string, string> };
  ordenar: { orden: string[] };
  /** id de ficha -> id de zona, o null si la dejó fuera. */
  arrastrar_a_zona: { colocacion: Record<string, string | null> };
  construir: { piezas: string[] };
  /** Tal como lo escribió: "6", "0,75", "7/8". */
  entrada_numerica: { texto: string };
  entrada_texto: { texto: string };
  seleccion: { opciones: string[] };
  /** Se entrega al encontrar todas las parejas. */
  memoria_pares: { completado: boolean; volteos: number };
  /** Valor de cada parámetro controlable. */
  simulacion: { valores: Record<string, number> };
  /** Ids de las opciones elegidas, en orden. */
  dialogo: { camino: string[] };
}
export type Respuesta = RespuestaPorMecanica[MecanicaClave];

export interface Evaluacion {
  correcto: boolean;
  /** Clave de errores_comunes cuando la respuesta coincide con una confusión conocida. */
  confusion: string | null;
  /** Qué decirle al estudiante cuando falla (de errores_comunes o de la opción elegida). */
  retroalimentacion: string | null;
}

// ------------------------------------------------------------------ contrato del reproductor

export interface ResultadoIntento extends Evaluacion {
  /** Número de intento sobre este desafío (1, 2, 3…). */
  intento: number;
  intentos_restantes: number;
}

export interface ResumenDesafio {
  desafio_id: string;
  resuelto: boolean;
  intentos: number;
  pistas_usadas: number;
  tiempo_ms: number;
}

/**
 * Propiedades del componente <Reproductor>, el motor que interpreta un Juego.
 * Vive en web/src/juego/Reproductor.tsx y lo usan la vista previa del docente y la partida del estudiante.
 */
export interface PropsReproductor {
  juego: Juego;
  /** vista_previa: el docente prueba; nada se registra. partida: juega un estudiante. */
  modo: 'vista_previa' | 'partida';
  /** Convierte un recurso "material:..." en una URL de imagen. null si no se puede mostrar. */
  resolverRecurso(recurso: Recurso): string | null;
  /**
   * Se llama en cada intento. Si devuelve un resultado (modo partida), ese resultado manda:
   * lo decide el servidor. Si no se pasa, el reproductor evalúa por sí mismo con evaluar().
   */
  alIntentar?(desafio: Desafio, respuesta: Respuesta, datos: { pistas_usadas: number; tiempo_ms: number }): Promise<ResultadoIntento>;
  /** Se llama una vez, al terminar el último nivel o al salir antes de tiempo (completo = false). */
  alTerminar(resumen: { completo: boolean; desafios: ResumenDesafio[] }): void;
  /** Empezar en un nivel y desafío concretos (el editor lo usa para probar uno solo). */
  inicio?: { nivel: number; desafio_id?: string };
  nombreJugador?: string;
}
