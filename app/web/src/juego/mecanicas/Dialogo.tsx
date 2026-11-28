import { useEffect, useRef, useState } from 'react';
import type { DatosDialogo } from '../../../../compartido/juego.ts';
import type { PropsMecanica } from '../tipos.ts';

type Hablante = DatosDialogo['nodos'][number]['hablante'];
type Opcion = NonNullable<DatosDialogo['nodos'][number]['opciones']>[number];
interface Burbuja { clave: string; quien: Hablante | 'yo'; texto: string }

const NOMBRE: Record<Hablante, string> = { guia: 'Guía', aliado: 'Aliado', rival: 'Rival', narrador: 'Narrador' };

/** Recorre el diálogo igual que evaluar(): devuelve lo ya dicho y las opciones que toca elegir. */
function recorrer(datos: DatosDialogo, camino: string[]): { burbujas: Burbuja[]; opciones: Opcion[] | null } {
  const { nodos } = datos;
  const burbujas: Burbuja[] = [];
  let indice = nodos.findIndex((n) => n.id === datos.inicio);
  let paso = 0;
  for (let vueltas = 0; indice >= 0 && indice < nodos.length && vueltas < 100; vueltas++) {
    const nodo = nodos[indice]!;
    burbujas.push({ clave: `${vueltas}-${nodo.id}`, quien: nodo.hablante, texto: nodo.texto });
    if (!nodo.opciones?.length) {
      indice += 1;
      continue;
    }
    const elegida = nodo.opciones.find((o) => o.id === camino[paso]);
    if (!elegida) return { burbujas, opciones: nodo.opciones };
    burbujas.push({ clave: `${vueltas}-yo`, quien: 'yo', texto: elegida.texto });
    paso += 1;
    if (elegida.siguiente === null) break;
    indice = nodos.findIndex((n) => n.id === elegida.siguiente);
  }
  return { burbujas, opciones: null };
}

/** Conversación por burbujas. Al llegar al final se puede comprobar; si falla, vuelve a empezar. */
export function Dialogo({ desafio, intento, bloqueado, personajes, alCambiar }: PropsMecanica<'dialogo'>) {
  const [camino, setCamino] = useState<string[]>([]);
  const final = useRef<HTMLDivElement>(null);
  const primera = useRef(true);
  const { burbujas, opciones } = recorrer(desafio.datos, camino);
  const terminado = opciones === null;

  useEffect(() => { setCamino([]); }, [intento]);

  useEffect(() => {
    alCambiar(terminado ? { camino } : null);
    if (primera.current) primera.current = false;
    else final.current?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  }, [camino, terminado, alCambiar]);

  const nombre = (quien: Hablante) => personajes.find((p) => p.rol === quien)?.nombre ?? NOMBRE[quien];

  return (
    <div className="jg-dialogo">
      <div className="jg-burbujas" role="log" aria-live="polite" aria-label="Conversación">
        {burbujas.map((b) => (
          <div key={b.clave} className={`jg-burbuja jg-burbuja-${b.quien}`}>
            {b.quien !== 'narrador' && <span className="jg-burbuja-quien">{b.quien === 'yo' ? 'Tú' : nombre(b.quien)}</span>}
            <p>{b.texto}</p>
          </div>
        ))}
      </div>
      {opciones && (
        <div className="jg-dialogo-opciones" role="group" aria-label="¿Qué respondes?">
          <p className="jg-ayuda">¿Qué respondes?</p>
          {opciones.map((o) => (
            <button key={o.id} type="button" className="jg-opcion" disabled={bloqueado} onClick={() => setCamino((c) => [...c, o.id])}>
              {o.texto}
            </button>
          ))}
        </div>
      )}
      {terminado && !bloqueado && (
        <p className="jg-ayuda">
          La conversación terminó.{' '}
          {camino.length > 0 && <button type="button" className="jg-enlace" onClick={() => setCamino([])}>Volver a empezar</button>}
        </p>
      )}
      <div ref={final} />
    </div>
  );
}
