import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import * as api from '../api.ts';
import type { ErrorVisible } from '../api.ts';
import { esPdf, problemaDeCantidad, problemasDeImagenes } from '../archivos.ts';
import type { Limites } from '../archivos.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import type { PdfAbierto } from '../pdf.ts';
import { tamano } from '../textos.ts';

interface Props {
  materialId: string;
  paginas: number;
  limites: Limites;
  bloqueado: boolean;
  /** Se llama cuando cambió la lista de páginas en el servidor. */
  onCambio: () => Promise<void>;
}

interface Tarea {
  texto: string;
  hechas: number;
  total: number;
}

function resumenParcial(subidas: number, total: number): string {
  if (total <= 1) return '';
  if (subidas === 0) return 'No se añadió ninguna página. ';
  return `Se añadieron ${subidas} de ${total} páginas. `;
}

export function AnadirPaginas({ materialId, paginas, limites, bloqueado, onCambio }: Props) {
  const camara = useRef<HTMLInputElement>(null);
  const imagenes = useRef<HTMLInputElement>(null);
  const pdf = useRef<HTMLInputElement>(null);
  const [tarea, setTarea] = useState<Tarea | null>(null);
  const [problemas, setProblemas] = useState<string[] | null>(null);
  const [error, setError] = useState<ErrorVisible | null>(null);

  const ocupado = tarea !== null;
  const lleno = paginas >= limites.max_paginas;
  const inactivo = bloqueado || ocupado || lleno;

  async function subirImagenes(lista: File[], origen: 'camara' | 'imagen') {
    if (lista.length === 0) return;
    setError(null);
    const encontrados = problemasDeImagenes(lista, paginas, limites);
    if (encontrados.length > 0) {
      setProblemas(encontrados);
      return;
    }
    setProblemas(null);

    let subidas = 0;
    try {
      for (const archivo of lista) {
        setTarea({
          texto: lista.length === 1 ? 'Subiendo la página…' : `Subiendo la página ${subidas + 1} de ${lista.length}…`,
          hechas: subidas,
          total: lista.length,
        });
        // Una petición por página: el progreso es real y un fallo no pierde las anteriores.
        await api.subirPaginas(materialId, origen, [{ contenido: archivo, nombre: archivo.name || 'foto.jpg' }]);
        subidas += 1;
      }
    } catch (fallo) {
      const visible = api.errorVisible(fallo);
      setError({ mensaje: resumenParcial(subidas, lista.length) + visible.mensaje, detalles: visible.detalles });
    } finally {
      setTarea(null);
      await onCambio();
    }
  }

  async function subirPdf(archivo: File) {
    setError(null);
    if (!esPdf(archivo)) {
      setProblemas([`"${archivo.name}" no es un PDF.`]);
      return;
    }
    setProblemas(null);
    setTarea({ texto: 'Abriendo el PDF…', hechas: 0, total: 0 });

    let abierto: PdfAbierto | null = null;
    let subidas = 0;
    let total = 0;
    try {
      const { abrirPdf } = await import('../pdf.ts');
      abierto = await abrirPdf(archivo);
      total = abierto.paginas;
      const problema = problemaDeCantidad(total, paginas, limites);
      if (problema) {
        setProblemas([`El PDF tiene ${total} páginas. ${problema}`]);
        return;
      }
      for (let numero = 1; numero <= total; numero += 1) {
        setTarea({ texto: `Convirtiendo y subiendo la página ${numero} de ${total} del PDF…`, hechas: numero - 1, total });
        const imagen = await abierto.convertir(numero, limites.max_bytes_por_pagina);
        await api.subirPaginas(materialId, 'pdf', [{ contenido: imagen, nombre: `pagina-${numero}.jpg` }]);
        subidas += 1;
      }
    } catch (fallo) {
      const visible = api.errorVisible(fallo);
      setError({ mensaje: resumenParcial(subidas, total) + visible.mensaje, detalles: visible.detalles });
    } finally {
      await abierto?.cerrar().catch(() => undefined);
      setTarea(null);
      if (subidas > 0) await onCambio();
    }
  }

  function alElegir(evento: ChangeEvent<HTMLInputElement>, destino: 'camara' | 'imagen' | 'pdf') {
    const lista = Array.from(evento.target.files ?? []);
    // Se vacía el campo para poder elegir otra vez el mismo archivo.
    evento.target.value = '';
    if (lista.length === 0) return;
    if (destino === 'pdf') void subirPdf(lista[0]);
    else void subirImagenes(lista, destino);
  }

  return (
    <div className="anadir">
      <div className="anadir-opciones">
        <button type="button" className="opcion-subida" disabled={inactivo} onClick={() => camara.current?.click()}>
          <Icono nombre="camara" tamano={26} />
          <span className="opcion-titulo">Tomar foto</span>
          <span className="opcion-detalle">Con la cámara del teléfono</span>
        </button>
        <button type="button" className="opcion-subida" disabled={inactivo} onClick={() => imagenes.current?.click()}>
          <Icono nombre="imagen" tamano={26} />
          <span className="opcion-titulo">Subir imágenes</span>
          <span className="opcion-detalle">JPG o PNG, varias a la vez</span>
        </button>
        <button type="button" className="opcion-subida" disabled={inactivo} onClick={() => pdf.current?.click()}>
          <Icono nombre="documento" tamano={26} />
          <span className="opcion-titulo">Subir un PDF</span>
          <span className="opcion-detalle">Cada hoja será una página</span>
        </button>
      </div>

      {/* Campos de archivo reales: los botones de arriba los abren. */}
      <input
        ref={camara}
        className="oculto"
        type="file"
        accept="image/*"
        capture="environment"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(evento) => alElegir(evento, 'camara')}
      />
      <input
        ref={imagenes}
        className="oculto"
        type="file"
        accept="image/jpeg,image/png"
        multiple
        tabIndex={-1}
        aria-hidden="true"
        onChange={(evento) => alElegir(evento, 'imagen')}
      />
      <input
        ref={pdf}
        className="oculto"
        type="file"
        accept="application/pdf,.pdf"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(evento) => alElegir(evento, 'pdf')}
      />

      <p className="ayuda">
        {lleno
          ? `Este material ya tiene el máximo de ${limites.max_paginas} páginas.`
          : `Hasta ${limites.max_paginas} páginas por material y ${tamano(limites.max_bytes_por_pagina)} por página.`}
      </p>

      {tarea && (
        <div className="progreso" role="status">
          <p>{tarea.texto}</p>
          {tarea.total > 1 && <progress max={tarea.total} value={tarea.hechas} aria-label="Páginas subidas" />}
        </div>
      )}

      {problemas && (
        <Aviso tono="atencion" titulo="No se subió nada todavía" detalles={problemas} traer>
          <p>Corrige esto y vuelve a elegir los archivos.</p>
        </Aviso>
      )}

      {error && (
        <Aviso titulo="No se pudieron subir las páginas" detalles={error.detalles} traer>
          <p>{error.mensaje}</p>
        </Aviso>
      )}
    </div>
  );
}
