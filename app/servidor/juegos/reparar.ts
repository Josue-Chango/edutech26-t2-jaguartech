import type { MecanicaClave } from '../../compartido/juego.ts';

// Arreglos de forma para un desafío que devuelve la IA, antes de validarlo. Solo corrigen cómo vienen escritos los
// datos (un porcentaje en vez de una fracción, una clave con tildes, el tipo sin indicar), nunca su contenido:
// lo que enseña el desafío sigue siendo exactamente lo que escribió la IA, y después se valida como siempre.

/** Campos obligatorios de `datos` en cada mecánica (juego.schema.json, $defs.datos_<mecánica>.required). */
const CAMPOS_DE_DATOS: Record<MecanicaClave, string[]> = {
  emparejar: ['pares'],
  memoria_pares: ['pares'],
  clasificar: ['categorias', 'elementos'],
  ordenar: ['elementos', 'orden_correcto'],
  arrastrar_a_zona: ['fondo', 'zonas', 'fichas'],
  construir: ['dominio', 'piezas', 'soluciones'],
  entrada_numerica: ['formato', 'respuesta'],
  entrada_texto: ['respuestas_aceptadas'],
  seleccion: ['opciones'],
  simulacion: ['modelo', 'parametros', 'meta'],
  dialogo: ['inicio', 'nodos'],
};

/** "Confunde numerador y denominador" -> "confunde_numerador_y_denominador" (formato que exige el esquema). */
export function claveDeConfusion(texto: unknown): string {
  const clave = String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60)
    .replace(/_+$/, '');
  return clave.length >= 3 ? clave : `${clave}_confusion`.replace(/^_/, '');
}

/** Una posición o tamaño que debería ser una fracción (0 a 1) y llegó en porcentaje (0 a 100). */
function aFraccion(valor: unknown): unknown {
  return typeof valor === 'number' && valor > 1 && valor <= 100 ? Math.round(valor * 10) / 1000 : valor;
}

function repararRegion(region: any): void {
  if (!region || typeof region !== 'object') return;
  for (const lado of ['x', 'y', 'ancho', 'alto']) region[lado] = aFraccion(region[lado]);
}

/**
 * Corrige en el sitio los errores de forma más frecuentes de la IA. `permitidas` son las mecánicas de la plantilla:
 * si falta la mecánica, se deduce de qué campos trae `datos`, pero solo entre esas y solo si encaja una sola.
 */
export function repararDesafio(d: any, permitidas: readonly string[]): void {
  if (!d || typeof d !== 'object') return;

  if (typeof d.mecanica !== 'string' || !permitidas.includes(d.mecanica)) {
    const datos = d.datos && typeof d.datos === 'object' ? d.datos : {};
    const candidatas = (permitidas as MecanicaClave[]).filter((m) => CAMPOS_DE_DATOS[m]?.every((campo) => campo in datos));
    if (candidatas.length === 1) d.mecanica = candidatas[0];
  }

  if (d.integracion !== 'intrinseca' && d.integracion !== 'puerta') d.integracion = 'intrinseca';

  if (Array.isArray(d.errores_comunes)) {
    for (const error of d.errores_comunes) if (error && typeof error === 'object') error.confusion = claveDeConfusion(error.confusion);
  }

  if (d.mecanica === 'arrastrar_a_zona' && Array.isArray(d.datos?.zonas)) {
    for (const zona of d.datos.zonas) repararRegion(zona?.region);
  }
}
