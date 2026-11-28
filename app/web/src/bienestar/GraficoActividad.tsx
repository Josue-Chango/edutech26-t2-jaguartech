// Partidas por día en los últimos 14 días. Barras de un solo tono sobre un único eje; el detalle de cada
// día se lee al pasar el puntero o con las flechas del teclado, y la misma información está en una tabla.
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { Seguimiento } from '../../../compartido/api-escuela.ts';
import { plural } from '../textos.ts';
import { diaCorto, diaLargo } from './textos.ts';

type Dia = Seguimiento['actividad'][number];

const ALTO = 190;
const MARGEN = { arriba: 12, derecha: 8, abajo: 26, izquierda: 30 };

/** Marcas del eje: enteros, cuatro como mucho. */
function marcasDelEje(maximo: number): number[] {
  const paso = Math.max(1, Math.ceil(maximo / 4));
  const tope = Math.ceil(maximo / paso) * paso;
  const marcas: number[] = [];
  for (let valor = 0; valor <= tope; valor += paso) marcas.push(valor);
  return marcas;
}

function precisionDe(dia: Dia): number | null {
  return dia.intentos > 0 ? Math.round((dia.aciertos / dia.intentos) * 100) : null;
}

function resumenDeDia(dia: Dia): string {
  if (dia.partidas === 0) return `${diaLargo(dia.dia)}: sin partidas.`;
  const precision = precisionDe(dia);
  const aciertos = precision === null ? '' : `, ${dia.aciertos} de ${plural(dia.intentos, 'intento acertado', 'intentos acertados')} (${precision} %)`;
  return `${diaLargo(dia.dia)}: ${plural(dia.partidas, 'partida', 'partidas')}${aciertos}.`;
}

/** Barra con las esquinas de arriba redondeadas y la base recta sobre el eje. */
function barra(x: number, y: number, ancho: number, alto: number): string {
  const radio = Math.min(4, ancho / 2, alto);
  return `M${x},${y + alto}V${y + radio}Q${x},${y} ${x + radio},${y}H${x + ancho - radio}Q${x + ancho},${y} ${x + ancho},${y + radio}V${y + alto}Z`;
}

export function GraficoActividad({ actividad }: { actividad: Dia[] }) {
  if (actividad.every((dia) => dia.partidas === 0)) {
    return <p className="bn-vacio">No ha jugado ninguna partida en los últimos 14 días.</p>;
  }
  return <Grafico actividad={actividad} />;
}

