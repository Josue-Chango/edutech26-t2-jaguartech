// El escenario es la ambientación: una paleta (en juego.css, clase jg-esc-<clave>) y un fondo dibujado.

import type { ReactNode } from 'react';
import { ESCENARIOS } from '../../../compartido/juego.ts';
import type { Escenario, Recurso } from '../../../compartido/juego.ts';

export type ClaveEscenario = Escenario | 'neutro';

/**
 * "biblioteca:escenarios/laboratorio" -> "laboratorio". Se acepta también una variante con sufijo
 * ("laboratorio_antiguo"); cualquier otra cosa cae en el escenario neutro.
 */
export function claveEscenario(recurso: Recurso | undefined): ClaveEscenario {
  const nombre = /^biblioteca:escenarios\/(.+)$/.exec(recurso ?? '')?.[1];
  if (!nombre) return 'neutro';
  const exacto = ESCENARIOS.find((e) => e === nombre);
  if (exacto) return exacto;
  // La clave más larga primero: "biblioteca_antigua" antes que cualquier prefijo más corto.
  return [...ESCENARIOS].sort((a, b) => b.length - a.length).find((e) => nombre.startsWith(e)) ?? 'neutro';
}

const estrellas = [[30, 40], [90, 120], [150, 30], [210, 150], [280, 60], [340, 190], [60, 220], [370, 110], [240, 260], [120, 280], [320, 290], [20, 150]];

const DIBUJOS: Record<ClaveEscenario, ReactNode> = {
  neutro: (
    <g className="jg-f-trazo">
      <path d="M0 250h400M0 280h400" />
      <circle cx="330" cy="70" r="36" />
      <path d="M40 60l30 50h-60z" />
      <rect x="150" y="150" width="50" height="50" rx="6" transform="rotate(12 175 175)" />
    </g>
  ),
  laboratorio: (
    <>
      <g className="jg-f-trazo">
        <path d="M0 230h400" />
        <path d="M60 230v-70l-26-0M94 230v-70" />
        <path d="M52 110h28v40l26 62a12 12 0 0 1-11 18H37a12 12 0 0 1-11-18l26-62z" />
        <path d="M300 130h24v46a30 30 0 1 1-24 0z" />
        <path d="M180 60h18v110a9 9 0 0 1-18 0z" />
      </g>
      <g className="jg-f-luz">
        <path d="M36 200h60l10 22a6 6 0 0 1-6 8H32a6 6 0 0 1-6-8z" />
        <circle cx="312" cy="204" r="22" />
        <circle cx="189" cy="40" r="5" /><circle cx="204" cy="22" r="3" /><circle cx="318" cy="112" r="4" /><circle cx="70" cy="92" r="4" />
      </g>
    </>
  ),
  selva: (
    <>
      <g className="jg-f-masa">
        <path d="M-10 300c20-90 60-130 110-140-30 40-40 90-40 140z" />
        <path d="M410 300c-10-100-50-150-120-170 40 50 50 110 50 170z" />
        <path d="M-10 0h140c-30 50-80 70-140 60z" />
        <path d="M410 0H260c20 44 80 72 150 50z" />
      </g>
      <g className="jg-f-trazo">
        <path d="M150 0c10 60-10 90 0 150M240 0c-6 40 8 70 0 110" />
        <path d="M150 150c-14 4-22 14-22 26 14-2 22-12 22-26zM240 110c14 4 22 14 22 26-14-2-22-12-22-26z" />
      </g>
      <g className="jg-f-luz"><circle cx="200" cy="210" r="5" /><circle cx="90" cy="120" r="4" /><circle cx="310" cy="90" r="4" /></g>
    </>
  ),
  espacio: (
    <>
      <g className="jg-f-luz">{estrellas.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2.6 : 1.6} />)}</g>
      <g className="jg-f-masa"><circle cx="330" cy="230" r="60" /></g>
      <g className="jg-f-trazo"><ellipse cx="330" cy="230" rx="92" ry="20" transform="rotate(-18 330 230)" /><circle cx="70" cy="70" r="22" /><path d="M56 62a22 22 0 0 0 30 22" /></g>
    </>
  ),
  biblioteca_antigua: (
    <>
      <g className="jg-f-trazo">
        <path d="M0 90h400M0 180h400M0 270h400" />
        <path d="M130 0v300M270 0v300" />
      </g>
      <g className="jg-f-masa">
        {[10, 30, 46, 70, 92, 150, 172, 196, 222, 290, 312, 340, 362].map((x, i) => (
          <rect key={x} x={x} y={i % 2 ? 34 : 24} width={i % 3 === 0 ? 18 : 14} height={i % 2 ? 56 : 66} rx="2" />
        ))}
        {[18, 44, 66, 96, 144, 166, 200, 236, 282, 306, 330, 366].map((x, i) => (
          <rect key={x} x={x} y={i % 2 ? 118 : 126} width={i % 3 === 1 ? 20 : 14} height={i % 2 ? 62 : 54} rx="2" />
        ))}
      </g>
      <g className="jg-f-luz"><path d="M196 214c8 10 12 18 4 28-10-8-10-18-4-28z" /><rect x="194" y="242" width="12" height="28" rx="2" /></g>
    </>
  ),
  taller: (
    <>
      <g className="jg-f-trazo">
        <circle cx="70" cy="80" r="34" /><circle cx="70" cy="80" r="12" />
        <path d="M70 34v-12M70 138v-12M24 80H12M128 80h-12M38 48l-8-8M110 120l-8-8M38 112l-8 8M110 40l-8 8" />
        <circle cx="330" cy="210" r="46" /><circle cx="330" cy="210" r="16" />
        <path d="M0 270h400" />
        <path d="M180 60l60 60M240 60l-60 60" />
      </g>
      <g className="jg-f-masa"><rect x="150" y="230" width="100" height="40" rx="4" /><rect x="20" y="200" width="60" height="70" rx="4" /></g>
      <g className="jg-f-luz"><circle cx="210" cy="90" r="6" /><rect x="186" y="244" width="28" height="8" rx="4" /></g>
    </>
  ),
  oceano: (
    <>
      <g className="jg-f-trazo">
        <path d="M0 50c34-22 66 22 100 0s66 22 100 0 66 22 100 0 66 22 100 0" />
        <path d="M0 90c34-22 66 22 100 0s66 22 100 0 66 22 100 0 66 22 100 0" />
        <path d="M60 300c-10-40 16-60 4-100M84 300c12-30-10-50 2-80M330 300c10-44-18-64-4-110" />
      </g>
      <g className="jg-f-masa"><path d="M250 190c26-22 60-22 82 0-22 22-56 22-82 0zm-22-18v36l22-18z" /><path d="M0 300c60-30 130-20 190 0z" /></g>
      <g className="jg-f-luz"><circle cx="150" cy="150" r="6" /><circle cx="166" cy="124" r="4" /><circle cx="300" cy="130" r="5" /><circle cx="40" cy="170" r="4" /></g>
    </>
  ),
};

