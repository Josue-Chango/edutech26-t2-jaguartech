import Anthropic from '@anthropic-ai/sdk';
import type { PlantillaCatalogo } from '../bd.ts';
import { bloqueParaIA } from '../imagenes.ts';
import { contratosDeAnalisis, type Contrato } from './contratos.ts';
import { ErrorIA, type Analizador, type EstructuraIA, type PaginaLeida, type PropuestaIA, type Respuesta } from './tipos.ts';

// Lectura real con Claude. Cada tarea es una sola petición con salida estructurada: la IA devuelve
// JSON con la forma del contrato y nada más. El resultado se valida después en analisis.ts.

type Contenido = string | Anthropic.Beta.Messages.BetaContentBlockParam[];

export function analizadorClaude(catalogo: PlantillaCatalogo[], cliente: Anthropic = new Anthropic()): Analizador {
  const contratos = contratosDeAnalisis(catalogo);

  async function pedir<T>(contrato: Contrato, contenido: Contenido): Promise<Respuesta<T>> {
    let respuesta: Anthropic.Beta.Messages.BetaMessage;
    try {
      respuesta = await cliente.beta.messages.create({
        model: contrato.modelo,
        max_tokens: contrato.max_tokens,
        system: contrato.instrucciones,
        output_config: { effort: contrato.esfuerzo, format: { type: 'json_schema', schema: contrato.esquema_salida } },
        // Si el modelo declina una petición por sus filtros, la API la reintenta con el modelo de respaldo.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        messages: [{ role: 'user', content: contenido }],
      });
    } catch (error) {
      throw traducir(error);
    }

    if (respuesta.stop_reason === 'refusal') throw new ErrorIA('La IA no pudo procesar este material. Revisa que las páginas sean de contenido escolar.');
    if (respuesta.stop_reason === 'max_tokens') throw new ErrorIA('La página tiene demasiado contenido para leerla de una vez. Recórtala en dos partes.');

    const texto = respuesta.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    let resultado: T;
    try {
      resultado = JSON.parse(texto) as T;
    } catch (error) {
      throw new ErrorIA('La IA devolvió una respuesta que no se pudo interpretar. Inténtalo de nuevo.', error);
    }
    return {
      resultado,
      uso: {
        modelo: respuesta.model,
        tokens_entrada: respuesta.usage.input_tokens,
        tokens_salida: respuesta.usage.output_tokens,
        motivo_parada: respuesta.stop_reason,
      },
    };
  }

  return {
    nombre: 'claude',
    async leerPagina(imagen, numero) {
      return pedir<PaginaLeida>(contratos.extraccion_pagina, [
        await bloqueParaIA(imagen),
        { type: 'text', text: `Página ${numero} del material. Transcribe y describe solo lo que se ve; marca como ilegible lo que no puedas leer con seguridad.` },
      ]);
    },
    estructurar(bloques, indicaciones) {
      return pedir<EstructuraIA>(
        contratos.estructuracion,
        'Bloques legibles del material, ya transcritos. Organízalos sin añadir nada que no esté en ellos.\n' +
          `<bloques>${JSON.stringify(bloques)}</bloques>\n<indicaciones_del_docente>${JSON.stringify(indicaciones)}</indicaciones_del_docente>`,
      );
    },
    proponer(estructura, plantillas) {
      return pedir<PropuestaIA>(
        contratos.propuesta,
        'Contenido del material y catálogo de plantillas disponibles. Propón hasta tres modalidades de juego de ese catálogo, ordenadas, con el motivo de cada una.\n' +
          `<contenido>${JSON.stringify(estructura)}</contenido>\n<catalogo>${JSON.stringify(plantillas)}</catalogo>`,
      );
    },
  };
}

function traducir(error: unknown): ErrorIA {
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return new ErrorIA('La clave de la IA no es válida o no tiene permiso. Hay que revisarla en la configuración del servidor.', error);
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new ErrorIA('La IA está recibiendo demasiadas solicitudes. Espera unos minutos y vuelve a analizar.', error);
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new ErrorIA('No se pudo conectar con la IA. Revisa la conexión a internet y que la fecha y la hora del equipo sean correctas.', error);
  }
  if (error instanceof Anthropic.APIError) {
    return new ErrorIA('La IA respondió con un error. Inténtalo de nuevo en unos minutos.', error);
  }
  return new ErrorIA('Falló la comunicación con la IA. Inténtalo de nuevo.', error);
}
