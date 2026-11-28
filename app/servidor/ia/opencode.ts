import { randomUUID } from 'node:crypto';
import type { Modelos, ServicioCompatible } from './compatible.ts';

// OpenCode Go (https://opencode.ai/docs/go/): una pasarela con API compatible con la de OpenAI que da acceso,
// unos 30 modelos (DeepSeek, Kimi, GLM, Qwen…). Se usa con el cliente común de ia/compatible.ts; aquí solo va lo propio.
// La lista de modelos con sus capacidades se consulta en /internal/ia/modelos (con el secreto de n8n).
//
// La documentación de Go pide que cada cliente se identifique con su propio nombre y envíe un identificador
// de sesión estable: eso hacen las dos cabeceras. Ojo: Go está pensado para asistentes de programación; para
// una aplicación en producción lo indicado es su modalidad de pago por uso (Zen), que tiene otra dirección.

/**
 * DeepSeek V4.1 Flash para todo: lee imágenes, garantiza salida JSON y responde rápido, que importa porque en la
 * nube cada petición tiene un tiempo máximo (5 minutos en Vercel) y un juego encadena varias llamadas.
 * Con más presupuesto, "kimi-k3.1-pro" da más calidad (más lento y caro). Se cambian con WINAY_OPENCODE_MODELO_*.
 */
export const MODELOS_OPENCODE: Modelos = { vision: 'deepseek-v4.1-flash', texto: 'deepseek-v4.1-flash' };

/** La dirección de chat/completions que publica OpenCode Go para estos modelos (campo api.chat-completions.base_url). */
export const URL_OPENCODE_GO = 'https://opencode.ai/inference/go/openai/v1/chat/completions';

export function servicioOpenCode(url: string = URL_OPENCODE_GO): ServicioCompatible {
  return {
    nombre: 'opencode',
    url,
    cabeceras: { 'user-agent': 'winay-scan-ai/1.0', 'x-opencode-session': randomUUID() },
    tolerante: true,
    // Poco razonamiento antes de responder: respuestas más rápidas y con sitio para el JSON.
    razonamiento: 'low',
  };
}
