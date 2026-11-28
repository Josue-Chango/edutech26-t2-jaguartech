import type { PlantillaCatalogo } from '../bd.ts';
import { bloqueParaIA } from '../imagenes.ts';
import { contratosDeAnalisis, type Contrato } from './contratos.ts';
import { ErrorIA, type Analizador, type EstructuraIA, type PaginaLeida, type PropuestaIA, type Respuesta, type UsoIA } from './tipos.ts';

// Cliente para servicios de IA con API compatible con la de OpenAI (chat/completions). Lo usa OpenCode Go
// (ia/opencode.ts): mismas instrucciones y mismos esquemas que con Claude. La respuesta se pide como
// JSON y el esquema va escrito en las instrucciones; como siempre, el servidor valida después todo lo que llega.

/** Un servicio de IA con API compatible con la de OpenAI. */
export interface ServicioCompatible {
  nombre: 'opencode';
  url: string;
  /** Esfuerzo de razonamiento que se pide al modelo (parámetro reasoning_effort), si el servicio lo admite. */
  razonamiento?: string;
  /** Cabeceras propias del servicio, además de la clave. */
  cabeceras?: Record<string, string>;
  /**
   * true si no se sabe si el servicio admite el modo JSON: cuando lo rechaza o la respuesta trae texto alrededor,
   * se pide sin ese modo y se extrae el objeto JSON del texto.
   */
  tolerante?: boolean;
}

