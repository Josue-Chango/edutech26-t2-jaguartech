import type { PlantillaCatalogo } from '../bd.ts';
import { bloqueParaIA } from '../imagenes.ts';
import { contratosDeAnalisis, type Contrato } from './contratos.ts';
import { ErrorIA, type Analizador, type EstructuraIA, type PaginaLeida, type PropuestaIA, type Respuesta, type UsoIA } from './tipos.ts';

// Lectura real con modelos abiertos servidos por Groq (API compatible con la de OpenAI).
// Mismas instrucciones y mismos esquemas que con Claude. La respuesta se pide como JSON y el esquema
// va escrito en las instrucciones; como siempre, el servidor valida después todo lo que llega.

const URL_GROQ = 'https://api.groq.com/openai/v1/chat/completions';

export interface ModelosGroq {
  /** Lee imágenes: transcribe las páginas. */
  vision: string;
  /** Solo texto: organiza el contenido y genera los juegos. */
  texto: string;
}

export const MODELOS_GROQ: ModelosGroq = { vision: 'qwen/qwen3.8-27b', texto: 'openai/gpt-oss-120b' };

type Parte = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };

export interface PeticionGroq {
  modelo: string;
  instrucciones: string;
  esquema: unknown;
  contenido: string | Parte[];
  max_tokens: number;
}

/** Fallo de Groq ya clasificado, para que cada tramo lo traduzca a su mensaje. */
export class FalloGroq extends Error {
  tipo: 'clave' | 'limite' | 'demasiado_grande' | 'conexion' | 'cortada' | 'ilegible' | 'otro';
  constructor(tipo: FalloGroq['tipo'], detalle: string) {
    super(detalle);
    this.tipo = tipo;
  }
}

const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Una petición a Groq que devuelve un objeto JSON. Espera y reintenta cuando el plan gratuito pide pausa. */
export async function pedirJsonAGroq<T>(clave: string, p: PeticionGroq, pedir: typeof fetch = fetch): Promise<{ json: T; uso: UsoIA }> {
  const cuerpo = JSON.stringify({
    model: p.modelo,
    max_completion_tokens: p.max_tokens,
    temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: `${p.instrucciones}\n\nResponde únicamente con un objeto JSON válido, sin texto antes ni después y sin bloques de código. ` +
          `Debe cumplir exactamente este esquema JSON (todos los campos presentes; usa null donde el esquema lo permita):\n${JSON.stringify(p.esquema)}`,
      },
      { role: 'user', content: p.contenido },
    ],
  });

  for (let intento = 1; ; intento++) {
    let respuesta: Response;
    try {
      respuesta = await pedir(URL_GROQ, { method: 'POST', headers: { authorization: `Bearer ${clave}`, 'content-type': 'application/json' }, body: cuerpo, signal: AbortSignal.timeout(120_000) });
    } catch (error) {
      throw new FalloGroq('conexion', String(error));
    }

    if (respuesta.status === 429 && intento < 4) {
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
      console.warn(`[winay] Groq (${p.modelo}) respondió ${detalle} · tamaños: instrucciones ${p.instrucciones.length}, esquema ${JSON.stringify(p.esquema).length}, contenido ${typeof p.contenido === 'string' ? p.contenido.length : 'imagen'}, salida pedida ${p.max_tokens}`);
      if (respuesta.status === 401 || respuesta.status === 403) throw new FalloGroq('clave', detalle);
      if (respuesta.status === 429) throw new FalloGroq('limite', detalle);
      if (respuesta.status === 413) throw new FalloGroq('demasiado_grande', detalle);
      // A veces el modelo no logra cerrar el JSON: merece otro intento.
      if (respuesta.status === 400 && /json/i.test(detalle) && intento < 3) continue;
      throw new FalloGroq('otro', detalle);
    }

    const eleccion = datos?.choices?.[0];
    if (eleccion?.finish_reason === 'length') throw new FalloGroq('cortada', 'La respuesta alcanzó el límite de salida.');
    try {
      const json = JSON.parse(String(eleccion?.message?.content ?? '')) as T;
      if (!json || typeof json !== 'object') throw new Error('no es un objeto');
      return {
        json,
        uso: { modelo: `groq:${datos.model ?? p.modelo}`, tokens_entrada: datos.usage?.prompt_tokens ?? null, tokens_salida: datos.usage?.completion_tokens ?? null, motivo_parada: eleccion?.finish_reason ?? null },
      };
    } catch (error) {
      if (intento < 3) continue;
      throw new FalloGroq('ilegible', String(error));
    }
  }
}

function traducir(error: unknown): ErrorIA {
  if (!(error instanceof FalloGroq)) return new ErrorIA('Falló la comunicación con la IA. Inténtalo de nuevo.', error);
  const mensajes: Record<FalloGroq['tipo'], string> = {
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

export function analizadorGroq(catalogo: PlantillaCatalogo[], clave: string, modelos: ModelosGroq = MODELOS_GROQ, pedir: typeof fetch = fetch): Analizador {
  const contratos = contratosDeAnalisis(catalogo);

  async function tarea<T>(contrato: Contrato, modelo: string, contenido: string | Parte[]): Promise<Respuesta<T>> {
    try {
      const { json, uso } = await pedirJsonAGroq<T>(clave, { modelo, instrucciones: contrato.instrucciones, esquema: contrato.esquema_salida, contenido, max_tokens: Math.min(contrato.max_tokens, 8000) }, pedir);
      return { resultado: json, uso };
    } catch (error) {
      throw traducir(error);
    }
  }

  return {
    nombre: 'groq',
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
