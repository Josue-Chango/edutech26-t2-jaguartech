import { useEffect, useMemo, useState } from 'react';
import { VistaContenido } from '../Contenido.tsx';
import type { PropsMecanica } from '../tipos.ts';
import { barajar, useArrastre } from '../util.ts';

/** Dos columnas: se toca (o arrastra) una ficha de la izquierda y luego su pareja de la derecha. */
export function Emparejar({ desafio, bloqueado, resolverRecurso, alCambiar, anunciar }: PropsMecanica<'emparejar'>) {
  const { pares } = desafio.datos;
  const derechas = useMemo(() => {
    const distractores = desafio.datos.distractores ?? [];
    return barajar(
      [...desafio.datos.pares.map((p) => ({ id: p.id, contenido: p.derecha })), ...distractores.map((c, i) => ({ id: `x${i}`, contenido: c }))],
      desafio.id,
    );
  }, [desafio]);
  const [uniones, setUniones] = useState<Record<string, string>>({});
  const [elegida, setElegida] = useState<string | null>(null);

  useEffect(() => {
    alCambiar(pares.every((p) => uniones[p.id]) ? { uniones } : null);
  }, [uniones, pares, alCambiar]);

  const numeroDe = (izquierda: string) => pares.findIndex((p) => p.id === izquierda) + 1;
  const duenoDe = (derecha: string) => Object.keys(uniones).find((k) => uniones[k] === derecha);

  function unir(izquierda: string, derecha: string) {
    setUniones((u) => {
      const nuevo = { ...u };
      for (const k of Object.keys(nuevo)) if (nuevo[k] === derecha) delete nuevo[k];
      nuevo[izquierda] = derecha;
      return nuevo;
    });
    setElegida(null);
    anunciar(`Pareja ${numeroDe(izquierda)} unida.`);
  }
  function separar(izquierda: string) {
    setUniones((u) => {
      const nuevo = { ...u };
      delete nuevo[izquierda];
      return nuevo;
    });
    anunciar('Pareja separada.');
  }

  const arrastre = useArrastre((ficha, destino) => {
    if (destino.startsWith('der:')) unir(ficha, destino.slice(4));
  }, !bloqueado);

  return (
    <div className="jg-emparejar">
      <p className="jg-ayuda">Toca una ficha de la izquierda y después su pareja. También puedes arrastrarla.</p>
      <div className="jg-emparejar-columnas">
        <ul className="jg-columna" aria-label="Fichas">
          {pares.map((p, i) => (
            <li key={p.id}>
              <button
                type="button"
                className={`jg-ficha jg-ficha-ancha jg-movil${uniones[p.id] ? ` jg-par jg-par-${(i % 6) + 1}` : ''}`}
                aria-pressed={elegida === p.id}
                disabled={bloqueado}
                onClick={() => setElegida(elegida === p.id ? null : p.id)}
                {...arrastre(p.id)}
              >
                <span className="jg-insignia" aria-hidden="true">{i + 1}</span>
                <VistaContenido contenido={p.izquierda} resolverRecurso={resolverRecurso} />
                {uniones[p.id] && <span className="jg-oculto">, ya tiene pareja</span>}
              </button>
            </li>
          ))}
        </ul>
        <ul className="jg-columna" aria-label="Parejas posibles">
          {derechas.map((d) => {
            const dueno = duenoDe(d.id);
            const n = dueno ? numeroDe(dueno) : 0;
            return (
              <li key={d.id}>
                <button
                  type="button"
                  className={`jg-ficha jg-ficha-ancha${dueno ? ` jg-par jg-par-${((n - 1) % 6) + 1}` : ''}${elegida ? ' jg-destino-vivo' : ''}`}
                  data-jg-destino={`der:${d.id}`}
                  disabled={bloqueado}
                  onClick={() => {
                    if (elegida) unir(elegida, d.id);
                    else if (dueno) separar(dueno);
                  }}
                >
                  <span className={`jg-insignia${dueno ? '' : ' jg-insignia-vacia'}`} aria-hidden="true">{dueno ? n : ''}</span>
                  <VistaContenido contenido={d.contenido} resolverRecurso={resolverRecurso} />
                  {dueno && <span className="jg-oculto">, unida con la ficha {n}. Pulsa para separar.</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
