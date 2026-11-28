// Vista previa a pantalla completa: el docente juega su juego con el mismo motor que el estudiante.
import { useEffect, useRef } from 'react';
import type { Juego } from '../../../compartido/juego.ts';
import * as api from '../api.ts';
import { Reproductor } from '../juego/Reproductor.tsx';

interface Props {
  juego: Juego;
  /** Para probar un solo desafío. Sin él, se juega entero. */
  inicio?: { nivel: number; desafio_id: string };
  /** `completo` es true solo si se jugó hasta el final. */
  onTerminar: (completo: boolean) => void;
}

export function Prueba({ juego, inicio, onTerminar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const terminada = useRef(false);

  useEffect(() => {
    const elemento = dialogo.current;
    if (elemento && !elemento.open) elemento.showModal();
    return () => {
      if (elemento?.open) elemento.close();
    };
  }, []);

  function terminar(completo: boolean) {
    if (terminada.current) return;
    terminada.current = true;
    onTerminar(completo);
  }

  return (
    <dialog
      ref={dialogo}
      className="prueba"
      aria-labelledby="prueba-titulo"
      onCancel={(evento) => {
        evento.preventDefault();
        terminar(false);
      }}
    >
      <header className="prueba-cabecera">
        <p id="prueba-titulo" className="prueba-titulo">
          <strong>{inicio ? 'Probando un desafío' : 'Probando el juego'}</strong>
          <span>Vista previa: nada de lo que hagas aquí se registra.</span>
        </p>
        <button type="button" className="boton" onClick={() => terminar(false)}>
          Cerrar la prueba
        </button>
      </header>
      <div className="prueba-juego">
        <Reproductor
          juego={juego}
          modo="vista_previa"
          resolverRecurso={api.urlDeRecurso}
          inicio={inicio}
          alTerminar={(resumen) => terminar(resumen.completo)}
        />
      </div>
    </dialog>
  );
}
