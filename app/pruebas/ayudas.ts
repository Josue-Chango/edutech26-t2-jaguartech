import type { FastifyInstance } from 'fastify';
import sharp from 'sharp';
import { crearApp } from '../servidor/app.ts';
import { leerConfig, type Config } from '../servidor/config.ts';
import { crearContexto, type Contexto } from '../servidor/contexto.ts';
import type { Analizador } from '../servidor/ia/tipos.ts';
import type { Generador } from '../servidor/juegos/tipos.ts';

// Cada prueba levanta un servidor completo en memoria: PostgreSQL embebido, archivos en memoria
// y la IA en modo de demostración (o la que la prueba indique).

export interface Entorno {
  app: FastifyInstance;
  ctx: Contexto;
  config: Config;
  cerrar(): Promise<void>;
}

export async function levantar(opciones: { analizador?: Analizador | null; generador?: Generador | null; env?: Record<string, string>; conCuentas?: boolean } = {}): Promise<Entorno> {
  const config = leerConfig(['--ia=simulada', ...(opciones.conCuentas ? [] : ['--sin-cuentas'])], { ...opciones.env });
  config.dirDatos = null;
  const ctx = await crearContexto(config, {
    ...(opciones.analizador !== undefined ? { analizador: opciones.analizador } : {}),
    ...(opciones.generador !== undefined ? { generador: opciones.generador } : {}),
  });
  const app = await crearApp(ctx);
  return {
    app,
    ctx,
    config,
    async cerrar() {
      await Promise.all(ctx.tareas);
      await app.close();
      await ctx.bd.cerrar();
    },
  };
}

/** Una "página de cuaderno" sintética: fondo claro con renglones y texto. */
export async function paginaDePrueba(opciones: { ancho?: number; alto?: number; texto?: string; fondo?: string; formato?: 'jpeg' | 'png'; lineas?: number; renglones?: boolean } = {}): Promise<Buffer> {
  const { ancho = 1200, alto = 1600, texto = 'Fracciones equivalentes', fondo = '#fbfaf5', formato = 'jpeg', lineas: cuantas = 10, renglones: conRenglones = true } = opciones;
  const renglones = !conRenglones ? '' : Array.from({ length: 18 }, (_, i) => `<line x1="60" x2="${ancho - 60}" y1="${200 + i * 70}" y2="${200 + i * 70}" stroke="#9db4d6" stroke-width="2"/>`).join('');
  const lineas = Array.from({ length: cuantas }, (_, i) => `<text x="80" y="${190 + i * 140}" font-family="Arial" font-size="54" fill="#1d2b53">${texto} ${i + 1}/2 = ${2 * (i + 1)}/4</text>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}"><rect width="100%" height="100%" fill="${fondo}"/>${renglones}${lineas}</svg>`;
  const imagen = sharp(Buffer.from(svg));
  return formato === 'png' ? imagen.png().toBuffer() : imagen.jpeg({ quality: 90 }).toBuffer();
}

export const paginaNegra = () => sharp({ create: { width: 1200, height: 1600, channels: 3, background: '#050505' } }).jpeg().toBuffer();

export async function json(app: FastifyInstance, metodo: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, cuerpo?: unknown, cabeceras: Record<string, string> = {}) {
  const r = await app.inject({ method: metodo, url, ...(cuerpo !== undefined ? { payload: cuerpo as object } : {}), headers: cabeceras });
  return { estado: r.statusCode, cuerpo: r.body ? (r.headers['content-type']?.toString().includes('json') ? r.json() : r.rawPayload) : null };
}

/** Envía un formulario con archivos, como hace el navegador. */
export async function subir(app: FastifyInstance, metodo: 'POST' | 'PUT', url: string, archivos: Buffer[], campos: Record<string, string> = {}, tipo = 'image/jpeg') {
  const formulario = new FormData();
  for (const [k, v] of Object.entries(campos)) formulario.append(k, v);
  archivos.forEach((a, i) => formulario.append('archivo', new Blob([new Uint8Array(a)], { type: tipo }), `pagina-${i + 1}.jpg`));
  const codificado = new Response(formulario);
  const r = await app.inject({
    method: metodo,
    url,
    payload: Buffer.from(await codificado.arrayBuffer()),
    headers: { 'content-type': codificado.headers.get('content-type')! },
  });
  return { estado: r.statusCode, cuerpo: r.json() };
}

/** Crea un material con las páginas dadas y devuelve su id. */
export async function materialConPaginas(app: FastifyInstance, paginas: Buffer[], datos: Record<string, unknown> = { titulo: 'Cuaderno de fracciones' }): Promise<string> {
  const creado = await json(app, 'POST', '/api/scan/materiales', datos);
  const id = creado.cuerpo.id as string;
  if (paginas.length) await subir(app, 'POST', `/api/scan/materiales/${id}/archivos`, paginas, { origen: 'imagen' });
  return id;
}

/** Lanza el análisis y espera a que termine. Devuelve el material resultante. */
export async function analizar(entorno: Entorno, materialId: string) {
  const r = await json(entorno.app, 'POST', `/api/scan/materiales/${materialId}/analizar`);
  await Promise.all(entorno.ctx.tareas);
  const material = await json(entorno.app, 'GET', `/api/scan/materiales/${materialId}`);
  return { respuesta: r, material: material.cuerpo };
}
