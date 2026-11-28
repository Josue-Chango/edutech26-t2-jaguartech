import { calcular } from '../../compartido/evaluar.ts';
import type { Contenido, Desafio, EventoAlAcertar, MecanicaClave } from '../../compartido/juego.ts';
import { ErrorGeneracion, type Encargo, type Generador, type JuegoGenerado, type NivelGenerado } from './tipos.ts';

// Generador por reglas (modo de demostración). No usa IA: arma los desafíos con operaciones fijas
// sobre el contenido confirmado (unir un concepto con su definición, reconstruir una frase,
// completar una palabra, resolver una operación del cuaderno…). Todo lo que pone en el juego sale
// literalmente del material, así que no puede inventar; a cambio, es mucho menos variado que la IA.

interface Concepto {
  id: string;
  nombre: string;
  definicion: string | null;
  bloques_fuente: string[];
}

type Borrador = Omit<Extract<Desafio, { mecanica: MecanicaClave }>, 'id' | 'objetivo_id' | 'dificultad' | 'evento_juego' | 'explicacion'> & { explicacion?: string };

const corto = (texto: string, max = 240) => (texto.length <= max ? texto : texto.slice(0, max - 1).trimEnd() + '…');
const c = (texto: string): Contenido => ({ texto: corto(texto) });

/** Cuántas piezas maneja bien un estudiante de ese grado: menos para los más pequeños. */
function piezasPara(encargo: Encargo): number {
  const { etapa, nivel } = encargo.configuracion.grado;
  if (etapa === 'INICIAL' || (etapa === 'EGB' && nivel <= 4)) return 3;
  if (etapa === 'EGB' && nivel <= 7) return 4;
  return 5;
}

/** Parte una frase en trozos de palabras seguidas: entre 3 y el máximo indicado. */
function trozos(frase: string, maximo = 5): string[] {
  const palabras = frase.trim().split(/\s+/);
  if (palabras.length < 3) return [];
  const cuantos = Math.min(maximo, Math.max(3, Math.round(palabras.length / 4)));
  const tamano = Math.ceil(palabras.length / cuantos);
  const salida: string[] = [];
  for (let i = 0; i < palabras.length; i += tamano) salida.push(palabras.slice(i, i + tamano).join(' '));
  return salida.length >= 3 ? salida : [];
}

/** Baraja de forma repetible: el mismo contenido da siempre el mismo juego. */
function barajar<T>(lista: T[], semilla: number): T[] {
  const copia = [...lista];
  let s = semilla * 9301 + 49297;
  for (let i = copia.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  // Si quedó igual que el original, se rota para que nunca venga ya resuelto.
  return copia.every((x, i) => x === lista[i]) && copia.length > 1 ? [...copia.slice(1), copia[0]!] : copia;
}

const mcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : mcd(b, a % b));

type Constructor = (k: Concepto, todos: Concepto[], encargo: Encargo, n: number) => Borrador | null;

