// Decide si una respuesta es correcta. Es código puro, sin dependencias: lo usa el servidor
// (que es quien manda en una partida) y la vista previa del docente en el navegador.

import type { DatosEntradaNumerica, DatosSimulacion, Desafio, Evaluacion, Respuesta, RespuestaPorMecanica } from './juego.ts';
import { calcularModelo } from './modelos.ts';

// ------------------------------------------------------------------ aritmética segura

/**
 * Evalúa una expresión aritmética sin usar eval. Admite números, variables declaradas,
 * + - * / ^, paréntesis y coma o punto decimal. Cualquier otra cosa lanza un error.
 */
export function calcular(expresion: string, variables: Record<string, number> = {}): number {
  const texto = expresion.replace(/\s+/g, '');
  let i = 0;

  const error = () => new Error('Expresión no válida');
  function numeroOVariable(): number {
    if (texto[i] === '(') {
      i++;
      const valor = suma();
      if (texto[i] !== ')') throw error();
      i++;
      return valor;
    }
    if (texto[i] === '-') {
      i++;
      return -potencia();
    }
    const numero = /^\d+([.,]\d+)?/.exec(texto.slice(i));
    if (numero) {
      i += numero[0].length;
      return Number(numero[0].replace(',', '.'));
    }
    const nombre = /^[a-z][a-z0-9_]*/.exec(texto.slice(i));
    if (nombre && Object.hasOwn(variables, nombre[0])) {
      i += nombre[0].length;
      return variables[nombre[0]]!;
    }
    throw error();
  }
  function potencia(): number {
    const base = numeroOVariable();
    if (texto[i] === '^') {
      i++;
      return base ** potencia();
    }
    return base;
  }
  function producto(): number {
    let valor = potencia();
    while (texto[i] === '*' || texto[i] === '/') {
      const operador = texto[i++];
      const otro = potencia();
      if (operador === '/' && otro === 0) throw new Error('División entre cero');
      valor = operador === '*' ? valor * otro : valor / otro;
    }
    return valor;
  }
  function suma(): number {
    let valor = producto();
    while (texto[i] === '+' || texto[i] === '-') {
      const operador = texto[i++];
      const otro = producto();
      valor = operador === '+' ? valor + otro : valor - otro;
    }
    return valor;
  }

  if (!texto || texto.length > 200) throw error();
  const resultado = suma();
  if (i !== texto.length || !Number.isFinite(resultado)) throw error();
  return resultado;
}

// ------------------------------------------------------------------ simulaciones

export { calcularModelo };

function cumpleMeta(datos: DatosSimulacion, valores: Record<string, number>): boolean {
  // Los parámetros que el jugador no controla valen siempre lo que fijó el juego.
  const entrada: Record<string, number> = {};
  for (const p of datos.parametros) {
    const propuesto = valores[p.clave];
    let valor = p.controlable && typeof propuesto === 'number' && Number.isFinite(propuesto) ? propuesto : p.inicial;
    if (p.min !== undefined) valor = Math.max(valor, p.min);
    if (p.max !== undefined) valor = Math.min(valor, p.max);
    entrada[p.clave] = valor;
  }
  const estado = calcularModelo(datos.modelo, entrada);
  const margen = 1e-9;
  return datos.meta.condiciones.every((c) => {
    const actual = estado[c.variable];
    if (actual === undefined) return false;
    const t = (c.tolerancia ?? 0) + margen;
    switch (c.operador) {
      case 'igual': return Math.abs(actual - c.valor) <= t;
      case 'mayor': return actual > c.valor;
      case 'menor': return actual < c.valor;
      case 'mayor_igual': return actual >= c.valor - margen;
      case 'menor_igual': return actual <= c.valor + margen;
      case 'entre': return actual >= c.valor - t && actual <= (c.valor_max ?? c.valor) + t;
    }
  });
}

// ------------------------------------------------------------------ texto y números

/** Compara textos sin fijarse en espacios de más y, salvo que se pida, tampoco en mayúsculas ni tildes. */
export function normalizarTexto(texto: string, opciones: { mayusculas?: boolean; tildes?: boolean } = {}): string {
  let t = texto.trim().replace(/\s+/g, ' ');
  if (!opciones.mayusculas) t = t.toLowerCase();
  if (!opciones.tildes) t = t.normalize('NFD').replace(/[̀-ͯ]/g, '');
  return t;
}

