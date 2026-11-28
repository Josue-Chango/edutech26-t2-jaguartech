// Convierte un PDF en imágenes JPEG dentro del navegador: el servidor solo recibe imágenes.
// Este módulo se carga bajo demanda (import dinámico) para no engordar la carga inicial.
import * as pdfjs from 'pdfjs-dist';
import urlTrabajador from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import urlJbig2 from 'pdfjs-dist/wasm/jbig2.wasm?url';
import urlOpenjpeg from 'pdfjs-dist/wasm/openjpeg.wasm?url';
import { Problema } from './api.ts';

pdfjs.GlobalWorkerOptions.workerSrc = urlTrabajador;

const LADO_LARGO_PX = 2000;
const CALIDADES = [0.85, 0.7, 0.55, 0.4];

// Decodificadores que usan los PDF escaneados (JBIG2 y JPEG 2000). pdf.js los pide por nombre;
// aquí se entregan desde los archivos que empaqueta Vite, sin recursos externos.
const DECODIFICADORES: Record<string, string> = {
  'jbig2.wasm': urlJbig2,
  'openjpeg.wasm': urlOpenjpeg,
};

class DatosBinarios {
  async fetch({ kind, filename }: { kind: string; filename: string }): Promise<Uint8Array> {
    const url = kind === 'wasmUrl' ? DECODIFICADORES[filename] : undefined;
    if (!url) throw new Error(`Recurso de PDF no incluido: ${filename}`);
    const respuesta = await fetch(url);
    if (!respuesta.ok) throw new Error(`No se pudo cargar ${filename}`);
    return new Uint8Array(await respuesta.arrayBuffer());
  }
}

export interface PdfAbierto {
  paginas: number;
  /** Devuelve la página (desde 1) como JPEG con el lado largo de unos 2000 px. */
  convertir(numero: number, maxBytes: number): Promise<Blob>;
  cerrar(): Promise<void>;
}

function aJpeg(lienzo: HTMLCanvasElement, calidad: number): Promise<Blob | null> {
  return new Promise((resolver) => lienzo.toBlob(resolver, 'image/jpeg', calidad));
}

export async function abrirPdf(archivo: File): Promise<PdfAbierto> {
  let documento: pdfjs.PDFDocumentProxy;
  try {
    documento = await pdfjs.getDocument({
      data: new Uint8Array(await archivo.arrayBuffer()),
      useWorkerFetch: false,
      BinaryDataFactory: DatosBinarios,
    }).promise;
  } catch {
    throw new Problema(
      'No se pudo abrir el PDF. Si tiene contraseña o está dañado, sube fotos de las páginas en su lugar.',
    );
  }

  return {
    paginas: documento.numPages,

    async convertir(numero, maxBytes) {
      const pagina = await documento.getPage(numero);
      const base = pagina.getViewport({ scale: 1 });
      const escala = LADO_LARGO_PX / Math.max(base.width, base.height);
      const vista = pagina.getViewport({ scale: escala });

      const lienzo = document.createElement('canvas');
      lienzo.width = Math.round(vista.width);
      lienzo.height = Math.round(vista.height);
      try {
        await pagina.render({ canvas: lienzo, viewport: vista }).promise;
        for (const calidad of CALIDADES) {
          const imagen = await aJpeg(lienzo, calidad);
          if (imagen && imagen.size <= maxBytes) return imagen;
        }
      } catch {
        throw new Problema(`No se pudo convertir la página ${numero} del PDF.`);
      } finally {
        pagina.cleanup();
        // Libera la memoria del lienzo: importa en teléfonos con PDF largos.
        lienzo.width = 0;
        lienzo.height = 0;
      }
      throw new Problema(`La página ${numero} del PDF pesa demasiado incluso comprimida.`);
    },

    async cerrar() {
      await documento.loadingTask.destroy();
    },
  };
}
