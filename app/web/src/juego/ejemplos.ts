// Juegos de ejemplo para la página de prueba (juego-demo.html). Entre todos cubren las 11 mecánicas,
// las 15 plantillas de las fases 1 y 2, los 13 modelos de simulación, los 6 escenarios y el marco genérico.

import type { DatosPorMecanica, Desafio, EventoAlAcertar, EventoAlFallar, Juego, MecanicaClave, Nivel, PlantillaClave } from '../../../compartido/juego.ts';

/** El juego de scan-ai/schemas/ejemplos/juego-fracciones-escape-room.json, copiado tal cual. */
const fracciones: Juego = {
  version_esquema: '1.0',
  id: 'a3c9e5f0-7d21-4b6a-8e33-5f6071829301',
  familia_id: 'a3c9e5f0-7d21-4b6a-8e33-5f6071829300',
  titulo: 'El laboratorio del alquimista',
  descripcion: 'Escapa del laboratorio mezclando pociones con fracciones equivalentes y sumas de fracciones.',
  estado: 'en_revision',
  origen: { material_id: '6f1d2c9a-3b47-4e0a-9c55-1a2b3c4d5e01', extraccion_id: '6f1d2c9a-3b47-4e0a-9c55-1a2b3c4d5e02', generado_por: 'ia' },
  variante: { materia: 'matematicas', grado: { etapa: 'EGB', nivel: 5 }, edad_min: 9, edad_max: 10, nivel_lectura: 'basico' },
  plantilla: { clave: 'escape_room', version: '1.0', sugerida_por_ia: 'escape_room' },
  configuracion: {
    dificultad: 2,
    duracion_min: 15,
    numero_niveles: 2,
    desafios_por_nivel: 3,
    jugadores: { min: 1, max: 3 },
    modalidad: 'cooperativo',
    escenario: 'biblioteca:escenarios/laboratorio_antiguo',
    personajes: [{ rol: 'guia', nombre: 'Maestra Quilla', recurso: 'biblioteca:personajes/alquimista_guia' }],
    usa_avatar_estudiante: true,
    recompensas: { xp_base: 120, monedas_base: 40, accesorios: ['biblioteca:accesorios/gafas_alquimista'], bono_dominio: 50 },
    accesibilidad: { lectura_en_voz_alta: true, sin_limite_de_tiempo: true },
  },
  puntuacion: { pesos: { precision: 0.5, dominio: 0.35, colaboracion: 0.1, tiempo: 0.05 }, intentos_por_desafio: 3, pistas_restan: false },
  objetivos: [
    { id: 'obj1', descripcion: 'Reconocer y obtener fracciones equivalentes.', concepto_ids: ['c1'] },
    { id: 'obj2', descripcion: 'Sumar fracciones que tienen el mismo denominador.', concepto_ids: ['c2'] },
  ],
  narrativa: {
    premisa: 'La puerta del laboratorio se cerró sola. La Maestra Quilla dejó recetas escritas con fracciones: solo quien las entienda podrá abrir cada cerradura.',
    cierre: 'La última cerradura cede y la luz entra al laboratorio. Las recetas ya no tienen secretos para ti.',
  },
  niveles: [
    {
      numero: 1,
      titulo: 'La sala de los frascos',
      introduccion: 'Hay frascos con la misma cantidad de poción, aunque sus etiquetas se vean distintas.',
      objetivo_ids: ['obj1'],
      escena: { recurso: 'biblioteca:escenas/sala_frascos', ambiente: 'interior' },
      criterio_superacion: { aciertos_min_pct: 67 },
      desafios: [
        {
          id: 'd1',
          mecanica: 'emparejar',
          integracion: 'intrinseca',
          instruccion: 'Une cada frasco con el que contiene la misma cantidad de poción.',
          concepto_ids: ['c1'],
          objetivo_id: 'obj1',
          dificultad: 1,
          fuente_bloques: ['p1-b2', 'p1-b3'],
          pistas: ['Dibuja una barra y pártela en más pedazos: la parte sombreada no cambia.'],
          explicacion: '1/2 y 2/4 ocupan la misma parte del entero; lo mismo pasa con 3/4 y 6/8, y con 1/3 y 2/6. Por eso son equivalentes.',
          errores_comunes: [
            { respuesta: '1/2 con 3/8', confusion: 'compara_solo_numeros_cercanos', retroalimentacion: '3/8 es menos de la mitad: de 8 partes, la mitad son 4.' },
          ],
          evento_juego: { al_acertar: 'abrir_puerta', al_fallar: 'mostrar_pista' },
          validacion: { estado: 'verificado' },
          datos: {
            pares: [
              { id: 'par1', izquierda: { latex: '\\frac{1}{2}' }, derecha: { latex: '\\frac{2}{4}' } },
              { id: 'par2', izquierda: { latex: '\\frac{3}{4}' }, derecha: { latex: '\\frac{6}{8}' } },
              { id: 'par3', izquierda: { latex: '\\frac{1}{3}' }, derecha: { latex: '\\frac{2}{6}' } },
            ],
            distractores: [{ latex: '\\frac{3}{8}' }],
          },
        },
        {
          id: 'd2',
          mecanica: 'simulacion',
          integracion: 'intrinseca',
          instruccion: 'Llena el caldero hasta 3/4 usando la jarra dividida en octavos.',
          concepto_ids: ['c1'],
          objetivo_id: 'obj1',
          dificultad: 2,
          fuente_bloques: ['p1-b3', 'p1-b4'],
          pistas: ['Cada cuarto del caldero es igual a dos octavos de la jarra.'],
          explicacion: '3/4 es lo mismo que 6/8: al partir cada cuarto en dos, los 3 cuartos se vuelven 6 octavos.',
          errores_comunes: [
            { respuesta: '3', confusion: 'copia_el_numerador', retroalimentacion: '3 octavos es menos de la mitad del caldero. Los pedazos ahora son más pequeños, así que necesitas más.' },
          ],
          evento_juego: { al_acertar: 'revelar_pista', al_fallar: 'reintentar' },
          validacion: { estado: 'verificado' },
          datos: {
            modelo: 'fracciones_area',
            parametros: [
              { clave: 'denominador', etiqueta: 'Partes de la jarra', inicial: 8, controlable: false },
              { clave: 'partes_sombreadas', etiqueta: 'Partes vertidas', inicial: 0, min: 0, max: 8, paso: 1, controlable: true },
            ],
            meta: {
              condiciones: [{ variable: 'valor_fraccion', operador: 'igual', valor: 0.75, tolerancia: 0 }],
              descripcion: 'El caldero queda lleno hasta 3/4.',
            },
          },
        },
        {
          id: 'd3',
          mecanica: 'entrada_numerica',
          integracion: 'puerta',
          instruccion: 'El candado pide el número que falta en la receta.',
          concepto_ids: ['c1'],
          objetivo_id: 'obj1',
          dificultad: 2,
          fuente_bloques: ['p1-b4'],
          pistas: ['¿Por cuánto se multiplicó el 4 para llegar a 8? Haz lo mismo con el 3.'],
          explicacion: 'El denominador pasó de 4 a 8, es decir, se multiplicó por 2. El numerador también: 3 × 2 = 6.',
          errores_comunes: [
            { respuesta: '7', confusion: 'suma_en_lugar_de_multiplicar', retroalimentacion: 'No se suma 4 al numerador: se multiplica por el mismo número que el denominador.' },
          ],
          evento_juego: { al_acertar: 'abrir_puerta', al_fallar: 'reintentar' },
          validacion: { estado: 'verificado' },
          datos: {
            enunciado: { latex: '\\frac{3}{4} = \\frac{\\square}{8}', texto_alternativo: 'Tres cuartos es igual a cuántos octavos' },
            formato: 'entero',
            respuesta: { valor: 6 },
            expresion: '3*8/4',
          },
        },
      ],
    },
    {
      numero: 2,
      titulo: 'La mesa de mezclas',
      introduccion: 'Para la poción final hay que sumar ingredientes medidos con el mismo denominador.',
      objetivo_ids: ['obj1', 'obj2'],
      escena: { recurso: 'biblioteca:escenas/mesa_mezclas', ambiente: 'interior' },
      criterio_superacion: { aciertos_min_pct: 67 },
      desafios: [
        {
          id: 'd4',
          mecanica: 'clasificar',
          integracion: 'intrinseca',
          instruccion: 'Guarda en el estante dorado solo las pociones que equivalen a 1/2.',
          concepto_ids: ['c1'],
          objetivo_id: 'obj1',
          dificultad: 2,
          fuente_bloques: ['p1-b2'],
          pistas: ['Una fracción vale 1/2 cuando el numerador es la mitad del denominador.'],
          explicacion: '2/4, 4/8 y 5/10 valen la mitad porque el numerador es la mitad del denominador. 3/5 y 2/3 son más de la mitad.',
          evento_juego: { al_acertar: 'recoger_objeto', al_fallar: 'mostrar_pista' },
          validacion: { estado: 'verificado' },
          datos: {
            categorias: [
              { id: 'k1', nombre: 'Equivalen a 1/2' },
              { id: 'k2', nombre: 'No equivalen a 1/2' },
            ],
            elementos: [
              { id: 'e1', contenido: { latex: '\\frac{2}{4}' }, categoria_id: 'k1' },
              { id: 'e2', contenido: { latex: '\\frac{4}{8}' }, categoria_id: 'k1' },
              { id: 'e3', contenido: { latex: '\\frac{5}{10}' }, categoria_id: 'k1' },
              { id: 'e4', contenido: { latex: '\\frac{3}{5}' }, categoria_id: 'k2' },
              { id: 'e5', contenido: { latex: '\\frac{2}{3}' }, categoria_id: 'k2' },
            ],
          },
        },
        {
          id: 'd5',
          mecanica: 'construir',
          integracion: 'intrinseca',
          instruccion: 'Arma la receta: ordena las fichas para formar una suma correcta.',
          concepto_ids: ['c2'],
          objetivo_id: 'obj2',
          dificultad: 2,
          fuente_bloques: ['p2-b2'],
          pistas: ['El denominador dice de qué tamaño son los pedazos. Al sumar, ese tamaño no cambia.'],
          explicacion: 'Se suman los numeradores, 2 + 3 = 5, y se conserva el denominador 7. El resultado es 5/7.',
          errores_comunes: [
            { respuesta: '5/14', confusion: 'suma_denominadores', retroalimentacion: 'Los séptimos siguen siendo séptimos: el denominador no se suma.' },
          ],
          evento_juego: { al_acertar: 'revelar_pista', al_fallar: 'mostrar_pista' },
          validacion: { estado: 'verificado' },
          datos: {
            dominio: 'ecuacion',
            piezas: [
              { id: 'f1', contenido: { latex: '\\frac{2}{7}' } },
              { id: 'f2', contenido: { texto: '+' } },
              { id: 'f3', contenido: { latex: '\\frac{3}{7}' } },
              { id: 'f4', contenido: { texto: '=' } },
              { id: 'f5', contenido: { latex: '\\frac{5}{7}' } },
              { id: 'f6', contenido: { latex: '\\frac{5}{14}' } },
            ],
            soluciones: [
              ['f1', 'f2', 'f3', 'f4', 'f5'],
              ['f3', 'f2', 'f1', 'f4', 'f5'],
            ],
            importa_el_orden: true,
          },
        },
        {
          id: 'd6',
          mecanica: 'entrada_numerica',
          integracion: 'puerta',
          instruccion: 'Último candado: escribe el resultado de la mezcla final.',
          concepto_ids: ['c2'],
          objetivo_id: 'obj2',
          dificultad: 3,
          fuente_bloques: ['p2-b3'],
          pistas: ['Suma solo los números de arriba.'],
          explicacion: '3 + 4 = 7 y el denominador 8 se conserva: 3/8 + 4/8 = 7/8.',
          errores_comunes: [
            { respuesta: '7/16', confusion: 'suma_denominadores', retroalimentacion: 'Los octavos siguen siendo octavos: el denominador no se suma.' },
          ],
          evento_juego: { al_acertar: 'abrir_puerta', al_fallar: 'reintentar' },
          validacion: { estado: 'verificado' },
          datos: {
            enunciado: { latex: '\\frac{3}{8} + \\frac{4}{8} =', texto_alternativo: 'Tres octavos más cuatro octavos' },
            formato: 'fraccion',
            respuesta: { valor: 0.875, numerador: 7, denominador: 8, acepta_equivalentes: true },
            expresion: '3/8+4/8',
          },
        },
      ],
    },
  ],
};