/** Lee lo que escribió el estudiante: "6", "0,75", "-3.5", "7/8", "1 1/2". */
export function leerNumero(texto: string): { valor: number; numerador?: number; denominador?: number } | null {
  const t = texto.trim().replace(/\s+/g, ' ');
  const mixto = /^(-?\d+) (\d+)\/(\d+)$/.exec(t);
  if (mixto) {
    const [entero, n, d] = [Number(mixto[1]), Number(mixto[2]), Number(mixto[3])];
    if (d === 0) return null;
    const signo = entero < 0 ? -1 : 1;
    return { valor: entero + (signo * n) / d, numerador: entero * d + signo * n, denominador: d };
  }
  const fraccion = /^(-?\d+)\s?\/\s?(\d+)$/.exec(t);
  if (fraccion) {
    const [n, d] = [Number(fraccion[1]), Number(fraccion[2])];
    return d === 0 ? null : { valor: n / d, numerador: n, denominador: d };
  }
  if (/^-?\d+([.,]\d+)?$/.test(t)) return { valor: Number(t.replace(',', '.')) };
  return null;
}

function numeroCorrecto(datos: DatosEntradaNumerica, texto: string): boolean {
  const leido = leerNumero(texto);
  if (!leido) return false;
  const r = datos.respuesta;
  const tolerancia = (r.tolerancia ?? 0) + 1e-9;
  if (datos.formato === 'entero' && !Number.isInteger(leido.valor)) return false;
  if (datos.formato === 'fraccion' && r.numerador !== undefined && r.denominador !== undefined) {
    // Se espera una fracción. Sin "acepta_equivalentes" tiene que ser exactamente esa.
    if (leido.numerador === undefined) return r.acepta_equivalentes === true && Math.abs(leido.valor - r.valor) <= tolerancia;
    if (r.acepta_equivalentes) return leido.numerador * r.denominador === r.numerador * leido.denominador!;
    return leido.numerador === r.numerador && leido.denominador === r.denominador;
  }
  return Math.abs(leido.valor - r.valor) <= tolerancia;
}

const mismoConjunto = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join('\u0001') === [...b].sort().join('\u0001');
const mismaLista = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

// ------------------------------------------------------------------ evaluar

/** Texto con el que se compara una respuesta equivocada con los errores comunes del desafío. */
function comoTexto(desafio: Desafio, respuesta: Respuesta): string | null {
  const r = respuesta as Record<string, unknown>;
  if (desafio.mecanica === 'entrada_numerica' || desafio.mecanica === 'entrada_texto') return typeof r.texto === 'string' ? r.texto : null;
  if (desafio.mecanica === 'simulacion') {
    const controlables = desafio.datos.parametros.filter((p) => p.controlable);
    const valores = (r.valores ?? {}) as Record<string, number>;
    return controlables.length === 1 ? String(valores[controlables[0]!.clave] ?? '') : null;
  }
  if (desafio.mecanica === 'construir') {
    const piezas = new Map(desafio.datos.piezas.map((p) => [p.id, p.contenido.texto ?? p.contenido.latex ?? '']));
    return Array.isArray(r.piezas) ? r.piezas.map((id) => piezas.get(id as string) ?? '').join(' ') : null;
  }
  return null;
}

