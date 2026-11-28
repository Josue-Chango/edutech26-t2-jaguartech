// Identificadores internos del juego. El docente nunca los ve ni los escribe: los nuevos se generan
// aquí con el patrón de los que ya existen (de una a cuatro letras minúsculas y un número).
import type { Desafio, Juego } from '../../../compartido/juego.ts';
import type { ProblemaJuego } from '../../../compartido/api-juegos.ts';
import { tieneTextoDeEjemplo } from './nuevoDesafio.ts';

const PATRON = /^([a-z]{1,4})([0-9]{1,4})$/;

function reunir(valor: unknown, usados: Set<string>): void {
  if (typeof valor === 'string') {
    if (PATRON.test(valor)) usados.add(valor);
  } else if (Array.isArray(valor)) {
    for (const parte of valor) reunir(parte, usados);
  } else if (typeof valor === 'object' && valor !== null) {
    for (const parte of Object.values(valor)) reunir(parte, usados);
  }
}

/**
 * Devuelve un identificador nuevo, único en todo el juego, con el prefijo de sus `hermanos`
 * (por ejemplo "par4" si ya existen par1…par3) o con `defecto` si todavía no hay ninguno.
 */
export type CrearId = (hermanos: readonly { id: string }[], defecto: string) => string;

/** `reservados`: identificadores que ya no están en el juego pero tampoco deben volver a usarse (desafíos recién eliminados). */
export function creadorDeIds(juego: Juego, reservados: Iterable<string> = []): CrearId {
  const usados = new Set<string>(reservados);
  reunir(juego, usados);

  return (hermanos, defecto) => {
    const prefijo = hermanos.map((hermano) => PATRON.exec(hermano.id)?.[1]).find(Boolean) ?? defecto;
    let numero = 0;
    for (const usado of usados) {
      const partes = PATRON.exec(usado);
      if (partes && partes[1] === prefijo) numero = Math.max(numero, Number(partes[2]));
    }
    numero += 1;
    if (numero > 9999) numero = 1;
    while (usados.has(`${prefijo}${numero}`)) numero += 1;
    const nuevo = `${prefijo}${numero}`;
    usados.add(nuevo);
    return nuevo;
  };
}

/** "Nivel 2, desafío 3", para nombrar un desafío sin enseñar su identificador. */
export function lugarDelDesafio(juego: Juego, desafioId: string): { nivel: number; posicion: number; texto: string } | null {
  for (const nivel of juego.niveles) {
    const posicion = nivel.desafios.findIndex((desafio) => desafio.id === desafioId);
    if (posicion >= 0) return { nivel: nivel.numero, posicion: posicion + 1, texto: `Nivel ${nivel.numero}, desafío ${posicion + 1}` };
  }
  return null;
}

function vacios(valor: unknown, cuenta: { textos: number; contenidos: number }): void {
  if (typeof valor === 'string') {
    if (valor.trim() === '') cuenta.textos += 1;
  } else if (Array.isArray(valor)) {
    for (const parte of valor) vacios(parte, cuenta);
  } else if (typeof valor === 'object' && valor !== null) {
    const partes = Object.values(valor).filter((parte) => parte !== undefined);
    if (partes.length === 0) cuenta.contenidos += 1;
    for (const parte of partes) vacios(parte, cuenta);
  }
}

function faltasDe(desafio: Desafio): string[] {
  const faltas: string[] = [];
  if (desafio.instruccion.trim() === '') faltas.push('falta la instrucción');
  if (desafio.explicacion.trim() === '') faltas.push('falta la explicación');

  const cuenta = { textos: 0, contenidos: 0 };
  vacios(desafio.datos, cuenta);
  vacios(desafio.pistas, cuenta);
  vacios(desafio.errores_comunes, cuenta);
  if (cuenta.contenidos > 0) faltas.push('hay fichas, cartas u opciones sin texto ni fórmula');
  if (cuenta.textos > 0) faltas.push('hay campos de texto vacíos');
  // Un desafío añadido a mano nace con textos de ejemplo: no deben llegar a los estudiantes.
  if (tieneTextoDeEjemplo(desafio)) faltas.push('quedan textos de ejemplo por cambiar (los que empiezan por «Escribe aquí»)');

  if (desafio.errores_comunes?.some((comun) => comun.confusion.replace(/_/g, '').length < 3)) {
    faltas.push('en los errores frecuentes, describe la confusión con al menos tres letras');
  }
  if (desafio.mecanica === 'seleccion' && !desafio.datos.opciones.some((opcion) => opcion.correcta)) {
    faltas.push('ninguna opción está marcada como correcta');
  }
  if (desafio.mecanica === 'construir' && desafio.datos.soluciones.some((solucion) => solucion.length < 2)) {
    faltas.push('cada solución necesita al menos dos piezas');
  }
  if (desafio.mecanica === 'entrada_numerica' && desafio.datos.formato === 'fraccion' && !desafio.datos.respuesta.denominador) {
    faltas.push('el denominador de la respuesta no puede ser cero');
  }
  return faltas;
}

/** Comprobación rápida antes de guardar, para avisar con palabras claras de lo que quedó a medias. */
export function revisarAntesDeGuardar(juego: Juego): ProblemaJuego[] {
  const problemas: ProblemaJuego[] = [];
  if (juego.titulo.trim().length < 3) problemas.push({ desafio_id: null, mensaje: 'El título del juego necesita al menos 3 letras.' });
  for (const nivel of juego.niveles) {
    if (nivel.titulo.trim() === '') problemas.push({ desafio_id: null, mensaje: `El nivel ${nivel.numero} necesita un título.` });
    nivel.desafios.forEach((desafio, indice) => {
      const faltas = faltasDe(desafio);
      if (faltas.length > 0) {
        problemas.push({ desafio_id: desafio.id, mensaje: `Nivel ${nivel.numero}, desafío ${indice + 1}: ${faltas.join('; ')}.` });
      }
    });
  }
  return problemas;
}