/** Saca el objeto JSON de un texto que puede traer algo alrededor (un bloque de código, una frase, razonamiento). */
export function extraerJson(texto: string): unknown {
  const limpio = texto.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```(?:json)?/gi, '');
  const desde = limpio.indexOf('{');
  const hasta = limpio.lastIndexOf('}');
  if (desde < 0 || hasta <= desde) throw new Error('no hay un objeto JSON');
  const json = JSON.parse(limpio.slice(desde, hasta + 1)) as unknown;
  if (!json || typeof json !== 'object') throw new Error('no es un objeto');
  return json;
}

export interface Modelos {
  /** Lee imágenes: transcribe las páginas. */
  vision: string;
  /** Solo texto: organiza el contenido y genera los juegos. */
  texto: string;
}

type Parte = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };

export interface Peticion {
  modelo: string;
  instrucciones: string;
  esquema: unknown;
  contenido: string | Parte[];
  max_tokens: number;
}

/** Fallo del servicio ya clasificado, para que cada tramo lo traduzca a su mensaje. */
export class FalloServicio extends Error {
  tipo: 'clave' | 'limite' | 'demasiado_grande' | 'conexion' | 'cortada' | 'ilegible' | 'otro';
  constructor(tipo: FalloServicio['tipo'], detalle: string) {
    super(detalle);
    this.tipo = tipo;
  }
}

const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Una petición que devuelve un objeto JSON. Espera y reintenta cuando el plan del servicio pide pausa. */
export async function pedirJson<T>(servicio: ServicioCompatible, clave: string, p: Peticion, pedir: typeof fetch = fetch): Promise<{ json: T; uso: UsoIA }> {
  // Si el modo JSON falla (el servicio rechaza la respuesta o llega texto alrededor), se pide texto libre y se extrae
  // el objeto JSON (algunos servicios rechazan con 400 las respuestas largas que el modelo no logra cerrar).
  let modoJson = true;
  // Si la respuesta se corta por el límite de salida, se reintenta una vez con el doble de margen.
  let limiteSalida = p.max_tokens;
  let ampliada = false;
  const inicio = Date.now();
  // Los modelos gpt-oss razonan antes de responder y ese texto gasta el límite de salida: con poco razonamiento
  // queda sitio para el JSON. Es un parámetro propio de esos modelos.
  const razonamiento = servicio.razonamiento ? { reasoning_effort: servicio.razonamiento } : p.modelo.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {};
  const cuerpoDe = () => JSON.stringify({
    model: p.modelo,
    max_completion_tokens: limiteSalida,
    temperature: 0.2,
    ...razonamiento,
    ...(modoJson ? { response_format: { type: 'json_object' } } : {}),
    messages: [
      {
        role: 'system',
        content: `${p.instrucciones}\n\nResponde únicamente con un objeto JSON válido, sin texto antes ni después y sin bloques de código. ` +
          `Debe cumplir exactamente este esquema JSON (todos los campos presentes; usa null donde el esquema lo permita):\n${JSON.stringify(p.esquema)}`,
      },
      { role: 'user', content: p.contenido },
    ],
  });

  // Las pausas por el límite de uso por minuto se cuentan aparte de los reintentos por respuestas mal formadas.
  let pausas = 0;
  for (let intento = 1; ; intento++) {
    let respuesta: Response;
    try {
      respuesta = await pedir(servicio.url, { method: 'POST', headers: { authorization: `Bearer ${clave}`, 'content-type': 'application/json', ...servicio.cabeceras }, body: cuerpoDe(), signal: AbortSignal.timeout(180_000) });
    } catch (error) {
      throw new FalloServicio('conexion', String(error));
    }

    if (respuesta.status === 429 && pausas < 5) {
      pausas++;
      intento--;
      // El plan gratuito limita los tokens por minuto: se espera lo que indique y se reintenta.
      const cabecera = respuesta.headers.get('retry-after');
      const segundos = cabecera !== null && Number.isFinite(Number(cabecera)) ? Number(cabecera) : 15;
      await espera(Math.min(segundos, 65) * 1000 + 100);
      continue;
    }
    const datos = (await respuesta.json().catch(() => null)) as any;
    if (!respuesta.ok) {
      const detalle = `${respuesta.status} ${datos?.error?.message ?? ''}`.slice(0, 300);
      // El detalle queda en el registro del servidor (nunca incluye la clave); al docente le llega un mensaje simple.
      console.warn(`[winay] ${servicio.nombre} (${p.modelo}) respondió ${detalle} · tamaños: instrucciones ${p.instrucciones.length}, esquema ${JSON.stringify(p.esquema).length}, contenido ${typeof p.contenido === 'string' ? p.contenido.length : 'imagen'}, salida pedida ${p.max_tokens}`);
      if (respuesta.status === 401 || respuesta.status === 403) throw new FalloServicio('clave', detalle);
      if (respuesta.status === 429) throw new FalloServicio('limite', detalle);
      if (respuesta.status === 413) throw new FalloServicio('demasiado_grande', detalle);
      if (respuesta.status === 400 && modoJson && (servicio.tolerante || /json/i.test(detalle))) {
        // Lo que el modelo alcanzó a escribir a veces es aprovechable.
        const borrador = datos?.error?.failed_generation;
        if (typeof borrador === 'string') {
          try {
            return { json: extraerJson(borrador) as T, uso: { modelo: `${servicio.nombre}:${p.modelo}`, tokens_entrada: null, tokens_salida: null, motivo_parada: 'recuperada' } };
          } catch {
            // no se pudo aprovechar: se pide de nuevo sin el modo JSON
          }
        }
        modoJson = false;
        continue;
      }
      // A veces el modelo no logra cerrar el JSON: merece otro intento.
      if (respuesta.status === 400 && /json/i.test(detalle) && intento < 4) continue;
      throw new FalloServicio('otro', detalle);
    }

    const eleccion = datos?.choices?.[0];
    // Cuánto tardó y cuánto escribió cada llamada, para el registro del servidor (sin contenido).
    const razonamiento = datos?.usage?.completion_tokens_details?.reasoning_tokens;
    console.info(`[winay] ${servicio.nombre} (${p.modelo}): ${Math.round((Date.now() - inicio) / 1000)} s · entrada ${datos?.usage?.prompt_tokens ?? '?'} · salida ${datos?.usage?.completion_tokens ?? '?'}${razonamiento ? ` (razonamiento ${razonamiento})` : ''} · límite ${limiteSalida} · fin ${eleccion?.finish_reason ?? '?'}`);
    if (eleccion?.finish_reason === 'length') {
      if (!ampliada) {
        ampliada = true;
        limiteSalida = Math.min(limiteSalida * 2, 32_000);
        intento--;
        continue;
      }
      throw new FalloServicio('cortada', 'La respuesta alcanzó el límite de salida.');
    }
    try {
      const texto = String(eleccion?.message?.content ?? '');
      const json = (servicio.tolerante || !modoJson ? extraerJson(texto) : JSON.parse(texto)) as T;
      if (!json || typeof json !== 'object') throw new Error('no es un objeto');
      return {
        json,
        uso: { modelo: `${servicio.nombre}:${datos.model ?? p.modelo}`, tokens_entrada: datos.usage?.prompt_tokens ?? null, tokens_salida: datos.usage?.completion_tokens ?? null, motivo_parada: eleccion?.finish_reason ?? null },
      };
    } catch (error) {
      modoJson = false;
      if (intento < 4) continue;
      throw new FalloServicio('ilegible', String(error));
    }
  }
}

function traducir(error: unknown): ErrorIA {
  if (!(error instanceof FalloServicio)) return new ErrorIA('Falló la comunicación con la IA. Inténtalo de nuevo.', error);
  const mensajes: Record<FalloServicio['tipo'], string> = {
    clave: 'La clave de la IA no es válida o no tiene permiso. Hay que revisarla en la configuración del servidor.',
    limite: 'La IA alcanzó el límite de uso de su plan. Espera unos minutos y vuelve a analizar.',
    demasiado_grande: 'Esta página es demasiado grande para el plan actual de la IA. Prueba con menos contenido por foto.',
    conexion: 'No se pudo conectar con la IA. Revisa la conexión a internet y que la fecha y la hora del equipo sean correctas.',
    cortada: 'La página tiene demasiado contenido para leerla de una vez. Recórtala en dos partes.',
    ilegible: 'La IA devolvió una respuesta que no se pudo interpretar. Inténtalo de nuevo.',
    otro: 'La IA respondió con un error. Inténtalo de nuevo en unos minutos.',
  };
  return new ErrorIA(mensajes[error.tipo], error);
}

export function analizadorCompatible(servicio: ServicioCompatible, catalogo: PlantillaCatalogo[], clave: string, modelos: Modelos, pedir: typeof fetch = fetch): Analizador {
  const contratos = contratosDeAnalisis(catalogo);

  async function tarea<T>(contrato: Contrato, modelo: string, contenido: string | Parte[]): Promise<Respuesta<T>> {
    try {
      const { json, uso } = await pedirJson<T>(servicio, clave, { modelo, instrucciones: contrato.instrucciones, esquema: contrato.esquema_salida, contenido, max_tokens: Math.min(contrato.max_tokens, 8000) }, pedir);
      return { resultado: json, uso };
    } catch (error) {
      throw traducir(error);
    }
  }

  return {
    nombre: servicio.nombre,
    async leerPagina(imagen, numero) {
      const bloque = await bloqueParaIA(imagen);
      return tarea<PaginaLeida>(contratos.extraccion_pagina, modelos.vision, [
        { type: 'text', text: `Página ${numero} del material. Transcribe y describe solo lo que se ve; marca como ilegible lo que no puedas leer con seguridad.` },
        { type: 'image_url', image_url: { url: `data:${bloque.source.media_type};base64,${bloque.source.data}` } },
      ]);
    },
    estructurar(bloques, indicaciones) {
      return tarea<EstructuraIA>(
        contratos.estructuracion, modelos.texto,
        'Bloques legibles del material, ya transcritos. Organízalos sin añadir nada que no esté en ellos.\n' +
          `<bloques>${JSON.stringify(bloques)}</bloques>\n<indicaciones_del_docente>${JSON.stringify(indicaciones)}</indicaciones_del_docente>`,
      );
    },
    proponer(estructura, plantillas) {
      return tarea<PropuestaIA>(
        contratos.propuesta, modelos.texto,
        'Contenido del material y catálogo de plantillas disponibles. Propón hasta tres modalidades de juego de ese catálogo, ordenadas, con el motivo de cada una.\n' +
          `<contenido>${JSON.stringify(estructura)}</contenido>\n<catalogo>${JSON.stringify(plantillas)}</catalogo>`,
      );
    },
  };
}
