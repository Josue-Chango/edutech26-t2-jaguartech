// Muestra un Contenido (texto, fórmula, imagen). Todo es texto plano: nada se interpreta como HTML.

import type { ReactNode } from 'react';
import type { Contenido, Recurso } from '../../../compartido/juego.ts';

type Nodo =
  | { t: 'texto'; v: string }
  | { t: 'frac'; n: Nodo[]; d: Nodo[] }
  | { t: 'cuadro' }
  | { t: 'crudo'; v: string };

const SIMBOLOS: Record<string, string> = {
  times: '×', div: '÷', cdot: '·', pm: '±', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠',
  approx: '≈', quad: ' ', ',': ' ', ';': ' ', ' ': ' ', '%': '%', '{': '{', '}': '}',
};

/** Entiende \frac{a}{b}, \square y unos pocos símbolos. Lo demás se devuelve tal cual, como "crudo". */
function analizar(fuente: string): Nodo[] {
  let i = 0;

  function grupo(): Nodo[] {
    i++; // la llave de apertura
    const dentro = lista('}');
    if (fuente[i] === '}') i++;
    return dentro;
  }

  function lista(fin?: string): Nodo[] {
    const salida: Nodo[] = [];
    let texto = '';
    const vaciar = () => {
      if (texto) salida.push({ t: 'texto', v: texto });
      texto = '';
    };
    while (i < fuente.length && fuente[i] !== fin) {
      const c = fuente[i]!;
      if (c === '{') {
        vaciar();
        salida.push(...grupo());
      } else if (c === '\\') {
        const orden = /^\\([a-zA-Z]+|[^a-zA-Z]?)/.exec(fuente.slice(i))!;
        const nombre = orden[1] ?? '';
        i += orden[0].length;
        if (nombre === 'frac' && fuente[i] === '{') {
          vaciar();
          const n = grupo();
          const d = fuente[i] === '{' ? grupo() : [];
          salida.push({ t: 'frac', n, d });
        } else if (nombre === 'square' || nombre === 'Box') {
          vaciar();
          salida.push({ t: 'cuadro' });
        } else if (Object.hasOwn(SIMBOLOS, nombre)) {
          texto += SIMBOLOS[nombre];
        } else {
          vaciar();
          salida.push({ t: 'crudo', v: orden[0] });
        }
      } else {
        texto += c === '}' ? '' : c;
        i++;
      }
    }
    vaciar();
    return salida;
  }

  return lista();
}

function pintar(nodos: Nodo[]): ReactNode {
  return nodos.map((n, k) => {
    if (n.t === 'texto') return <span key={k}>{n.v}</span>;
    if (n.t === 'crudo') return <code key={k} className="jg-crudo">{n.v}</code>;
    if (n.t === 'cuadro') {
      return (
        <span key={k} className="jg-cuadro">
          <span className="jg-oculto">espacio en blanco</span>
        </span>
      );
    }
    return (
      <span key={k} className="jg-frac">
        <span className="jg-frac-n">{pintar(n.n)}</span>
        <span className="jg-oculto"> sobre </span>
        <span className="jg-frac-d">{pintar(n.d)}</span>
      </span>
    );
  });
}

export function Latex({ fuente, alternativo }: { fuente: string; alternativo?: string }) {
  const dibujo = <span className="jg-latex" aria-hidden={alternativo ? true : undefined}>{pintar(analizar(fuente))}</span>;
  if (!alternativo) return dibujo;
  return (
    <>
      {dibujo}
      <span className="jg-oculto">{alternativo}</span>
    </>
  );
}

export function VistaContenido({ contenido, resolverRecurso }: { contenido: Contenido; resolverRecurso(r: Recurso): string | null }) {
  const url = contenido.imagen ? resolverRecurso(contenido.imagen) : null;
  const sinNada = !url && !contenido.latex && !contenido.texto;
  return (
    <span className="jg-contenido">
      {url && <img className="jg-contenido-img" src={url} alt={contenido.texto_alternativo ?? ''} draggable={false} />}
      {contenido.latex && <Latex fuente={contenido.latex} alternativo={url ? undefined : contenido.texto_alternativo} />}
      {contenido.texto && <span className="jg-contenido-texto">{contenido.texto}</span>}
      {sinNada && <span className="jg-contenido-vacio">{contenido.texto_alternativo ?? 'Imagen no disponible'}</span>}
    </span>
  );
}