function esCorrecta(desafio: Desafio, respuesta: Respuesta): boolean {
  switch (desafio.mecanica) {
    case 'emparejar': {
      const { uniones } = respuesta as RespuestaPorMecanica['emparejar'];
      return !!uniones && desafio.datos.pares.every((p) => uniones[p.id] === p.id);
    }
    case 'clasificar': {
      const { asignacion } = respuesta as RespuestaPorMecanica['clasificar'];
      return !!asignacion && desafio.datos.elementos.every((e) => asignacion[e.id] === e.categoria_id);
    }
    case 'ordenar': {
      const { orden } = respuesta as RespuestaPorMecanica['ordenar'];
      return Array.isArray(orden) && mismaLista(orden, desafio.datos.orden_correcto);
    }
    case 'arrastrar_a_zona': {
      const { colocacion } = respuesta as RespuestaPorMecanica['arrastrar_a_zona'];
      return !!colocacion && desafio.datos.fichas.every((f) => (colocacion[f.id] ?? null) === f.zona_id);
    }
    case 'construir': {
      const { piezas } = respuesta as RespuestaPorMecanica['construir'];
      if (!Array.isArray(piezas)) return false;
      const comparar = desafio.datos.importa_el_orden === false ? mismoConjunto : mismaLista;
      return desafio.datos.soluciones.some((s) => comparar(piezas, s));
    }
    case 'entrada_numerica':
      return numeroCorrecto(desafio.datos, String((respuesta as RespuestaPorMecanica['entrada_numerica']).texto ?? ''));
    case 'entrada_texto': {
      const opciones = { mayusculas: desafio.datos.distingue_mayusculas, tildes: desafio.datos.distingue_tildes };
      const escrito = normalizarTexto(String((respuesta as RespuestaPorMecanica['entrada_texto']).texto ?? ''), opciones);
      return escrito !== '' && desafio.datos.respuestas_aceptadas.some((a) => normalizarTexto(a, opciones) === escrito);
    }
    case 'seleccion': {
      const { opciones } = respuesta as RespuestaPorMecanica['seleccion'];
      return Array.isArray(opciones) && mismoConjunto(opciones, desafio.datos.opciones.filter((o) => o.correcta).map((o) => o.id));
    }
    case 'memoria_pares':
      return (respuesta as RespuestaPorMecanica['memoria_pares']).completado === true;
    case 'simulacion':
      return cumpleMeta(desafio.datos, (respuesta as RespuestaPorMecanica['simulacion']).valores ?? {});
    case 'dialogo': {
      // Se recorre el diálogo con las opciones elegidas: tiene que llegar al final sin ninguna incorrecta.
      const camino = (respuesta as RespuestaPorMecanica['dialogo']).camino;
      if (!Array.isArray(camino)) return false;
      const nodos = desafio.datos.nodos;
      let indice = nodos.findIndex((n) => n.id === desafio.datos.inicio);
      let paso = 0;
      for (let vueltas = 0; indice >= 0 && indice < nodos.length && vueltas < 100; vueltas++) {
        const nodo = nodos[indice]!;
        if (!nodo.opciones?.length) {
          indice += 1;
          continue;
        }
        const elegida = nodo.opciones.find((o) => o.id === camino[paso]);
        if (!elegida || elegida.valoracion === 'incorrecta') return false;
        paso += 1;
        if (elegida.siguiente === null) return paso === camino.length;
        indice = nodos.findIndex((n) => n.id === elegida.siguiente);
      }
      return indice >= nodos.length && paso === camino.length;
    }
  }
}

export function evaluar(desafio: Desafio, respuesta: Respuesta): Evaluacion {
  let correcto = false;
  try {
    correcto = respuesta != null && typeof respuesta === 'object' && esCorrecta(desafio, respuesta);
  } catch {
    correcto = false; // una respuesta deforme es, simplemente, incorrecta
  }
  if (correcto) return { correcto: true, confusion: null, retroalimentacion: null };

  let confusion: string | null = null;
  let retroalimentacion: string | null = null;
  const escrito = respuesta && typeof respuesta === 'object' ? comoTexto(desafio, respuesta) : null;
  if (escrito !== null) {
    const limpio = normalizarTexto(escrito).replace(/\s/g, '');
    const numero = leerNumero(escrito);
    const conocido = desafio.errores_comunes?.find((e) => {
      const esperado = normalizarTexto(e.respuesta).replace(/\s/g, '');
      if (esperado === limpio) return true;
      const n = leerNumero(e.respuesta);
      return !!n && !!numero && Math.abs(n.valor - numero.valor) < 1e-9 && (n.denominador ?? 1) === (numero.denominador ?? 1);
    });
    if (conocido) ({ confusion, retroalimentacion } = conocido);
  }
  if (desafio.mecanica === 'seleccion' && !retroalimentacion) {
    const elegidas = (respuesta as RespuestaPorMecanica['seleccion'])?.opciones ?? [];
    retroalimentacion = desafio.datos.opciones.find((o) => !o.correcta && elegidas.includes?.(o.id) && o.retroalimentacion)?.retroalimentacion ?? null;
  }
  if (desafio.mecanica === 'dialogo' && !retroalimentacion) {
    const camino = (respuesta as RespuestaPorMecanica['dialogo'])?.camino ?? [];
    const todas = desafio.datos.nodos.flatMap((n) => n.opciones ?? []);
    retroalimentacion = todas.find((o) => o.valoracion === 'incorrecta' && camino.includes?.(o.id) && o.retroalimentacion)?.retroalimentacion ?? null;
  }
  return { correcto: false, confusion, retroalimentacion };
}
