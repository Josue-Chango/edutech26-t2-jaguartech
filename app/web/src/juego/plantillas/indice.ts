// Registro de plantillas. Recoge sola cualquier archivo de esta carpeta que exporte `plantilla`:
// añadir un mundo nuevo es añadir un archivo.

import type { Plantilla } from '../tipos.ts';
import { plantilla as generica } from './Generica.tsx';

const modulos = import.meta.glob<{ plantilla?: Plantilla }>('./*.tsx', { eager: true });

const PLANTILLAS = new Map<string, Plantilla>();
for (const modulo of Object.values(modulos)) {
  if (modulo.plantilla) PLANTILLAS.set(modulo.plantilla.clave, modulo.plantilla);
}

/** La plantilla del juego o, si todavía no está programada, el marco genérico. */
export const plantillaDe = (clave: string): Plantilla => PLANTILLAS.get(clave) ?? generica;
export const tienePlantilla = (clave: string) => PLANTILLAS.has(clave);
