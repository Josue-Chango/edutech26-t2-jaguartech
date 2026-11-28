// Lo común de las dos mecánicas de escribir: enunciado, campo grande e Intro para entregar.

import { useEffect, useId, useState } from 'react';
import type { Contenido, Recurso } from '../../../../compartido/juego.ts';
import { VistaContenido } from '../Contenido.tsx';

export function CampoRespuesta(props: {
  enunciado?: Contenido;
  etiqueta: string;
  ayuda?: string;
  unidad?: string;
  teclado: 'text' | 'decimal' | 'numeric';
  corto: boolean;
  bloqueado: boolean;
  resolverRecurso(r: Recurso): string | null;
  alCambiar(respuesta: { texto: string } | null): void;
  alEntregar(respuesta: { texto: string }): void;
}) {
  const { alCambiar } = props;
  const [texto, setTexto] = useState('');
  const id = useId();

  useEffect(() => {
    alCambiar(texto.trim() ? { texto } : null);
  }, [texto, alCambiar]);

  return (
    <form
      className="jg-entrada"
      onSubmit={(e) => {
        e.preventDefault();
        if (texto.trim() && !props.bloqueado) props.alEntregar({ texto });
      }}
    >
      {props.enunciado && (
        <div className="jg-enunciado"><VistaContenido contenido={props.enunciado} resolverRecurso={props.resolverRecurso} /></div>
      )}
      <label className="jg-entrada-etiqueta" htmlFor={id}>{props.etiqueta}</label>
      <div className="jg-entrada-fila">
        <input
          id={id}
          className={`jg-campo${props.corto ? ' jg-campo-corto' : ''}`}
          type="text"
          inputMode={props.teclado}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={props.corto ? 20 : 120}
          value={texto}
          readOnly={props.bloqueado}
          aria-describedby={props.ayuda ? `${id}-ayuda` : undefined}
          onChange={(e) => setTexto(e.target.value)}
        />
        {props.unidad && <span className="jg-unidad">{props.unidad}</span>}
      </div>
      {props.ayuda && <p className="jg-ayuda jg-ayuda-chica" id={`${id}-ayuda`}>{props.ayuda}</p>}
    </form>
  );
}
