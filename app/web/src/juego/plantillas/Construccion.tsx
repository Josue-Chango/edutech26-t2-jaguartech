import { Lienzo, descripcion, clase, clave } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

/** Un puente entre dos orillas: cada acierto levanta un tramo. */
function Escena(props: PropsEscena) {
  const { pasos, actual } = props;
  const ancho = 232 / Math.max(1, pasos.length);
  const x = (i: number) => 44 + i * ancho;
  return (
    <Lienzo nombre="puente" descripcion={`Puente en obras. ${descripcion(pasos, 'tramo levantado', 'tramos levantados')}.`}>
      <path d="M0 96V52h36l8 10v34zM320 96V52h-36l-8 10v34z" className="jg-e-tierra" />
      <path d="M-2 49h38a3 3 0 0 1 0 6H-2zM322 49h-38a3 3 0 0 0 0 6h38z" className="jg-e-pasto" />
      <path d="M44 84c12-6 22 6 34 0s22 6 34 0 22 6 34 0 22 6 34 0 22 6 34 0 22 6 34 0 22 6 28 0" className="jg-e-linea jg-e-tenue" />
      <path d="M36 50V26M284 50V26" className="jg-e-linea" />
      <path d="M36 26l-8 6h8zM284 26l8 6h-8z" className="jg-e-acento" />
      {pasos.map((_, i) => (
        <g key={i} transform={`translate(${x(i)} 0)`}>
          <g key={clave(props, i)} className={clase(props, i)}>
            <path d={`M1 60c${ancho / 4} 14 ${(ancho * 3) / 4 - 2} 14 ${ancho - 2} 0`} className="jg-tramo-arco" />
            <rect x="1" y="50" width={Math.max(2, ancho - 2)} height="9" rx="2" className="jg-tramo-tabla" />
          </g>
        </g>
      ))}
      <g className="jg-ficha-mundo" style={{ transform: `translateX(${x(Math.min(actual, pasos.length - 1)) + ancho / 2}px)` }}>
        <path d="M-2.5 44l-1.5 5M2.5 44l1.5 5" className="jg-heroe-pierna" />
        <rect x="-5" y="35" width="10" height="10" rx="3" className="jg-heroe-cuerpo" />
        <circle cy="30" r="5.5" className="jg-heroe-cabeza" />
        <path d="M-5.6 29.5a5.6 5.6 0 0 1 11.2 0c-2-2.6-4-3-6-1.6-2 1.2-3.6 1.4-5.2 1.6z" className="jg-heroe-pelo" />
        <circle cx="2.2" cy="30.6" r="0.9" className="jg-heroe-ojo" />
      </g>
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'construccion',
  Escena,
  paso: 'Tramo',
  alAcertar: {
    construir_tramo: 'Se levanta un tramo del puente.',
    completar_pieza: 'La pieza queda firme en su sitio.',
    otro: 'La obra avanza.',
  },
  alFallar: 'El tramo todavía no se sostiene.',
};
