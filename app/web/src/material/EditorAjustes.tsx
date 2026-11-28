// Editor de una página: girar en pasos de 90°, recortar arrastrando y activar la mejora.
// El recorte se guarda relativo a la imagen ya girada, con valores de 0 a 1.
import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import type { Ajustes, Archivo, Region } from '../../../compartido/api.ts';
import * as api from '../api.ts';
import type { ErrorVisible } from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { Icono } from '../componentes/Iconos.tsx';

const MINIMO = 0.06;
const PASO_TECLADO = 0.02;
const LADO_VISTA_PX = 1400;
const ESQUINAS = ['no', 'ne', 'so', 'se'] as const;

type Gesto =
  | { tipo: 'estirar'; fijoX: number; fijoY: number; nuevo: boolean; anterior: Region | null }
  | { tipo: 'mover'; dx: number; dy: number };

function limitar(valor: number, minimo = 0, maximo = 1): number {
  return Math.min(maximo, Math.max(minimo, valor));
}

/** Mantiene el mismo trozo de la foto al girarla 90° (1 = a la derecha, -1 = a la izquierda). */
function girarRecorte(r: Region, sentido: 1 | -1): Region {
  return sentido === 1
    ? { x: 1 - (r.y + r.alto), y: r.x, ancho: r.alto, alto: r.ancho }
    : { x: r.y, y: 1 - (r.x + r.ancho), ancho: r.alto, alto: r.ancho };
}

function conMinimo(r: Region): Region {
  const ancho = Math.max(r.ancho, MINIMO);
  const alto = Math.max(r.alto, MINIMO);
  return { x: limitar(r.x, 0, 1 - ancho), y: limitar(r.y, 0, 1 - alto), ancho, alto };
}

function redondear(r: Region): Region {
  const corto = (valor: number) => Math.round(valor * 10000) / 10000;
  const x = corto(limitar(r.x));
  const y = corto(limitar(r.y));
  return { x, y, ancho: corto(Math.min(r.ancho, 1 - x)), alto: corto(Math.min(r.alto, 1 - y)) };
}

function cubreTodo(r: Region): boolean {
  return r.x <= 0.005 && r.y <= 0.005 && r.ancho >= 0.99 && r.alto >= 0.99;
}

interface Props {
  archivo: Archivo;
  numero: number;
  onGuardado: (archivo: Archivo) => void;
  onCerrar: () => void;
}

