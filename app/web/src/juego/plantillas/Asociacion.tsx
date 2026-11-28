import { Chispas, Panorama, Heroe, Lienzo, Reactivo, descripcion, clase, clave, repartir } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

const POLVO = [[78, 40], [118, 70], [168, 34], [214, 74], [262, 38], [300, 70], [140, 6], [236, 4]] as const;

/** Estrella de cuatro puntas centrada en (x, y). */
const estrella = (x: number, y: number, r: number) => `M${x} ${y - r}l${r * 0.3} ${r * 0.7} ${r * 0.7} ${r * 0.3} ${-r * 0.7} ${r * 0.3} ${-r * 0.3} ${r * 0.7} ${-r * 0.3} ${-r * 0.7} ${-r * 0.7} ${-r * 0.3} ${r * 0.7} ${-r * 0.3}z`;

/**
 * Un mirador de noche: cada pareja es una estrella y su planeta. Al acertar se tiende un hilo de luz
 * entre los dos y, enlace a enlace, se va dibujando la constelación.
 */
function Escena(props: PropsEscena) {
  const { pasos, actual, reaccion } = props;
  const n = pasos.length;
  const xs = repartir(n, 82, 310);
  const r = Math.min(6.5, 84 / Math.max(1, n));
  const arriba = (i: number) => ({ x: xs[i]!, y: 15 + (i % 2) * 9 });
  const abajo = (i: number) => ({ x: xs[i]! + (i % 2 ? -1 : 1) * Math.min(12, 96 / Math.max(1, n)), y: 51 + ((i + 1) % 2) * 9 });
  const viva = Math.max(0, Math.min(actual, n - 1));
  return (
    <Lienzo nombre="hilos" descripcion={`Constelación por unir. ${descripcion(pasos, 'enlace tendido', 'enlaces tendidos')}.`}>
      {POLVO.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 0.9 : 1.4} className="jg-i-estrella" />)}
      <Panorama>
        <path d="M56 96l32-20 24 12 30-22 34 24 28-14 30 16 26-18 30 12 30-10v20z" className="jg-i-lejos" />
        <path d="M0 96V68c22-10 46-10 62-2 16 8 24 18 34 30z" className="jg-cielo-colina" />
        <path d="M0 96v-7c60-6 120-4 180 0s100 2 140-2v9z" className="jg-cielo-suelo" />
      </Panorama>
      <path d="M100 90v-9" className="jg-i-palo" />
      <path d="M92 82l8-14 8 14z" className="jg-cielo-pino" />

      {pasos.slice(0, -1).map((p, i) => p.estado === 'resuelto' && pasos[i + 1]!.estado === 'resuelto' && (
        <path key={`c${i}`} d={`M${abajo(i).x} ${abajo(i).y}L${arriba(i + 1).x} ${arriba(i + 1).y}`} className="jg-hilo-cadena" />
      ))}
      {pasos.map((_, i) => {
        const a = arriba(i);
        const b = abajo(i);
        return (
          <g key={clave(props, i)} className={clase(props, i)}>
            <path d={`M${a.x} ${a.y}Q${(a.x + b.x) / 2 + 7} ${(a.y + b.y) / 2} ${b.x} ${b.y}`} pathLength={1} className="jg-hilo" />
            <circle cx={a.x} cy={a.y} r={r * 1.7} className="jg-astro-halo" />
            <path d={estrella(a.x, a.y, r * 1.25)} className="jg-astro" />
            <circle cx={b.x} cy={b.y} r={r * 1.6} className="jg-astro-halo" />
            <ellipse cx={b.x} cy={b.y} rx={r * 1.5} ry={r * 0.42} transform={`rotate(-20 ${b.x} ${b.y})`} className="jg-astro-anillo" />
            <circle cx={b.x} cy={b.y} r={r * 0.82} className="jg-astro" />
          </g>
        );
      })}

      <path d="M44 62l-8 14M44 62l9 14M44 62v14" className="jg-tele-pata" />
      <g transform="translate(44 60) rotate(-34)">
        <rect x="-12" y="-4.5" width="26" height="9" rx="2.5" className="jg-tele-tubo" />
        <rect x="12" y="-6" width="7" height="12" rx="2" className="jg-e-oro" />
        <rect x="-15" y="-3" width="4" height="6" rx="1" className="jg-e-oro" />
        <path d="M-6 -2.4h14" className="jg-i-raya" />
      </g>
      <Reactivo reaccion={reaccion} x={21} y={75}>
        <Heroe escala={1.25} />
      </Reactivo>
      <Chispas reaccion={reaccion} x={(arriba(viva).x + abajo(viva).x) / 2 || 200} y={34} />
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'asociacion',
  Escena,
  paso: 'Enlace',
  alAcertar: {
    completar_pieza: 'Un hilo de luz une dos ideas en el cielo.',
    otro: 'Otra relación queda unida en la constelación.',
  },
  alFallar: 'Ese hilo de luz todavía no llega.',
};
