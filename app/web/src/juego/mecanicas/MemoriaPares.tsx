import { useEffect, useMemo, useRef, useState } from 'react';
import { VistaContenido } from '../Contenido.tsx';
import type { PropsMecanica } from '../tipos.ts';
import { barajar } from '../util.ts';

/** Cartas boca abajo. Al encontrar todas las parejas se entrega sola. */
export function MemoriaPares({ desafio, bloqueado, resolverRecurso, alEntregar, anunciar }: PropsMecanica<'memoria_pares'>) {
  const cartas = useMemo(
    () => barajar(desafio.datos.pares.flatMap((p) => [{ clave: `${p.id}|a`, par: p.id, contenido: p.a }, { clave: `${p.id}|b`, par: p.id, contenido: p.b }]), desafio.id),
    [desafio],
  );
  const total = desafio.datos.pares.length;
  const [halladas, setHalladas] = useState<string[]>([]);
  const [abiertas, setAbiertas] = useState<string[]>([]);
  const [volteos, setVolteos] = useState(0);
  const cierre = useRef<number | undefined>(undefined);
  const entregado = useRef(false);

  useEffect(() => () => window.clearTimeout(cierre.current), []);

  useEffect(() => {
    if (halladas.length === total && total > 0 && !entregado.current) {
      entregado.current = true;
      alEntregar({ completado: true, volteos });
    }
  }, [halladas, total, volteos, alEntregar]);

  function voltear(clave: string, par: string) {
    if (bloqueado || halladas.includes(par) || abiertas.includes(clave)) return;
    window.clearTimeout(cierre.current);
    setVolteos((v) => v + 1);
    // Si aún se veían dos que no eran pareja, se cierran al abrir la siguiente.
    const previas = abiertas.length === 2 ? [] : abiertas;
    if (previas.length === 0) {
      setAbiertas([clave]);
      return;
    }
    const otra = cartas.find((c) => c.clave === previas[0]);
    if (otra?.par === par) {
      setAbiertas([]);
      setHalladas((h) => [...h, par]);
      anunciar(`Pareja encontrada. Llevas ${halladas.length + 1} de ${total}.`);
    } else {
      setAbiertas([previas[0]!, clave]);
      anunciar('No son pareja. Se vuelven a tapar.');
      cierre.current = window.setTimeout(() => setAbiertas([]), 1400);
    }
  }

  return (
    <div className="jg-memoria">
      <p className="jg-ayuda">Destapa dos cartas. Si van juntas, se quedan a la vista.</p>
      <div className="jg-memoria-rejilla" style={{ ['--jg-columnas' as string]: cartas.length <= 6 ? 3 : 4 }}>
        {cartas.map((c, i) => {
          const hallada = halladas.includes(c.par);
          const visible = hallada || abiertas.includes(c.clave);
          return (
            <button
              key={c.clave}
              type="button"
              className={`jg-carta${visible ? ' jg-carta-abierta' : ''}${hallada ? ' jg-carta-hallada' : ''}`}
              aria-label={visible ? undefined : `Carta ${i + 1}, tapada`}
              aria-disabled={hallada || bloqueado}
              onClick={() => voltear(c.clave, c.par)}
            >
              <span className="jg-carta-giro">
                <span className="jg-carta-dorso" aria-hidden="true">
                  <svg viewBox="0 0 40 40" width="40" height="40"><path d="M20 6l4.2 9.4 10.2 1-7.7 6.8 2.3 10L20 28l-9 5.2 2.3-10-7.7-6.8 10.2-1z" fill="currentColor" /></svg>
                </span>
                <span className="jg-carta-cara">
                  {visible && <VistaContenido contenido={c.contenido} resolverRecurso={resolverRecurso} />}
                  {hallada && <span className="jg-oculto">, pareja encontrada</span>}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="jg-memoria-cuenta">Parejas: {halladas.length} de {total}</p>
    </div>
  );
}
