import { Chispas, Panorama, Heroe, Lienzo, Reactivo, descripcion, clase, clave, resueltos } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

/** Una pieza suelta de 10 x 10, con su lengüeta. */
const SUELTA = 'M0 0h10v3.2a1.9 1.9 0 1 1 0 3.6V10H0z';
const SUELTAS = [[258, 82, -14], [280, 86, 22], [300, 80, -32], [14, 86, 16], [244, 88, 8]] as const;

/** Contorno de una pieza del cuadro: lengüeta a la derecha y abajo cuando tiene vecina. */
function forma(w: number, h: number, derecha: boolean, abajo: boolean): string {
  const t = Math.min(w, h) * 0.15;
  return `M0 0H${w}${derecha ? `V${h / 2 - t}a${t} ${t} 0 1 1 0 ${2 * t}` : ''}V${h}${abajo ? `H${w / 2 + t}a${t} ${t} 0 1 1 ${-2 * t} 0` : ''}H0z`;
}

/** Un caballete en la colina: cada acierto encaja una pieza y deja ver esa parte del cuadro. */
function Escena(props: PropsEscena) {
  const { pasos, actual, reaccion } = props;
  const n = pasos.length;
  const columnas = Math.max(1, Math.min(n, Math.ceil(Math.sqrt(n * 2))));
  const filas = Math.ceil(n / columnas);
  const alto = 62 / filas;
  const faltan = n - resueltos(pasos);
  const celda = (i: number) => {
    const f = Math.floor(i / columnas);
    // La última fila se estira para que no queden huecos sin pieza.
    const enFila = f === filas - 1 ? n - f * columnas : columnas;
    const w = 136 / enFila;
    const c = i % columnas;
    return { x: 100 + c * w, y: 10 + f * alto, w, derecha: c < enFila - 1, abajo: f < filas - 1 };
  };
  const viva = celda(Math.max(0, Math.min(actual, n - 1)));
  return (
    <Lienzo nombre="cuadro" descripcion={`Rompecabezas en un caballete. ${descripcion(pasos, 'pieza encajada', 'piezas encajadas')}.`}>
      <circle cx="38" cy="22" r="21" className="jg-i-halo" />
      <circle cx="38" cy="22" r="10" className="jg-i-sol" />
      <path d="M262 20a7 7 0 0 1 13-3 5.5 5.5 0 0 1 10 2 4.5 4.5 0 0 1 1 8.6h-31a5 5 0 0 1-3-7.6z" className="jg-i-nube" />
      <Panorama>
        <path d="M0 74l28-26 20 14 24-28 26 30h124l26-34 30 30 24-18 18 12v42H0z" className="jg-i-lejos" />
        <path d="M0 82c40-16 80-12 120-4h80c40-10 80-10 120-2v20H0z" className="jg-i-colina" />
        <path d="M-2 90c50-8 110-7 162-4s110 1 162-4v16H-2z" className="jg-i-prado" />
        <g className="jg-i-flor"><circle cx="76" cy="90" r="1.8" /><circle cx="216" cy="92" r="1.8" /><circle cx="30" cy="92" r="1.6" /></g>
      </Panorama>
      <path d="M298 70v16" className="jg-i-palo" />
      <circle cx="298" cy="62" r="11" className="jg-i-copa" />
      <circle cx="294" cy="58" r="4" className="jg-i-copa-luz" />

      <path d="M112 76l-9 17M224 76l9 17M168 80v13" className="jg-i-palo" />
      <rect x="92" y="4" width="152" height="74" rx="5" className="jg-cuadro-marco" />
      <rect x="90" y="76" width="156" height="5" rx="2.5" className="jg-e-madera" />
      <svg x="100" y="10" width="136" height="62" viewBox="0 0 136 62" preserveAspectRatio="none">
        <rect width="136" height="62" fill="#6fcbff" />
        <rect y="24" width="136" height="24" fill="#c4eeff" opacity="0.75" />
        <circle cx="108" cy="15" r="14" fill="#fff3b0" opacity="0.6" />
        <circle cx="108" cy="15" r="8.5" fill="#ffd23f" />
        <path d="M12 16a5 5 0 0 1 9-2 4 4 0 0 1 7 2 3 3 0 0 1 0 6H13a3.5 3.5 0 0 1-1-6z" fill="#fff" />
        <path d="M70 48l28-24 38 24z" fill="#a595ff" />
        <path d="M0 48l22-27 16 16 20-25 28 36z" fill="#7a68ee" />
        <path d="M22 21l-7 9 6-2 3 3 3-4 3 2zM58 12l-8 10 6-2 3 4 4-4 5 4z" fill="#fff" />
        <path d="M0 62V47c24-8 46 2 70 0s44-8 66-2v17z" fill="#34d27c" />
        <path d="M0 62v-7c30-6 60 2 90-1 20-2 34-4 46-2v10z" fill="#1fae62" />
        <ellipse cx="100" cy="53" rx="24" ry="4.5" fill="#35b8ff" />
        <path d="M84 53h14M102 51h12" stroke="#fff" strokeWidth="1" strokeLinecap="round" opacity="0.7" />
        <rect x="27" y="42" width="13" height="10" fill="#ffb26b" />
        <path d="M24 43l9.5-8 9.5 8z" fill="#e2445c" />
        <rect x="31.5" y="46" width="4" height="6" fill="#7a4a2a" />
        <rect x="55" y="45" width="3" height="8" fill="#7a4a2a" />
        <circle cx="56.5" cy="41" r="7" fill="#169a52" />
      </svg>
      {pasos.map((_, i) => {
        const { x, y, w, derecha, abajo } = celda(i);
        const d = forma(w, alto, derecha, abajo);
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <path d={d} className="jg-pieza-linea" />
            <g key={clave(props, i)} className={clase(props, i)}>
              <path d={d} className="jg-pieza-tapa" />
              <circle cx={w / 2} cy={alto / 2} r={Math.min(w, alto) / 6} className="jg-pieza-boton" />
            </g>
          </g>
        );
      })}
      <rect x="100" y="10" width="136" height="62" className="jg-cuadro-filo" />

      {SUELTAS.slice(0, Math.max(0, faltan - 1)).map(([x, y, giro], i) => (
        <path key={i} d={SUELTA} transform={`translate(${x} ${y}) rotate(${giro})`} className={`jg-pieza-suelta jg-et-${i % 6}`} />
      ))}
      <Reactivo reaccion={reaccion} x={56} y={91}>
        <Heroe escala={1.5}>
          {faltan > 0 && <path d={SUELTA} transform="translate(7.5 -22) rotate(-10) scale(0.8)" className="jg-pieza-suelta jg-et-1" />}
        </Heroe>
      </Reactivo>
      <Chispas reaccion={reaccion} x={viva.x + viva.w / 2} y={viva.y + alto / 2} />
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'rompecabezas',
  Escena,
  paso: 'Pieza',
  alAcertar: {
    completar_pieza: 'La pieza encaja y se ve un poco más del cuadro.',
    otro: 'Una pieza más en su lugar.',
  },
  alFallar: 'Esa pieza todavía no encaja.',
};
