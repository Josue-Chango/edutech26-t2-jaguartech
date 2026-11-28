import { FalloServicio, pedirJson, type ServicioCompatible } from '../ia/compatible.ts';
import { generadorCon, type PedirIA } from './claude.ts';
import { ErrorGeneracion, type Generador } from './tipos.ts';

// Generación con un servicio de API compatible con la de OpenAI (Groq, OpenCode). Usa exactamente el mismo plan,
// las mismas instrucciones y los mismos esquemas que con Claude; solo cambia a quién se le pide.

const MENSAJES: Record<FalloServicio['tipo'], string> = {
  clave: 'La clave de la IA no es válida. Hay que revisarla en la configuración del servidor.',
  limite: 'La IA alcanzó el límite de uso de su plan. Espera unos minutos y genera de nuevo.',
  demasiado_grande: 'Este material es demasiado grande para el plan actual de la IA. Prueba con menos niveles o menos páginas.',
  conexion: 'No se pudo conectar con la IA. Revisa la conexión a internet y la fecha y hora del equipo.',
  cortada: 'El juego pedido es demasiado grande. Prueba con menos desafíos por nivel.',
  ilegible: 'La IA devolvió una respuesta que no se pudo interpretar. Genera de nuevo.',
  otro: 'La IA respondió con un error. Inténtalo de nuevo en unos minutos.',
};

export function generadorCompatible(servicio: ServicioCompatible, rutaEsquemaJuego: string, clave: string, modelo: string, pedir: typeof fetch = fetch): Generador {
  const pedirIA: PedirIA = async <T>(instrucciones: string, esquema: unknown, contenido: string): Promise<T> => {
    try {
      return (await pedirJson<T>(servicio, clave, { modelo, instrucciones, esquema, contenido, max_tokens: servicio.nombre === 'groq' ? 6000 : 12000 }, pedir)).json;
    } catch (error) {
      throw new ErrorGeneracion(error instanceof FalloServicio ? MENSAJES[error.tipo] : 'Falló la comunicación con la IA. Genera de nuevo.', error);
    }
  };
  return generadorCon(servicio.nombre, rutaEsquemaJuego, pedirIA, { compacto: true });
}
