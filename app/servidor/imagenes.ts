import { createHash } from 'node:crypto';
import sharp from 'sharp';
import type { Ajustes, AvisoCalidad, Region } from '../compartido/api.ts';
import { ErrorApi, datosInvalidos } from './errores.ts';

// Todo lo que entra se decodifica y se vuelve a codificar aquí: así se comprueba que de verdad es
// una imagen, se descartan los metadatos (incluida la ubicación del teléfono) y se limita el tamaño.

const MAX_PIXELES = 40_000_000;
const LADO_ORIGINAL = 3000;
const LADO_PROCESADA = 2000;
const LADO_PARA_IA = 1568;

// Umbrales de los avisos de calidad. Son avisos, no bloqueos: hay que calibrarlos con fotos reales.
const BRILLO_MINIMO = 60;      // media de gris de 0 a 255
const LADO_MINIMO = 700;       // píxeles del lado corto
const NITIDEZ_MINIMA = 15;     // respuesta más fuerte de un filtro de bordes, de 0 a 128
const CONTRASTE_MINIMO = 6;    // por debajo, la página está en blanco y no hay nada que medir

export const huella = (datos: Buffer) => createHash('sha256').update(datos).digest('hex');

export interface ImagenLista {
  imagen: Buffer;
  ancho: number;
  alto: number;
}

