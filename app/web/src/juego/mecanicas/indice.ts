import type { ComponentType } from 'react';
import type { MecanicaClave } from '../../../../compartido/juego.ts';
import type { PropsMecanica } from '../tipos.ts';
import { ArrastrarAZona } from './ArrastrarAZona.tsx';
import { Clasificar } from './Clasificar.tsx';
import { Construir } from './Construir.tsx';
import { Dialogo } from './Dialogo.tsx';
import { Emparejar } from './Emparejar.tsx';
import { EntradaNumerica } from './EntradaNumerica.tsx';
import { EntradaTexto } from './EntradaTexto.tsx';
import { MemoriaPares } from './MemoriaPares.tsx';
import { Ordenar } from './Ordenar.tsx';
import { Seleccion } from './Seleccion.tsx';
import { Simulacion } from './Simulacion.tsx';

/** Una mecánica por clave del catálogo. El tipo obliga a que no falte ninguna. */
export const MECANICAS: { [M in MecanicaClave]: ComponentType<PropsMecanica<M>> } = {
  emparejar: Emparejar,
  clasificar: Clasificar,
  ordenar: Ordenar,
  arrastrar_a_zona: ArrastrarAZona,
  construir: Construir,
  entrada_numerica: EntradaNumerica,
  entrada_texto: EntradaTexto,
  seleccion: Seleccion,
  memoria_pares: MemoriaPares,
  simulacion: Simulacion,
  dialogo: Dialogo,
};

/** Las que se entregan solas y no necesitan botón de comprobar. */
export const SE_ENTREGA_SOLA: MecanicaClave[] = ['memoria_pares'];
