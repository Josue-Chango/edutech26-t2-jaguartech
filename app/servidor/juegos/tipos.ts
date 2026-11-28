import type { ConfiguracionJuego } from '../../compartido/api-juegos.ts';
import type { Desafio } from '../../compartido/juego.ts';
import type { PlantillaCatalogo } from '../bd.ts';

/** Todo lo que necesita quien genera un juego. */
export interface Encargo {
  configuracion: ConfiguracionJuego;
  plantilla: PlantillaCatalogo;
  /** Contenido confirmado por el docente (forma de contenido-extraido.schema.json). */
  documento: any;
  titulo_material: string;
  /** Confusiones frecuentes registradas en partidas anteriores de este docente, para reforzarlas. */
  dificultades_del_grupo: string[];
  /** Conceptos (c1, c2…) de este contenido que a los estudiantes del docente les están costando. Reciben más desafíos. */
  conceptos_con_dificultad: string[];
}

export interface NivelGenerado {
  titulo: string;
  introduccion: string | null;
  objetivo_ids: string[];
  /** Desafíos tal como los entrega el generador. El servidor los normaliza y valida uno a uno. */
  desafios: Desafio[];
}

export interface JuegoGenerado {
  titulo: string;
  descripcion: string;
  premisa: string;
  cierre: string | null;
  niveles: NivelGenerado[];
}

/** Opinión de la segunda pasada de IA sobre un desafío ya generado. */
export interface Revision {
  desafio_id: string;
  veredicto: 'correcto' | 'dudoso' | 'incorrecto';
  nota: string | null;
}

export interface Generador {
  /** 'reglas' es el modo de demostración: arma el juego con reglas fijas, sin IA. */
  nombre: 'claude' | 'groq' | 'opencode' | 'reglas';
  generar(encargo: Encargo): Promise<JuegoGenerado>;
  /** Segunda pasada: comprueba cada desafío contra el material. Puede devolver menos elementos que desafíos. */
  revisar(desafios: Desafio[], encargo: Encargo): Promise<Revision[]>;
}

/** Fallo de generación con un mensaje que se le puede mostrar al docente. */
export class ErrorGeneracion extends Error {
  paraElDocente: string;
  constructor(paraElDocente: string, causa?: unknown) {
    super(paraElDocente, { cause: causa });
    this.paraElDocente = paraElDocente;
  }
}
