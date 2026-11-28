// Diálogo modal nativo: el foco queda dentro, Escape lo cierra y al cerrar vuelve al botón que lo abrió.
import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { Icono } from './Iconos.tsx';

interface Props {
  titulo: string;
  onCerrar: () => void;
  /** Mientras se envía algo no se puede cerrar. */
  ocupado?: boolean;
  /** Si se da, el diálogo es un formulario y este es su envío. */
  onEnviar?: () => void;
  /** Botones del pie. */
  pie?: ReactNode;
  /** "imagen": casi toda la pantalla, para ampliar una foto. */
  clase?: string;
  textoCerrar?: string;
  children: ReactNode;
}

export function Dialogo({ titulo, onCerrar, ocupado = false, onEnviar, pie, clase, textoCerrar = 'Cerrar', children }: Props) {
  const id = useId();
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const elemento = dialogo.current;
    const origen = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (elemento && !elemento.open) {
      elemento.showModal();
      // En un formulario se empieza por el primer campo, no por el botón de cerrar.
      elemento
        .querySelector<HTMLElement>('.dialogo-cuerpo input:not([readonly]):not([type="checkbox"]), .dialogo-cuerpo select, .dialogo-cuerpo textarea')
        ?.focus();
    }
    return () => {
      if (elemento?.open) elemento.close();
      if (origen?.isConnected) origen.focus({ preventScroll: true });
    };
  }, []);

  const contenido = (
    <>
      <header className="dialogo-cabecera">
        <h2 id={`${id}-titulo`}>{titulo}</h2>
        <button type="button" className="boton boton-discreto boton-icono" disabled={ocupado} onClick={onCerrar}>
          <Icono nombre="cerrar" />
          <span className="oculto">{textoCerrar}</span>
        </button>
      </header>
      <div className="dialogo-cuerpo">{children}</div>
      {pie && <footer className="dialogo-pie">{pie}</footer>}
    </>
  );

  return (
    <dialog
      ref={dialogo}
      className={`dialogo${clase ? ` ${clase}` : ''}`}
      aria-labelledby={`${id}-titulo`}
      onCancel={(evento) => {
        evento.preventDefault();
        if (!ocupado) onCerrar();
      }}
    >
      {onEnviar ? (
        <form
          className="dialogo-caja"
          noValidate
          onSubmit={(evento) => {
            evento.preventDefault();
            if (!ocupado) onEnviar();
          }}
        >
          {contenido}
        </form>
      ) : (
        <div className="dialogo-caja">{contenido}</div>
      )}
    </dialog>
  );
}