// ------------------------------------------------------------------ ayudas para los juegos cortos

interface Extras {
  pistas?: string[];
  al_acertar?: EventoAlAcertar;
  al_fallar?: EventoAlFallar;
  errores_comunes?: Desafio['errores_comunes'];
  integracion?: Desafio['integracion'];
}

function desafio<M extends MecanicaClave>(id: string, mecanica: M, instruccion: string, explicacion: string, datos: DatosPorMecanica[M], extras: Extras = {}): Desafio {
  return {
    id,
    mecanica,
    integracion: extras.integracion ?? 'intrinseca',
    instruccion,
    concepto_ids: ['c1'],
    objetivo_id: 'obj1',
    dificultad: 1,
    fuente_bloques: ['p1-b1'],
    pistas: extras.pistas,
    explicacion,
    errores_comunes: extras.errores_comunes,
    evento_juego: { al_acertar: extras.al_acertar ?? 'completar_pieza', al_fallar: extras.al_fallar ?? 'reintentar' },
    datos,
  } as Desafio;
}

function nivel(numero: number, titulo: string, desafios: Desafio[], introduccion?: string): Nivel {
  return { numero, titulo, introduccion, objetivo_ids: ['obj1'], desafios, criterio_superacion: { aciertos_min_pct: 60 } };
}

function juego(datos: {
  id: string;
  titulo: string;
  descripcion: string;
  plantilla: PlantillaClave;
  escenario?: string;
  objetivo: string;
  premisa?: string;
  cierre?: string;
  guia?: string;
  intentos?: number;
  accesibilidad?: Juego['configuracion']['accesibilidad'];
  niveles: Nivel[];
}): Juego {
  return {
    version_esquema: '1.0',
    id: datos.id,
    familia_id: datos.id,
    titulo: datos.titulo,
    descripcion: datos.descripcion,
    estado: 'en_revision',
    origen: { material_id: 'demo', extraccion_id: 'demo', generado_por: 'docente' },
    variante: { materia: 'ciencias_naturales', grado: { etapa: 'EGB', nivel: 5 }, edad_min: 9, edad_max: 11 },
    plantilla: { clave: datos.plantilla, version: '1.0' },
    configuracion: {
      dificultad: 1,
      duracion_min: 5,
      numero_niveles: datos.niveles.length,
      desafios_por_nivel: datos.niveles[0]?.desafios.length ?? 0,
      jugadores: { min: 1, max: 1 },
      modalidad: 'individual',
      escenario: datos.escenario ? `biblioteca:escenarios/${datos.escenario}` : undefined,
      personajes: datos.guia ? [{ rol: 'guia', nombre: datos.guia, recurso: 'biblioteca:personajes/guia' }] : undefined,
      recompensas: { xp_base: 50, monedas_base: 10 },
      accesibilidad: datos.accesibilidad,
    },
    puntuacion: { pesos: { precision: 0.6, dominio: 0.4, tiempo: 0 }, intentos_por_desafio: datos.intentos ?? 3 },
    objetivos: [{ id: 'obj1', descripcion: datos.objetivo, concepto_ids: ['c1'] }],
    narrativa: datos.premisa ? { premisa: datos.premisa, cierre: datos.cierre } : undefined,
    niveles: datos.niveles,
  };
}

// ------------------------------------------------------------------ juegos cortos

