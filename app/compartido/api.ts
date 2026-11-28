// Contrato entre el servidor y la interfaz del docente (fase 0 de Wiñay SCAN AI).
// Solo tipos y constantes: lo importan tanto servidor/ como web/.
//
// Convenciones
//   · Todas las rutas cuelgan de /api/scan y devuelven JSON (salvo las imágenes).
//   · Un error siempre es { error: { codigo, mensaje, detalles? } } con el código HTTP adecuado.
//   · Las URL de imagen son relativas al mismo origen y ya incluyen un parámetro que cambia
//     cuando cambia la imagen, así que se pueden usar tal cual en <img src>.

export const MATERIAS = [
  'matematicas', 'lengua_literatura', 'ciencias_naturales', 'fisica',
  'quimica', 'estudios_sociales', 'ingles',
  'biologia', 'historia', 'filosofia', 'educacion_ciudadania', 'emprendimiento', 'educacion_artistica', 'educacion_fisica', 'informatica', 'kichwa',
  'otra',
] as const;
export type Materia = (typeof MATERIAS)[number];

export const NOMBRE_MATERIA: Record<Materia, string> = {
  matematicas: 'Matemáticas',
  lengua_literatura: 'Lengua y Literatura',
  ciencias_naturales: 'Ciencias Naturales',
  fisica: 'Física',
  quimica: 'Química',
  estudios_sociales: 'Estudios Sociales',
  ingles: 'Inglés',
  biologia: 'Biología',
  historia: 'Historia',
  filosofia: 'Filosofía',
  educacion_ciudadania: 'Educación para la Ciudadanía',
  emprendimiento: 'Emprendimiento y Gestión',
  educacion_artistica: 'Educación Cultural y Artística',
  educacion_fisica: 'Educación Física',
  informatica: 'Informática',
  kichwa: 'Kichwa',
  otra: 'Otra',
};

export const ETAPAS = ['INICIAL', 'EGB', 'BGU'] as const;
export type Etapa = (typeof ETAPAS)[number];

/** Niveles válidos por etapa: Inicial 1-2, EGB 1-10, BGU 1-3. */
export const NIVELES_POR_ETAPA: Record<Etapa, number> = { INICIAL: 2, EGB: 10, BGU: 3 };

export interface Grado {
  etapa: Etapa;
  nivel: number;
}

export type EstadoMaterial =
  | 'subido'                    // tiene páginas, aún no se ha analizado
  | 'analizando'                // la IA está leyendo; consultar el material cada pocos segundos
  | 'requiere_imagen_clara'     // no se pudo leer lo suficiente: hay que repetir fotos
  | 'contenido_por_confirmar'   // hay contenido extraído esperando la revisión del docente
  | 'contenido_confirmado'      // el docente confirmó; listo para generar juegos (fase 1)
  | 'error_analisis'            // falló el análisis; mensaje_estado dice por qué
  | 'archivado';

