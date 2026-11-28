import { Chispas, Lienzo, Reactivo, descripcion, clase, clave, repartir } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

const BAMBALINA = `M0 0H320V8${'q-20 11-40 0'.repeat(8)}z`;

/** El búho que cuida la mesa (la memoria del juego), con las patas en el origen. */
function Buho() {
  return (
    <g>
      <ellipse cy="0.5" rx="8" ry="1.8" className="jg-i-sombra" />
      <path d="M-9 -13c-4 4-4 9-1 12zM9 -13c4 4 4 9 1 12z" className="jg-buho-ala" />
      <ellipse cy="-11" rx="9.5" ry="11" className="jg-buho-cuerpo" />
      <path d="M-8.5 -18l-1.5-7 6 3.5zM8.5 -18l1.5-7-6 3.5z" className="jg-buho-cuerpo" />
      <ellipse cy="-7.5" rx="5.5" ry="6.5" className="jg-buho-panza" />
      <circle cx="-3.9" cy="-14.5" r="3.9" className="jg-buho-ojo" />
      <circle cx="3.9" cy="-14.5" r="3.9" className="jg-buho-ojo" />
      <circle cx="-3.4" cy="-14.5" r="1.7" className="jg-buho-pupila" />
      <circle cx="4.4" cy="-14.5" r="1.7" className="jg-buho-pupila" />
      <path d="M-1.7 -11.6h3.4L0 -8.6z" className="jg-e-oro" />
      <path d="M-4 0l1.5-2 1.5 2M1 0l1.5-2 1.5 2" className="jg-buho-pata" />
    </g>
  );
}

/** Un teatrillo de cartas: cada acierto da la vuelta a una carta grande y muestra su estrella. */
function Escena(props: PropsEscena) {
  const { pasos, actual, reaccion } = props;
  const n = pasos.length;
  const xs = repartir(n, 72, 306);
  const ancho = Math.min(34, 234 / Math.max(1, n) - 5);
  const alto = Math.min(50, ancho * 1.6);
  const viva = Math.max(0, Math.min(actual, n - 1));
  return (
    <Lienzo nombre="cartas" descripcion={`Mesa de cartas. ${descripcion(pasos, 'carta ganada', 'cartas ganadas')}.`}>
      <ellipse cx="186" cy="44" rx="130" ry="40" className="jg-telon-luz" />
      <path d="M0 0h34c-2 34-14 58-34 72zM320 0h-34c2 34 14 58 34 72z" className="jg-telon" />
      <path d="M12 0c0 24-4 44-12 58M24 0c-1 22-7 44-18 58M308 0c0 24 4 44 12 58M296 0c1 22 7 44 18 58" className="jg-telon-pliegue" />
      <path d={BAMBALINA} className="jg-telon-2" />
      <path d="M0 8.5q20 11 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0" className="jg-telon-fleco" />

      <g>{[40, 80, 120, 160, 200, 240, 280].map((x) => <circle key={x} cx={x} cy="10" r="2.2" className="jg-telon-foco" />)}</g>
      <path d="M34 74h252l34 22H0z" className="jg-mesa-fieltro" />
      <path d="M34 74h252" className="jg-mesa-canto" />
      <path d="M0 95.5h320" className="jg-mesa-borde" />

      {pasos.map((p, i) => (
        <g key={i} transform={`translate(${xs[i]} 0)`}>
          <ellipse cy="81" rx={ancho * 0.5} ry="2.4" className="jg-i-sombra" />
          <g transform={`translate(0 ${74 - alto / 2}) rotate(${i % 2 ? 3 : -3})`}>
            <g key={clave(props, i)} className={clase(props, i)}>
              <rect x={-ancho / 2 - 2.5} y={-alto / 2 - 2.5} width={ancho + 5} height={alto + 5} rx="6.5" className="jg-naipe-aro" />
              <rect x={-ancho / 2} y={-alto / 2} width={ancho} height={alto} rx="4.5" className="jg-naipe" />
              {p.estado === 'resuelto' ? (
                <g transform={`scale(${Math.min(1, ancho / 26)})`}>
                  <path d="M0-11l3.2 7.1 7.8.8-5.8 5.2 1.7 7.6L0 6l-6.9 3.9 1.7-7.6-5.8-5.2 7.8-.8z" className="jg-e-oro" />
                </g>
              ) : (
                <>
                  <rect x={-ancho / 2 + 3} y={-alto / 2 + 3} width={ancho - 6} height={alto - 6} rx="2.5" className="jg-naipe-cenefa" />
                  <path d={`M0 ${-ancho * 0.3}l${ancho * 0.24} ${ancho * 0.3} ${-ancho * 0.24} ${ancho * 0.3} ${-ancho * 0.24} ${-ancho * 0.3}z`} className="jg-naipe-rombo" />
                </>
              )}
            </g>
          </g>
        </g>
      ))}

      <Reactivo reaccion={reaccion} x={38} y={80}>
        <Buho />
      </Reactivo>
      <Chispas reaccion={reaccion} x={xs[viva] ?? 180} y={74 - alto / 2} />
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'memoria',
  Escena,
  paso: 'Mesa',
  alAcertar: {
    completar_pieza: 'Ganas una carta con estrella.',
    otro: 'Otra carta para tu colección.',
  },
  alFallar: 'Las cartas se vuelven a tapar.',
};