const historia = juego({
  id: 'demo-historia',
  titulo: 'El zorro y el puente de piedra',
  descripcion: 'Un cuento que solo avanza si entiendes lo que lees.',
  plantilla: 'historia_interactiva',
  escenario: 'biblioteca_antigua',
  objetivo: 'Comprender un relato corto y reconocer sus partes.',
  premisa: 'Este libro tiene las páginas pegadas. Cada vez que demuestres que entendiste, una página se soltará.',
  cierre: 'El libro se cierra solo. El zorro cruzó el puente y tú llegaste al final del cuento.',
  guia: 'Don Anselmo',
  niveles: [
    nivel(1, 'Capítulo único', [
      desafio('h1', 'dialogo', 'Habla con el zorro y ayúdale a decidir.', 'El texto dice que el río había crecido por la lluvia: por eso cruzar a nado era peligroso y el puente era la mejor decisión.', {
        inicio: 'n1',
        nodos: [
          { id: 'n1', hablante: 'narrador', texto: 'Llovió toda la noche. Al amanecer, el zorro llegó a la orilla del río crecido.' },
          {
            id: 'n2', hablante: 'aliado', texto: 'Tengo que llegar al otro lado antes del mediodía. ¿Qué hago?',
            opciones: [
              { id: 'o1', texto: 'Cruza nadando, es más rápido.', valoracion: 'incorrecta', retroalimentacion: 'Fíjate en cómo estaba el río después de la lluvia.', siguiente: 'n3' },
              { id: 'o2', texto: 'Busca el puente de piedra: el río está crecido.', valoracion: 'correcta', siguiente: 'n3' },
            ],
          },
          {
            id: 'n3', hablante: 'aliado', texto: 'El puente está lejos. ¿Vale la pena caminar tanto?',
            opciones: [
              { id: 'o3', texto: 'Sí: llegarás más tarde, pero llegarás seguro.', valoracion: 'correcta', siguiente: 'n4' },
              { id: 'o4', texto: 'No, mejor quédate aquí hasta mañana.', valoracion: 'incorrecta', retroalimentacion: 'El zorro tenía que llegar antes del mediodía.', siguiente: 'n4' },
            ],
          },
          { id: 'n4', hablante: 'narrador', texto: 'El zorro echó a andar por la orilla.' },
        ],
      }, { al_acertar: 'avanzar' }),
      desafio('h2', 'entrada_texto', 'Escribe quién es el personaje principal del cuento.', 'El personaje principal es el zorro: todo lo que pasa en el cuento le pasa a él.', {
        enunciado: { texto: '¿Quién quiere cruzar el río?' },
        respuestas_aceptadas: ['el zorro', 'zorro', 'un zorro'],
      }, { al_acertar: 'avanzar', pistas: ['Es un animal de cola larga y peluda.'] }),
      desafio('h3', 'seleccion', '¿Por qué el río estaba crecido?', 'El cuento empieza diciendo que llovió toda la noche. Esa es la causa de que el río creciera.', {
        opciones: [
          { id: 's1', contenido: { texto: 'Porque llovió toda la noche.' }, correcta: true },
          { id: 's2', contenido: { texto: 'Porque el zorro tiró piedras.' }, correcta: false, retroalimentacion: 'Eso no aparece en el cuento. Vuelve al principio.' },
          { id: 's3', contenido: { texto: 'Porque era mediodía.' }, correcta: false, retroalimentacion: 'El mediodía es cuando el zorro debía llegar, no la causa.' },
        ],
      }, { al_acertar: 'desbloquear_zona' }),
      desafio('h4', 'ordenar', 'Ordena lo que pasó en el cuento, de principio a fin.', 'Primero llueve, después el zorro llega al río, decide ir al puente y por último cruza.', {
        elementos: [
          { id: 'a', contenido: { texto: 'Llueve toda la noche.' } },
          { id: 'b', contenido: { texto: 'El zorro llega al río crecido.' } },
          { id: 'c', contenido: { texto: 'Decide buscar el puente.' } },
          { id: 'd', contenido: { texto: 'Cruza al otro lado.' } },
        ],
        orden_correcto: ['a', 'b', 'c', 'd'],
        criterio: 'De lo primero a lo último',
      }, { al_acertar: 'avanzar' }),
    ]),
  ],
});

const lamina = juego({
  id: 'demo-lamina',
  titulo: 'Las partes de la planta',
  descripcion: 'Rotula la lámina del cuaderno llevando cada etiqueta a su lugar.',
  plantilla: 'arrastrar_soltar',
  escenario: 'selva',
  objetivo: 'Identificar las partes de una planta y su función.',
  premisa: 'A la lámina se le cayeron las etiquetas. Ayuda a pegarlas donde van.',
  cierre: 'La lámina quedó completa y lista para colgar en el aula.',
  niveles: [
    nivel(1, 'La lámina', [
      desafio('l1', 'arrastrar_a_zona', 'Lleva cada nombre a la parte de la planta que le corresponde.', 'La flor está arriba, las hojas salen del tallo, el tallo sostiene la planta y la raíz queda bajo la tierra.', {
        fondo: 'material:demo-planta',
        zonas: [
          { id: 'z1', region: { x: 0.56, y: 0.05, ancho: 0.34, alto: 0.15 } },
          { id: 'z2', region: { x: 0.08, y: 0.36, ancho: 0.3, alto: 0.15 } },
          { id: 'z3', region: { x: 0.6, y: 0.48, ancho: 0.3, alto: 0.15 } },
          { id: 'z4', region: { x: 0.1, y: 0.8, ancho: 0.3, alto: 0.15 } },
        ],
        fichas: [
          { id: 'f1', contenido: { texto: 'Flor' }, zona_id: 'z1' },
          { id: 'f2', contenido: { texto: 'Hoja' }, zona_id: 'z2' },
          { id: 'f3', contenido: { texto: 'Tallo' }, zona_id: 'z3' },
          { id: 'f4', contenido: { texto: 'Raíz' }, zona_id: 'z4' },
          { id: 'f5', contenido: { texto: 'Ala' }, zona_id: null },
        ],
      }, { pistas: ['La raíz siempre está bajo la tierra.'], al_fallar: 'mostrar_pista' }),
      desafio('l2', 'arrastrar_a_zona', 'Sin lámina esta vez: lleva cada función a su parte.', 'La raíz absorbe agua, la hoja fabrica el alimento con la luz y la flor produce las semillas.', {
        fondo: 'material:no-disponible',
        zonas: [
          { id: 'z1', rotulo: 'Raíz', region: { x: 0.05, y: 0.08, ancho: 0.9, alto: 0.24 } },
          { id: 'z2', rotulo: 'Hoja', region: { x: 0.05, y: 0.38, ancho: 0.9, alto: 0.24 } },
          { id: 'z3', rotulo: 'Flor', region: { x: 0.05, y: 0.68, ancho: 0.9, alto: 0.24 } },
        ],
        fichas: [
          { id: 'f1', contenido: { texto: 'Absorbe agua' }, zona_id: 'z1' },
          { id: 'f2', contenido: { texto: 'Fabrica alimento' }, zona_id: 'z2' },
          { id: 'f3', contenido: { texto: 'Produce semillas' }, zona_id: 'z3' },
        ],
      }),
      desafio('l3', 'clasificar', 'Separa lo que la planta necesita de lo que la planta produce.', 'La planta toma agua, luz y aire, y con ellos produce oxígeno, frutos y semillas.', {
        categorias: [{ id: 'k1', nombre: 'Necesita' }, { id: 'k2', nombre: 'Produce' }],
        elementos: [
          { id: 'e1', contenido: { texto: 'Agua' }, categoria_id: 'k1' },
          { id: 'e2', contenido: { texto: 'Luz del sol' }, categoria_id: 'k1' },
          { id: 'e3', contenido: { texto: 'Oxígeno' }, categoria_id: 'k2' },
          { id: 'e4', contenido: { texto: 'Frutos' }, categoria_id: 'k2' },
        ],
      }),
    ]),
  ],
});

