// Modelos de simulación programados. Cada uno declara qué se le puede dar (entradas) y qué calcula
// (derivadas). La IA nunca escribe fórmulas: elige un modelo de esta lista, fija valores y pone una meta.
// Lo usan el servidor (para validar y evaluar) y el motor de juego (para dibujar y dejar mover).

export interface VariableModelo {
  clave: string;
  nombre: string;
  unidad?: string;
  /** Rango razonable para un deslizador cuando el juego no fija uno propio. */
  min?: number;
  max?: number;
  paso?: number;
  /** Valor cuando el juego no lo indica. */
  defecto?: number;
}

export interface ModeloSimulacion {
  clave: string;
  nombre: string;
  materia: 'matematicas' | 'fisica' | 'quimica' | 'ciencias_naturales';
  /** Frase para el docente: qué se puede hacer con este modelo. */
  descripcion: string;
  entradas: VariableModelo[];
  derivadas: VariableModelo[];
  calcular(v: Record<string, number>): Record<string, number>;
}

const rad = (grados: number) => (grados * Math.PI) / 180;
const G: VariableModelo = { clave: 'gravedad', nombre: 'Gravedad', unidad: 'm/s²', min: 1, max: 25, paso: 0.1, defecto: 9.8 };
const redondo = (n: number) => Math.round(n * 1e6) / 1e6;

