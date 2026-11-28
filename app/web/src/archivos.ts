// Comprobaciones que se hacen en el navegador antes de subir nada, con los límites de la sesión.
import type { Sesion } from '../../compartido/api.ts';
import { tamano } from './textos.ts';

export type Limites = Sesion['limites'];

function extension(nombre: string): string {
  const punto = nombre.lastIndexOf('.');
  return punto < 0 ? '' : nombre.slice(punto + 1).toLowerCase();
}

/** `tipos` puede traer tipos MIME ("image/jpeg") o extensiones ("jpg", ".png"): se aceptan ambas formas. */
export function tipoAdmitido(archivo: File, tipos: string[]): boolean {
  const tipo = archivo.type.toLowerCase();
  const ext = extension(archivo.name);
  return tipos.some((admitido) => {
    const valor = admitido.toLowerCase().trim();
    if (valor.includes('/')) {
      if (valor === tipo) return true;
      // Algunos navegadores no informan el tipo: se deduce de la extensión.
      if (tipo !== '') return false;
      return (valor === 'image/jpeg' && (ext === 'jpg' || ext === 'jpeg')) || valor === `image/${ext}`;
    }
    const sinPunto = valor.replace(/^\./, '');
    return sinPunto === ext || (sinPunto === 'jpg' && ext === 'jpeg') || (sinPunto === 'jpeg' && ext === 'jpg');
  });
}

export function esPdf(archivo: File): boolean {
  return archivo.type === 'application/pdf' || extension(archivo.name) === 'pdf';
}

export function problemaDeCantidad(nuevas: number, actuales: number, limites: Limites): string | null {
  if (actuales + nuevas <= limites.max_paginas) return null;
  const libres = Math.max(0, limites.max_paginas - actuales);
  if (libres === 0) {
    return `Este material ya tiene el máximo de ${limites.max_paginas} páginas. Elimina alguna para añadir otra.`;
  }
  return `Un material admite hasta ${limites.max_paginas} páginas. Tienes ${actuales} y quieres añadir ${nuevas}: solo caben ${libres} más.`;
}

/** Lista de problemas legibles. Vacía si las imágenes se pueden subir. */
export function problemasDeImagenes(archivos: File[], actuales: number, limites: Limites): string[] {
  const problemas: string[] = [];
  const cantidad = problemaDeCantidad(archivos.length, actuales, limites);
  if (cantidad) problemas.push(cantidad);
  for (const archivo of archivos) {
    const problema = problemaDeImagen(archivo, limites);
    if (problema) problemas.push(problema);
  }
  return problemas;
}

export function problemaDeImagen(archivo: File, limites: Limites): string | null {
  const nombre = archivo.name || 'La foto';
  if (!tipoAdmitido(archivo, limites.tipos)) {
    return `"${nombre}" no es una imagen JPG o PNG.`;
  }
  if (archivo.size > limites.max_bytes_por_pagina) {
    return `"${nombre}" pesa ${tamano(archivo.size)} y el máximo por página es ${tamano(limites.max_bytes_por_pagina)}.`;
  }
  return null;
}
