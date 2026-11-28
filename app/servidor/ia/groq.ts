import type { Modelos, ServicioCompatible } from './compatible.ts';

// Groq (https://console.groq.com): modelos abiertos con API compatible con la de OpenAI. Se usa con el cliente
// común de ia/compatible.ts; aquí solo va lo propio de este servicio.

export const SERVICIO_GROQ: ServicioCompatible = { nombre: 'groq', url: 'https://api.groq.com/openai/v1/chat/completions' };

export const MODELOS_GROQ: Modelos = { vision: 'qwen/qwen3.8-27b', texto: 'openai/gpt-oss-120b' };
