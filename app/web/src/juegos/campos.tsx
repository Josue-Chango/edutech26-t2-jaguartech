// Campos del editor de juegos. Todos trabajan con el valor ya tipado del contrato: el docente
// nunca ve claves ni identificadores.
import { useEffect, useId, useState } from 'react';
import type { ReactNode } from 'react';
import type { Contenido } from '../../../compartido/juego.ts';
import * as api from '../api.ts';
import { Icono } from '../componentes/Iconos.tsx';

interface PropsTexto {
  etiqueta: string;
  valor: string;
  onCambio: (valor: string) => void;
  max?: number;
  /** Más de una línea: se muestra como área de texto. */
  lineas?: number;
  ayuda?: string;
  disabled?: boolean;
  /** Para fórmulas y expresiones: letra de ancho fijo y sin corrector. */
  formula?: boolean;
  /** false donde el corrector marcaría sin razón: unidades ("cm"), nombres propios. */
  corrector?: boolean;
}

export function CampoTexto({ etiqueta, valor, onCambio, max, lineas, ayuda, disabled, formula, corrector = true }: PropsTexto) {
  const id = useId();
  // Lo que escribe el docente se revisa con el corrector del navegador, en español.
  const revisar = corrector && !formula;
  const comunes = {
    id,
    value: valor,
    maxLength: max,
    disabled,
    className: formula ? 'campo-formula' : undefined,
    spellCheck: revisar,
    lang: revisar ? 'es' : undefined,
    autoCapitalize: formula ? 'off' : undefined,
    'aria-describedby': ayuda ? `${id}-ayuda` : undefined,
  };
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      {lineas && lineas > 1 ? (
        <textarea {...comunes} rows={lineas} onChange={(evento) => onCambio(evento.target.value)} />
      ) : (
        <input {...comunes} type="text" autoComplete="off" onChange={(evento) => onCambio(evento.target.value)} />
      )}
      {ayuda && (
        <p id={`${id}-ayuda`} className="ayuda">
          {ayuda}
        </p>
      )}
    </div>
  );
}

/** Para campos opcionales del contrato: el texto vacío significa "sin valor". */
export function oVacio(texto: string): string | undefined {
  return texto.trim() === '' ? undefined : texto;
}

function aNumero(texto: string, entero: boolean): number | undefined {
  if (texto.trim() === '') return undefined;
  const numero = Number(texto.replace(',', '.'));
  if (!Number.isFinite(numero) || (entero && !Number.isInteger(numero))) return undefined;
  return numero;
}

interface PropsNumero {
  etiqueta: string;
  valor: number | undefined;
  /** Solo recibe undefined si el campo es opcional y se deja vacío. */
  onCambio: (valor: number | undefined) => void;
  min?: number;
  max?: number;
  paso?: number;
  entero?: boolean;
  opcional?: boolean;
  ayuda?: string;
  disabled?: boolean;
}

export function CampoNumero({ etiqueta, valor, onCambio, min, max, paso, entero = false, opcional = false, ayuda, disabled }: PropsNumero) {
  const id = useId();
  const [texto, setTexto] = useState(valor === undefined ? '' : String(valor));

  // Si el valor cambia desde fuera (descartar cambios, guardar), el cuadro lo refleja.
  useEffect(() => {
    setTexto((previo) => (aNumero(previo, entero) === valor ? previo : valor === undefined ? '' : String(valor)));
  }, [valor, entero]);

  function cambiar(nuevo: string) {
    setTexto(nuevo);
    const numero = aNumero(nuevo, entero);
    if (numero !== undefined) onCambio(numero);
    else if (opcional && nuevo.trim() === '') onCambio(undefined);
  }

  return (
    <div className="campo campo-numero">
      <label htmlFor={id}>{etiqueta}</label>
      <input
        id={id}
        type="number"
        inputMode={entero ? 'numeric' : 'decimal'}
        value={texto}
        min={min}
        max={max}
        step={paso ?? (entero ? 1 : 'any')}
        disabled={disabled}
        aria-describedby={ayuda ? `${id}-ayuda` : undefined}
        onChange={(evento) => cambiar(evento.target.value)}
        // Un campo obligatorio que se deja vacío vuelve a mostrar el valor que sigue vigente.
        onBlur={() => setTexto(valor === undefined ? '' : String(valor))}
      />
      {ayuda && (
        <p id={`${id}-ayuda`} className="ayuda">
          {ayuda}
        </p>
      )}
    </div>
  );
}

interface PropsSelector<V extends string | number> {
  etiqueta: string;
  valor: V;
  opciones: readonly (readonly [V, string])[];
  onCambio: (valor: V) => void;
  disabled?: boolean;
}

export function Selector<V extends string | number>({ etiqueta, valor, opciones, onCambio, disabled }: PropsSelector<V>) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <select
        id={id}
        value={String(valor)}
        disabled={disabled}
        onChange={(evento) => {
          const elegida = opciones.find(([clave]) => String(clave) === evento.target.value);
          if (elegida) onCambio(elegida[0]);
        }}
      >
        {opciones.map(([clave, texto]) => (
          <option key={String(clave)} value={String(clave)}>
            {texto}
          </option>
        ))}
      </select>
    </div>
  );
}

interface PropsCasilla {
  etiqueta: string;
  detalle?: string;
  marcada: boolean;
  onCambio: (marcada: boolean) => void;
  disabled?: boolean;
}

export function Casilla({ etiqueta, detalle, marcada, onCambio, disabled }: PropsCasilla) {
  return (
    <label className="casilla casilla-compacta">
      <input type="checkbox" checked={marcada} disabled={disabled} onChange={(evento) => onCambio(evento.target.checked)} />
      <span>
        <span className="casilla-titulo">{etiqueta}</span>
        {detalle && <span className="casilla-detalle">{detalle}</span>}
      </span>
    </label>
  );
}