const CONSTRUCTORES: Record<MecanicaClave, Constructor> = {
  emparejar(k, todos, encargo) {
    const conDefinicion = [k, ...todos.filter((x) => x.id !== k.id)].filter((x) => x.definicion).slice(0, piezasPara(encargo));
    if (!k.definicion || conDefinicion.length < 2) return null;
    return {
      mecanica: 'emparejar', integracion: 'intrinseca',
      instruccion: 'Une cada idea con lo que significa.',
      concepto_ids: conDefinicion.map((x) => x.id),
      fuente_bloques: [...new Set(conDefinicion.flatMap((x) => x.bloques_fuente))],
      pistas: ['Empieza por la que tengas más clara y sigue con las demás.'],
      datos: { pares: conDefinicion.map((x, i) => ({ id: `par${i + 1}`, izquierda: c(x.nombre), derecha: c(x.definicion!) })) },
    };
  },

  memoria_pares(k, todos) {
    const conDefinicion = [k, ...todos.filter((x) => x.id !== k.id)].filter((x) => x.definicion).slice(0, 4);
    if (!k.definicion) return null;
    const pares = conDefinicion.map((x) => ({ a: c(x.nombre), b: c(x.definicion!) }));
    // Con pocos conceptos se completan las parejas con el principio y el final de cada definición.
    for (const x of conDefinicion) {
      if (pares.length >= 4) break;
      const palabras = x.definicion!.split(/\s+/);
      if (palabras.length < 6) continue;
      const mitad = Math.ceil(palabras.length / 2);
      pares.push({ a: c(palabras.slice(0, mitad).join(' ') + '…'), b: c('…' + palabras.slice(mitad).join(' ')) });
    }
    if (pares.length < 3) return null;
    return {
      mecanica: 'memoria_pares', integracion: 'intrinseca',
      instruccion: 'Encuentra las parejas: cada idea con su significado.',
      concepto_ids: conDefinicion.map((x) => x.id),
      fuente_bloques: [...new Set(conDefinicion.flatMap((x) => x.bloques_fuente))],
      datos: { pares: pares.map((p, i) => ({ id: `m${i + 1}`, ...p })) },
    };
  },

  clasificar(k, todos, encargo) {
    const otro = todos.find((x) => x.id !== k.id);
    if (!otro) return null;
    const textoDe = new Map<string, string>(
      encargo.documento.paginas.flatMap((p: any) => p.bloques).map((b: any) => [b.id, b.correccion_docente?.texto ?? b.texto ?? '']),
    );
    const elementos: { contenido: Contenido; categoria_id: string }[] = [];
    for (const [concepto, categoria] of [[k, 'k1'], [otro, 'k2']] as const) {
      const textos = concepto.bloques_fuente.map((id) => textoDe.get(id) ?? '').filter((t) => t.length > 3 && t.length <= 240);
      for (const t of [...new Set(textos)].slice(0, 3)) elementos.push({ contenido: c(t), categoria_id: categoria });
    }
    if (elementos.length < 3 || !elementos.some((e) => e.categoria_id === 'k1') || !elementos.some((e) => e.categoria_id === 'k2')) return null;
    return {
      mecanica: 'clasificar', integracion: 'intrinseca',
      instruccion: 'Lleva cada ficha al tema del que habla.',
      concepto_ids: [k.id, otro.id],
      fuente_bloques: [...new Set([...k.bloques_fuente, ...otro.bloques_fuente])],
      pistas: ['Fíjate en las palabras que se repiten en cada tema.'],
      datos: {
        categorias: [{ id: 'k1', nombre: corto(k.nombre, 60) }, { id: 'k2', nombre: corto(otro.nombre, 60) }],
        elementos: barajar(elementos, elementos.length).map((e, i) => ({ id: `e${i + 1}`, ...e })),
      },
    };
  },

  ordenar(k, _todos, encargo) {
    const partes = k.definicion ? trozos(k.definicion, piezasPara(encargo)) : [];
    if (!partes.length) return null;
    const elementos = partes.map((t, i) => ({ id: `o${i + 1}`, contenido: c(t) }));
    return {
      mecanica: 'ordenar', integracion: 'intrinseca',
      instruccion: `Ordena las partes para formar la idea de «${corto(k.nombre, 80)}».`,
      concepto_ids: [k.id], fuente_bloques: k.bloques_fuente,
      pistas: [`Empieza por: «${corto(partes[0]!, 60)}».`],
      datos: { elementos: barajar(elementos, partes.length), orden_correcto: elementos.map((e) => e.id), criterio: 'Orden de la frase' },
    };
  },

  construir(k, todos, encargo) {
    const partes = k.definicion ? trozos(k.definicion, piezasPara(encargo)) : [];
    if (!partes.length) return null;
    const piezas = partes.map((t, i) => ({ id: `f${i + 1}`, contenido: c(t) }));
    // Una pieza que sobra, tomada de otro concepto, obliga a leer y no solo a encajar.
    const ajena = todos.find((x) => x.id !== k.id && x.definicion);
    const sobra = ajena ? trozos(ajena.definicion!)[1] : undefined;
    const todas = sobra && !partes.includes(sobra) ? [...piezas, { id: `f${piezas.length + 1}`, contenido: c(sobra) }] : piezas;
    return {
      mecanica: 'construir', integracion: 'intrinseca',
      instruccion: `Construye la frase que explica «${corto(k.nombre, 80)}». ${todas.length > piezas.length ? 'Sobra una pieza.' : ''}`.trim(),
      concepto_ids: [k.id], fuente_bloques: k.bloques_fuente,
      pistas: [`La frase empieza por: «${corto(partes[0]!, 60)}».`],
      datos: { dominio: 'oracion', piezas: barajar(todas, todas.length + 3), soluciones: [piezas.map((p) => p.id)], importa_el_orden: true },
    };
  },

  entrada_texto(k) {
    if (!k.definicion) return null;
    const palabras = k.definicion.split(/\s+/);
    // Se oculta la palabra más larga: suele ser la que lleva el significado.
    const candidata = [...palabras].map((p) => p.replace(/[^\p{L}]/gu, '')).filter((p) => p.length >= 6).sort((a, b) => b.length - a.length)[0];
    if (!candidata) return null;
    const hueco = k.definicion.replace(candidata, '_____');
    return {
      mecanica: 'entrada_texto', integracion: 'puerta',
      instruccion: 'Escribe la palabra que falta.',
      concepto_ids: [k.id], fuente_bloques: k.bloques_fuente,
      pistas: [`Empieza por «${candidata[0]}» y tiene ${candidata.length} letras.`],
      datos: { enunciado: c(hueco), respuestas_aceptadas: [candidata] },
    };
  },

  seleccion(k, todos) {
    const otros = todos.filter((x) => x.id !== k.id && x.definicion).slice(0, 3);
    if (!k.definicion || !otros.length) return null;
    const opciones = [
      { contenido: c(k.definicion), correcta: true },
      ...otros.map((x) => ({ contenido: c(x.definicion!), correcta: false, retroalimentacion: corto(`Eso explica «${x.nombre}».`) })),
    ];
    return {
      mecanica: 'seleccion', integracion: 'puerta',
      instruccion: `¿Cuál de estas frases explica «${corto(k.nombre, 80)}»?`,
      concepto_ids: [k.id], fuente_bloques: k.bloques_fuente,
      datos: { opciones: barajar(opciones, opciones.length + 1).map((o, i) => ({ id: `s${i + 1}`, ...o })) },
    };
  },

  dialogo(k, todos, encargo) {
    const otro = todos.find((x) => x.id !== k.id && x.definicion);
    if (!k.definicion || !otro) return null;
    const guia = encargo.configuracion.nombre_guia ? `Soy ${encargo.configuracion.nombre_guia}. ` : '';
    return {
      mecanica: 'dialogo', integracion: 'intrinseca',
      instruccion: 'Conversa y elige la respuesta que te parezca correcta.',
      concepto_ids: [k.id, otro.id], fuente_bloques: [...new Set([...k.bloques_fuente, ...otro.bloques_fuente])],
      datos: {
        inicio: 'n1',
        nodos: [
          { id: 'n1', hablante: 'guia', texto: corto(`${guia}Para seguir necesito que me recuerdes algo: ¿qué quiere decir «${k.nombre}»?`, 300),
            opciones: [
              { id: 'a1', texto: corto(k.definicion, 200), valoracion: 'correcta', siguiente: 'n2' },
              { id: 'a2', texto: corto(otro.definicion!, 200), valoracion: 'incorrecta', retroalimentacion: corto(`Eso es «${otro.nombre}». Piénsalo otra vez.`), siguiente: 'n1' },
            ] },
          { id: 'n2', hablante: 'guia', texto: 'Eso es. Sigamos adelante.' },
        ],
      },
    };
  },

  entrada_numerica(k, _todos, encargo, n) {
    // Solo operaciones que aparecen escritas en los ejercicios del material y que se pueden recalcular.
    const ejercicios: any[] = (encargo.documento.ejercicios ?? []).filter((e: any) => !e.concepto_ids?.length || e.concepto_ids.includes(k.id));
    const operaciones: { texto: string; fuente: string[] }[] = [];
    for (const e of ejercicios) {
      for (const m of String(e.enunciado).matchAll(/(\d{1,3})\s*\/\s*(\d{1,3})\s*([+-])\s*(\d{1,3})\s*\/\s*(\d{1,3})/g)) operaciones.push({ texto: m[0], fuente: e.bloques_fuente });
      for (const m of String(e.enunciado).matchAll(/(?<![\d/])(\d{1,4})\s*([+\-x×*÷])\s*(\d{1,4})(?![\d/])\s*=/g)) operaciones.push({ texto: m[0].replace('=', '').trim(), fuente: e.bloques_fuente });
    }
    const op = operaciones[n % Math.max(operaciones.length, 1)];
    if (!op) return null;
    const expresion = op.texto.replace(/[x×]/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
    let valor: number;
    try {
      valor = calcular(expresion);
    } catch {
      return null;
    }
    const fraccion = /^(\d+)\/(\d+)([+-])(\d+)\/(\d+)$/.exec(expresion);
    const base = {
      mecanica: 'entrada_numerica' as const, integracion: 'puerta' as const,
      instruccion: 'Resuelve la operación del cuaderno y escribe el resultado.',
      concepto_ids: [k.id], fuente_bloques: op.fuente,
    };
    if (fraccion) {
      const [n1, d1, signo, n2, d2] = [Number(fraccion[1]), Number(fraccion[2]), fraccion[3], Number(fraccion[4]), Number(fraccion[5])];
      if (!d1 || !d2) return null;
      const den = (d1 * d2) / mcd(d1, d2);
      const num = n1 * (den / d1) + (signo === '+' ? 1 : -1) * n2 * (den / d2);
      if (num < 0) return null;
      const errores = d1 === d2 && signo === '+'
        ? [{ respuesta: `${n1 + n2}/${d1 + d2}`, confusion: 'suma_denominadores', retroalimentacion: 'El denominador dice de qué tamaño son las partes: al sumar, no cambia.' }]
        : undefined;
      return {
        ...base,
        pistas: d1 === d2 ? ['Las partes son del mismo tamaño: opera solo con los números de arriba.'] : ['Primero busca un denominador común.'],
        ...(errores ? { errores_comunes: errores } : {}),
        datos: { enunciado: { texto: `${op.texto} =` }, formato: 'fraccion', respuesta: { valor, numerador: num, denominador: den, acepta_equivalentes: true }, expresion },
      };
    }
    if (!Number.isInteger(valor)) return null;
    return { ...base, datos: { enunciado: { texto: `${op.texto} =` }, formato: 'entero', respuesta: { valor }, expresion } };
  },

  simulacion(k, _todos, encargo, n) {
    if (encargo.documento.clasificacion?.materia?.valor !== 'matematicas') return null;
    // Fracciones propias que aparecen en lo que se leyó de este concepto.
    const textoDe = new Map<string, string>(encargo.documento.paginas.flatMap((p: any) => p.bloques).map((b: any) => [b.id, `${b.texto ?? ''} ${b.correccion_docente?.texto ?? ''}`]));
    const vistas = k.bloques_fuente.flatMap((id) => [...(textoDe.get(id) ?? '').matchAll(/(?<![\d/])(\d{1,2})\s*\/\s*(\d{1,2})(?![\d/])/g)].map((m) => [Number(m[1]), Number(m[2]), id] as const));
    const propias = vistas.filter(([a, b]) => a > 0 && b >= 2 && b <= 12 && a < b);
    const elegida = propias[n % Math.max(propias.length, 1)];
    if (!elegida) return null;
    const [a, b, bloque] = elegida;
    return {
      mecanica: 'simulacion', integracion: 'intrinseca',
      instruccion: `Sombrea ${a}/${b} de la figura.`,
      concepto_ids: [k.id], fuente_bloques: [bloque],
      pistas: [`La figura está partida en ${b} partes iguales. ¿Cuántas necesitas?`],
      datos: {
        modelo: 'fracciones_area',
        parametros: [
          { clave: 'denominador', etiqueta: 'Partes de la figura', inicial: b, controlable: false },
          { clave: 'partes_sombreadas', etiqueta: 'Partes sombreadas', inicial: 0, min: 0, max: b, paso: 1, controlable: true },
        ],
        meta: { condiciones: [{ variable: 'valor_fraccion', operador: 'igual', valor: a / b, tolerancia: 0.0001 }], descripcion: `La figura queda sombreada en ${a}/${b}.` },
      },
    };
  },

  arrastrar_a_zona(k, _todos, encargo) {
    // Rotular un diagrama del cuaderno: el motor tapa cada rótulo y el estudiante lo repone.
    for (const pagina of encargo.documento.paginas) {
      for (const b of pagina.bloques) {
        const elementos = (b.elementos ?? []).filter((el: any) => el.region);
        if (b.tipo !== 'diagrama' || !b.legible || elementos.length < 2 || !k.bloques_fuente.includes(b.id)) continue;
        return {
          mecanica: 'arrastrar_a_zona', integracion: 'intrinseca',
          instruccion: 'Coloca cada rótulo en su lugar del dibujo.',
          concepto_ids: [k.id], fuente_bloques: [b.id],
          pistas: b.descripcion_visual ? [corto(b.descripcion_visual, 200)] : undefined,
          datos: {
            fondo: `material:${pagina.archivo_id}`,
            zonas: elementos.slice(0, 8).map((el: any, i: number) => ({ id: `z${i + 1}`, region: el.region })),
            fichas: barajar(elementos.slice(0, 8).map((el: any, i: number) => ({ contenido: c(el.etiqueta), zona_id: `z${i + 1}` })), elementos.length + 2).map((f: any, i: number) => ({ id: `t${i + 1}`, ...f })),
          },
        };
      }
    }
    return null;
  },
};

const PREMISAS: Record<string, (guia: string | null, tema: string) => string> = {
  escape_room: (g, t) => `La sala se ha cerrado y solo se abre con lo que sabes de ${t}. ${g ? `${g} dejó pistas en cada rincón.` : 'Hay pistas en cada rincón.'}`,
  construccion: (g, t) => `Hay que levantar un puente tramo a tramo. Cada tramo se sostiene con lo que sabes de ${t}.${g ? ` ${g} dirige la obra.` : ''}`,
  historia_interactiva: (g, t) => `${g ?? 'Alguien'} necesita tu ayuda para seguir su camino. En cada página tendrás que decidir usando lo que sabes de ${t}.`,
  rompecabezas: (_g, t) => `El cuadro está en blanco. Cada pieza aparece cuando demuestras lo que sabes de ${t}.`,
  memoria: (_g, t) => `Las cartas esconden ideas de ${t}. Encuentra las que van juntas.`,
};

export function generadorPorReglas(): Generador {
  return {
    nombre: 'reglas',

    async generar(encargo): Promise<JuegoGenerado> {
      const { configuracion: cfg, plantilla, documento } = encargo;
      // Dos conceptos con el mismo nombre (el mismo tema en dos páginas) cuentan como uno: si no,
      // saldrían parejas idénticas imposibles de distinguir.
      const vistos = new Set<string>();
      const conceptos: Concepto[] = (documento.conceptos ?? [])
        .map((k: any) => ({ id: k.id, nombre: k.nombre, definicion: k.definicion ?? null, bloques_fuente: k.bloques_fuente }))
        .filter((k: Concepto) => {
          const clave = k.nombre.trim().toLowerCase();
          if (vistos.has(clave)) return false;
          vistos.add(clave);
          return true;
        });
      const objetivos: { id: string; concepto_ids: string[] }[] = (documento.objetivos_aprendizaje ?? [])
        .filter((o: any) => !cfg.objetivo_ids.length || cfg.objetivo_ids.includes(o.id));
      if (!conceptos.length || !objetivos.length) throw new ErrorGeneracion('El contenido confirmado no tiene conceptos u objetivos con los que armar un juego.');

      const total = cfg.numero_niveles * cfg.desafios_por_nivel;
      const maxPuerta = Math.floor(total * 0.4);
      const maxSeleccion = Math.floor(total * 0.25);
      const mecanicas = plantilla.mecanicas as MecanicaClave[];
      const usados = new Set<string>();
      let puertas = 0;
      let selecciones = 0;
      let turno = 0;

      const niveles: NivelGenerado[] = [];
      for (let n = 0; n < cfg.numero_niveles; n++) {
        // Los objetivos se reparten entre los niveles en orden; si hay menos objetivos que niveles, se repiten.
        const propios = objetivos.filter((_, i) => i % cfg.numero_niveles === n);
        const delNivel = propios.length ? propios : [objetivos[n % objetivos.length]!];
        const delObjetivo = conceptos.filter((k) => delNivel.some((o) => o.concepto_ids.includes(k.id)));
        // Lo que más le cuesta al grupo va primero: así recibe más desafíos.
        const cuesta = (k: Concepto) => (encargo.conceptos_con_dificultad.includes(k.id) ? 0 : 1);
        const candidatos = [...(delObjetivo.length ? delObjetivo : conceptos)].sort((a, b) => cuesta(a) - cuesta(b));
        const desafios: Desafio[] = [];

        for (let vuelta = 0; desafios.length < cfg.desafios_por_nivel && vuelta < mecanicas.length * Math.max(candidatos.length, 1) * 2; vuelta++) {
          const mecanica = mecanicas[turno % mecanicas.length]!;
          const concepto = candidatos[Math.floor(turno / mecanicas.length + vuelta) % Math.max(candidatos.length, 1)];
          turno++;
          if (!concepto || usados.has(`${mecanica}:${concepto.id}`)) continue;
          const borrador = CONSTRUCTORES[mecanica](concepto, conceptos, encargo, n + vuelta);
          if (!borrador) continue;
          if (borrador.integracion === 'puerta' && puertas >= maxPuerta) continue;
          if (mecanica === 'seleccion' && selecciones >= maxSeleccion) continue;
          usados.add(`${mecanica}:${concepto.id}`);
          if (borrador.integracion === 'puerta') puertas++;
          if (mecanica === 'seleccion') selecciones++;

          const objetivo = delNivel.find((o) => o.concepto_ids.includes(concepto.id)) ?? delNivel[0]!;
          const eventos = plantilla.eventos_al_acertar as EventoAlAcertar[];
          desafios.push({
            ...borrador,
            id: `d${niveles.reduce((s, x) => s + x.desafios.length, 0) + desafios.length + 1}`,
            objetivo_id: objetivo.id,
            dificultad: cfg.dificultad,
            // La explicación es la frase del propio cuaderno.
            explicacion: corto(borrador.explicacion ?? concepto.definicion ?? `Repasa en tu cuaderno: ${concepto.nombre}.`, 400),
            evento_juego: { al_acertar: eventos[desafios.length % eventos.length] ?? 'avanzar', al_fallar: borrador.pistas?.length ? 'mostrar_pista' : 'reintentar' },
          } as Desafio);
        }

        if (!desafios.length) {
          throw new ErrorGeneracion(`Con este contenido no se pueden armar suficientes desafíos de «${plantilla.nombre}». Prueba con menos niveles o con otro tipo de juego.`);
        }
        niveles.push({
          titulo: corto(candidatos[0]?.nombre ?? `Nivel ${n + 1}`, 80),
          introduccion: null,
          objetivo_ids: delNivel.map((o) => o.id),
          desafios,
        });
      }

      const tema = documento.clasificacion?.unidad_sugerida ?? encargo.titulo_material;
      const premisa = (PREMISAS[plantilla.clave] ?? ((_g: string | null, t: string) => `Un reto de ${plantilla.nombre.toLowerCase()} para practicar ${t}.`))(cfg.nombre_guia, tema);
      return {
        titulo: corto(`${plantilla.nombre}: ${tema}`, 80),
        descripcion: corto(`Practica ${conceptos.map((k) => k.nombre.toLowerCase()).join(', ')}.`, 300),
        premisa: corto(premisa, 400),
        cierre: 'Lo lograste. Todo lo que usaste está en tu cuaderno.',
        niveles,
      };
    },

    // Las reglas copian del material y recalculan las operaciones: no hay nada más que revisar.
    async revisar() {
      return [];
    },
  };
}
