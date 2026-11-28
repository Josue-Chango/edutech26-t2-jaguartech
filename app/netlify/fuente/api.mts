// Toda la API de Wiñay (/api/…) como una función de Netlify: pasa la petición al mismo servidor Fastify.
import { preparar } from '../nube.ts';

export default async (peticion: Request): Promise<Response> => {
  let app;
  let ctx;
  try {
    ({ app, ctx } = await preparar(peticion));
  } catch (error) {
    console.error('[winay] no se pudo arrancar el servidor', error);
    return Response.json({ error: { codigo: 'error_interno', mensaje: 'El servidor no pudo arrancar. Inténtalo de nuevo en un momento.' } }, { status: 500 });
  }

  const url = new URL(peticion.url);
  const conCuerpo = peticion.method !== 'GET' && peticion.method !== 'HEAD';
  const cuerpo = conCuerpo ? Buffer.from(await peticion.arrayBuffer()) : undefined;
  const cabeceras: Record<string, string> = {};
  peticion.headers.forEach((valor, nombre) => {
    if (nombre !== 'transfer-encoding' && nombre !== 'content-length') cabeceras[nombre] = valor;
  });

  const r = await app.inject({
    method: peticion.method as 'GET',
    url: url.pathname + url.search,
    headers: cabeceras,
    ...(cuerpo && cuerpo.length ? { payload: cuerpo } : {}),
  });

  // Lo que quedó en marcha (por ejemplo, avisar a n8n de que un estudiante pidió ayuda) termina antes de responder:
  // en Netlify la función se congela en cuanto responde. Como mucho se esperan 8 segundos.
  if (ctx.tareas.size) await Promise.race([Promise.allSettled([...ctx.tareas]), new Promise((listo) => setTimeout(listo, 8000))]);

  const salida = new Headers();
  for (const [nombre, valor] of Object.entries(r.headers)) {
    if (valor === undefined || nombre === 'content-length' || nombre === 'transfer-encoding' || nombre === 'connection') continue;
    if (Array.isArray(valor)) for (const v of valor) salida.append(nombre, String(v));
    else salida.set(nombre, String(valor));
  }
  const sinCuerpo = r.statusCode === 204 || r.statusCode === 304 || peticion.method === 'HEAD';
  return new Response(sinCuerpo ? null : new Uint8Array(r.rawPayload), { status: r.statusCode, headers: salida });
};
