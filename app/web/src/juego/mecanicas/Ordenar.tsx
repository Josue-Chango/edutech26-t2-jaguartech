import { useEffect, useRef, useState } from 'react';
import { VistaContenido } from '../Contenido.tsx';
import type { PropsMecanica } from '../tipos.ts';
import { barajar, useArrastre } from '../util.ts';

/** Lista que se reordena con los botones de subir y bajar o arrastrando por el asa. */
export function Ordenar({ desafio, bloqueado, resolverRecurso, alCambiar, anunciar }: PropsMecanica<'ordenar'>) {
  const { elementos, orden_correcto, criterio } = desafio.datos;
  const [orden, setOrden] = useState<string[]>(() => {
    const ids = barajar(elementos.map((e) => e.id), desafio.id);
    // Que no salga ya resuelto por casualidad.
    if (ids.length > 1 && ids.every((id, i) => id === orden_correcto[i])) ids.push(ids.shift()!);
    return ids;
  });
  const lista = useRef<HTMLOListElement>(null);
  const foco = useRef<string | null>(null);

  useEffect(() => {
    alCambiar({ orden });
    if (foco.current) {
      const [id, direccion] = foco.current.split('|');
      foco.current = null;
      const botones = lista.current?.querySelectorAll<HTMLButtonElement>(`[data-jg-mover^="${CSS.escape(id!)}|"]`);
      const preferido = [...(botones ?? [])].find((b) => b.dataset.jgMover === `${id}|${direccion}` && !b.disabled);
      (preferido ?? [...(botones ?? [])].find((b) => !b.disabled))?.focus();
    }
  }, [orden, alCambiar]);

  function mover(id: string, hasta: number) {
    setOrden((o) => {
      const desde = o.indexOf(id);
      const destino = Math.max(0, Math.min(o.length - 1, hasta));
      if (desde < 0 || desde === destino) return o;
      const nuevo = [...o];
      nuevo.splice(desde, 1);
      nuevo.splice(destino, 0, id);
      return nuevo;
    });
    anunciar(`Ahora está en la posición ${Math.max(0, Math.min(orden.length - 1, hasta)) + 1} de ${orden.length}.`);
  }

  const arrastre = useArrastre((ficha, destino) => {
    if (destino.startsWith('pos:')) mover(ficha, orden.indexOf(destino.slice(4)));
  }, !bloqueado);

  return (
    <div className="jg-ordenar">
      <p className="jg-ayuda">{criterio ? `${criterio}. ` : ''}Usa las flechas o arrastra por el asa.</p>
      <ol className="jg-ordenar-lista" ref={lista}>
        {orden.map((id, i) => {
          const elemento = elementos.find((e) => e.id === id);
          if (!elemento) return null;
          return (
            <li key={id} className="jg-fila" data-jg-ficha="" data-jg-destino={`pos:${id}`}>
              <span className="jg-asa" aria-hidden="true" {...(bloqueado ? {} : arrastre(id))}>
                <svg viewBox="0 0 16 24" width="16" height="24"><g fill="currentColor"><circle cx="4" cy="5" r="2" /><circle cx="12" cy="5" r="2" /><circle cx="4" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="4" cy="19" r="2" /><circle cx="12" cy="19" r="2" /></g></svg>
              </span>
              <span className="jg-insignia" aria-hidden="true">{i + 1}</span>
              <span className="jg-fila-texto"><VistaContenido contenido={elemento.contenido} resolverRecurso={resolverRecurso} /></span>
              <span className="jg-fila-botones">
                <button
                  type="button" className="jg-boton-icono" data-jg-mover={`${id}|arriba`} aria-label="Subir un puesto"
                  disabled={bloqueado || i === 0}
                  onClick={() => { foco.current = `${id}|arriba`; mover(id, i - 1); }}
                >
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 15l7-7 7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
                <button
                  type="button" className="jg-boton-icono" data-jg-mover={`${id}|abajo`} aria-label="Bajar un puesto"
                  disabled={bloqueado || i === orden.length - 1}
                  onClick={() => { foco.current = `${id}|abajo`; mover(id, i + 1); }}
                >
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