const memoria = juego({
  id: 'demo-memoria',
  titulo: 'Sea animals',
  descripcion: 'Encuentra cada animal del mar con su nombre en inglés.',
  plantilla: 'memoria',
  escenario: 'oceano',
  objetivo: 'Recordar vocabulario de animales marinos en inglés.',
  premisa: 'Las cartas se mezclaron con la marea. Encuentra las parejas para ganar cada mesa.',
  cierre: 'Ganaste todas las mesas. Ya sabes cómo se llaman en inglés.',
  niveles: [
    nivel(1, 'Dos mesas', [
      desafio('m1', 'memoria_pares', 'Junta cada animal con su nombre en inglés.', 'Fish es pez, whale es ballena y crab es cangrejo.', {
        pares: [
          { id: 'p1', a: { texto: 'pez' }, b: { texto: 'fish' } },
          { id: 'p2', a: { texto: 'ballena' }, b: { texto: 'whale' } },
          { id: 'p3', a: { texto: 'cangrejo' }, b: { texto: 'crab' } },
        ],
      }),
      desafio('m2', 'memoria_pares', 'Otra mesa: cuatro parejas.', 'Shark es tiburón, turtle es tortuga, octopus es pulpo y seal es foca.', {
        pares: [
          { id: 'p1', a: { texto: 'tiburón' }, b: { texto: 'shark' } },
          { id: 'p2', a: { texto: 'tortuga' }, b: { texto: 'turtle' } },
          { id: 'p3', a: { texto: 'pulpo' }, b: { texto: 'octopus' } },
          { id: 'p4', a: { texto: 'foca' }, b: { texto: 'seal' } },
        ],
      }),
    ]),
  ],
});

const puente = juego({
  id: 'demo-puente',
  titulo: 'El puente del taller',
  descripcion: 'Cada tramo del puente se sostiene con una medida bien puesta.',
  plantilla: 'construccion',
  escenario: 'taller',
  objetivo: 'Ubicar números en la recta y armar expresiones correctas.',
  premisa: 'El puente está a medio hacer. Cada medida correcta levanta un tramo.',
  cierre: 'El último tramo encaja. Ya se puede cruzar.',
  guia: 'Maestro Tupac',
  niveles: [
    nivel(1, 'Los primeros tramos', [
      desafio('c1', 'simulacion', 'Clava la estaca en el punto 2,5 de la viga.', '2,5 está justo a la mitad entre 2 y 3.', {
        modelo: 'recta_numerica',
        parametros: [
          { clave: 'inicio', etiqueta: 'Inicio de la viga', inicial: 0, controlable: false },
          { clave: 'fin', etiqueta: 'Final de la viga', inicial: 5, controlable: false },
          { clave: 'posicion', etiqueta: 'Estaca', inicial: 0, min: 0, max: 5, paso: 0.5, unidad: 'm', controlable: true },
        ],
        meta: { condiciones: [{ variable: 'posicion', operador: 'igual', valor: 2.5 }], descripcion: 'La estaca queda en 2,5 metros.' },
      }, { al_acertar: 'construir_tramo', pistas: ['Cada marca vale medio metro.'] }),
      desafio('c2', 'construir', 'Arma la oración que explica por qué el puente necesita pilares.', 'Los pilares sostienen el peso del puente: sujeto, verbo y complemento, en ese orden.', {
        dominio: 'oracion',
        piezas: [
          { id: 'a', contenido: { texto: 'Los pilares' } },
          { id: 'b', contenido: { texto: 'sostienen' } },
          { id: 'c', contenido: { texto: 'el peso' } },
          { id: 'd', contenido: { texto: 'del puente.' } },
          { id: 'e', contenido: { texto: 'vuelan' } },
        ],
        soluciones: [['a', 'b', 'c', 'd']],
      }, { al_acertar: 'construir_tramo', al_fallar: 'mostrar_pista', pistas: ['Empieza por quién hace la acción.'] }),
    ], 'Hay que medir bien antes de clavar.'),
    nivel(2, 'El tramo final', [
      // Un modelo que no está en el registro: el motor avisa y deja seguir.
      desafio('c3', 'simulacion', 'Ajusta el péndulo de la grúa.', 'Un péndulo más largo tarda más en ir y volver.', {
        modelo: 'pendulo_simple',
        parametros: [{ clave: 'longitud', etiqueta: 'Longitud', inicial: 1, min: 0, max: 10, controlable: true }],
        meta: { condiciones: [{ variable: 'longitud', operador: 'igual', valor: 4 }] },
      }, { al_acertar: 'construir_tramo' }),
      desafio('c4', 'simulacion', 'Pinta 2/5 del tablón con barniz.', 'El tablón tiene 5 partes iguales: 2 partes pintadas son 2/5.', {
        modelo: 'fracciones_area',
        parametros: [
          { clave: 'denominador', etiqueta: 'Partes del tablón', inicial: 5, controlable: false },
          { clave: 'partes_sombreadas', etiqueta: 'Partes pintadas', inicial: 0, min: 0, max: 5, paso: 1, controlable: true },
        ],
        meta: { condiciones: [{ variable: 'valor_fraccion', operador: 'igual', valor: 0.4 }], descripcion: 'Quedan pintados 2/5 del tablón.' },
      }, { al_acertar: 'construir_tramo' }),
    ], 'Falta poco para cruzar.'),
  ],
});

const cuadro = juego({
  id: 'demo-cuadro',
  titulo: 'El cuadro del sistema solar',
  descripcion: 'Cada pieza encaja cuando la relación es correcta.',
  plantilla: 'rompecabezas',
  escenario: 'espacio',
  objetivo: 'Relacionar los planetas con sus características y su orden.',
  premisa: 'El cuadro está tapado por piezas. Resuelve cada una para descubrirlo.',
  cierre: 'El cuadro quedó completo.',
  intentos: 2,
  niveles: [
    nivel(1, 'Tres piezas', [
      desafio('r1', 'emparejar', 'Une cada planeta con lo que lo hace especial.', 'Marte es el planeta rojo, Saturno tiene anillos y la Tierra es donde vivimos.', {
        pares: [
          { id: 'p1', izquierda: { texto: 'Marte' }, derecha: { texto: 'El planeta rojo' } },
          { id: 'p2', izquierda: { texto: 'Saturno' }, derecha: { texto: 'Tiene grandes anillos' } },
          { id: 'p3', izquierda: { texto: 'Tierra' }, derecha: { texto: 'Aquí vivimos' } },
        ],
      }),
      desafio('r2', 'ordenar', 'Ordena estos planetas del más cercano al Sol al más lejano.', 'Mercurio es el más cercano; después vienen Venus, la Tierra y Marte.', {
        elementos: [
          { id: 'a', contenido: { texto: 'Mercurio' } },
          { id: 'b', contenido: { texto: 'Venus' } },
          { id: 'c', contenido: { texto: 'Tierra' } },
          { id: 'd', contenido: { texto: 'Marte' } },
        ],
        orden_correcto: ['a', 'b', 'c', 'd'],
        criterio: 'Del más cercano al Sol al más lejano',
      }),
      desafio('r3', 'construir', 'Elige las piezas que forman el agua. El orden no importa.', 'Una molécula de agua tiene dos átomos de hidrógeno y uno de oxígeno.', {
        dominio: 'molecula',
        piezas: [
          { id: 'h1', contenido: { texto: 'H' } },
          { id: 'h2', contenido: { texto: 'H' } },
          { id: 'o', contenido: { texto: 'O' } },
          { id: 'c', contenido: { texto: 'C' } },
        ],
        soluciones: [['h1', 'h2', 'o']],
        importa_el_orden: false,
      }),
    ]),
  ],
});

const hilos = juego({
  id: 'demo-hilos',
  titulo: 'Causa y efecto',
  descripcion: 'Une lo que el cuaderno presenta junto.',
  plantilla: 'asociacion',
  escenario: 'selva',
  objetivo: 'Relacionar causas con sus efectos en la naturaleza.',
  niveles: [
    nivel(1, 'Hilos', [
      desafio('a1', 'emparejar', 'Une cada causa con su efecto.', 'La lluvia hace crecer los ríos, el sol evapora el agua y el frío la congela.', {
        pares: [
          { id: 'p1', izquierda: { texto: 'Llueve mucho' }, derecha: { texto: 'Crece el río' } },
          { id: 'p2', izquierda: { texto: 'Calienta el sol' }, derecha: { texto: 'El agua se evapora' } },
          { id: 'p3', izquierda: { texto: 'Hace mucho frío' }, derecha: { texto: 'El agua se congela' } },
        ],
        distractores: [{ texto: 'Sale el arcoíris de noche' }],
      }),
      desafio('a2', 'emparejar', 'Une cada operación con su resultado.', '2 × 3 = 6, la mitad de 10 es 5 y un cuarto más un cuarto es un medio.', {
        pares: [
          { id: 'p1', izquierda: { latex: '2 \\times 3' }, derecha: { texto: '6' } },
          { id: 'p2', izquierda: { latex: '10 \\div 2' }, derecha: { texto: '5' } },
          { id: 'p3', izquierda: { latex: '\\frac{1}{4} + \\frac{1}{4}' }, derecha: { latex: '\\frac{1}{2}' } },
        ],
      }),
    ]),
  ],
});

