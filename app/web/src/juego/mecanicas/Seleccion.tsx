import { useEffect, useMemo, useState } from 'react';
import { VistaContenido } from '../Contenido.tsx';
import type { PropsMecanica } from '../tipos.ts';
import { barajar } from '../util.ts';

/** Una sola correcta: se elige una. Varias correctas: se marcan todas las que valgan. */
export function Seleccion({ desafio, bloqueado, resolverRecurso, alCambiar }: PropsMecanica<'seleccion'>) {
  const { enunciado } = desafio.datos;
  const opciones = useMemo(() => barajar(desafio.datos.opciones, desafio.id), [desafio]);
  const varias = desafio.datos.opciones.filter((o) => o.correcta).length > 1;
  const [marcadas, setMarcadas] = useState<string[]>([]);

  useEffect(() => {
    alCambiar(marcadas.length > 0 ? { opciones: marcadas } : null);
  }, [marcadas, alCambiar]);

  function alternar(id: string) {
    if (!varias) setMarcadas([id]);
    else setMarcadas((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  }

  return (
    <div className="jg-seleccion">
      {enunciado && <div className="jg-enunciado"><VistaContenido contenido={enunciado} resolverRecurso={resolverRecurso} /></div>}
      <p className="jg-ayuda">{varias ? 'Marca todas las que sean correctas.' : 'Elige una.'}</p>
      <div className="jg-opciones" role={varias ? 'group' : 'radiogroup'} aria-label="Opciones">
        {opciones.map((o) => {
          const marcada = marcadas.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              role={varias ? 'checkbox' : 'radio'}
              aria-checked={marcada}
              className={`jg-opcion${marcada ? ' jg-opcion-marcada' : ''}`}
              disabled={bloqueado}
              onClick={() => alternar(o.id)}
            >
              <span className={`jg-marca${varias ? ' jg-marca-cuadrada' : ''}`} aria-hidden="true" />
              <VistaContenido contenido={o.contenido} resolverRecurso={resolverRecurso} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
