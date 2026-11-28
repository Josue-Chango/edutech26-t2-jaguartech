import multipart from '@fastify/multipart';
import Fastify, { type FastifyInstance } from 'fastify';
import type { ErrorApi as CuerpoError } from '../compartido/api.ts';
import type { Contexto } from './contexto.ts';
import { ErrorApi } from './errores.ts';
import { registrarAvisos } from './avisos.ts';
import { registrarCuentas } from './cuentas.ts';
import { registrarRutasDocente } from './rutas-docente.ts';
import { registrarRutasEscuela } from './rutas-escuela.ts';
import { registrarRutasInternas } from './rutas-internas.ts';
import { registrarRutasJuegos } from './rutas-juegos.ts';

export async function crearApp(ctx: Contexto): Promise<FastifyInstance> {
  const app = Fastify({ logger: false, bodyLimit: 2 * 1024 * 1024 });
  await app.register(multipart, {
    limits: { fileSize: ctx.config.limites.max_bytes_por_pagina, files: ctx.config.limites.max_paginas, fields: 10 },
  });

  app.setErrorHandler((error: Error & { statusCode?: number; code?: string }, _peticion, respuesta) => {
    let estado = 500;
    let cuerpo: CuerpoError = { error: { codigo: 'error_interno', mensaje: 'Algo falló en el servidor. Inténtalo de nuevo.' } };
    if (error instanceof ErrorApi) {
      estado = error.estadoHttp;
      cuerpo = { error: { codigo: error.codigo, mensaje: error.message, ...(error.detalles ? { detalles: error.detalles } : {}) } };
    } else if (error.code === 'FST_REQ_FILE_TOO_LARGE' || error.code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      estado = 413;
      const megas = Math.round(ctx.config.limites.max_bytes_por_pagina / 1024 / 1024);
      cuerpo = { error: { codigo: 'archivo_demasiado_grande', mensaje: `Cada imagen puede pesar hasta ${megas} MB.` } };
    } else if (error.code === 'FST_FILES_LIMIT') {
      estado = 409;
      cuerpo = { error: { codigo: 'demasiadas_paginas', mensaje: `Se pueden subir hasta ${ctx.config.limites.max_paginas} páginas de una vez.` } };
    } else if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      estado = error.statusCode;
      cuerpo = { error: { codigo: 'datos_invalidos', mensaje: 'La petición no tiene el formato esperado.' } };
    } else {
      // Solo los fallos inesperados se registran; el cliente recibe un mensaje genérico, sin detalles internos.
      console.error('[winay]', error);
    }
    respuesta.code(estado).send(cuerpo);
  });

  app.setNotFoundHandler((_peticion, respuesta) => {
    respuesta.code(404).send({ error: { codigo: 'no_encontrado', mensaje: 'Esa ruta no existe.' } } satisfies CuerpoError);
  });

  registrarCuentas(app, ctx);
  registrarAvisos(app, ctx);
  registrarRutasDocente(app, ctx);
  registrarRutasEscuela(app, ctx);
  registrarRutasInternas(app, ctx);
  registrarRutasJuegos(app, ctx);
  return app;
}
