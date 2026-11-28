import { Lienzo, descripcion, clase, clave, repartir } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

const ALTURAS = [62, 48, 56, 40];

/** Un personaje cruza de la orilla a la bandera: cada acierto levanta la plataforma siguiente. */
function Escena(props: PropsEscena) {
  const { pasos, actual, reaccion } = props;
  const xs = repartir(pasos.length, 30, 286);
  const ancho = Math.max(10, Math.min(40, 256 / Math.max(1, pasos.length) - 6));
  const y = (i: number) => ALTURAS[i % ALTURAS.length]!;
  // El personaje está sobre el último tramo cerrado; el que se está resolviendo aún no existe.
  const enCurso = pasos[actual]?.estado;
  const pie = enCurso === 'resuelto' || enCurso === 'no_resuelto' ? actual : actual - 1;
  const recogidos = pasos.filter((p) => p.estado === 'resuelto' && p.alAcertar === 'recoger_objeto').length;
  const tropiezo = reaccion?.tipo === 'fallo' && (reaccion.evento === 'obstaculo' || reaccion.evento === 'retroceder');
  return (
    <Lienzo nombre="plataformas" descripcion={`Camino de plataformas. ${descripcion(pasos, 'plataforma levantada', 'plataformas levantadas')}${recogidos ? `. Objetos recogidos: ${recogidos}` : ''}.`}>
      <path d="M0 96V74h24l5 8v14zM320 96V60h-26l-5 8v28z" className="jg-e-tierra" />
      <path d="M-2 71h26a3 3 0 0 1 0 6H-2zM322 57h-28a3 3 0 0 0 0 6h28z" className="jg-e-pasto" />
      <path d="M28 90c14-5 24 5 38 0s24 5 38 0 24 5 38 0 24 5 38 0 24 5 38 0 24 5 38 0 20 4 34 0" className="jg-e-linea jg-e-tenue" />
      <path d="M306 58V30" className="jg-e-linea" />
      <path d="M306 30l-14 6 14 6z" className="jg-e-oro" />
      {Array.from({ length: recogidos }, (_, i) => <circle key={i} cx={10 + i * 11} cy="10" r="4" className="jg-e-oro jg-e-premio" />)}
      {pasos.map((p, i) => (
        <g key={i} transform={`translate(${xs[i]} ${y(i)})`}>
          {p.alAcertar === 'recoger_objeto' && p.estado !== 'resuelto' && <circle cy="-18" r="5.5" className="jg-moneda" />}
          <g key={clave(props, i)} className={clase(props, i)}>
            <path d={`M${-ancho / 2 + 4} 7v${90 - y(i)}M${ancho / 2 - 4} 7v${90 - y(i)}`} className="jg-plat-pilar" />
            <path d={`M${-ancho / 2 + 2} 5h${ancho - 4}l-3 7q${-(ancho - 10) / 2} 7 ${-(ancho - 10)} 0z`} className="jg-plat-tierra" />
            <rect x={-ancho / 2} y="-1" width={ancho} height="9" rx="4.5" className="jg-plat" />
          </g>
        </g>
      ))}
      {tropiezo && <path key={reaccion?.sello} d="M-5 0l5-9 5 9z" transform={`translate(${xs[actual] ?? 160} ${y(actual)})`} className="jg-obstaculo" />}
      <g className="jg-ficha-mundo" style={{ transform: `translate(${pie < 0 ? 12 : xs[pie]}px, ${pie < 0 ? 72 : y(pie)}px)` }}>
        <g key={reaccion?.sello ?? 0} className={`jg-pers${reaccion ? (reaccion.tipo === 'acierto' ? ' jg-brinca' : ' jg-tiembla') : ''}`}>
          <g transform="scale(1.4)">
          <path d="M-2.5 -6l-2 6M2.5 -6l2 6" className="jg-heroe-pierna" />
          <rect x="-5" y="-15" width="10" height="10" rx="3" className="jg-heroe-cuerpo" />
          <circle cy="-20" r="5.5" className="jg-heroe-cabeza" />
          <path d="M-5.6 -20.5a5.6 5.6 0 0 1 11.2 0c-2-2.6-4-3-6-1.6-2 1.2-3.6 1.4-5.2 1.6z" className="jg-heroe-pelo" />
          <circle cx="2.2" cy="-19.4" r="0.9" className="jg-heroe-ojo" />
          </g>
        </g>
      </g>
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'plataformas',
  Escena,
  paso: 'Plataforma',
  alAcertar: {
    construir_tramo: 'Se levanta la plataforma siguiente y saltas a ella.',
    avanzar: 'Saltas a la plataforma siguiente.',
    recoger_objeto: 'Saltas y recoges una moneda por el camino.',
    otro: 'El camino sigue adelante.',
  },
  alFallar: 'La plataforma todavía no aparece.',
};
