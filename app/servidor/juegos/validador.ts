import type { ProblemaJuego } from '../../compartido/api-juegos.ts';
import { calcular, calcularModelo } from '../../compartido/evaluar.ts';
import { MODELOS_DISPONIBLES, type Desafio, type Juego } from '../../compartido/juego.ts';
import { MODELO_POR_CLAVE } from '../../compartido/modelos.ts';
import type { PlantillaCatalogo } from '../bd.ts';

// Reglas que el esquema JSON no puede expresar. Son las mismas de scan-ai/herramientas/validar.py:
// lo que aquí falla impide aprobar el juego.

export const MAX_PROPORCION_SELECCION = 0.25;
export const MIN_PROPORCION_INTRINSECA = 0.6;

/** Lo que el validador necesita saber del contenido confirmado. */
export interface FuenteDeJuego {
  bloquesUtilizables: Set<string>;
  conceptos: Set<string>;
}

export function fuenteDesdeDocumento(documento: any): FuenteDeJuego {
  const bloques = (documento?.paginas ?? []).flatMap((p: any) => p.bloques ?? []);
  return {
    bloquesUtilizables: new Set(bloques.filter((b: any) => b.legible || b.correccion_docente).map((b: any) => b.id)),
    conceptos: new Set((documento?.conceptos ?? []).map((c: any) => c.id)),
  };
}

/** Dos contenidos son el mismo para el jugador si se ven igual. */
const igual = (c: { texto?: string; latex?: string; imagen?: string }) => `${(c.texto ?? '').trim().toLowerCase()}|${c.latex ?? ''}|${c.imagen ?? ''}`;
const unicos = (ids: (string | number)[]) => new Set(ids).size === ids.length;

/** Problemas de un desafío por sí mismo. Vacío = se puede dar por bueno. */
export function problemasDeDesafio(d: Desafio, plantilla: PlantillaCatalogo, fuente: FuenteDeJuego, objetivosDelNivel: string[]): string[] {
  const p: string[] = [];
  if (!plantilla.mecanicas.includes(d.mecanica)) p.push(`Este tipo de juego no admite desafíos de tipo «${d.mecanica}».`);
  if (![...plantilla.eventos_al_acertar, 'ninguno'].includes(d.evento_juego.al_acertar)) p.push('La reacción del juego al acertar no existe en este tipo de juego.');
  if (!d.fuente_bloques.every((id) => fuente.bloquesUtilizables.has(id))) p.push('Se apoya en partes del material que no existen o que no se pudieron leer.');
  if (!d.concepto_ids.every((id) => fuente.conceptos.has(id))) p.push('Trabaja un concepto que no está en el contenido confirmado.');
  if (!objetivosDelNivel.includes(d.objetivo_id)) p.push('Su objetivo no es uno de los objetivos del nivel.');

  const datos = d.datos as any;
  switch (d.mecanica) {
    case 'emparejar':
      if (!unicos(d.datos.pares.map((x) => x.id))) p.push('Hay parejas repetidas.');
      if (!unicos(d.datos.pares.map((x) => igual(x.izquierda))) || !unicos([...d.datos.pares.map((x) => igual(x.derecha)), ...(d.datos.distractores ?? []).map(igual)])) {
        p.push('Hay fichas idénticas: no se podría saber cuál va con cuál.');
      }
      break;
    case 'memoria_pares':
      if (!unicos(d.datos.pares.map((x) => x.id))) p.push('Hay parejas repetidas.');
      if (!unicos(d.datos.pares.flatMap((x) => [igual(x.a), igual(x.b)]))) p.push('Hay cartas idénticas: no se podría saber cuál va con cuál.');
      break;
    case 'clasificar': {
      const categorias = new Set(d.datos.categorias.map((c) => c.id));
      if (d.datos.elementos.some((e) => !categorias.has(e.categoria_id))) p.push('Hay un elemento asignado a una categoría que no existe.');
      if ([...categorias].some((c) => !d.datos.elementos.some((e) => e.categoria_id === c))) p.push('Hay una categoría sin ningún elemento.');
      if (!unicos(d.datos.elementos.map((e) => e.id))) p.push('Hay elementos repetidos.');
      break;
    }
    case 'ordenar': {
      const ids = d.datos.elementos.map((e) => e.id);
      if (!unicos(ids) || [...ids].sort().join() !== [...d.datos.orden_correcto].sort().join()) p.push('El orden correcto no usa exactamente los elementos dados.');
      break;
    }
    case 'arrastrar_a_zona': {
      const zonas = new Set(d.datos.zonas.map((z) => z.id));
      if (d.datos.fichas.some((f) => f.zona_id !== null && !zonas.has(f.zona_id))) p.push('Hay una ficha que va a una zona que no existe.');
      if (!d.datos.fichas.some((f) => f.zona_id !== null)) p.push('Ninguna ficha tiene una zona correcta.');
      break;
    }
    case 'construir': {
      const piezas = new Set(d.datos.piezas.map((x) => x.id));
      if (d.datos.soluciones.some((s) => !s.every((id) => piezas.has(id)))) p.push('Una solución usa piezas que no existen.');
      break;
    }
    case 'entrada_numerica': {
      const r = d.datos.respuesta;
      if (d.datos.formato === 'fraccion' && r.numerador !== undefined && r.denominador !== undefined && Math.abs(r.numerador / r.denominador - r.valor) > 1e-9) {
        p.push('La fracción de la respuesta y su valor no coinciden.');
      }
      if (!d.datos.expresion) p.push('La respuesta no trae el cálculo que permite comprobarla.');
      else {
        try {
          const calculado = calcular(d.datos.expresion, d.datos.variables ?? {});
          if (Math.abs(calculado - r.valor) > (r.tolerancia ?? 0) + 1e-9) p.push(`El cálculo da ${Number(calculado.toFixed(6))} pero la respuesta guardada es ${r.valor}.`);
        } catch {
          p.push('El cálculo de la respuesta no se puede evaluar.');
        }
      }
      break;
    }
    case 'seleccion':
      if (!unicos(d.datos.opciones.map((o) => igual(o.contenido)))) p.push('Hay opciones idénticas.');
      if (!d.datos.opciones.some((o) => o.correcta)) p.push('Ninguna opción está marcada como correcta.');
      if (d.datos.opciones.every((o) => o.correcta)) p.push('Todas las opciones están marcadas como correctas.');
      break;
    case 'simulacion': {
      if (!(MODELOS_DISPONIBLES as readonly string[]).includes(datos.modelo)) {
        p.push('Esta simulación todavía no está disponible.');
        break;
      }
      if (!d.datos.parametros.some((x) => x.controlable)) p.push('La simulación no deja nada que mover.');
      const entradas = new Set(MODELO_POR_CLAVE.get(datos.modelo)!.entradas.map((e) => e.clave));
      if (d.datos.parametros.some((x) => !entradas.has(x.clave))) p.push('La simulación usa un parámetro que su modelo no tiene.');
      if (d.datos.parametros.some((x) => x.min !== undefined && x.max !== undefined && x.min > x.max)) p.push('Un parámetro de la simulación tiene el rango invertido.');
      const iniciales = Object.fromEntries(d.datos.parametros.map((x) => [x.clave, x.inicial]));
      const variables = calcularModelo(d.datos.modelo, iniciales);
      if (d.datos.meta.condiciones.some((c) => !(c.variable in variables))) p.push('La meta usa una variable que el modelo no tiene.');
      break;
    }
    case 'dialogo': {
      const nodos = new Set(d.datos.nodos.map((n) => n.id));
      const opciones = d.datos.nodos.flatMap((n) => n.opciones ?? []);
      if (!nodos.has(d.datos.inicio) || opciones.some((o) => o.siguiente !== null && !nodos.has(o.siguiente))) p.push('El diálogo enlaza con partes que no existen.');
      if (d.datos.nodos.some((n) => n.opciones?.length && !n.opciones.some((o) => o.valoracion !== 'incorrecta'))) p.push('Hay una pregunta del diálogo sin ninguna respuesta válida.');
      break;
    }
  }
  return p;
}

