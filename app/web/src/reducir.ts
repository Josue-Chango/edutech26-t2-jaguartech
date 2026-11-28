// Reduce una foto en el navegador antes de subirla. Las fotos de celular pesan varios megas y el servidor
// (sobre todo cuando corre como funciones en la nube) admite pocos megas por petición.

async function aLienzo(imagen: ImageBitmap, lado: number, calidad: number): Promise<Blob | null> {
  const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(imagen.width * escala));
  lienzo.height = Math.max(1, Math.round(imagen.height * escala));
  const pincel = lienzo.getContext('2d');
  if (!pincel) return null;
  pincel.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  return new Promise((listo) => lienzo.toBlob(listo, 'image/jpeg', calidad));
}

/**
 * Devuelve la misma imagen si ya pesa menos que `maxBytes`; si no, una copia JPEG más pequeña.
 * Si el navegador no puede leerla, la devuelve tal cual y que decida el servidor.
 */
export async function reducirImagen<T extends Blob>(original: T, maxBytes: number): Promise<Blob> {
  if (original.size <= maxBytes || !/^image\/(jpeg|png)$/.test(original.type)) return original;
  let imagen: ImageBitmap;
  try {
    imagen = await createImageBitmap(original, { imageOrientation: 'from-image' });
  } catch {
    return original;
  }
  try {
    for (const [lado, calidad] of [[2400, 0.86], [2000, 0.8], [1600, 0.72], [1200, 0.65]] as const) {
      const copia = await aLienzo(imagen, lado, calidad);
      if (copia && copia.size <= maxBytes) return copia;
    }
    return (await aLienzo(imagen, 1000, 0.6)) ?? original;
  } finally {
    imagen.close();
  }
}

/** El nombre con extensión .jpg cuando la imagen se convirtió. */
export const nombreTrasReducir = (nombre: string, antes: Blob, despues: Blob): string =>
  antes === despues || despues.type !== 'image/jpeg' ? nombre : nombre.replace(/\.[a-z0-9]+$/i, '') + '.jpg';