/** Comprueba que el archivo es JPG o PNG de verdad y lo deja orientado, sin metadatos y en JPEG. */
export async function prepararOriginal(subido: Buffer): Promise<ImagenLista & { avisos: AvisoCalidad[] }> {
  let formato: string | undefined;
  try {
    formato = (await sharp(subido, { limitInputPixels: MAX_PIXELES }).metadata()).format;
  } catch {
    throw new ErrorApi(415, 'archivo_no_admitido', 'El archivo no es una imagen que se pueda abrir. Sube fotos en JPG o PNG.');
  }
  if (formato !== 'jpeg' && formato !== 'png') {
    throw new ErrorApi(415, 'archivo_no_admitido', 'Solo se admiten imágenes JPG o PNG.');
  }
  const { data, info } = await sharp(subido, { limitInputPixels: MAX_PIXELES })
    .rotate() // aplica la orientación que guardó la cámara
    .flatten({ background: '#ffffff' })
    .resize({ width: LADO_ORIGINAL, height: LADO_ORIGINAL, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toBuffer({ resolveWithObject: true });
  return { imagen: data, ancho: info.width, alto: info.height, avisos: await avisosDeCalidad(data) };
}

export async function avisosDeCalidad(imagen: Buffer): Promise<AvisoCalidad[]> {
  const avisos: AvisoCalidad[] = [];
  const meta = await sharp(imagen).metadata();
  if (Math.min(meta.width ?? 0, meta.height ?? 0) < LADO_MINIMO) avisos.push('baja_resolucion');

  const gris = await enGris(imagen).raw().toBuffer();
  const brillo = media(gris);
  if (brillo < BRILLO_MINIMO) avisos.push('oscura');
  // Una página casi negra o en blanco no tiene bordes que medir.
  else if (desviacion(gris, brillo) >= CONTRASTE_MINIMO && (await nitidez(imagen)) < NITIDEZ_MINIMA) avisos.push('borrosa');
  return avisos;
}

// Las medidas se hacen sobre los píxeles ya transformados: sharp.stats() describe la imagen de entrada, no el resultado.
const enGris = (imagen: Buffer) => sharp(imagen).greyscale().resize({ width: 800, height: 800, fit: 'inside', withoutEnlargement: true });

function media(pixeles: Buffer): number {
  let suma = 0;
  for (const p of pixeles) suma += p;
  return pixeles.length ? suma / pixeles.length : 0;
}

function desviacion(pixeles: Buffer, m: number): number {
  let suma = 0;
  for (const p of pixeles) suma += (p - m) ** 2;
  return pixeles.length ? Math.sqrt(suma / pixeles.length) : 0;
}

/** Cuánto borde fino tiene la imagen. Una foto movida o desenfocada da valores bajos. */
export async function nitidez(imagen: Buffer): Promise<number> {
  const bordes = await enGris(imagen)
    .convolve({ width: 3, height: 3, kernel: [0, -1, 0, -1, 4, -1, 0, -1, 0], scale: 1, offset: 128 })
    .raw()
    .toBuffer();
  // Se mira la respuesta más fuerte (percentil 99,5), no la media: así una página con poco texto
  // pero bien enfocada no se confunde con una borrosa.
  const cuenta = new Uint32Array(129);
  for (const p of bordes) cuenta[Math.abs(p - 128)]!++;
  let restantes = Math.ceil(bordes.length * 0.005);
  for (let fuerza = 128; fuerza >= 0; fuerza--) {
    restantes -= cuenta[fuerza]!;
    if (restantes <= 0) return fuerza;
  }
  return 0;
}

const ROTACIONES = [0, 90, 180, 270];

export function validarAjustes(valor: unknown): Ajustes {
  const a = valor as Partial<Ajustes> | null;
  if (!a || typeof a !== 'object') throw datosInvalidos('Faltan los ajustes de la página.');
  if (!ROTACIONES.includes(a.rotacion as number)) throw datosInvalidos('La rotación debe ser 0, 90, 180 o 270.');
  if (typeof a.mejora !== 'boolean') throw datosInvalidos('Indica si se aplica la mejora.');
  let recorte: Region | null = null;
  if (a.recorte != null) {
    const r = a.recorte as Region;
    const numeros = [r.x, r.y, r.ancho, r.alto];
    if (numeros.some((n) => typeof n !== 'number' || !Number.isFinite(n))) throw datosInvalidos('El recorte no es válido.');
    const x = Math.min(Math.max(r.x, 0), 1);
    const y = Math.min(Math.max(r.y, 0), 1);
    const ancho = Math.min(r.ancho, 1 - x);
    const alto = Math.min(r.alto, 1 - y);
    if (ancho < 0.05 || alto < 0.05) throw datosInvalidos('El recorte es demasiado pequeño.');
    // Un recorte que abarca toda la imagen equivale a no recortar.
    if (!(x === 0 && y === 0 && ancho === 1 && alto === 1)) recorte = { x, y, ancho, alto };
  }
  return { rotacion: a.rotacion as Ajustes['rotacion'], recorte, mejora: a.mejora };
}

/** Aplica rotación, recorte y mejora, en ese orden, y devuelve la imagen que se analizará. */
export async function aplicarAjustes(original: Buffer, ajustes: Ajustes): Promise<ImagenLista> {
  let actual = original;
  if (ajustes.rotacion !== 0) actual = await sharp(actual).rotate(ajustes.rotacion).toBuffer();
  if (ajustes.recorte) {
    const meta = await sharp(actual).metadata();
    const anchoTotal = meta.width!;
    const altoTotal = meta.height!;
    const left = Math.min(Math.round(ajustes.recorte.x * anchoTotal), anchoTotal - 1);
    const top = Math.min(Math.round(ajustes.recorte.y * altoTotal), altoTotal - 1);
    const width = Math.max(1, Math.min(Math.round(ajustes.recorte.ancho * anchoTotal), anchoTotal - left));
    const height = Math.max(1, Math.min(Math.round(ajustes.recorte.alto * altoTotal), altoTotal - top));
    actual = await sharp(actual).extract({ left, top, width, height }).toBuffer();
  }
  let salida = sharp(actual);
  if (ajustes.mejora) salida = salida.normalise().sharpen({ sigma: 1 });
  const { data, info } = await salida
    .resize({ width: LADO_PROCESADA, height: LADO_PROCESADA, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer({ resolveWithObject: true });
  return { imagen: data, ancho: info.width, alto: info.height };
}

/** Versión reducida para mostrar en listas. */
export async function reducir(imagen: Buffer, ancho: number): Promise<Buffer> {
  return sharp(imagen).resize({ width: ancho, withoutEnlargement: true }).jpeg({ quality: 78 }).toBuffer();
}

/** Bloque de imagen tal como lo espera la API de Claude. */
export async function bloqueParaIA(procesada: Buffer) {
  const datos = await sharp(procesada)
    .resize({ width: LADO_PARA_IA, height: LADO_PARA_IA, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer();
  return { type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: datos.toString('base64') } };
}
