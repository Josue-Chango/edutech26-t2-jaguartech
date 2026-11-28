import { timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import * as analisis from './analisis.ts';
import { avisosPendientes, guardarAviso } from './avisos.ts';
import type { Contexto } from './contexto.ts';
import { ErrorApi, datosInvalidos, exigirUuid, noEncontrado } from './errores.ts';
import { contratosDeAnalisis } from './ia/contratos.ts';
import type { UsoIA } from './ia/tipos.ts';
import { bloqueParaIA } from './imagenes.ts';

// Rutas que usa n8n (WF15) para dirigir el tramo A. Son las mismas piezas que encadena el
// orquestador local de analisis.ts: n8n decide el orden y llama a la IA; las reglas siguen aquí.
// Solo existen si hay un secreto configurado, y no deben exponerse a internet.

type Id = { Params: { id: string } };

export function registrarRutasInternas(app: FastifyInstance, ctx: Contexto) {
  const secreto = ctx.config.tokenInterno;
  if (!secreto) return;

  app.register(async (interno) => {
    interno.addHook('onRequest', async (peticion) => {
      const recibido = Buffer.from(String(peticion.headers['x-winay-token'] ?? ''));
      const esperado = Buffer.from(secreto);
      if (recibido.length !== esperado.length || !timingSafeEqual(recibido, esperado)) {
        throw new ErrorApi(401, 'no_autorizado', 'Falta el secreto de la automatización.');
      }
    });

    interno.patch<Id>('/scan/materiales/:id/estado', async (peticion) => {
      const id = exigirUuid(peticion.params.id, 'El material');
      const cuerpo = (peticion.body ?? {}) as { estado?: string; ejecucion_n8n?: string; paginas?: number[] };
      if (cuerpo.estado === 'analizando') {
        const [material] = await ctx.bd.query('select estado from winay_scan.materiales where id = $1', [id]);
        if (!material) throw noEncontrado('El material');
        // El servidor ya lo deja en 'analizando' al avisar a n8n; aquí solo se anota qué ejecución lo lleva.
        if (material.estado === 'analizando') {
          await ctx.bd.query('update winay_scan.materiales set ejecucion_n8n = $2 where id = $1', [id, cuerpo.ejecucion_n8n ?? null]);
        } else {
          await analisis.iniciarAnalisis(ctx, id, cuerpo.ejecucion_n8n ?? null);
        }
      } else if (cuerpo.estado === 'requiere_imagen_clara') {
        await analisis.marcarRequiereImagenClara(ctx, id, Array.isArray(cuerpo.paginas) ? cuerpo.paginas : []);
      } else {
        throw datosInvalidos('Estado no admitido desde la automatización.');
      }
      return { ok: true };
    });

    interno.get<{ Querystring: { tramo?: string } }>('/scan/ia/contratos', async (peticion) => {
      if (peticion.query.tramo !== 'analisis') throw noEncontrado('Ese tramo');
      return contratosDeAnalisis(ctx.catalogo.plantillas);
    });

    interno.get<Id>('/scan/materiales/:id/paginas', async (peticion) => ({
      paginas: await analisis.listarPaginas(ctx, exigirUuid(peticion.params.id, 'El material')),
    }));

    interno.get<Id>('/scan/archivos/:id/bloque-ia', async (peticion) => {
      const [archivo] = await ctx.bd.query('select clave_procesada from winay_scan.material_archivos where id = $1', [exigirUuid(peticion.params.id, 'La página')]);
      if (!archivo) throw noEncontrado('La página');
      return { bloque_ia: await bloqueParaIA(await ctx.almacen.leer(archivo.clave_procesada)) };
    });

    interno.put<{ Params: { id: string; archivo: string } }>('/scan/materiales/:id/paginas/:archivo/extraccion', async (peticion) => {
      const cuerpo = (peticion.body ?? {}) as { extraccion?: any; uso?: { input_tokens?: number; output_tokens?: number } | null; modelo?: string | null };
      if (!cuerpo.extraccion || typeof cuerpo.extraccion !== 'object') throw datosInvalidos('Falta la lectura de la página.');
      const uso: UsoIA = {
        modelo: cuerpo.modelo ?? 'desconocido',
        tokens_entrada: cuerpo.uso?.input_tokens ?? null,
        tokens_salida: cuerpo.uso?.output_tokens ?? null,
        motivo_parada: null,
      };
      const pagina = await analisis.guardarPaginaLeida(
        ctx, exigirUuid(peticion.params.id, 'El material'), exigirUuid(peticion.params.archivo, 'La página'), cuerpo.extraccion, uso,
      );
      return { estado: pagina.estado, legibilidad: pagina.legibilidad, bloques: pagina.bloques.length };
    });

    interno.get<Id>('/scan/materiales/:id/legibilidad', (peticion) =>
      analisis.evaluarLegibilidad(ctx, exigirUuid(peticion.params.id, 'El material')));

    interno.get('/scan/plantillas', async () => ({ plantillas: await analisis.catalogoParaIA(ctx) }));

    // Qué modelos ofrece OpenCode con la clave del servidor (para elegirlos sin tener que ver la clave).
    interno.get('/ia/modelos', async () => {
      const clave = ctx.config.opencode.clave;
      if (!clave) throw noEncontrado('La clave de OpenCode');
      const base = (ctx.config.opencode.url ?? 'https://opencode.ai/inference/go/v1/chat/completions').replace(/\/chat\/completions$/, '');
      const r = await fetch(`${base}/models`, { headers: { authorization: `Bearer ${clave}`, 'user-agent': 'winay-scan-ai/1.0' } });
      const datos = (await r.json().catch(() => null)) as { data?: unknown[] } | null;
      return { estado: r.status, en_uso: { vision: ctx.analizador?.nombre ?? null }, modelos: datos?.data ?? datos };
    });

    interno.put<Id>('/scan/materiales/:id/extraccion', async (peticion) => {
      const cuerpo = (peticion.body ?? {}) as { contenido?: any; propuesta?: any };
      if (!cuerpo.contenido || typeof cuerpo.contenido !== 'object') throw datosInvalidos('Falta el contenido estructurado.');
      await analisis.guardarContenidoYPropuesta(ctx, exigirUuid(peticion.params.id, 'El material'), cuerpo.contenido, cuerpo.propuesta ?? { propuestas: [] });
      return { ok: true };
    });

    // Si WF15 falla a mitad, el material no se queda atascado en 'analizando'.
    interno.post('/scan/incidencias', async (peticion) => {
      const cuerpo = (peticion.body ?? {}) as { ejecucion_n8n?: string; nodo?: string; mensaje?: string };
      const afectados = cuerpo.ejecucion_n8n
        ? await ctx.bd.query("select id from winay_scan.materiales where ejecucion_n8n = $1 and estado = 'analizando'", [String(cuerpo.ejecucion_n8n)])
        : [];
      for (const m of afectados) {
        await analisis.marcarError(ctx, m.id, 'El análisis no pudo terminar. Inténtalo de nuevo.', `n8n · ${cuerpo.nodo ?? '?'} · ${cuerpo.mensaje ?? ''}`.slice(0, 500));
      }
      return { materiales_marcados: afectados.length };
    });

    // Provisional: las notificaciones pertenecen al núcleo de Wiñay.
    interno.post('/notificaciones', async (peticion) => {
      const { para, tipo, clave, ...resto } = (peticion.body ?? {}) as { para?: string; tipo?: string; clave?: string; datos?: Record<string, unknown> };
      if (typeof tipo !== 'string' || !tipo) throw datosInvalidos('Falta el tipo de notificación.');
      // WF16 envía los datos dentro de "datos"; WF15 los envía sueltos.
      const { datos, ...sueltos } = resto;
      const creada = await guardarAviso(ctx, exigirUuid(para, 'El destinatario'), tipo.slice(0, 60), typeof clave === 'string' && clave ? clave.slice(0, 120) : null, { ...sueltos, ...(datos && typeof datos === 'object' ? datos : {}) });
      return { ok: true, creada };
    });

    // WF16: qué avisos hay que repartir ahora. El servidor decide a quién y qué; n8n, cuándo y por dónde.
    interno.get<{ Querystring: { que?: string; solicitud_id?: string } }>('/avisos/pendientes', async (peticion) => ({
      avisos: await avisosPendientes(ctx, String(peticion.query.que ?? ''), peticion.query),
    }));
  }, { prefix: '/internal' });
}
