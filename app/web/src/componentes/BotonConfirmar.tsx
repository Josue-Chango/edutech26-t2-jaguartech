import { useState } from 'react';
import type { NombreIcono } from './Iconos.tsx';
import { Icono } from './Iconos.tsx';

interface Props {
  texto: string;
  pregunta: string;
  textoConfirmar: string;
  icono?: NombreIcono;
  clase?: string;
  disabled?: boolean;
  onConfirmar: () => void;
}

/** Acción en dos pasos, sin ventanas del navegador: primero pregunta, luego ejecuta. */
export function BotonConfirmar({ texto, pregunta, textoConfirmar, icono, clase = 'boton', disabled, onConfirmar }: Props) {
  const [preguntando, setPreguntando] = useState(false);

  if (!preguntando) {
    return (
      <button type="button" className={clase} disabled={disabled} onClick={() => setPreguntando(true)}>
        {icono && <Icono nombre={icono} />}
        {texto}
      </button>
    );
  }

  return (
    <span className="confirmar" role="group" aria-label={pregunta}>
      <span className="confirmar-pregunta">{pregunta}</span>
      <button type="button" className="boton" autoFocus onClick={() => setPreguntando(false)}>
        Cancelar
      </button>
      <button
        type="button"
        className="boton boton-peligro"
        onClick={() => {
          setPreguntando(false);
          onConfirmar();
        }}
      >
        {textoConfirmar}
      </button>
    </span>
  );
}