/** Todos los problemas del juego: los de cada desafío y los del conjunto. */
export function validarJuego(juego: Juego, plantilla: PlantillaCatalogo, fuente: FuenteDeJuego): ProblemaJuego[] {
  const problemas: ProblemaJuego[] = [];
  const global = (mensaje: string) => problemas.push({ desafio_id: null, mensaje });
  const desafios = juego.niveles.flatMap((n) => n.desafios);
  const objetivos = new Set(juego.objetivos.map((o) => o.id));

  const pesos = juego.puntuacion.pesos;
  const suma = pesos.precision + pesos.dominio + (pesos.colaboracion ?? 0) + pesos.tiempo;
  if (Math.abs(suma - 1) > 1e-9) global('Los pesos de la puntuación no suman 1.');
  if (!unicos(desafios.map((d) => d.id))) global('Hay desafíos con el mismo identificador.');
  if (!unicos(juego.niveles.map((n) => n.numero))) global('Hay niveles con el mismo número.');
  if (juego.variante.edad_min > juego.variante.edad_max) global('El rango de edad está invertido.');
  if (!plantilla.modalidades.includes(juego.configuracion.modalidad)) global('Este tipo de juego no admite esa modalidad.');

  if (desafios.length) {
    const seleccion = desafios.filter((d) => d.mecanica === 'seleccion').length;
    const intrinsecos = desafios.filter((d) => d.integracion === 'intrinseca').length;
    if (seleccion > MAX_PROPORCION_SELECCION * desafios.length) {
      global(`Hay demasiados desafíos de elegir una opción (${seleccion} de ${desafios.length}): el juego se parecería a un cuestionario. Cambia o elimina alguno.`);
    }
    if (intrinsecos < MIN_PROPORCION_INTRINSECA * desafios.length) {
      global(`Solo ${intrinsecos} de ${desafios.length} desafíos forman parte de la acción del juego. Deben ser al menos el 60 %.`);
    }
  }

  for (const nivel of juego.niveles) {
    if (!nivel.objetivo_ids.every((id) => objetivos.has(id))) global(`El nivel ${nivel.numero} tiene un objetivo que no existe.`);
    for (const d of nivel.desafios) {
      const propios = problemasDeDesafio(d, plantilla, fuente, nivel.objetivo_ids);
      for (const mensaje of propios) problemas.push({ desafio_id: d.id, mensaje });
      // Lo que señaló la verificación automática sigue pendiente hasta que el docente lo corrija.
      if (!propios.length && (d.validacion?.estado === 'con_observaciones' || d.validacion?.estado === 'invalido')) {
        for (const mensaje of d.validacion.observaciones?.length ? d.validacion.observaciones : ['La verificación automática tiene dudas sobre este desafío.']) {
          problemas.push({ desafio_id: d.id, mensaje });
        }
      }
    }
  }
  return problemas;
}