const cestos = juego({
  id: 'demo-cestos',
  titulo: 'Vertebrados e invertebrados',
  descripcion: 'Separa los animales según tengan o no columna vertebral.',
  plantilla: 'clasificacion',
  escenario: 'oceano',
  objetivo: 'Clasificar animales en vertebrados e invertebrados.',
  premisa: 'Los animales se mezclaron en la repisa. Cada uno tiene su cesto.',
  niveles: [
    nivel(1, 'La repisa', [
      desafio('k1', 'clasificar', 'Guarda cada animal en su cesto.', 'El pez, la rana y el gato tienen columna vertebral. El pulpo, la mariposa y la lombriz no.', {
        categorias: [{ id: 'v', nombre: 'Vertebrados' }, { id: 'i', nombre: 'Invertebrados' }],
        elementos: [
          { id: 'e1', contenido: { texto: 'Pez' }, categoria_id: 'v' },
          { id: 'e2', contenido: { texto: 'Rana' }, categoria_id: 'v' },
          { id: 'e3', contenido: { texto: 'Gato' }, categoria_id: 'v' },
          { id: 'e4', contenido: { texto: 'Pulpo' }, categoria_id: 'i' },
          { id: 'e5', contenido: { texto: 'Mariposa' }, categoria_id: 'i' },
          { id: 'e6', contenido: { texto: 'Lombriz' }, categoria_id: 'i' },
        ],
      }, { pistas: ['Piensa si el animal tiene huesos por dentro.'] }),
      desafio('k2', 'clasificar', 'Ahora por dónde viven.', 'La ballena y el tiburón viven en el mar; el cóndor vuela; el oso y la llama viven en tierra.', {
        categorias: [{ id: 'm', nombre: 'Mar' }, { id: 't', nombre: 'Tierra' }, { id: 'a', nombre: 'Aire' }],
        elementos: [
          { id: 'e1', contenido: { texto: 'Ballena' }, categoria_id: 'm' },
          { id: 'e2', contenido: { texto: 'Tiburón' }, categoria_id: 'm' },
          { id: 'e3', contenido: { texto: 'Llama' }, categoria_id: 't' },
          { id: 'e4', contenido: { texto: 'Oso' }, categoria_id: 't' },
          { id: 'e5', contenido: { texto: 'Cóndor' }, categoria_id: 'a' },
        ],
      }),
    ]),
  ],
});

const camino = juego({
  id: 'demo-camino',
  titulo: 'El camino de las series',
  descripcion: 'Continúa cada serie para encender la siguiente piedra.',
  plantilla: 'secuencias',
  escenario: 'espacio',
  objetivo: 'Reconocer y continuar patrones numéricos.',
  premisa: 'El camino está apagado. Cada serie resuelta enciende una piedra.',
  niveles: [
    nivel(1, 'Piedras', [
      desafio('s1', 'entrada_numerica', '¿Qué número sigue en la serie?', 'La serie suma 3 cada vez: 11 + 3 = 14.', {
        enunciado: { texto: '2, 5, 8, 11, …' },
        formato: 'entero',
        respuesta: { valor: 14 },
        expresion: '11+3',
      }, { errores_comunes: [{ respuesta: '12', confusion: 'suma_uno', retroalimentacion: 'Mira cuánto crece de un número al siguiente: no es de uno en uno.' }] }),
      desafio('s2', 'entrada_numerica', 'La serie baja de a mitades. ¿Qué número sigue?', 'Cada número es la mitad del anterior: la mitad de 1 es 0,5.', {
        enunciado: { texto: '8, 4, 2, 1, …' },
        formato: 'decimal',
        respuesta: { valor: 0.5, tolerancia: 0.001 },
        expresion: '1/2',
      }, { pistas: ['Divide el último número entre 2.'] }),
      desafio('s3', 'ordenar', 'Ordena las fases del ciclo del agua, empezando por el mar.', 'El agua del mar se evapora, se condensa en nubes, cae como lluvia y vuelve al mar por los ríos.', {
        elementos: [
          { id: 'a', contenido: { texto: 'Evaporación' } },
          { id: 'b', contenido: { texto: 'Condensación' } },
          { id: 'c', contenido: { texto: 'Lluvia' } },
          { id: 'd', contenido: { texto: 'Los ríos vuelven al mar' } },
        ],
        orden_correcto: ['a', 'b', 'c', 'd'],
      }),
    ]),
  ],
});

/** Plantilla de la fase 3: debe funcionar con el marco genérico. De paso prueba el alto contraste. */
const generico = juego({
  id: 'demo-generico',
  titulo: 'Batalla de repaso',
  descripcion: 'Plantilla que todavía no tiene mundo propio, en alto contraste.',
  plantilla: 'batalla_conocimientos',
  objetivo: 'Repasar múltiplos y unidades.',
  accesibilidad: { alto_contraste: true, lectura_en_voz_alta: true },
  niveles: [
    nivel(1, 'Repaso', [
      desafio('g1', 'seleccion', 'Marca todos los múltiplos de 3.', '9, 12 y 21 están en la tabla del 3. El 10 y el 14 no.', {
        opciones: [
          { id: 'a', contenido: { texto: '9' }, correcta: true },
          { id: 'b', contenido: { texto: '10' }, correcta: false, retroalimentacion: '10 no está en la tabla del 3.' },
          { id: 'c', contenido: { texto: '12' }, correcta: true },
          { id: 'd', contenido: { texto: '14' }, correcta: false },
          { id: 'e', contenido: { texto: '21' }, correcta: true },
        ],
      }, { al_acertar: 'impulso', al_fallar: 'obstaculo' }),
      desafio('g2', 'entrada_numerica', '¿Cuántos centímetros hay en un metro y medio?', 'Un metro son 100 cm y medio metro son 50 cm: en total, 150 cm.', {
        enunciado: { latex: '1{,}5 \\text{ m} = \\square' },
        formato: 'entero',
        respuesta: { valor: 150, unidad: 'cm' },
        expresion: '1.5*100',
      }, { al_acertar: 'impulso', integracion: 'puerta' }),
    ]),
  ],
});

// ------------------------------------------------------------------ fase 2: plantillas y modelos nuevos

const plataformas = juego({
  id: 'demo-plataformas',
  titulo: 'El salto de las palabras',
  descripcion: 'Cada respuesta correcta levanta la plataforma siguiente.',
  plantilla: 'plataformas',
  escenario: 'selva',
  objetivo: 'Ordenar, calcular y construir para avanzar.',
  premisa: 'El río se llevó el puente. Solo quedan pilares: cada acierto levanta una plataforma para saltar.',
  cierre: 'Llegaste a la bandera del otro lado.',
  niveles: [
    nivel(1, 'La otra orilla', [
      desafio('pf1', 'ordenar', 'Ordena los números de menor a mayor.', '7 es el menor, después vienen 12 y 25, y el mayor es 40.', {
        elementos: [
          { id: 'a', contenido: { texto: '7' } },
          { id: 'b', contenido: { texto: '12' } },
          { id: 'c', contenido: { texto: '25' } },
          { id: 'd', contenido: { texto: '40' } },
        ],
        orden_correcto: ['a', 'b', 'c', 'd'],
        criterio: 'De menor a mayor',
      }, { al_acertar: 'construir_tramo' }),
      desafio('pf2', 'entrada_numerica', '¿Cuánto mide el salto entre los dos pilares?', 'De 18 a 30 hay 12: 30 − 18 = 12.', {
        enunciado: { latex: '30 - 18 =' },
        formato: 'entero',
        respuesta: { valor: 12, unidad: 'm' },
        expresion: '30-18',
      }, { al_acertar: 'recoger_objeto', al_fallar: 'obstaculo', pistas: ['Cuenta desde 18 hasta 30.'] }),
      desafio('pf3', 'seleccion', '¿Qué palabra es un sustantivo?', 'Puente nombra una cosa: es un sustantivo. Saltar es un verbo y alto es un adjetivo.', {
        opciones: [
          { id: 'a', contenido: { texto: 'saltar' }, correcta: false, retroalimentacion: 'Saltar es una acción: es un verbo.' },
          { id: 'b', contenido: { texto: 'puente' }, correcta: true },
          { id: 'c', contenido: { texto: 'alto' }, correcta: false, retroalimentacion: 'Alto dice cómo es algo: es un adjetivo.' },
        ],
      }, { al_acertar: 'avanzar', al_fallar: 'obstaculo' }),
      desafio('pf4', 'construir', 'Arma la oración para dar el último salto.', 'El orden es sujeto, verbo y complemento: La rana salta el charco.', {
        dominio: 'oracion',
        piezas: [
          { id: 'a', contenido: { texto: 'La rana' } },
          { id: 'b', contenido: { texto: 'salta' } },
          { id: 'c', contenido: { texto: 'el charco.' } },
        ],
        soluciones: [['a', 'b', 'c']],
      }, { al_acertar: 'construir_tramo', al_fallar: 'mostrar_pista', pistas: ['Empieza por quién salta.'] }),
    ]),
  ],
});

