import { useEffect, useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { VistaContenido } from '../Contenido.tsx';
import type { PropsMecanica } from '../tipos.ts';
import { barajar, useArrastre } from '../util.ts';

const pct = (n: number) => `${Math.max(0, Math.min(1, n)) * 100}%`;

/**
 * Fichas sobre zonas de una imagen. Cada zona es un recuadro opaco que tapa lo que hay debajo
 * (en la foto del cuaderno suele estar escrita la respuesta) y muestra su rótulo o un signo de
 * interrogación; al colocar una ficha, la ficha se ve dentro.
 */
export function ArrastrarAZona({ desafio, bloqueado, resolverRecurso, alCambiar, anunciar }: PropsMecanica<'arrastrar_a_zona'>) {
  const { zonas } = desafio.datos;
  const fichas = useMemo(() => barajar(desafio.datos.fichas, desafio.id), [desafio]);
  const fondo = resolverRecurso(desafio.datos.fondo);
  const [colocacion, setColocacion] = useState<Record<string, string>>({});
  const [elegida, setElegida] = useState<string | null>(null);

  useEffect(() => {
    const completa: Record<string, string | null> = {};
    for (const f of fichas) completa[f.id] = colocacion[f.id] ?? null;
    alCambiar(Object.keys(colocacion).length > 0 ? { colocacion: completa } : null);
  }, [colocacion, fichas, alCambiar]);

  const nombreZona = (id: string) => {
    const i = zonas.findIndex((z) => z.id === id);
    return zonas[i]?.rotulo ?? `Zona ${i + 1}`;
  };

  function colocar(ficha: string, zona: string | null) {
    setColocacion((c) => {
      const nuevo = { ...c };
      if (zona) nuevo[ficha] = zona;
      else delete nuevo[ficha];
      return nuevo;
    });
    setElegida(null);
    anunciar(zona ? `Colocada en ${nombreZona(zona)}.` : 'Devuelta a la bandeja.');
  }

  const arrastre = useArrastre((ficha, destino) => {
    if (destino === 'bandeja') colocar(ficha, null);
    else if (destino.startsWith('zona:')) colocar(ficha, destino.slice(5));
  }, !bloqueado);

  const sueltas = fichas.filter((f) => !colocacion[f.id]);

  return (
    <div className="jg-zonas">
      <p className="jg-ayuda">Toca una ficha y después el recuadro donde va. También puedes arrastrarla.</p>
      <div className={`jg-tablero${fondo ? '' : ' jg-tablero-neutro'}`}>
        {fondo && <img className="jg-tablero-fondo" src={fondo} alt="" draggable={false} />}
        {zonas.map((z, i) => {
          const dentro = fichas.filter((f) => colocacion[f.id] === z.id);
          const activar = () => { if (elegida && !bloqueado) colocar(elegida, z.id); };
          return (
            <div
              key={z.id}
              className={`jg-zona${elegida ? ' jg-destino-vivo' : ''}${dentro.length ? ' jg-zona-llena' : ''}`}
              style={{ left: pct(z.region.x), top: pct(z.region.y), width: pct(z.region.ancho), height: pct(z.region.alto) }}
              data-jg-destino={`zona:${z.id}`}
              role="button"
              tabIndex={bloqueado ? -1 : 0}
              aria-label={`${z.rotulo ?? `Zona ${i + 1}`}${dentro.length ? `, con ${dentro.length} ficha${dentro.length > 1 ? 's' : ''}` : ', vacía'}`}
              onClick={activar}
              onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
                if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
                e.preventDefault();
                activar();
              }}
            >
              {z.rotulo ? <span className="jg-zona-rotulo">{z.rotulo}</span> : dentro.length === 0 && <span className="jg-zona-duda" aria-hidden="true">?</span>}
              {dentro.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className="jg-ficha jg-ficha-chica jg-movil"
                  disabled={bloqueado}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!elegida) colocar(f.id, null);
                    else colocar(elegida, z.id);
                  }}
                  {...arrastre(f.id)}
                >
                  <VistaContenido contenido={f.contenido} resolverRecurso={resolverRecurso} />
                  <span className="jg-oculto">. Pulsa para quitarla.</span>
                </button>
              ))}
            </div>
          );
        })}
      </div>
      <div className="jg-bandeja" data-jg-destino="bandeja" role="group" aria-label="Fichas por colocar">
        {sueltas.length === 0 && <span className="jg-bandeja-vacia">No quedan fichas en la bandeja.</span>}
        {sueltas.map((f) => (
          <button
            key={f.id}
            type="button"
            className="jg-ficha jg-movil"
            aria-pressed={elegida === f.id}
            disabled={bloqueado}
            onClick={() => setElegida(elegida === f.id ? null : f.id)}
            {...arrastre(f.id)}
          >
            <VistaContenido contenido={f.contenido} resolverRecurso={resolverRecurso} />
          </button>
        ))}
      </div>
      <p className="jg-ayuda jg-ayuda-chica">Puede sobrar alguna ficha: déjala en la bandeja.</p>
    </div>
  );
}
