import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { VistaContenido } from '../Contenido.tsx';
import type { PropsMecanica } from '../tipos.ts';
import { barajar, useArrastre } from '../util.ts';

const NOMBRE_DOMINIO: Record<string, string> = {
  oracion: 'Tu oración', ecuacion: 'Tu operación', fraccion: 'Tu fracción', molecula: 'Tu molécula', figura: 'Tu figura',
  circuito: 'Tu circuito', linea_tiempo: 'Tu línea de tiempo', palabra: 'Tu palabra', procedimiento: 'Tus pasos',
};

/** Banco de piezas y una fila donde se arma el resultado. */
export function Construir({ desafio, bloqueado, resolverRecurso, alCambiar, anunciar }: PropsMecanica<'construir'>) {
  const piezas = useMemo(() => barajar(desafio.datos.piezas, desafio.id), [desafio]);
  const [armado, setArmado] = useState<string[]>([]);
  const fila = useRef<HTMLDivElement>(null);
  const foco = useRef<string | null>(null);
  const conOrden = desafio.datos.importa_el_orden !== false;

  useEffect(() => {
    alCambiar(armado.length > 0 ? { piezas: armado } : null);
    if (foco.current) {
      fila.current?.querySelector<HTMLElement>(`[data-jg-pieza="${CSS.escape(foco.current)}"]`)?.focus();
      foco.current = null;
    }
  }, [armado, alCambiar]);

  /** Pone la pieza antes de `antesDe` (o al final). Sirve igual para añadir que para recolocar. */
  function poner(id: string, antesDe: string | null) {
    if (id === antesDe) return;
    setArmado((a) => {
      const nuevo = a.filter((x) => x !== id);
      const i = antesDe ? nuevo.indexOf(antesDe) : -1;
      if (i < 0) nuevo.push(id);
      else nuevo.splice(i, 0, id);
      return nuevo;
    });
  }
  function quitar(id: string) {
    setArmado((a) => a.filter((x) => x !== id));
    anunciar('Pieza devuelta.');
  }
  function desplazar(id: string, salto: number) {
    setArmado((a) => {
      const i = a.indexOf(id);
      const j = i + salto;
      if (i < 0 || j < 0 || j >= a.length) return a;
      const nuevo = [...a];
      [nuevo[i], nuevo[j]] = [nuevo[j]!, nuevo[i]!];
      return nuevo;
    });
    foco.current = id;
  }

  const arrastre = useArrastre((ficha, destino) => {
    if (destino === 'banco') quitar(ficha);
    else if (destino === 'fila') poner(ficha, null);
    else if (destino.startsWith('antes:')) poner(ficha, destino.slice(6));
  }, !bloqueado);

  const contenidoDe = (id: string) => desafio.datos.piezas.find((p) => p.id === id)?.contenido ?? {};
  const banco = piezas.filter((p) => !armado.includes(p.id));

  return (
    <div className="jg-construir">
      <p className="jg-ayuda">
        Toca las piezas {conOrden ? 'en orden ' : ''}para armar. Toca una pieza colocada para devolverla.
        {conOrden && ' Con teclado, las flechas izquierda y derecha la mueven.'}
      </p>
      <div className="jg-armado" data-jg-destino="fila" ref={fila} role="group" aria-label={NOMBRE_DOMINIO[desafio.datos.dominio] ?? 'Tu construcción'}>
        <span className="jg-armado-rotulo">{NOMBRE_DOMINIO[desafio.datos.dominio] ?? 'Tu construcción'}</span>
        <div className="jg-armado-piezas">
          {armado.length === 0 && <span className="jg-bandeja-vacia">Aquí van las piezas.</span>}
          {armado.map((id, i) => (
            <button
              key={id}
              type="button"
              className="jg-ficha jg-movil jg-ficha-puesta"
              data-jg-destino={`antes:${id}`}
              data-jg-pieza={id}
              disabled={bloqueado}
              aria-label={undefined}
              onClick={() => quitar(id)}
              onKeyDown={(e: KeyboardEvent<HTMLButtonElement>) => {
                if (!conOrden || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
                e.preventDefault();
                desplazar(id, e.key === 'ArrowLeft' ? -1 : 1);
              }}
              {...arrastre(id)}
            >
              <VistaContenido contenido={contenidoDe(id)} resolverRecurso={resolverRecurso} />
              <span className="jg-oculto">, puesto {i + 1} de {armado.length}. Pulsa para devolverla.</span>
            </button>
          ))}
        </div>
      </div>
      <div className="jg-bandeja" data-jg-destino="banco" role="group" aria-label="Piezas disponibles">
        {banco.length === 0 && <span className="jg-bandeja-vacia">Usaste todas las piezas.</span>}
        {banco.map((p) => (
          <button
            key={p.id}
            type="button"
            className="jg-ficha jg-movil"
            disabled={bloqueado}
            onClick={() => { poner(p.id, null); anunciar('Pieza colocada al final.'); }}
            {...arrastre(p.id)}
          >
            <VistaContenido contenido={p.contenido} resolverRecurso={resolverRecurso} />
          </button>
        ))}
      </div>
      <p className="jg-ayuda jg-ayuda-chica">Puede sobrar alguna pieza.</p>
    </div>
  );
}