export const MODELOS: ModeloSimulacion[] = [
  {
    clave: 'fracciones_area', nombre: 'Fracciones en una figura', materia: 'matematicas',
    descripcion: 'Una figura partida en partes iguales que se sombrean.',
    entradas: [
      { clave: 'denominador', nombre: 'Partes de la figura', min: 2, max: 12, paso: 1, defecto: 4 },
      { clave: 'partes_sombreadas', nombre: 'Partes sombreadas', min: 0, max: 12, paso: 1, defecto: 0 },
    ],
    derivadas: [{ clave: 'valor_fraccion', nombre: 'Valor de la fracción' }],
    calcular: (v) => ({ valor_fraccion: v.denominador! > 0 ? v.partes_sombreadas! / v.denominador! : 0 }),
  },
  {
    clave: 'recta_numerica', nombre: 'Recta numérica', materia: 'matematicas',
    descripcion: 'Un punto que se desliza entre dos números.',
    entradas: [
      { clave: 'inicio', nombre: 'Inicio de la recta', defecto: 0 },
      { clave: 'fin', nombre: 'Final de la recta', defecto: 10 },
      { clave: 'posicion', nombre: 'Posición del punto', paso: 1, defecto: 0 },
    ],
    derivadas: [],
    calcular: () => ({}),
  },
  {
    clave: 'balanza_ecuaciones', nombre: 'Balanza de ecuaciones', materia: 'matematicas',
    descripcion: 'Una balanza que se equilibra cuando la incógnita vale lo que debe: coeficiente × x + término = lado derecho.',
    entradas: [
      { clave: 'coeficiente', nombre: 'Coeficiente de x', min: 1, max: 12, paso: 1, defecto: 2 },
      { clave: 'termino', nombre: 'Término que se suma', min: -20, max: 20, paso: 1, defecto: 0 },
      { clave: 'lado_derecho', nombre: 'Lado derecho', min: -50, max: 100, paso: 1, defecto: 10 },
      { clave: 'incognita', nombre: 'Valor de x', min: -20, max: 20, paso: 1, defecto: 0 },
    ],
    derivadas: [{ clave: 'lado_izquierdo', nombre: 'Lado izquierdo' }, { clave: 'diferencia', nombre: 'Diferencia entre los lados' }],
    calcular: (v) => {
      const lado_izquierdo = v.coeficiente! * v.incognita! + v.termino!;
      return { lado_izquierdo, diferencia: lado_izquierdo - v.lado_derecho! };
    },
  },
  {
    clave: 'movimiento_rectilineo_uniforme', nombre: 'Movimiento a velocidad constante', materia: 'fisica',
    descripcion: 'Un móvil que avanza siempre a la misma velocidad.',
    entradas: [
      { clave: 'velocidad', nombre: 'Velocidad', unidad: 'm/s', min: 0, max: 50, paso: 1, defecto: 5 },
      { clave: 'tiempo', nombre: 'Tiempo', unidad: 's', min: 0, max: 60, paso: 1, defecto: 10 },
    ],
    derivadas: [{ clave: 'distancia', nombre: 'Distancia', unidad: 'm' }],
    calcular: (v) => ({ distancia: v.velocidad! * v.tiempo! }),
  },
  {
    clave: 'movimiento_acelerado', nombre: 'Movimiento con aceleración constante', materia: 'fisica',
    descripcion: 'Un móvil que gana o pierde velocidad de forma constante.',
    entradas: [
      { clave: 'velocidad_inicial', nombre: 'Velocidad inicial', unidad: 'm/s', min: 0, max: 50, paso: 1, defecto: 0 },
      { clave: 'aceleracion', nombre: 'Aceleración', unidad: 'm/s²', min: -10, max: 10, paso: 0.5, defecto: 2 },
      { clave: 'tiempo', nombre: 'Tiempo', unidad: 's', min: 0, max: 30, paso: 1, defecto: 5 },
    ],
    derivadas: [{ clave: 'distancia', nombre: 'Distancia', unidad: 'm' }, { clave: 'velocidad_final', nombre: 'Velocidad final', unidad: 'm/s' }],
    calcular: (v) => ({
      distancia: v.velocidad_inicial! * v.tiempo! + (v.aceleracion! * v.tiempo! ** 2) / 2,
      velocidad_final: v.velocidad_inicial! + v.aceleracion! * v.tiempo!,
    }),
  },
  {
    clave: 'caida_libre', nombre: 'Caída libre', materia: 'fisica',
    descripcion: 'Un objeto que se suelta desde una altura.',
    entradas: [{ clave: 'altura', nombre: 'Altura', unidad: 'm', min: 0, max: 200, paso: 1, defecto: 20 }, G],
    derivadas: [{ clave: 'tiempo', nombre: 'Tiempo de caída', unidad: 's' }, { clave: 'velocidad_final', nombre: 'Velocidad al llegar', unidad: 'm/s' }],
    calcular: (v) => ({ tiempo: Math.sqrt((2 * Math.max(v.altura!, 0)) / v.gravedad!), velocidad_final: Math.sqrt(2 * v.gravedad! * Math.max(v.altura!, 0)) }),
  },
  {
    clave: 'tiro_parabolico', nombre: 'Tiro parabólico', materia: 'fisica',
    descripcion: 'Un proyectil lanzado con una velocidad y un ángulo.',
    entradas: [
      { clave: 'velocidad_inicial', nombre: 'Velocidad de lanzamiento', unidad: 'm/s', min: 0, max: 50, paso: 1, defecto: 20 },
      { clave: 'angulo', nombre: 'Ángulo', unidad: '°', min: 0, max: 90, paso: 1, defecto: 45 },
      G,
    ],
    derivadas: [{ clave: 'alcance', nombre: 'Alcance', unidad: 'm' }, { clave: 'altura_maxima', nombre: 'Altura máxima', unidad: 'm' }],
    calcular: (v) => ({
      alcance: (v.velocidad_inicial! ** 2 * Math.sin(2 * rad(v.angulo!))) / v.gravedad!,
      altura_maxima: (v.velocidad_inicial! ** 2 * Math.sin(rad(v.angulo!)) ** 2) / (2 * v.gravedad!),
    }),
  },
  {
    clave: 'plano_inclinado', nombre: 'Plano inclinado', materia: 'fisica',
    descripcion: 'Un bloque sobre una rampa, con o sin rozamiento.',
    entradas: [
      { clave: 'masa', nombre: 'Masa', unidad: 'kg', min: 0.5, max: 50, paso: 0.5, defecto: 2 },
      { clave: 'angulo', nombre: 'Inclinación', unidad: '°', min: 0, max: 80, paso: 1, defecto: 30 },
      { clave: 'rozamiento', nombre: 'Coeficiente de rozamiento', min: 0, max: 1, paso: 0.05, defecto: 0 },
      G,
    ],
    derivadas: [{ clave: 'aceleracion', nombre: 'Aceleración', unidad: 'm/s²' }, { clave: 'fuerza_neta', nombre: 'Fuerza neta', unidad: 'N' }],
    calcular: (v) => {
      const aceleracion = Math.max(0, v.gravedad! * (Math.sin(rad(v.angulo!)) - v.rozamiento! * Math.cos(rad(v.angulo!))));
      return { aceleracion, fuerza_neta: v.masa! * aceleracion };
    },
  },
  {
    clave: 'energia_mecanica', nombre: 'Energía mecánica', materia: 'fisica',
    descripcion: 'La energía de un cuerpo según su altura y su velocidad.',
    entradas: [
      { clave: 'masa', nombre: 'Masa', unidad: 'kg', min: 0.5, max: 100, paso: 0.5, defecto: 2 },
      { clave: 'altura', nombre: 'Altura', unidad: 'm', min: 0, max: 100, paso: 1, defecto: 10 },
      { clave: 'velocidad', nombre: 'Velocidad', unidad: 'm/s', min: 0, max: 50, paso: 1, defecto: 0 },
      G,
    ],
    derivadas: [
      { clave: 'energia_potencial', nombre: 'Energía potencial', unidad: 'J' },
      { clave: 'energia_cinetica', nombre: 'Energía cinética', unidad: 'J' },
      { clave: 'energia_total', nombre: 'Energía mecánica total', unidad: 'J' },
    ],
    calcular: (v) => {
      const energia_potencial = v.masa! * v.gravedad! * v.altura!;
      const energia_cinetica = (v.masa! * v.velocidad! ** 2) / 2;
      return { energia_potencial, energia_cinetica, energia_total: energia_potencial + energia_cinetica };
    },
  },
  {
    clave: 'circuito_simple', nombre: 'Circuito simple', materia: 'fisica',
    descripcion: 'Una pila y una resistencia: ley de Ohm.',
    entradas: [
      { clave: 'voltaje', nombre: 'Voltaje', unidad: 'V', min: 0, max: 24, paso: 0.5, defecto: 9 },
      { clave: 'resistencia', nombre: 'Resistencia', unidad: 'Ω', min: 1, max: 100, paso: 1, defecto: 3 },
    ],
    derivadas: [{ clave: 'corriente', nombre: 'Corriente', unidad: 'A' }],
    calcular: (v) => ({ corriente: v.resistencia! > 0 ? v.voltaje! / v.resistencia! : 0 }),
  },
  {
    clave: 'mezcla_ph', nombre: 'Mezcla de ácido y base', materia: 'quimica',
    descripcion: 'Se mezclan un ácido fuerte y una base fuerte de la misma concentración (0,1 mol/L) y se mide el pH.',
    entradas: [
      { clave: 'volumen_acido', nombre: 'Volumen de ácido', unidad: 'mL', min: 0, max: 100, paso: 1, defecto: 50 },
      { clave: 'volumen_base', nombre: 'Volumen de base', unidad: 'mL', min: 0, max: 100, paso: 1, defecto: 0 },
    ],
    derivadas: [{ clave: 'ph', nombre: 'pH' }],
    calcular: (v) => {
      const total = v.volumen_acido! + v.volumen_base!;
      if (total <= 0) return { ph: 7 };
      const exceso = (0.1 * (v.volumen_acido! - v.volumen_base!)) / total; // mol/L de H+ (positivo) u OH- (negativo)
      if (Math.abs(exceso) < 1e-7) return { ph: 7 };
      return { ph: exceso > 0 ? -Math.log10(exceso) : 14 + Math.log10(-exceso) };
    },
  },
  {
    clave: 'estados_materia', nombre: 'Estados del agua', materia: 'ciencias_naturales',
    descripcion: 'El agua cambia de estado con la temperatura (a presión normal). estado: 0 sólido, 1 líquido, 2 gas.',
    entradas: [{ clave: 'temperatura', nombre: 'Temperatura', unidad: '°C', min: -30, max: 130, paso: 1, defecto: 20 }],
    derivadas: [{ clave: 'estado', nombre: 'Estado' }],
    calcular: (v) => ({ estado: v.temperatura! < 0 ? 0 : v.temperatura! < 100 ? 1 : 2 }),
  },
  {
    clave: 'cadena_trofica', nombre: 'Cadena trófica', materia: 'ciencias_naturales',
    descripcion: 'Cuántos consumidores puede sostener una cantidad de productores: a cada eslabón llega alrededor de una décima parte.',
    entradas: [
      { clave: 'productores', nombre: 'Productores', min: 0, max: 10000, paso: 100, defecto: 1000 },
      { clave: 'eficiencia', nombre: 'Parte que pasa al siguiente eslabón', min: 0.05, max: 0.2, paso: 0.01, defecto: 0.1 },
    ],
    derivadas: [{ clave: 'consumidores_primarios', nombre: 'Consumidores primarios' }, { clave: 'consumidores_secundarios', nombre: 'Consumidores secundarios' }],
    calcular: (v) => ({ consumidores_primarios: v.productores! * v.eficiencia!, consumidores_secundarios: v.productores! * v.eficiencia! ** 2 }),
  },
];

export const MODELO_POR_CLAVE = new Map(MODELOS.map((m) => [m.clave, m]));

/**
 * Todas las variables del modelo a partir de los valores dados. Las entradas que falten toman su
 * valor por defecto. Lanza un error si el modelo no está programado.
 */
export function calcularModelo(clave: string, valores: Record<string, number>): Record<string, number> {
  const modelo = MODELO_POR_CLAVE.get(clave);
  if (!modelo) throw new Error(`El modelo ${clave} todavía no está programado`);
  const entradas: Record<string, number> = {};
  for (const e of modelo.entradas) {
    const dado = valores[e.clave];
    entradas[e.clave] = typeof dado === 'number' && Number.isFinite(dado) ? dado : e.defecto ?? 0;
  }
  const derivadas = modelo.calcular(entradas);
  const salida: Record<string, number> = { ...entradas };
  for (const [k, v] of Object.entries(derivadas)) salida[k] = Number.isFinite(v) ? redondo(v) : 0;
  return salida;
}