const carrera = juego({
  id: 'demo-carrera',
  titulo: 'El gran premio de las tablas',
  descripcion: 'El impulso sale de tu racha de aciertos, no del reloj.',
  plantilla: 'carreras',
  escenario: 'taller',
  objetivo: 'Repasar múltiplos, unidades y orden de números.',
  premisa: 'Tu vehículo gana impulso con cada acierto seguido. Si fallas, frena un poco y sigue: nadie te cronometra.',
  cierre: 'Cruzaste la meta.',
  niveles: [
    nivel(1, 'La pista', [
      desafio('cr1', 'entrada_numerica', '¿Cuánto es 6 × 7?', '6 × 7 = 42.', {
        enunciado: { latex: '6 \\times 7 =' },
        formato: 'entero',
        respuesta: { valor: 42 },
        expresion: '6*7',
      }, { al_acertar: 'impulso', al_fallar: 'obstaculo' }),
      desafio('cr2', 'seleccion', 'Marca todos los múltiplos de 3.', '9, 12 y 21 están en la tabla del 3. El 10 y el 14 no.', {
        opciones: [
          { id: 'a', contenido: { texto: '9' }, correcta: true },
          { id: 'b', contenido: { texto: '10' }, correcta: false, retroalimentacion: '10 no está en la tabla del 3.' },
          { id: 'c', contenido: { texto: '12' }, correcta: true },
          { id: 'd', contenido: { texto: '14' }, correcta: false },
          { id: 'e', contenido: { texto: '21' }, correcta: true },
        ],
      }, { al_acertar: 'impulso', al_fallar: 'obstaculo' }),
      desafio('cr3', 'clasificar', 'Separa los números pares de los impares.', 'Los pares terminan en 0, 2, 4, 6 u 8. Los demás son impares.', {
        categorias: [{ id: 'p', nombre: 'Pares' }, { id: 'i', nombre: 'Impares' }],
        elementos: [
          { id: 'e1', contenido: { texto: '14' }, categoria_id: 'p' },
          { id: 'e2', contenido: { texto: '27' }, categoria_id: 'i' },
          { id: 'e3', contenido: { texto: '30' }, categoria_id: 'p' },
          { id: 'e4', contenido: { texto: '9' }, categoria_id: 'i' },
        ],
      }, { al_acertar: 'impulso', al_fallar: 'obstaculo' }),
      desafio('cr4', 'entrada_numerica', '¿Cuántos centímetros hay en un metro y medio?', 'Un metro son 100 cm y medio metro son 50 cm: en total, 150 cm.', {
        enunciado: { latex: '1{,}5 \\text{ m} = \\square' },
        formato: 'entero',
        respuesta: { valor: 150, unidad: 'cm' },
        expresion: '1.5*100',
      }, { al_acertar: 'avanzar', integracion: 'puerta' }),
    ]),
  ],
});

const tesoro = juego({
  id: 'demo-tesoro',
  titulo: 'El tesoro de la isla Coral',
  descripcion: 'Cada pista descifrada dibuja el camino hasta la siguiente.',
  plantilla: 'busqueda_tesoro',
  escenario: 'oceano',
  objetivo: 'Usar los puntos cardinales y leer un mapa sencillo.',
  premisa: 'El mapa está casi en blanco. Descifra cada pista para que aparezca el camino hasta el cofre.',
  cierre: 'El cofre estaba justo donde decía el mapa.',
  guia: 'Capitana Nina',
  niveles: [
    nivel(1, 'La isla', [
      desafio('t1', 'entrada_texto', 'Primera pista: escribe el punto cardinal por donde sale el sol.', 'El sol sale por el este y se oculta por el oeste.', {
        enunciado: { texto: 'El sol sale por el…' },
        respuestas_aceptadas: ['este', 'el este', 'oriente'],
      }, { al_acertar: 'revelar_pista', al_fallar: 'mostrar_pista', pistas: ['Es el punto contrario al oeste.'] }),
      desafio('t2', 'emparejar', 'Une cada símbolo del mapa con lo que significa.', 'En un mapa, las líneas azules son ríos, los triángulos son montañas y la rosa de los vientos indica el norte.', {
        pares: [
          { id: 'p1', izquierda: { texto: 'Línea azul' }, derecha: { texto: 'Río' } },
          { id: 'p2', izquierda: { texto: 'Triángulo' }, derecha: { texto: 'Montaña' } },
          { id: 'p3', izquierda: { texto: 'Rosa de los vientos' }, derecha: { texto: 'Dónde está el norte' } },
        ],
      }, { al_acertar: 'desbloquear_zona' }),
      desafio('t3', 'entrada_numerica', 'Caminas 20 pasos al norte y luego 15 más. ¿Cuántos pasos llevas?', '20 + 15 = 35 pasos.', {
        enunciado: { latex: '20 + 15 =' },
        formato: 'entero',
        respuesta: { valor: 35 },
        expresion: '20+15',
      }, { al_acertar: 'recoger_objeto' }),
      desafio('t4', 'dialogo', 'Habla con la capitana para decidir dónde cavar.', 'Si el norte está arriba en el mapa, el este queda a la derecha: la palmera del este es la de la derecha.', {
        inicio: 'n1',
        nodos: [
          { id: 'n1', hablante: 'guia', texto: 'El mapa dice: «cava bajo la palmera del este». El norte está arriba.' },
          {
            id: 'n2', hablante: 'guia', texto: '¿Cuál de las dos palmeras es?',
            opciones: [
              { id: 'o1', texto: 'La de la derecha del mapa.', valoracion: 'correcta', siguiente: null },
              { id: 'o2', texto: 'La de la izquierda del mapa.', valoracion: 'incorrecta', retroalimentacion: 'Con el norte arriba, la izquierda es el oeste.', siguiente: null },
            ],
          },
        ],
      }, { al_acertar: 'revelar_pista' }),
    ]),
  ],
});

