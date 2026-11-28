import type { Grado, Materia, MotivoIlegible, Region, TipoBloque } from '../../compartido/api.ts';
import type { PlantillaCatalogo } from '../bd.ts';

// Lo que devuelve la IA en cada tarea del tramo A. El servidor nunca se fía de estos datos:
// los normaliza y valida en analisis.ts antes de guardarlos.

export interface BloqueLeido {
  tipo: TipoBloque;
  origen: 'manuscrito' | 'impreso' | 'dibujo';
  legible: boolean;
  confianza: number;
  texto: string | null;
  latex: string | null;
  descripcion_visual: string | null;
  elementos: { etiqueta: string; region?: Region | null }[];
  region: Region | null;
}

export interface PaginaLeida {
  motivo_ilegible: MotivoIlegible | null;
  contiene_datos_personales: boolean;
  bloques: BloqueLeido[];
}

export interface EstructuraIA {
  idioma: string;
  clasificacion: {
    materia: Materia;
    materia_confianza: number;
    grado_etapa: Grado['etapa'];
    grado_nivel: number;
    grado_confianza: number;
    unidad_sugerida: string | null;
  };
  unidades: { titulo: string; temas: { titulo: string; subtemas: string[]; bloques_fuente: string[] }[] }[];
  conceptos: { clave: string; nombre: string; definicion: string | null; prerrequisitos: string[]; bloques_fuente: string[] }[];
  ejercicios: {
    enunciado: string;
    tipo: 'ejercicio' | 'ejemplo_resuelto' | 'problema' | 'pregunta_abierta';
    conceptos: string[];
    solucion_valor: string | null;
    solucion_pasos: string[];
    solucion_en_material: boolean;
    bloques_fuente: string[];
  }[];
  objetivos: { descripcion: string; nivel_bloom: string | null; origen: 'explicito' | 'inferido'; conceptos: string[] }[];
  incidencias: { tipo: string; bloque_id: string | null; mensaje: string }[];
}

export interface PropuestaIA {
  propuestas: { plantilla: string; motivo: string }[];
}

/** Un bloque legible tal como se le entrega a la IA para estructurar. */
export interface BloqueParaIA {
  id: string;
  tipo: TipoBloque;
  texto: string;
  latex: string | null;
  descripcion_visual: string | null;
  corregido_por_docente: boolean;
}

/** Lo que el docente indicó al subir el material. Manda sobre lo que deduzca la IA. */
export interface Indicaciones {
  titulo: string;
  materia: Materia | null;
  grado: Grado | null;
  unidad: string | null;
}

export interface UsoIA {
  modelo: string;
  tokens_entrada: number | null;
  tokens_salida: number | null;
  motivo_parada: string | null;
}

export interface Respuesta<T> {
  resultado: T;
  uso: UsoIA;
}

export interface Analizador {
  nombre: 'claude' | 'groq' | 'opencode' | 'simulada';
  leerPagina(imagen: Buffer, numero: number): Promise<Respuesta<PaginaLeida>>;
  estructurar(bloques: BloqueParaIA[], indicaciones: Indicaciones): Promise<Respuesta<EstructuraIA>>;
  proponer(estructura: EstructuraIA, catalogo: PlantillaCatalogo[]): Promise<Respuesta<PropuestaIA>>;
}

/** Fallo de la IA con un mensaje que se le puede mostrar al docente. */
export class ErrorIA extends Error {
  paraElDocente: string;
  constructor(paraElDocente: string, causa?: unknown) {
    super(paraElDocente, { cause: causa });
    this.paraElDocente = paraElDocente;
  }
}
