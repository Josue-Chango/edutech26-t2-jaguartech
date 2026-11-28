// Desafíos que el docente añade a mano: con qué mecánicas se puede empezar uno en blanco y qué datos trae.
// Lo que sale de aquí cumple el esquema (scan-ai/schemas/juego.schema.json) y las reglas del servidor:
// las cantidades mínimas, una opción correcta, fichas distintas entre sí. El docente solo cambia los textos.
import type { JuegoDetalle } from '../../../compartido/api-juegos.ts';
import type { Contenido, DatosPorMecanica, Desafio, DesafioDe, Juego, MecanicaClave, Nivel } from '../../../compartido/juego.ts';
import type { CrearId } from './ids.ts';

type Fuente = JuegoDetalle['fuente'];

/** Máximo de desafíos por nivel que admite el esquema. */
export const MAX_DESAFIOS_POR_NIVEL = 12;

/**
 * Mecánicas con las que se puede crear un desafío desde cero, en el orden en que se ofrecen.
 * Quedan fuera las dos que necesitan algo que el editor no sabe crear: "arrastrar_a_zona" (una imagen
 * de fondo con sus lugares marcados encima) y "simulacion" (un modelo programado con sus parámetros y su meta).
 */
export const MECANICAS_A_MANO = [
  'seleccion',
  'entrada_texto',
  'entrada_numerica',
  'emparejar',
  'clasificar',
  'ordenar',
  'construir',
  'memoria_pares',
  'dialogo',
] as const satisfies readonly MecanicaClave[];
export type MecanicaAMano = (typeof MECANICAS_A_MANO)[number];

/** Qué hace el estudiante en cada una, para elegir sin conocer los nombres. */
export const COMO_ES_MECANICA: Record<MecanicaAMano, string> = {
  seleccion: 'El estudiante elige la respuesta correcta entre varias opciones.',
  entrada_texto: 'El estudiante escribe una palabra o una frase corta.',
  entrada_numerica: 'El estudiante escribe un número: entero, decimal o fracción.',
  emparejar: 'El estudiante une cada ficha con su pareja.',
  clasificar: 'El estudiante reparte los elementos en grupos.',
  ordenar: 'El estudiante coloca los elementos en el orden correcto.',
  construir: 'El estudiante arma una oración, una operación o un procedimiento con piezas sueltas.',
  memoria_pares: 'El estudiante da la vuelta a las cartas hasta encontrar todas las parejas.',
  dialogo: 'El estudiante conversa con un personaje y elige qué responderle.',
};

// ------------------------------------------------------------------ textos de ejemplo

const MARCA = 'Escribe aquí';
const INSTRUCCION = `${MARCA} la instrucción`;
const EXPLICACION = `${MARCA} por qué la respuesta es correcta`;

const frase = (que: string): string => `${MARCA} ${que}`;
const ficha = (que: string): Contenido => ({ texto: frase(que) });

/** Los datos con los que empieza un desafío de cada mecánica: lo mínimo que pide el esquema, con textos de ejemplo. */
function datosIniciales<M extends MecanicaAMano>(mecanica: M, crearId: CrearId): DatosPorMecanica[M];
function datosIniciales(mecanica: MecanicaAMano, crearId: CrearId): DatosPorMecanica[MecanicaAMano] {
  const id = (prefijo: string) => crearId([], prefijo);
  switch (mecanica) {
    case 'seleccion':
      return {
        enunciado: ficha('la pregunta'),
        opciones: [
          { id: id('o'), contenido: ficha('la opción correcta'), correcta: true },
          { id: id('o'), contenido: ficha('una opción equivocada'), correcta: false },
          { id: id('o'), contenido: ficha('otra opción equivocada'), correcta: false },
        ],
      };
    case 'entrada_texto':
      return { enunciado: ficha('la pregunta'), respuestas_aceptadas: [frase('la respuesta correcta')] };
    case 'entrada_numerica':
      // La operación acompaña a la respuesta: el servidor la calcula y avisa si no coinciden.
      return { enunciado: ficha('la pregunta'), formato: 'entero', respuesta: { valor: 0 }, expresion: '0' };
    case 'emparejar':
      return {
        pares: [1, 2].map((numero) => ({ id: id('par'), izquierda: ficha(`la ficha ${numero}`), derecha: ficha(`la pareja de la ficha ${numero}`) })),
      };
    case 'clasificar': {
      const categorias = [1, 2].map((numero) => ({ id: id('k'), nombre: frase(`el nombre del grupo ${numero}`) }));
      // Cada grupo empieza con al menos un elemento: un grupo vacío no se puede aprobar.
      const elementos = [0, 1, 0].map((grupo, indice) => ({ id: id('e'), contenido: ficha(`el elemento ${indice + 1}`), categoria_id: categorias[grupo].id }));
      return { categorias, elementos };
    }
    case 'ordenar': {
      const elementos = ['lo que va primero', 'lo que va después', 'lo que va al final'].map((que) => ({ id: id('e'), contenido: ficha(que) }));
      return { elementos, orden_correcto: elementos.map((elemento) => elemento.id) };
    }
    case 'construir': {
      const piezas = [1, 2, 3].map((numero) => ({ id: id('f'), contenido: ficha(`la pieza ${numero}`) }));
      return { dominio: 'oracion', piezas, soluciones: [piezas.map((pieza) => pieza.id)], importa_el_orden: true };
    }
    case 'memoria_pares':
      return { pares: [1, 2, 3].map((numero) => ({ id: id('par'), a: ficha(`la carta ${numero}`), b: ficha(`la pareja de la carta ${numero}`) })) };
    case 'dialogo': {
      const pregunta = id('n');
      const cierre = id('n');
      return {
        inicio: pregunta,
        nodos: [
          {
            id: pregunta,
            hablante: 'guia',
            texto: frase('lo que pregunta el personaje'),
            opciones: [
              { id: id('o'), texto: frase('la respuesta correcta'), valoracion: 'correcta', siguiente: cierre },
              { id: id('o'), texto: frase('una respuesta equivocada'), valoracion: 'incorrecta', siguiente: cierre },
            ],
          },
          { id: cierre, hablante: 'guia', texto: frase('cómo termina la conversación') },
        ],
      };
    }
  }
}