const laboratorio = juego({
  id: 'demo-laboratorio',
  titulo: 'El laboratorio de movimiento',
  descripcion: 'Mueve los controles de cada modelo hasta lograr la meta.',
  plantilla: 'simulacion',
  escenario: 'laboratorio',
  objetivo: 'Observar cómo cambian el movimiento, la energía y la corriente al variar una magnitud.',
  premisa: 'Cada instrumento del panel tiene un piloto apagado. Logra la meta de cada modelo para encenderlo.',
  cierre: 'Todos los pilotos del panel quedaron registrados.',
  guia: 'Doctora Sisa',
  niveles: [
    nivel(1, 'Movimiento', [
      desafio('s1', 'simulacion', 'Ajusta la velocidad para que el carrito recorra 96 metros en 8 segundos.', 'La distancia es velocidad por tiempo: 12 m/s × 8 s = 96 m.', {
        modelo: 'movimiento_rectilineo_uniforme',
        parametros: [
          { clave: 'velocidad', etiqueta: 'Velocidad', inicial: 5, min: 0, max: 20, paso: 1, unidad: 'm/s', controlable: true },
          { clave: 'tiempo', etiqueta: 'Tiempo', inicial: 8, unidad: 's', controlable: false },
        ],
        meta: { condiciones: [{ variable: 'distancia', operador: 'igual', valor: 96 }], descripcion: 'El carrito llega justo a los 96 metros.' },
      }, { al_acertar: 'completar_pieza', pistas: ['Divide la distancia entre el tiempo.'], errores_comunes: [{ respuesta: '8', confusion: 'confunde_tiempo_y_velocidad', retroalimentacion: '8 son los segundos. A 8 m/s solo recorre 64 m.' }] }),
      desafio('s2', 'simulacion', 'Consigue que el carrito llegue a 20 m/s cuando haya recorrido 50 metros.', 'Con 4 m/s² durante 5 s, la velocidad llega a 4 × 5 = 20 m/s y la distancia a 4 × 5² ÷ 2 = 50 m.', {
        modelo: 'movimiento_acelerado',
        parametros: [
          { clave: 'velocidad_inicial', etiqueta: 'Velocidad inicial', inicial: 0, unidad: 'm/s', controlable: false },
          { clave: 'aceleracion', etiqueta: 'Aceleración', inicial: 1, min: 0, max: 5, paso: 0.5, unidad: 'm/s²', controlable: true },
          { clave: 'tiempo', etiqueta: 'Tiempo', inicial: 2, min: 0, max: 10, paso: 1, unidad: 's', controlable: true },
        ],
        meta: {
          condiciones: [{ variable: 'velocidad_final', operador: 'igual', valor: 20 }, { variable: 'distancia', operador: 'igual', valor: 50 }],
          descripcion: 'Velocidad final de 20 m/s y distancia de 50 m, las dos a la vez.',
        },
      }, { al_acertar: 'completar_pieza', pistas: ['Prueba con un tiempo de 5 segundos y busca la aceleración.'] }),
      desafio('s3', 'simulacion', '¿Desde qué altura hay que soltar la pelota para que tarde 3 segundos en caer?', 'Con g = 10 m/s², la altura es 10 × 3² ÷ 2 = 45 m.', {
        modelo: 'caida_libre',
        parametros: [
          { clave: 'altura', etiqueta: 'Altura', inicial: 10, min: 0, max: 100, paso: 5, unidad: 'm', controlable: true },
          { clave: 'gravedad', etiqueta: 'Gravedad', inicial: 10, unidad: 'm/s²', controlable: false },
        ],
        meta: { condiciones: [{ variable: 'tiempo', operador: 'igual', valor: 3, tolerancia: 0.01 }], descripcion: 'La pelota tarda 3 segundos en llegar al suelo.' },
      }, { al_acertar: 'completar_pieza' }),
      desafio('s4', 'simulacion', 'Busca el ángulo con el que el proyectil llega más lejos.', 'El alcance es máximo a 45°: con 20 m/s y g = 10 m/s² llega a 40 m.', {
        modelo: 'tiro_parabolico',
        parametros: [
          { clave: 'velocidad_inicial', etiqueta: 'Velocidad de lanzamiento', inicial: 20, unidad: 'm/s', controlable: false },
          { clave: 'angulo', etiqueta: 'Ángulo', inicial: 15, min: 0, max: 90, paso: 5, unidad: '°', controlable: true },
          { clave: 'gravedad', etiqueta: 'Gravedad', inicial: 10, unidad: 'm/s²', controlable: false },
        ],
        meta: { condiciones: [{ variable: 'alcance', operador: 'mayor_igual', valor: 39.9 }], descripcion: 'El proyectil cae a 40 metros, lo más lejos posible.' },
      }, { al_acertar: 'avanzar', pistas: ['Ni muy tendido ni muy vertical: prueba cerca de la mitad.'] }),
    ], 'Cuatro modelos de movimiento.'),
    nivel(2, 'Fuerzas, energía y corriente', [
      desafio('s5', 'simulacion', 'Inclina la rampa hasta que el bloque baje con una aceleración de 5 m/s².', 'Sin rozamiento, la aceleración es g por el seno del ángulo: 10 × sen 30° = 5 m/s².', {
        modelo: 'plano_inclinado',
        parametros: [
          { clave: 'masa', etiqueta: 'Masa', inicial: 2, unidad: 'kg', controlable: false },
          { clave: 'angulo', etiqueta: 'Inclinación', inicial: 10, min: 0, max: 80, paso: 5, unidad: '°', controlable: true },
          { clave: 'rozamiento', etiqueta: 'Coeficiente de rozamiento', inicial: 0, controlable: false },
          { clave: 'gravedad', etiqueta: 'Gravedad', inicial: 10, unidad: 'm/s²', controlable: false },
        ],
        meta: { condiciones: [{ variable: 'aceleracion', operador: 'igual', valor: 5, tolerancia: 0.01 }], descripcion: 'El bloque baja con 5 m/s² de aceleración.' },
      }, { al_acertar: 'completar_pieza' }),
      desafio('s6', 'simulacion', 'Dale al cuerpo 200 J de energía potencial y 100 J de energía cinética.', 'Potencial: 2 kg × 10 m/s² × 10 m = 200 J. Cinética: 2 kg × (10 m/s)² ÷ 2 = 100 J.', {
        modelo: 'energia_mecanica',
        parametros: [
          { clave: 'masa', etiqueta: 'Masa', inicial: 2, unidad: 'kg', controlable: false },
          { clave: 'altura', etiqueta: 'Altura', inicial: 2, min: 0, max: 20, paso: 1, unidad: 'm', controlable: true },
          { clave: 'velocidad', etiqueta: 'Velocidad', inicial: 0, min: 0, max: 15, paso: 1, unidad: 'm/s', controlable: true },
          { clave: 'gravedad', etiqueta: 'Gravedad', inicial: 10, unidad: 'm/s²', controlable: false },
        ],
        meta: {
          condiciones: [{ variable: 'energia_potencial', operador: 'igual', valor: 200 }, { variable: 'energia_cinetica', operador: 'igual', valor: 100 }],
          descripcion: 'Potencial de 200 J y cinética de 100 J.',
        },
      }, { al_acertar: 'completar_pieza' }),
      desafio('s7', 'simulacion', 'Elige la resistencia para que por el circuito pasen 2 amperios.', 'Ley de Ohm: corriente = voltaje ÷ resistencia. 12 V ÷ 6 Ω = 2 A.', {
        modelo: 'circuito_simple',
        parametros: [
          { clave: 'voltaje', etiqueta: 'Voltaje de la pila', inicial: 12, unidad: 'V', controlable: false },
          { clave: 'resistencia', etiqueta: 'Resistencia', inicial: 12, min: 1, max: 12, paso: 1, unidad: 'Ω', controlable: true },
        ],
        meta: { condiciones: [{ variable: 'corriente', operador: 'igual', valor: 2 }], descripcion: 'El amperímetro marca 2 A.' },
      }, { al_acertar: 'avanzar', pistas: ['Con menos resistencia pasa más corriente.'] }),
    ], 'Tres modelos más.'),
  ],
});

