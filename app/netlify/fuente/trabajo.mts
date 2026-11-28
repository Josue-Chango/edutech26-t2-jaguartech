// Trabajos largos de IA (leer un material, generar un juego) en una función de segundo plano:
// una función normal se corta al minuto y se congela al responder; esta puede trabajar hasta 15 minutos.
import { timingSafeEqual } from 'node:crypto';
import { ejecutarTramoA } from '../../servidor/analisis.ts';
import { generar } from '../../servidor/juegos/servicio.ts';
import { preparar, secretoDeTrabajos } from '../nube.ts';

export default async (peticion: Request): Promise<void> => {
  const recibido = Buffer.from(peticion.headers.get('x-winay-trabajo') ?? '');
  const esperado = Buffer.from(secretoDeTrabajos());
  if (recibido.length !== esperado.length || !timingSafeEqual(recibido, esperado)) {
    console.warn('[winay] trabajo rechazado: falta el secreto');
    return;
  }
  const { tipo, id } = (await peticion.json().catch(() => ({}))) as { tipo?: string; id?: string };
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) return;

  const { ctx } = await preparar(peticion);
  // Las dos funciones registran su propio fallo en la base (el docente lo ve como error y puede reintentar).
  if (tipo === 'analisis') await ejecutarTramoA(ctx, id);
  else if (tipo === 'juego') await generar(ctx, id);
};
