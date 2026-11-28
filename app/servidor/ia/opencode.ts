import { randomUUID } from 'node:crypto';
import type { Modelos, ServicioCompatible } from './compatible.ts';

// OpenCode Go (https://opencode.ai/docs/go/): una pasarela con API compatible con la de OpenAI que da acceso,
// entre otros, a los modelos GLM. Se usa con el cliente común de ia/compatible.ts; aquí solo va lo propio.
//
// La documentación de Go pide que cada cliente se identifique con su propio nombre y envíe un identificador
// de sesión estable: eso hacen las dos cabeceras. Ojo: Go está pensado para asistentes de programación; para
// una aplicación en producción lo indicado es su modalidad de pago por uso (Zen), que tiene otra dirección.

/** GLM 5.3 no acepta imágenes; su variante Flash sí, y es la que lee las páginas. */
export const MODELOS_OPENCODE: Modelos = { vision: 'glm-5.3-flash', texto: 'glm-5.3' };

export const URL_OPENCODE_GO = 'https://opencode.ai/inference/go/v1/chat/completions';

export function servicioOpenCode(url: string = URL_OPENCODE_GO): ServicioCompatible {
  return {
    nombre: 'opencode',
    url,
    cabeceras: { 'user-agent': 'winay-scan-ai/1.0', 'x-opencode-session': randomUUID() },
    tolerante: true,
  };
}