const experimento = juego({
  id: 'demo-experimento',
  titulo: 'La mesa de la profesora Wayra',
  descripcion: 'Arma el montaje paso a paso y pon el experimento en marcha.',
  plantilla: 'experimento_virtual',
  escenario: 'laboratorio',
  objetivo: 'Seguir un procedimiento de laboratorio y explicar lo que se observa.',
  premisa: 'Las piezas del montaje están guardadas. Cada paso bien hecho coloca una en la mesa.',
  cierre: 'El montaje está completo y el experimento funciona.',
  guia: 'Profesora Wayra',
  niveles: [
    nivel(1, 'El montaje', [
      desafio('x1', 'ordenar', 'Ordena los pasos antes de empezar el experimento.', 'Primero la protección, después se prepara el material, se mide y al final se anota.', {
        elementos: [
          { id: 'a', contenido: { texto: 'Ponerse las gafas de protección.' } },
          { id: 'b', contenido: { texto: 'Preparar los materiales.' } },
          { id: 'c', contenido: { texto: 'Medir los líquidos.' } },
          { id: 'd', contenido: { texto: 'Anotar lo que se observa.' } },
        ],
        orden_correcto: ['a', 'b', 'c', 'd'],
      }),
      desafio('x2', 'simulacion', 'Añade base al ácido hasta que la mezcla quede neutra.', 'El ácido y la base tienen la misma concentración: con 50 mL de cada uno se neutralizan y el pH es 7.', {
        modelo: 'mezcla_ph',
        parametros: [
          { clave: 'volumen_acido', etiqueta: 'Volumen de ácido', inicial: 50, unidad: 'mL', controlable: false },
          { clave: 'volumen_base', etiqueta: 'Volumen de base', inicial: 0, min: 0, max: 100, paso: 5, unidad: 'mL', controlable: true },
        ],
        meta: { condiciones: [{ variable: 'ph', operador: 'igual', valor: 7 }], descripcion: 'El pH de la mezcla es 7.' },
      }, { pistas: ['Las dos disoluciones son igual de concentradas.'] }),
      desafio('x3', 'simulacion', 'Calienta el agua hasta convertirla en vapor.', 'A presión normal, el agua hierve a 100 °C y pasa de líquido a gas.', {
        modelo: 'estados_materia',
        parametros: [{ clave: 'temperatura', etiqueta: 'Temperatura', inicial: 20, min: -30, max: 130, paso: 5, unidad: '°C', controlable: true }],
        meta: { condiciones: [{ variable: 'estado', operador: 'igual', valor: 2 }], descripcion: 'El agua está en estado gaseoso.' },
      }, { al_acertar: 'avanzar' }),
      desafio('x4', 'simulacion', '¿Cuántos productores hacen falta para sostener 50 consumidores secundarios?', 'A cada eslabón llega una décima parte: 5000 productores sostienen 500 consumidores primarios y 50 secundarios.', {
        modelo: 'cadena_trofica',
        parametros: [
          { clave: 'productores', etiqueta: 'Productores', inicial: 1000, min: 0, max: 10000, paso: 500, controlable: true },
          { clave: 'eficiencia', etiqueta: 'Parte que pasa al siguiente eslabón', inicial: 0.1, controlable: false },
        ],
        meta: { condiciones: [{ variable: 'consumidores_secundarios', operador: 'igual', valor: 50 }], descripcion: 'La pirámide sostiene 50 consumidores secundarios.' },
      }),
      desafio('x5', 'clasificar', 'Guarda cada sustancia según sea ácida o básica.', 'El limón y el vinagre son ácidos. El jabón y la lejía son básicos.', {
        categorias: [{ id: 'a', nombre: 'Ácidas' }, { id: 'b', nombre: 'Básicas' }],
        elementos: [
          { id: 'e1', contenido: { texto: 'Jugo de limón' }, categoria_id: 'a' },
          { id: 'e2', contenido: { texto: 'Vinagre' }, categoria_id: 'a' },
          { id: 'e3', contenido: { texto: 'Jabón' }, categoria_id: 'b' },
          { id: 'e4', contenido: { texto: 'Lejía' }, categoria_id: 'b' },
        ],
      }),
    ]),
  ],
});

const cuaderno = juego({
  id: 'demo-cuaderno',
  titulo: 'El problema de las canicas',
  descripcion: 'Un problema del cuaderno, resuelto paso a paso.',
  plantilla: 'resolucion_problemas',
  escenario: 'biblioteca_antigua',
  objetivo: 'Resolver un problema planteando y despejando una ecuación sencilla.',
  premisa: 'Problema: Inti reparte sus canicas en 3 bolsas iguales y le sobran 2. En total tiene 20 canicas. ¿Cuántas hay en cada bolsa?',
  cierre: 'El problema quedó resuelto y comprobado en tu cuaderno.',
  niveles: [
    nivel(1, 'Paso a paso', [
      desafio('q1', 'ordenar', 'Ordena los pasos para resolver el problema.', 'Primero se leen los datos, luego se plantea la ecuación, se resuelve y se comprueba.', {
        elementos: [
          { id: 'a', contenido: { texto: 'Identificar los datos.' } },
          { id: 'b', contenido: { texto: 'Plantear la ecuación.' } },
          { id: 'c', contenido: { texto: 'Resolver la ecuación.' } },
          { id: 'd', contenido: { texto: 'Comprobar el resultado.' } },
        ],
        orden_correcto: ['a', 'b', 'c', 'd'],
      }, { al_acertar: 'avanzar' }),
      desafio('q2', 'construir', 'Arma la ecuación del problema. La x es el número de canicas de cada bolsa.', 'Tres bolsas con x canicas son 3x; con las 2 que sobran suman 20: 3x + 2 = 20.', {
        dominio: 'ecuacion',
        piezas: [
          { id: 'a', contenido: { texto: '3x' } },
          { id: 'b', contenido: { texto: '+' } },
          { id: 'c', contenido: { texto: '2' } },
          { id: 'd', contenido: { texto: '=' } },
          { id: 'e', contenido: { texto: '20' } },
          { id: 'f', contenido: { texto: '−' } },
        ],
        soluciones: [['a', 'b', 'c', 'd', 'e'], ['c', 'b', 'a', 'd', 'e']],
      }, { pistas: ['Lo que sobra se suma a lo que hay en las bolsas.'] }),
      desafio('q3', 'simulacion', 'Mueve el valor de x hasta equilibrar la balanza.', 'Si x = 6, el lado izquierdo vale 3 × 6 + 2 = 20, igual que el derecho.', {
        modelo: 'balanza_ecuaciones',
        parametros: [
          { clave: 'coeficiente', etiqueta: 'Bolsas', inicial: 3, controlable: false },
          { clave: 'termino', etiqueta: 'Canicas sueltas', inicial: 2, controlable: false },
          { clave: 'lado_derecho', etiqueta: 'Canicas en total', inicial: 20, controlable: false },
          { clave: 'incognita', etiqueta: 'Valor de x', inicial: 0, min: 0, max: 10, paso: 1, controlable: true },
        ],
        meta: { condiciones: [{ variable: 'diferencia', operador: 'igual', valor: 0 }], descripcion: 'Los dos lados de la balanza pesan lo mismo.' },
      }, { errores_comunes: [{ respuesta: '7', confusion: 'olvida_el_termino', retroalimentacion: 'Con x = 7 el lado izquierdo vale 23: no olvides las 2 canicas sueltas.' }] }),
      desafio('q4', 'entrada_numerica', 'Comprueba: ¿cuántas canicas hay en las 3 bolsas juntas?', '3 bolsas con 6 canicas son 18. Con las 2 sueltas, 20: el resultado es correcto.', {
        enunciado: { latex: '3 \\times 6 =' },
        formato: 'entero',
        respuesta: { valor: 18 },
        expresion: '3*6',
      }, { al_acertar: 'avanzar' }),
    ]),
  ],
});

export const EJEMPLOS: { nombre: string; juego: Juego }[] = [
  { nombre: 'Escape room · fracciones (el del esquema)', juego: fracciones },
  { nombre: 'Historia interactiva · diálogo, texto, selección, ordenar', juego: historia },
  { nombre: 'Arrastrar y soltar · zonas con y sin imagen, clasificar', juego: lamina },
  { nombre: 'Memoria · parejas', juego: memoria },
  { nombre: 'Construcción · recta numérica, construir, modelo no disponible', juego: puente },
  { nombre: 'Rompecabezas · emparejar, ordenar, construir sin orden', juego: cuadro },
  { nombre: 'Asociación · emparejar', juego: hilos },
  { nombre: 'Clasificación · clasificar', juego: cestos },
  { nombre: 'Secuencias · número entero y decimal, ordenar', juego: camino },
  { nombre: 'Marco genérico (plantilla de fase 3) · alto contraste', juego: generico },
  { nombre: 'Plataformas · ordenar, número, selección, construir', juego: plataformas },
  { nombre: 'Carreras · impulso por racha de aciertos', juego: carrera },
  { nombre: 'Búsqueda del tesoro · texto, emparejar, número, diálogo', juego: tesoro },
  { nombre: 'Simulación · movimiento, caída, tiro, rampa, energía, circuito', juego: laboratorio },
  { nombre: 'Experimento virtual · pH, estados del agua, cadena trófica', juego: experimento },
  { nombre: 'Resolución de problemas · balanza de ecuaciones', juego: cuaderno },
];