export function EditorAjustes({ archivo, numero, onGuardado, onCerrar }: Props) {
  const idTitulo = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const capa = useRef<HTMLDivElement>(null);
  const gesto = useRef<Gesto | null>(null);

  const [rotacion, setRotacion] = useState<Ajustes['rotacion']>(archivo.ajustes.rotacion);
  const [recorte, setRecorte] = useState<Region | null>(archivo.ajustes.recorte);
  const [mejora, setMejora] = useState(archivo.ajustes.mejora);
  const [imagen, setImagen] = useState<HTMLImageElement | null>(null);
  const [errorImagen, setErrorImagen] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorVisible | null>(null);

  useEffect(() => {
    const ventana = dialogo.current;
    if (ventana && !ventana.open) ventana.showModal();
    return () => {
      if (ventana?.open) ventana.close();
    };
  }, []);

  useEffect(() => {
    let vigente = true;
    const foto = new Image();
    foto.onload = () => vigente && setImagen(foto);
    foto.onerror = () => vigente && setErrorImagen(true);
    foto.src = archivo.url_original;
    return () => {
      vigente = false;
    };
  }, [archivo.url_original]);

  const girada = rotacion === 90 || rotacion === 270;
  const anchoVista = imagen ? (girada ? imagen.naturalHeight : imagen.naturalWidth) : 1;
  const altoVista = imagen ? (girada ? imagen.naturalWidth : imagen.naturalHeight) : 1;

  useEffect(() => {
    const tela = lienzo.current;
    if (!tela || !imagen) return;
    const escala = Math.min(1, LADO_VISTA_PX / Math.max(anchoVista, altoVista));
    tela.width = Math.max(1, Math.round(anchoVista * escala));
    tela.height = Math.max(1, Math.round(altoVista * escala));
    const pincel = tela.getContext('2d');
    if (!pincel) return;
    const ancho = imagen.naturalWidth * escala;
    const alto = imagen.naturalHeight * escala;
    pincel.translate(tela.width / 2, tela.height / 2);
    pincel.rotate((rotacion * Math.PI) / 180);
    pincel.drawImage(imagen, -ancho / 2, -alto / 2, ancho, alto);
  }, [imagen, rotacion, anchoVista, altoVista]);

  function girar(sentido: 1 | -1) {
    setRotacion((actual) => ((actual + (sentido === 1 ? 90 : 270)) % 360) as Ajustes['rotacion']);
    setRecorte((actual) => actual && girarRecorte(actual, sentido));
  }

  // ---------------------------------------------------------------- recorte con ratón o dedo

  function posicion(evento: PointerEvent): { x: number; y: number } {
    const caja = capa.current?.getBoundingClientRect();
    if (!caja || caja.width === 0 || caja.height === 0) return { x: 0, y: 0 };
    return {
      x: limitar((evento.clientX - caja.left) / caja.width),
      y: limitar((evento.clientY - caja.top) / caja.height),
    };
  }

  function alBajar(evento: PointerEvent<HTMLDivElement>) {
    if (evento.pointerType === 'mouse' && evento.button !== 0) return;
    const punto = posicion(evento);
    const tocado = evento.target as HTMLElement;
    const esquina = tocado.dataset.esquina;

    if (recorte && esquina) {
      // Se arrastra una esquina: la opuesta queda fija.
      gesto.current = {
        tipo: 'estirar',
        fijoX: esquina.includes('o') ? recorte.x + recorte.ancho : recorte.x,
        fijoY: esquina.includes('n') ? recorte.y + recorte.alto : recorte.y,
        nuevo: false,
        anterior: recorte,
      };
    } else if (recorte && tocado.dataset.zona === 'recorte') {
      gesto.current = { tipo: 'mover', dx: punto.x - recorte.x, dy: punto.y - recorte.y };
    } else {
      gesto.current = { tipo: 'estirar', fijoX: punto.x, fijoY: punto.y, nuevo: true, anterior: recorte };
    }
    evento.currentTarget.setPointerCapture(evento.pointerId);
    evento.preventDefault();
  }

  function alMover(evento: PointerEvent<HTMLDivElement>) {
    const actual = gesto.current;
    if (!actual) return;
    const punto = posicion(evento);
    if (actual.tipo === 'mover') {
      setRecorte(
        (r) =>
          r && {
            ...r,
            x: limitar(punto.x - actual.dx, 0, 1 - r.ancho),
            y: limitar(punto.y - actual.dy, 0, 1 - r.alto),
          },
      );
      return;
    }
    setRecorte({
      x: Math.min(actual.fijoX, punto.x),
      y: Math.min(actual.fijoY, punto.y),
      ancho: Math.abs(punto.x - actual.fijoX),
      alto: Math.abs(punto.y - actual.fijoY),
    });
  }

  function alSoltar() {
    const actual = gesto.current;
    gesto.current = null;
    if (!actual || actual.tipo !== 'estirar') return;
    setRecorte((r) => {
      if (!r) return r;
      if (r.ancho >= MINIMO && r.alto >= MINIMO) return r;
      // Un toque sin arrastrar no borra el recorte que ya había.
      return actual.nuevo ? actual.anterior : conMinimo(r);
    });
  }

  // ---------------------------------------------------------------- recorte con teclado

  function alTeclear(evento: KeyboardEvent<HTMLDivElement>) {
    if (!recorte) return;
    const direcciones: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const direccion = direcciones[evento.key];
    if (!direccion) return;
    evento.preventDefault();
    const [dx, dy] = direccion;
    if (evento.shiftKey) {
      setRecorte({
        ...recorte,
        ancho: limitar(recorte.ancho + dx * PASO_TECLADO, MINIMO, 1 - recorte.x),
        alto: limitar(recorte.alto + dy * PASO_TECLADO, MINIMO, 1 - recorte.y),
      });
    } else {
      setRecorte({
        ...recorte,
        x: limitar(recorte.x + dx * PASO_TECLADO, 0, 1 - recorte.ancho),
        y: limitar(recorte.y + dy * PASO_TECLADO, 0, 1 - recorte.alto),
      });
    }
  }

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      const ajustes: Ajustes = {
        rotacion,
        recorte: recorte && !cubreTodo(recorte) ? redondear(conMinimo(recorte)) : null,
        mejora,
      };
      onGuardado(await api.guardarAjustes(archivo.id, ajustes));
    } catch (fallo) {
      setError(api.errorVisible(fallo));
      setGuardando(false);
    }
  }

  const porcentaje = (valor: number) => `${valor * 100}%`;

  return (
    <dialog
      ref={dialogo}
      className="editor"
      aria-labelledby={idTitulo}
      onCancel={(evento) => {
        evento.preventDefault();
        if (!guardando) onCerrar();
      }}
    >
      <header className="editor-cabecera">
        <h2 id={idTitulo}>Ajustar la página {numero}</h2>
        <button type="button" className="boton" disabled={guardando} onClick={onCerrar}>
          Cerrar
        </button>
      </header>

      <div className="editor-cuerpo">
        <p className="ayuda">
          Arrastra sobre la foto para marcar la parte que quieres conservar. Puedes mover el recuadro o estirarlo
          desde las esquinas.
        </p>

        <div className="editor-lienzo">
          {!imagen && !errorImagen && (
            <p className="cargando" role="status">
              Cargando la foto…
            </p>
          )}
          {errorImagen && (
            <Aviso>
              <p>No se pudo cargar la foto de esta página. Cierra y vuelve a intentarlo.</p>
            </Aviso>
          )}
          <div
            className="editor-marco"
            hidden={!imagen}
            style={{ '--prop': anchoVista / altoVista, aspectRatio: `${anchoVista} / ${altoVista}` } as CSSProperties}
          >
            <canvas ref={lienzo} role="img" aria-label={`Foto de la página ${numero}`} />
            <div
              ref={capa}
              className="recorte-capa"
              onPointerDown={alBajar}
              onPointerMove={alMover}
              onPointerUp={alSoltar}
              onPointerCancel={alSoltar}
            >
              {recorte && (
                <div
                  className="recorte-zona"
                  data-zona="recorte"
                  tabIndex={0}
                  role="group"
                  aria-label="Recuadro de recorte. Flechas para moverlo; Mayúsculas y flechas para cambiar su tamaño."
                  onKeyDown={alTeclear}
                  style={{
                    left: porcentaje(recorte.x),
                    top: porcentaje(recorte.y),
                    width: porcentaje(recorte.ancho),
                    height: porcentaje(recorte.alto),
                  }}
                >
                  {ESQUINAS.map((esquina) => (
                    <span key={esquina} className={`recorte-esquina recorte-${esquina}`} data-esquina={esquina} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="editor-herramientas">
          <button type="button" className="boton" disabled={!imagen || guardando} onClick={() => girar(-1)}>
            <Icono nombre="girar_izquierda" />
            Girar a la izquierda
          </button>
          <button type="button" className="boton" disabled={!imagen || guardando} onClick={() => girar(1)}>
            <Icono nombre="girar_derecha" />
            Girar a la derecha
          </button>
          {recorte ? (
            <button type="button" className="boton" disabled={guardando} onClick={() => setRecorte(null)}>
              <Icono nombre="deshacer" />
              Quitar recorte
            </button>
          ) : (
            <button
              type="button"
              className="boton"
              disabled={!imagen || guardando}
              onClick={() => setRecorte({ x: 0.1, y: 0.1, ancho: 0.8, alto: 0.8 })}
            >
              <Icono nombre="recortar" />
              Recortar
            </button>
          )}
        </div>

        <label className="casilla">
          <input
            type="checkbox"
            checked={mejora}
            disabled={guardando}
            onChange={(evento) => setMejora(evento.target.checked)}
          />
          <span>
            <span className="casilla-titulo">Mejorar la letra</span>
            <span className="casilla-detalle">
              Sube el contraste y la nitidez para que se lea mejor. Verás el resultado al guardar.
            </span>
          </span>
        </label>

        {error && (
          <Aviso titulo="No se guardaron los ajustes" detalles={error.detalles} traer>
            <p>{error.mensaje}</p>
          </Aviso>
        )}
      </div>

      <footer className="editor-pie">
        <button type="button" className="boton" disabled={guardando} onClick={onCerrar}>
          Cancelar
        </button>
        <button type="button" className="boton boton-principal" disabled={!imagen || guardando} onClick={() => void guardar()}>
          {guardando ? 'Guardando…' : 'Guardar ajustes'}
        </button>
      </footer>
    </dialog>
  );
}