interface PropsContenido {
  etiqueta: string;
  valor: Contenido;
  onCambio: (valor: Contenido) => void;
  disabled?: boolean;
}

/** Lo que muestra una ficha, carta u opción: texto, fórmula o ambos. La imagen se conserva tal cual. */
export function CampoContenido({ etiqueta, valor, onCambio, disabled }: PropsContenido) {
  const imagen = valor.imagen ? api.urlDeRecurso(valor.imagen) : null;

  function poner(campo: 'texto' | 'latex', texto: string) {
    const siguiente: Contenido = { ...valor };
    if (texto === '') delete siguiente[campo];
    else siguiente[campo] = texto;
    onCambio(siguiente);
  }

  return (
    <fieldset className="contenido-ed">
      <legend>{etiqueta}</legend>
      <div className="contenido-ed-campos">
        <CampoTexto etiqueta="Texto" valor={valor.texto ?? ''} max={240} disabled={disabled} onCambio={(texto) => poner('texto', texto)} />
        <CampoTexto
          etiqueta="Fórmula"
          valor={valor.latex ?? ''}
          max={240}
          formula
          disabled={disabled}
          onCambio={(texto) => poner('latex', texto)}
        />
      </div>
      {valor.imagen && (
        <p className="contenido-ed-imagen">
          {imagen && <img src={api.imagenReducida(imagen, 160)} alt={valor.texto_alternativo ?? ''} loading="lazy" />}
          <span className="ayuda">
            {imagen ? 'Incluye esta imagen de tu material.' : 'Incluye una imagen de la biblioteca de Wiñay.'}
          </span>
        </p>
      )}
    </fieldset>
  );
}

interface PropsLista<T> {
  titulo: string;
  /** Nombre de un elemento, en singular y minúscula: "pareja", "pista". */
  nombre: string;
  /** "una" o "un", para el botón de añadir. */
  articulo?: 'un' | 'una';
  elementos: T[];
  onCambio: (elementos: T[]) => void;
  /** Sin `crear` no se pueden añadir elementos. */
  crear?: () => T;
  min?: number;
  max?: number;
  /** El orden importa y se puede cambiar. */
  movible?: boolean;
  fijo?: boolean;
  ayuda?: string;
  disabled?: boolean;
  clave?: (elemento: T, indice: number) => string;
  children: (elemento: T, cambiar: (elemento: T) => void, indice: number) => ReactNode;
}

/** Lista de elementos repetidos con botones para añadir, quitar y, si procede, cambiar el orden. */
export function Lista<T>({
  titulo,
  nombre,
  articulo = 'una',
  elementos,
  onCambio,
  crear,
  min = 0,
  max = Infinity,
  movible = false,
  fijo = false,
  ayuda,
  disabled,
  clave,
  children,
}: PropsLista<T>) {
  const rotulo = nombre.charAt(0).toUpperCase() + nombre.slice(1);

  function mover(desde: number, delta: -1 | 1) {
    const hasta = desde + delta;
    if (hasta < 0 || hasta >= elementos.length) return;
    const copia = [...elementos];
    [copia[desde], copia[hasta]] = [copia[hasta], copia[desde]];
    onCambio(copia);
  }

  return (
    <fieldset className="lista-ed">
      <legend>{titulo}</legend>
      {ayuda && <p className="ayuda">{ayuda}</p>}
      {elementos.length > 0 && (
        <ol className="lista-ed-elementos">
          {elementos.map((elemento, indice) => (
            <li key={clave ? clave(elemento, indice) : indice} className="lista-ed-elemento">
              <div className="lista-ed-cabecera">
                <span className="lista-ed-nombre">
                  {rotulo} {indice + 1}
                </span>
                {!fijo && (
                  <span className="lista-ed-botones">
                    {movible && (
                      <>
                        <button
                          type="button"
                          className="boton boton-icono"
                          disabled={disabled || indice === 0}
                          aria-label={`Subir ${nombre} ${indice + 1}`}
                          title="Subir"
                          onClick={() => mover(indice, -1)}
                        >
                          <Icono nombre="arriba" />
                        </button>
                        <button
                          type="button"
                          className="boton boton-icono"
                          disabled={disabled || indice === elementos.length - 1}
                          aria-label={`Bajar ${nombre} ${indice + 1}`}
                          title="Bajar"
                          onClick={() => mover(indice, 1)}
                        >
                          <Icono nombre="abajo" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="boton boton-icono boton-icono-peligro"
                      disabled={disabled || elementos.length <= min}
                      aria-label={`Quitar ${nombre} ${indice + 1}`}
                      title={elementos.length <= min ? `Hacen falta al menos ${min}` : 'Quitar'}
                      onClick={() => onCambio(elementos.filter((_, otro) => otro !== indice))}
                    >
                      <Icono nombre="papelera" />
                    </button>
                  </span>
                )}
              </div>
              {children(elemento, (nuevo) => onCambio(elementos.map((previo, otro) => (otro === indice ? nuevo : previo))), indice)}
            </li>
          ))}
        </ol>
      )}
      {crear && !fijo && (
        <div className="acciones">
          <button
            type="button"
            className="boton"
            disabled={disabled || elementos.length >= max}
            onClick={() => onCambio([...elementos, crear()])}
          >
            <Icono nombre="mas" />
            Añadir {articulo} {nombre}
          </button>
          {elementos.length >= max && <span className="ayuda">Máximo {max}.</span>}
        </div>
      )}
    </fieldset>
  );
}
