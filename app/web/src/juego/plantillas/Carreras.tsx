import { Chispas, Panorama, Lienzo, clase, clave, resueltos } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

const PUBLICO = Array.from({ length: 24 }, (_, i) => ({ x: 125 + (i % 12) * 7.2 + (i >= 12 ? 3.6 : 0), y: i >= 12 ? 40 : 34, tono: (i * 5 + (i >= 12 ? 2 : 0)) % 4 }));
const SETO = `M0 52V44${'q8-9 16 0'.repeat(20)}V52z`;

/**
 * Un circuito con graderío y un control por desafío. El vehículo pasa un control cada vez que se cierra
 * un desafío; el impulso (estela, llama y marcador) sale de la racha de aciertos seguidos, nunca del
 * tiempo. Fallar lo frena.
 */
function Escena(props: PropsEscena) {
  const { pasos, reaccion } = props;
  const tramo = 264 / Math.max(1, pasos.length);
  const x = (i: number) => 24 + (i + 1) * tramo;
  const cerrados = pasos.filter((p) => p.estado === 'resuelto' || p.estado === 'no_resuelto').length;
  // Aciertos seguidos hasta el último desafío cerrado.
  let racha = 0;
  for (let i = pasos.length - 1; i >= 0; i--) {
    const estado = pasos[i]!.estado;
    if (estado === 'pendiente' || estado === 'actual') continue;
    if (estado !== 'resuelto') break;
    racha += 1;
  }
  // Un fallo frena: mientras dura, el impulso se pierde.
  const frena = reaccion?.tipo === 'fallo';
  if (frena) racha = 0;
  const impulso = Math.min(racha, 3);
  const coche = 24 + cerrados * tramo;
  return (
    <Lienzo nombre="pista" descripcion={`Pista de carreras. ${resueltos(pasos)} de ${pasos.length} controles superados. ${frena ? 'El vehículo frena' : `Impulso: racha de ${racha} ${racha === 1 ? 'acierto' : 'aciertos'}`}.`}>
      <circle cx="250" cy="14" r="17" className="jg-i-halo" />
      <circle cx="250" cy="14" r="8" className="jg-i-sol" />
      <path d="M62 14a5.5 5.5 0 0 1 10-3 4.5 4.5 0 0 1 8 2 3.6 3.6 0 0 1 1 7H65a4 4 0 0 1-3-6z" className="jg-i-nube" />
      <Panorama>
        <path d="M0 48l40-24 30 14 34-22 40 26 36-18 44 20 40-16 56 18v6z" className="jg-i-lejos" />

        <path d="M116 30l4-7h92l4 7z" className="jg-grada-techo" />
        <path d="M120 23V13M212 23V13M166 23V11" className="jg-control-palo" />
        <path d="M120 13h9l-3 2.6 3 2.6h-9zM212 13h9l-3 2.6 3 2.6h-9zM166 11h9l-3 2.6 3 2.6h-9z" className="jg-e-oro" />
        <rect x="119" y="30" width="94" height="17" className="jg-grada" />
        {PUBLICO.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="2.3" className={`jg-publico jg-publico-${p.tono}`} />)}
        <path d={SETO} className="jg-i-colina" />

        <rect x="-2" y="52" width="324" height="35" className="jg-pista-asfalto" />
        <path d="M-2 52.5H322M-2 86.5H322" className="jg-pista-borde" />
        <path d="M-2 52.5H322M-2 86.5H322" className="jg-pista-borde-rojo" />
        <path d="M8 69.5H312" className="jg-pista-raya" />
        <path d="M-2 87.5h324v10H-2z" className="jg-i-prado" />
      </Panorama>
      <path d="M24 54V85" className="jg-pista-salida" />
      <g className="jg-e-papel">
        {[0, 1, 2, 3].map((f) => <rect key={f} x={288 + (f % 2) * 6} y={54 + f * 7.75} width="6" height="7.75" />)}
      </g>
      <g className="jg-pista-negro">
        {[0, 1, 2, 3].map((f) => <rect key={f} x={294 - (f % 2) * 6} y={54 + f * 7.75} width="6" height="7.75" />)}
      </g>
      <path d="M294 52V20" className="jg-control-palo" />
      <g transform="translate(294 20)">
        <rect width="18" height="12" className="jg-e-papel" />
        <path d="M0 0h6v4H0zM12 0h6v4h-6zM6 4h6v4H6zM0 8h6v4H0zM12 8h6v4h-6z" className="jg-pista-negro" />
      </g>

      <rect x="4" y="4" width="48" height="19" rx="9.5" className="jg-i-vidrio" />
      {[0, 1, 2].map((i) => <path key={i} d="M0 0l6.5 5.5L0 11" transform={`translate(${13 + i * 12} 8)`} className={`jg-impulso${i < racha ? ' jg-impulso-lleno' : ''}`} />)}

      {pasos.map((_, i) => (
        <g key={i} transform={`translate(${x(i) - (i === pasos.length - 1 ? 8 : 0)} 0)`}>
          <g key={clave(props, i)} className={clase(props, i)}>
            <path d="M0 52V28" className="jg-control-palo" />
            <path d="M0 28h13l-4.5 5.5L13 39H0z" className="jg-control" />
          </g>
        </g>
      ))}
      {frena && reaccion?.evento === 'obstaculo' && <path key={reaccion?.sello} d="M-5 0l5-12 5 12z" transform={`translate(${Math.min(300, coche + 36)} 84)`} className="jg-obstaculo" />}

      <g className="jg-ficha-mundo jg-ficha-lenta" style={{ transform: `translate(${coche}px, 78px)` }}>
        <g key={reaccion?.sello ?? 0} className={`jg-pers${frena ? ' jg-tiembla' : reaccion ? ' jg-acelera' : ''}`}>
          <ellipse cy="6.5" rx="24" ry="2.4" className="jg-i-sombra" />
          {Array.from({ length: impulso }, (_, i) => <path key={i} d={`M${-28 - i * 3} ${-11 + i * 5}h${-10 - i * 4}`} className="jg-estela" />)}
          {impulso > 0 && !frena && <path d="M-23 -5l-9 2.5 9 2.5z" className="jg-coche-llama" />}
          <path d="M-23 -9v-7h6v2.4h-2.4V-9z" className="jg-coche-aleron" />
          <path d="M-23 1v-6q0-4 4-4h9l5-7.5h9l9 7.5h5q6 0 6 5v5z" className="jg-coche" />
          <path d="M-21 -3.6h43" className="jg-coche-franja" />
          <path d="M-3 -10l3.6-5h5.4l6 5z" className="jg-coche-vidrio" />
          <circle cx="3.4" cy="-11.4" r="3" className="jg-coche-casco" />
          <path d="M3.6 -12h3" className="jg-coche-visera" />
          {frena && <rect x="-24.5" y="-7" width="3" height="5" rx="1" className="jg-coche-freno" />}
          <circle cx="-12" cy="1.5" r="5" className="jg-coche-rueda" />
          <circle cx="12" cy="1.5" r="5" className="jg-coche-rueda" />
          <circle cx="-12" cy="1.5" r="1.7" className="jg-coche-eje" />
          <circle cx="12" cy="1.5" r="1.7" className="jg-coche-eje" />
        </g>
      </g>
      <Chispas reaccion={reaccion} x={Math.min(300, coche + 8)} y={56} />
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'carreras',
  Escena,
  paso: 'Control',
  alAcertar: {
    impulso: 'Tu racha de aciertos le da más impulso al vehículo.',
    avanzar: 'El vehículo pasa el control.',
    otro: 'La carrera sigue.',
  },
  alFallar: 'El vehículo frena un poco, pero sigue en carrera: aquí no corre ningún reloj.',
};