function reunirTextos(valor: unknown, textos: Set<string>): void {
  if (typeof valor === 'string') {
    if (valor.startsWith(MARCA)) textos.add(valor);
  } else if (Array.isArray(valor)) {
    for (const parte of valor) reunirTextos(parte, textos);
  } else if (typeof valor === 'object' && valor !== null) {
    for (const parte of Object.values(valor)) reunirTextos(parte, textos);
  }
}

/** Todos los textos de ejemplo que puede traer un desafío nuevo, para reconocer los que siguen sin cambiar. */
const TEXTOS_DE_EJEMPLO: ReadonlySet<string> = (() => {
  const textos = new Set<string>([INSTRUCCION, EXPLICACION]);
  let cuenta = 0;
  const contar: CrearId = (_hermanos, prefijo) => `${prefijo}${(cuenta += 1)}`;
  for (const mecanica of MECANICAS_A_MANO) reunirTextos(datosIniciales(mecanica, contar), textos);
  return textos;
})();

function quedaEjemplo(valor: unknown): boolean {
  if (typeof valor === 'string') return TEXTOS_DE_EJEMPLO.has(valor.trim());
  if (Array.isArray(valor)) return valor.some(quedaEjemplo);
  if (typeof valor === 'object' && valor !== null) return Object.values(valor).some(quedaEjemplo);
  return false;
}

/** true si al desafío le queda algún texto de ejemplo tal como se creó: todavía no está listo para los estudiantes. */
export function tieneTextoDeEjemplo(desafio: Desafio): boolean {
  return quedaEjemplo(desafio.instruccion) || quedaEjemplo(desafio.explicacion) || quedaEjemplo(desafio.datos);
}

// ------------------------------------------------------------------ el desafío nuevo

/** La reacción del juego más repetida entre los desafíos que ya hay: seguro que el tipo de juego la conoce. */
function eventoHabitual(juego: Juego): Desafio['evento_juego'] {
  const veces = new Map<string, { evento: Desafio['evento_juego']; cuenta: number }>();
  for (const nivel of juego.niveles) {
    for (const desafio of nivel.desafios) {
      const clave = `${desafio.evento_juego.al_acertar}|${desafio.evento_juego.al_fallar}`;
      const previo = veces.get(clave);
      veces.set(clave, { evento: desafio.evento_juego, cuenta: (previo?.cuenta ?? 0) + 1 });
    }
  }
  const habitual = [...veces.values()].sort((a, b) => b.cuenta - a.cuenta)[0];
  return habitual ? { ...habitual.evento } : { al_acertar: 'ninguno', al_fallar: 'reintentar' };
}

/** Conceptos del objetivo que existen en el contenido confirmado; si no hay, los de otro desafío del nivel. */
function conceptosDe(objetivoId: string, nivel: Nivel, juego: Juego, fuente: Fuente): string[] {
  const confirmados = new Set(fuente.conceptos.map((concepto) => concepto.id));
  const objetivo = juego.objetivos.find((candidato) => candidato.id === objetivoId) ?? fuente.objetivos.find((candidato) => candidato.id === objetivoId);
  const propios = (objetivo?.concepto_ids ?? []).filter((id) => confirmados.has(id));
  if (propios.length > 0) return propios;
  const hermano = nivel.desafios.find((desafio) => desafio.objetivo_id === objetivoId) ?? nivel.desafios[0];
  return hermano ? [...hermano.concepto_ids] : [];
}

interface Pedido {
  mecanica: MecanicaAMano;
  /** Uno de los objetivos del nivel. */
  objetivoId: string;
  /** Fragmentos del material de los que sale: al menos uno. */
  bloques: string[];
  nivel: Nivel;
  juego: Juego;
  fuente: Fuente;
  crearId: CrearId;
}

/** Un desafío nuevo, válido tal cual, que el docente completa después con el formulario de su mecánica. */
export function crearDesafio({ mecanica, objetivoId, bloques, nivel, juego, fuente, crearId }: Pedido): Desafio {
  const comun: Omit<DesafioDe<'seleccion'>, 'mecanica' | 'datos'> = {
    id: crearId(nivel.desafios, 'd'),
    integracion: 'intrinseca',
    instruccion: INSTRUCCION,
    concepto_ids: conceptosDe(objetivoId, nivel, juego, fuente),
    objetivo_id: objetivoId,
    dificultad: Math.max(1, Math.min(5, Math.round(juego.configuracion.dificultad) || 1)),
    fuente_bloques: [...new Set(bloques)],
    explicacion: EXPLICACION,
    evento_juego: eventoHabitual(juego),
  };
  return { ...comun, mecanica, datos: datosIniciales(mecanica, crearId) } as Desafio;
}