/** Lo que comparten todos los cielos: resplandor, nubes, destellos e islas flotantes al fondo. */
const CIELO = (
  <>
    <ellipse cx="200" cy="40" rx="190" ry="90" className="jg-f-halo" />
    <g className="jg-f-nube">
      <path d="M22 84a14 14 0 0 1 26-6 11 11 0 0 1 20 4 9 9 0 0 1 2 18H26a10 10 0 0 1-4-16z" />
      <path d="M300 46a12 12 0 0 1 22-5 10 10 0 0 1 18 4 8 8 0 0 1 1 15h-38a9 9 0 0 1-3-14z" />
      <path d="M150 262a10 10 0 0 1 19-4 8 8 0 0 1 14 3 7 7 0 0 1 1 13h-31a8 8 0 0 1-3-12z" />
    </g>
    <g>
      <path d="M-6 190h70c-4 16-14 30-24 40-6 6-12 2-16-4-10-10-22-20-30-36z" className="jg-f-isla-roca" />
      <path d="M-10 186c0-8 12-12 40-12s40 4 40 12-12 8-40 8-40 0-40-8z" className="jg-f-isla-pasto" />
      <path d="M330 150h76c-6 18-16 30-28 42-6 6-12 2-16-6-10-10-24-20-32-36z" className="jg-f-isla-roca" />
      <path d="M324 146c0-8 14-12 42-12s44 4 44 12-14 8-44 8-42 0-42-8z" className="jg-f-isla-pasto" />
    </g>
    <g>
      {[[52, 30], [118, 58], [262, 24], [372, 96], [16, 132], [206, 110], [288, 226], [96, 244]].map(([x, y], i) => (
        <path key={i} className="jg-f-destello" d={`M${x} ${y! - 5}l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z`} />
      ))}
    </g>
  </>
);

export function FondoEscenario({ clave }: { clave: ClaveEscenario }) {
  return (
    <svg className="jg-fondo" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {CIELO}
      {DIBUJOS[clave]}
    </svg>
  );
}
