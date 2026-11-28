import { Chispas, Panorama, Lienzo, Reactivo, cerrados, descripcion, clase, clave, pieDe, repartir } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

const ARBUSTOS = `M0 48V36${'q10-13 20 0'.repeat(16)}V48z`;

/** La rana que cruza el estanque, con las patas en el origen. */
function Rana() {
  return (
    <g>
      <path d="M-6 -3l-5 3h4M6 -3l5 3h-4" className="jg-rana-pata" />
      <ellipse cy="-5.5" rx="8" ry="5.5" className="jg-rana-cuerpo" />
      <ellipse cy="-3.6" rx="4.6" ry="3" className="jg-rana-panza" />
      <circle cx="-4" cy="-11" r="3.2" className="jg-rana-cuerpo" />
      <circle cx="4" cy="-11" r="3.2" className="jg-rana-cuerpo" />
      <circle cx="-4" cy="-11.3" r="1.9" className="jg-buho-ojo" />
      <circle cx="4" cy="-11.3" r="1.9" className="jg-buho-ojo" />
      <circle cx="-3.6" cy="-11.3" r="0.95" className="jg-buho-pupila" />
      <circle cx="4.4" cy="-11.3" r="0.95" className="jg-buho-pupila" />
      <path d="M-3 -6.6q3 2.4 6 0" className="jg-rana-boca" />
    </g>
  );
}

/** Un estanque al atardecer: una rana cruza de piedra en piedra; cada acierto enciende la siguiente. */
function Escena(props: PropsEscena) {
  const { pasos, actual, reaccion } = props;
  const n = pasos.length;
  const xs = repartir(n, 36, 284);
  const y = (i: number) => 70 + 6 * Math.sin(i * 1.4);
  const rx = Math.min(15, 112 / Math.max(1, n));
  const pie = pieDe(props);
  const final = n > 0 && cerrados(pasos) === n;
  const viva = Math.max(0, Math.min(actual, n - 1));
  const rana = final ? { x: 306, y: 60 } : pie < 0 ? { x: 13, y: 60 } : { x: xs[pie]!, y: y(pie) - 1 };
  return (
    <Lienzo nombre="camino" descripcion={`Estanque con un camino de piedras. ${descripcion(pasos, 'piedra encendida', 'piedras encendidas')}.`}>
      <circle cx="250" cy="20" r="22" className="jg-i-halo" />
      <circle cx="250" cy="20" r="10.5" className="jg-i-sol" />
      <path d="M96 18a6 6 0 0 1 11-3 5 5 0 0 1 9 2 4 4 0 0 1 1 7.6H99a4.5 4.5 0 0 1-3-6.6z" className="jg-i-nube" />
      <Panorama>
        <path d="M0 46l34-22 26 14 30-20 36 24 30-14 40 16 36-20 40 18 48-12v18z" className="jg-i-lejos" />
        <path d={ARBUSTOS} className="jg-i-colina" />
        <rect x="-2" y="46" width="324" height="52" className="jg-i-agua" />
        <rect x="-2" y="46" width="324" height="9" className="jg-agua-orilla" />
        <path d="M236 52h28M228 58h44M240 64h20" className="jg-agua-reflejo" />
        <path d="M40 54h14M130 52h18M196 90h16M70 92h12M276 88h14" className="jg-i-raya" />
        <g className="jg-nenufar">
          <path d="M118 90a8 3 0 1 0 2-1.6l-2 1.6zM214 53a6 2.2 0 1 0 1.6-1.2l-1.6 1.2zM62 55a5 1.9 0 1 0 1.4-1l-1.4 1z" />
        </g>
        <circle cx="124" cy="88.5" r="2" className="jg-i-flor" />
      </Panorama>

      <rect x="-640" y="60" width="640" height="38" className="jg-e-tierra" />
      <rect x="-640" y="57" width="640" height="8" className="jg-e-pasto" />
      <rect x="320" y="60" width="640" height="38" className="jg-e-tierra" />
      <rect x="320" y="57" width="640" height="8" className="jg-e-pasto" />
      <path d="M-2 98V60h17c9 0 13 7 11 15-2 9-8 16-10 23z" className="jg-e-tierra" />
      <path d="M-3 57h20a4 4 0 0 1 0 8H-3z" className="jg-e-pasto" />
      <path d="M322 98V60h-22c-9 0-13 7-11 15 2 9 8 16 10 23z" className="jg-e-tierra" />
      <path d="M323 57h-25a4 4 0 0 0 0 8h25z" className="jg-e-pasto" />
      <path d="M5 58V38M10 58V44" className="jg-junco-tallo" />
      <path d="M5 38v-8M10 44v-7" className="jg-junco" />
      <path d="M316 58V34" className="jg-libro-asta" />
      <path d="M316 34h-12l4 4-4 4h12z" className="jg-e-oro" />

      {pasos.slice(0, -1).map((p, i) => (
        <path
          key={`t${i}`} d={`M${xs[i]} ${y(i) - 3}Q${(xs[i]! + xs[i + 1]!) / 2} ${Math.min(y(i), y(i + 1)) - 20} ${xs[i + 1]} ${y(i + 1) - 3}`}
          className={`jg-brinco${p.estado === 'resuelto' ? ' jg-brinco-hecho' : ''}`}
        />
      ))}
      {pasos.map((_, i) => (
        <g key={i} transform={`translate(${xs[i]} ${y(i)})`}>
          <ellipse cy={rx * 0.34} rx={rx * 1.25} ry={rx * 0.42} className="jg-roca-onda" />
          <g key={clave(props, i)} className={clase(props, i)}>
            <ellipse cy={rx * 0.3} rx={rx} ry={rx * 0.42} className="jg-roca-lado" />
            <ellipse rx={rx} ry={rx * 0.42} className="jg-roca" />
            <ellipse cy={-rx * 0.03} rx={rx * 0.56} ry={rx * 0.2} className="jg-roca-luz" />
          </g>
        </g>
      ))}
      <Reactivo reaccion={reaccion} x={rana.x} y={rana.y}>
        <Rana />
      </Reactivo>
      <Chispas reaccion={reaccion} x={xs[viva] ?? 160} y={y(viva) - 8} />
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'secuencias',
  Escena,
  paso: 'Paso',
  alAcertar: {
    completar_pieza: 'Se enciende la siguiente piedra del camino.',
    avanzar: 'Das un paso más por el camino.',
    otro: 'El camino sigue.',
  },
  alFallar: 'La piedra todavía no se enciende.',
};