function Grafico({ actividad }: { actividad: Dia[] }) {
  const id = useId();
  const marco = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(560);
  const [elegido, setElegido] = useState<number | null>(null);

  // Se dibuja en píxeles reales: el texto del eje no se encoge en pantallas estrechas.
  useEffect(() => {
    const caja = marco.current;
    if (!caja) return;
    const medir = () => setAncho(Math.max(240, Math.round(caja.clientWidth)));
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(caja);
    return () => observador.disconnect();
  }, []);

  const totalPartidas = actividad.reduce((suma, dia) => suma + dia.partidas, 0);
  const diasActivos = actividad.filter((dia) => dia.partidas > 0).length;

  const marcas = marcasDelEje(Math.max(...actividad.map((dia) => dia.partidas)));
  const tope = marcas[marcas.length - 1] ?? 1;
  const anchoPlano = ancho - MARGEN.izquierda - MARGEN.derecha;
  const altoPlano = ALTO - MARGEN.arriba - MARGEN.abajo;
  const hueco = anchoPlano / actividad.length;
  const anchoBarra = Math.min(28, Math.max(6, hueco - 6));
  const base = MARGEN.arriba + altoPlano;
  const y = (valor: number) => MARGEN.arriba + altoPlano * (1 - valor / tope);
  // Se rotulan los días que caben, contando desde el más reciente.
  const cadaCuantos = hueco >= 42 ? 1 : hueco >= 21 ? 2 : 3;
  const rotulado = (indice: number) => (actividad.length - 1 - indice) % cadaCuantos === 0;

  function conTeclado(evento: KeyboardEvent<HTMLDivElement>) {
    const ultimo = actividad.length - 1;
    let siguiente: number | null = null;
    if (evento.key === 'ArrowRight') siguiente = elegido === null ? ultimo : Math.min(ultimo, elegido + 1);
    else if (evento.key === 'ArrowLeft') siguiente = elegido === null ? ultimo : Math.max(0, elegido - 1);
    else if (evento.key === 'Home') siguiente = 0;
    else if (evento.key === 'End') siguiente = ultimo;
    else if (evento.key === 'Escape') {
      setElegido(null);
      return;
    }
    if (siguiente === null) return;
    evento.preventDefault();
    setElegido(siguiente);
  }

  const diaElegido = elegido === null ? undefined : actividad[elegido];

  return (
    <figure className="bn-grafico">
      <div
        ref={marco}
        className="bn-grafico-marco"
        role="group"
        tabIndex={0}
        aria-label="Partidas por día en los últimos 14 días. Usa las flechas izquierda y derecha para recorrer los días."
        aria-describedby={`${id}-detalle`}
        onKeyDown={conTeclado}
        onBlur={() => setElegido(null)}
        onPointerLeave={() => setElegido(null)}
      >
        <svg width={ancho} height={ALTO} viewBox={`0 0 ${ancho} ${ALTO}`} aria-hidden="true" focusable="false">
          {marcas.map((marca) => (
            <g key={marca}>
              <line className={marca === 0 ? 'bn-grafico-base' : 'bn-grafico-guia'} x1={MARGEN.izquierda} x2={ancho - MARGEN.derecha} y1={y(marca)} y2={y(marca)} />
              <text className="bn-grafico-texto" x={MARGEN.izquierda - 8} y={y(marca)} textAnchor="end" dominantBaseline="middle">
                {marca}
              </text>
            </g>
          ))}
          {actividad.map((dia, indice) => {
            const centro = MARGEN.izquierda + hueco * (indice + 0.5);
            const alto = dia.partidas === 0 ? 0 : Math.max(3, base - y(dia.partidas));
            return (
              <g key={dia.dia}>
                {indice === elegido && <rect className="bn-grafico-franja" x={centro - hueco / 2} y={MARGEN.arriba} width={hueco} height={altoPlano} />}
                {alto > 0 && (
                  <path className={`bn-grafico-barra${indice === elegido ? ' bn-grafico-barra-elegida' : ''}`} d={barra(centro - anchoBarra / 2, base - alto, anchoBarra, alto)} />
                )}
                {rotulado(indice) && (
                  <text
                    className="bn-grafico-texto"
                    // El último rótulo se apoya en el borde derecho para no salirse del dibujo.
                    x={indice === actividad.length - 1 ? Math.min(ancho - 1, centro + 20) : centro}
                    y={ALTO - 8}
                    textAnchor={indice === actividad.length - 1 ? 'end' : 'middle'}
                  >
                    {diaCorto(dia.dia)}
                  </text>
                )}
                {/* Zona sensible de toda la columna: más grande que la barra. */}
                <rect x={centro - hueco / 2} y={0} width={hueco} height={ALTO} fill="transparent" onPointerEnter={() => setElegido(indice)} onPointerDown={() => setElegido(indice)} />
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption id={`${id}-detalle`} className="bn-grafico-detalle" aria-live="polite">
        {diaElegido
          ? resumenDeDia(diaElegido)
          : `${plural(totalPartidas, 'partida', 'partidas')} en ${plural(diasActivos, 'día', 'días')} de los últimos ${actividad.length}.`}
      </figcaption>

      <details className="bn-detalles">
        <summary>Ver la actividad en una tabla</summary>
        <div className="bn-tabla-marco">
          <table className="bn-tabla bn-tabla-fija">
            <thead>
              <tr>
                <th scope="col">Día</th>
                <th scope="col" className="bn-num">
                  Partidas
                </th>
                <th scope="col" className="bn-num">
                  Aciertos
                </th>
                <th scope="col" className="bn-num">
                  Precisión
                </th>
              </tr>
            </thead>
            <tbody>
              {actividad.map((dia) => {
                const precision = precisionDe(dia);
                return (
                  <tr key={dia.dia}>
                    <th scope="row">{diaCorto(dia.dia)}</th>
                    <td className="bn-num">{dia.partidas}</td>
                    <td className="bn-num">{dia.intentos > 0 ? `${dia.aciertos} de ${dia.intentos}` : '—'}</td>
                    <td className="bn-num">{precision === null ? '—' : `${precision} %`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
