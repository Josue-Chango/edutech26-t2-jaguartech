// Toda la API de Wiñay (/api/… y las rutas /internal/… que usa n8n) como una sola función de Vercel.
// Recibe la petición de Node tal cual y se la pasa al mismo servidor Fastify.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { preparar, waitUntil } from './nube.ts';

export default async function manejar(peticion: IncomingMessage, respuesta: ServerResponse): Promise<void> {
  // Las reglas de vercel/construir.mjs mandan aquí /api/* y /internal/* con la ruta original en "__ruta".
  const url = new URL(peticion.url ?? '/', 'http://local');
  const ruta = url.searchParams.get('__ruta');
  if (ruta && /^\/(api|internal)\//.test(ruta)) {
    url.searchParams.delete('__ruta');
    peticion.url = ruta + (url.search === '?' ? '' : url.search);
  }

  let servidor;
  try {
    servidor = await preparar();
  } catch (error) {
    console.error('[winay] no se pudo arrancar el servidor', error);
    respuesta.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
    respuesta.end(JSON.stringify({ error: { codigo: 'error_interno', mensaje: 'El servidor no pudo arrancar. Inténtalo de nuevo en un momento.' } }));
    return;
  }

  const { app, ctx } = servidor;
  await app.ready();
  await new Promise<void>((terminado) => {
    respuesta.once('finish', terminado);
    respuesta.once('close', terminado);
    app.server.emit('request', peticion, respuesta);
  });
  // Lo que quedó en marcha (por ejemplo, avisar a n8n) termina después de responder, sin hacer esperar a nadie.
  if (ctx.tareas.size) waitUntil(Promise.allSettled([...ctx.tareas]));
}