/** Rectángulo relativo a la imagen, con valores de 0 a 1. */
export interface Region {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

/**
 * Ajustes que el docente aplica a una página. Orden de aplicación en el servidor:
 * 1) orientación de la cámara, 2) rotacion, 3) recorte (relativo a la imagen ya rotada), 4) mejora.
 */
export interface Ajustes {
  rotacion: 0 | 90 | 180 | 270;
  recorte: Region | null;
  /** Sube el contraste y la nitidez para que la letra se lea mejor. */
  mejora: boolean;
}

export const AJUSTES_INICIALES: Ajustes = { rotacion: 0, recorte: null, mejora: false };

/** Avisos automáticos al subir una página. No bloquean: el docente decide si repite la foto. */
export type AvisoCalidad = 'oscura' | 'baja_resolucion' | 'borrosa';

export const TEXTO_AVISO: Record<AvisoCalidad, string> = {
  oscura: 'La foto salió oscura',
  baja_resolucion: 'La foto tiene poca resolución',
  borrosa: 'La foto parece borrosa',
};

export type OrigenArchivo = 'camara' | 'imagen' | 'pdf';

export interface Archivo {
  id: string;
  pagina: number;
  origen: OrigenArchivo;
  ancho_px: number;
  alto_px: number;
  bytes: number;
  ajustes: Ajustes;
  avisos: AvisoCalidad[];
  /** Imagen tal como se subió (ya orientada), para la pantalla de recortar y rotar. */
  url_original: string;
  /** Imagen con los ajustes aplicados: es la que se analiza. */
  url_procesada: string;
}

export interface MaterialResumen {
  id: string;
  titulo: string;
  materia: Materia | null;
  grado: Grado | null;
  unidad: string | null;
  estado: EstadoMaterial;
  /** Explicación legible cuando el estado es requiere_imagen_clara o error_analisis. */
  mensaje_estado: string | null;
  paginas: number;
  miniatura_url: string | null;
  creado_en: string;
  actualizado_en: string;
}

export interface MaterialDetalle extends MaterialResumen {
  archivos: Archivo[];
  /** Solo mientras el estado es 'analizando'. */
  progreso: { paginas_leidas: number; paginas_total: number } | null;
  /** Páginas que hay que volver a fotografiar cuando el estado es requiere_imagen_clara. */
  paginas_por_repetir: number[];
  /** Hay contenido extraído que se puede abrir en la pantalla de revisión. */
  tiene_extraccion: boolean;
}

// ----------------------------------------------------------------- contenido extraído

export type TipoBloque = 'titulo' | 'texto' | 'definicion' | 'formula' | 'ejercicio' | 'ejemplo' | 'diagrama' | 'tabla' | 'lista' | 'nota';

export const NOMBRE_TIPO_BLOQUE: Record<TipoBloque, string> = {
  titulo: 'Título',
  texto: 'Texto',
  definicion: 'Definición',
  formula: 'Fórmula',
  ejercicio: 'Ejercicio',
  ejemplo: 'Ejemplo',
  diagrama: 'Diagrama',
  tabla: 'Tabla',
  lista: 'Lista',
  nota: 'Nota',
};

export type MotivoIlegible = 'borrosa' | 'oscura' | 'recortada' | 'inclinada' | 'baja_resolucion' | 'tachada' | 'reflejo' | 'otro';

export const TEXTO_MOTIVO_ILEGIBLE: Record<MotivoIlegible, string> = {
  borrosa: 'está borrosa',
  oscura: 'está muy oscura',
  recortada: 'está cortada',
  inclinada: 'está muy inclinada',
  baja_resolucion: 'tiene poca resolución',
  tachada: 'tiene tachones',
  reflejo: 'tiene reflejos',
  otro: 'no se pudo leer',
};

/**
 * seguro: se leyó bien. dudoso: se leyó, pero conviene que el docente lo mire (resaltar).
 * ilegible: no se leyó; texto es null y solo sirve si el docente lo escribe a mano.
 */
export type NivelLectura = 'seguro' | 'dudoso' | 'ilegible';

export interface BloqueRevision {
  /** Página y bloque, por ejemplo "p2-b3". */
  id: string;
  tipo: TipoBloque;
  origen: 'manuscrito' | 'impreso' | 'dibujo';
  nivel: NivelLectura;
  confianza: number;
  /** Lo que leyó la IA. null si es ilegible. Nunca se rellena por suposición. */
  texto: string | null;
  latex: string | null;
  /** Solo en diagramas y dibujos. */
  descripcion_visual: string | null;
  elementos: { etiqueta: string; region?: Region; relacion?: string }[];
  /** Dónde está el bloque dentro de la página, para resaltarlo sobre la foto. */
  region: Region | null;
  /** Corrección escrita por el docente. Si existe, manda sobre "texto". */
  texto_docente: string | null;
  /** Se puede usar para generar juegos: se leyó o el docente lo escribió. */
  utilizable: boolean;
}

export interface PaginaRevision {
  archivo_id: string;
  numero: number;
  legibilidad: number;
  estado: 'legible' | 'parcial' | 'ilegible';
  motivo_ilegible: MotivoIlegible | null;
  imagen_url: string;
  bloques: BloqueRevision[];
}

export interface Clasificacion {
  materia: { valor: Materia; confianza: number };
  grado: { valor: Grado; confianza: number };
  unidad_sugerida: string | null;
}

export interface Tema {
  id: string;
  titulo: string;
  subtemas: string[];
  bloques_fuente: string[];
}

export interface Unidad {
  id: string;
  titulo: string;
  temas: Tema[];
}

export interface Concepto {
  id: string;
  nombre: string;
  definicion: string | null;
  prerrequisitos: string[];
  bloques_fuente: string[];
}

export interface Ejercicio {
  id: string;
  enunciado: string;
  tipo: 'ejercicio' | 'ejemplo_resuelto' | 'problema' | 'pregunta_abierta';
  concepto_ids: string[];
  solucion: { valor: string; pasos: string[]; origen: 'material' | 'calculada'; verificada: boolean } | null;
  bloques_fuente: string[];
}

export type NivelBloom = 'recordar' | 'comprender' | 'aplicar' | 'analizar' | 'evaluar' | 'crear';

export interface Objetivo {
  id: string;
  descripcion: string;
  nivel_bloom: NivelBloom | null;
  /** explicito: estaba escrito en el material. inferido: lo propuso la IA. */
  origen: 'explicito' | 'inferido';
  concepto_ids: string[];
}

export interface Incidencia {
  tipo: 'pagina_ilegible' | 'bloque_ilegible' | 'formula_dudosa' | 'diagrama_incompleto' | 'contenido_contradictorio' | 'datos_personales' | 'otro';
  pagina: number | null;
  bloque_id: string | null;
  mensaje: string;
}

export interface PropuestaJuego {
  plantilla: string;
  nombre: string;
  motivo: string;
  /** false mientras la plantilla no esté programada (fase 1 en adelante). */
  disponible: boolean;
}

export interface Extraccion {
  id: string;
  material_id: string;
  version: number;
  estado: 'en_proceso' | 'por_confirmar' | 'confirmada' | 'descartada';
  /** true si el análisis lo hizo el modo de demostración y no una lectura real del material. */
  simulada: boolean;
  legibilidad_global: number | null;
  clasificacion: Clasificacion;
  paginas: PaginaRevision[];
  unidades: Unidad[];
  conceptos: Concepto[];
  ejercicios: Ejercicio[];
  objetivos_aprendizaje: Objetivo[];
  incidencias: Incidencia[];
  propuesta: PropuestaJuego[];
  confirmado_en: string | null;
}

// ----------------------------------------------------------------- peticiones y respuestas

export interface Sesion {
  docente: { id: string; nombre: string };
  /** claude, groq u opencode: lectura real con ese proveedor. simulada: modo de demostración. sin_configurar: falta la clave de la IA. */
  ia: 'claude' | 'groq' | 'opencode' | 'simulada' | 'sin_configurar';
  limites: { max_paginas: number; max_bytes_por_pagina: number; tipos: string[] };
}

export interface FiltrosBiblioteca {
  etapa?: Etapa;
  nivel?: number;
  materia?: Materia;
  unidad?: string;
  /** Busca en el título. */
  q?: string;
}

export interface RespuestaBiblioteca {
  materiales: MaterialResumen[];
  /** Unidades que existen en la biblioteca, para el filtro. */
  unidades: string[];
}

export interface DatosMaterial {
  titulo: string;
  materia?: Materia | null;
  grado?: Grado | null;
  unidad?: string | null;
}

export interface CorreccionBloque {
  /** Texto escrito por el docente. null quita la corrección y vuelve a lo que leyó la IA. */
  texto: string | null;
}

/** Partes del contenido que el docente puede cambiar antes de confirmar. Cada campo reemplaza al anterior completo. */
export interface CambiosExtraccion {
  clasificacion?: { materia: Materia; grado: Grado; unidad_sugerida: string | null };
  conceptos?: Concepto[];
  objetivos_aprendizaje?: Objetivo[];
}

export interface ErrorApi {
  error: { codigo: string; mensaje: string; detalles?: string[] };
}

/*
Rutas de la fase 0

  GET    /api/scan/sesion                                  -> Sesion
  GET    /api/scan/materiales?etapa&nivel&materia&unidad&q -> RespuestaBiblioteca
  POST   /api/scan/materiales            DatosMaterial     -> MaterialDetalle (201)
  GET    /api/scan/materiales/:id                          -> MaterialDetalle
  PATCH  /api/scan/materiales/:id        Partial<DatosMaterial> -> MaterialDetalle
  DELETE /api/scan/materiales/:id                          -> 204 (lo archiva)
  POST   /api/scan/materiales/:id/archivos   multipart     -> { archivos: Archivo[] } (201)
           campos: "origen" (camara|imagen|pdf) y uno o más "archivo" (image/jpeg o image/png).
           El campo "origen" debe ir antes de los archivos. Las páginas se añaden al final.
           Los PDF se convierten a imágenes en el navegador: el servidor solo recibe imágenes.
  PUT    /api/scan/materiales/:id/orden  { archivo_ids: string[] } -> MaterialDetalle
  PATCH  /api/scan/archivos/:id/ajustes  Ajustes           -> Archivo
  PUT    /api/scan/archivos/:id/contenido    multipart ("archivo") -> Archivo   (repetir la foto de una página)
  DELETE /api/scan/archivos/:id                            -> 204
  GET    /api/scan/archivos/:id/imagen?version=original|procesada -> imagen
  POST   /api/scan/materiales/:id/analizar                 -> MaterialDetalle (202), estado 'analizando'
  GET    /api/scan/materiales/:id/extraccion               -> Extraccion (404 si no hay)
  PATCH  /api/scan/extracciones/:id/bloques/:bloque  CorreccionBloque -> BloqueRevision
  PATCH  /api/scan/extracciones/:id      CambiosExtraccion -> Extraccion
  POST   /api/scan/extracciones/:id/confirmar              -> Extraccion
           422 con detalles[] si falta algo (por ejemplo, un concepto apoyado solo en bloques ilegibles).

Códigos de error habituales: no_encontrado (404), datos_invalidos (400), archivo_no_admitido (415),
archivo_demasiado_grande (413), demasiadas_paginas (409), estado_no_permite (409), ia_sin_configurar (409),
contenido_incompleto (422).
*/
