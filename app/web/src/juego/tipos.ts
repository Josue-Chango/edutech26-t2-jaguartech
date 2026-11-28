// Contratos internos del motor: lo que recibe una mecánica y lo que aporta una plantilla.

import type { ComponentType } from 'react';
import type {
  DesafioDe, EventoAlAcertar, EventoAlFallar, Juego, MecanicaClave, Recurso, RespuestaPorMecanica,
} from '../../../compartido/juego.ts';

/** Propiedades comunes de las 11 mecánicas. Cada una guarda su propio estado mientras dura el desafío. */
export interface PropsMecanica<M extends MecanicaClave = MecanicaClave> {
  desafio: DesafioDe<M>;
  /** Intentos ya gastados. El diálogo vuelve a empezar cuando cambia. */
  intento: number;
  /** true mientras se comprueba y cuando el desafío ya terminó. */
  bloqueado: boolean;
  personajes: NonNullable<Juego['configuracion']['personajes']>;
  resolverRecurso(recurso: Recurso): string | null;
  /** La mecánica avisa de su respuesta actual. null = todavía no se puede comprobar. */
  alCambiar(respuesta: RespuestaPorMecanica[M] | null): void;
  /** Entrega directa (Intro en un campo, memoria completada). */
  alEntregar(respuesta: RespuestaPorMecanica[M]): void;
  /** Mensaje para lectores de pantalla. */
  anunciar(texto: string): void;
}

export type EstadoPaso = 'pendiente' | 'actual' | 'resuelto' | 'no_resuelto';

export interface Paso {
  estado: EstadoPaso;
  alAcertar: EventoAlAcertar;
}

export interface Reaccion {
  tipo: 'acierto' | 'fallo';
  evento: EventoAlAcertar | EventoAlFallar;
  /** Cambia en cada reacción: sirve de key para relanzar la animación. */
  sello: number;
}

/** Lo que recibe el dibujo del mundo de una plantilla. Hay un paso por cada desafío del juego. */
export interface PropsEscena {
  pasos: Paso[];
  /** Índice del desafío en curso (o del último jugado). */
  actual: number;
  reaccion: Reaccion | null;
}

/**
 * Una plantilla es el mundo que envuelve a las mecánicas. Para añadir una, basta crear un archivo
 * en plantillas/ que exporte `plantilla`: el índice las recoge solo.
 */
export interface Plantilla {
  /** Clave del catálogo, o "generica" para el marco de reserva. */
  clave: string;
  Escena: ComponentType<PropsEscena>;
  /** Cómo se llama cada desafío en este mundo: "Cerradura", "Tramo", "Página"… */
  paso: string;
  /** Frase al acertar, según el evento del desafío. `otro` cubre los que la plantilla no nombra. */
  alAcertar: Partial<Record<EventoAlAcertar, string>> & { otro: string };
  /** Frase de ánimo al fallar. */
  alFallar: string;
}
