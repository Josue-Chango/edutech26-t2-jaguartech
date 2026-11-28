import { Chispas, Heroe, Lienzo, Reactivo, cerrados, descripcion, clase, clave, pieDe, repartir } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

const ESTRELLAS = [[70, 12], [104, 24], [150, 8], [196, 20], [286, 10], [304, 34], [20, 44]] as const;
const HOJA = 'M292 70c-42-7-90-5-132 6v16c42-11 90-13 132-6z';

/**
 * Un libro abierto del que se levanta el cuento en relieve: un sendero con un banderín por página
 * lleva hasta el castillo. Al acertar pasa la hoja y el protagonista avanza.
 */
function Escena(props: PropsEscena) {
  const { pasos, actual, reaccion } = props;
  const n = pasos.length;
  const xs = repartir(n, 60, 226);
  const y = (i: number) => 60 - 6 * Math.sin(((i + 0.5) / Math.max(1, n)) * Math.PI);
  const pie = pieDe(props);
  const final = n > 0 && cerrados(pasos) === n;
  const senda = pasos.map((_, i) => `${xs[i]} ${y(i)}`).join('L');
  const viva = Math.max(0, Math.min(actual, n - 1));
  return (
    <Lienzo nombre="libro" descripcion={`Libro de cuentos en relieve, página ${Math.min(actual + 1, Math.max(1, n))}. ${descripcion(pasos, 'página superada', 'páginas superadas')}.`}>
      <circle cx="36" cy="20" r="19" className="jg-i-halo" />
      <circle cx="36" cy="20" r="10" className="jg-i-luna" />
      <circle cx="40" cy="17" r="8" className="jg-i-luna-sombra" />
      {ESTRELLAS.map(([x, yy], i) => <path key={i} d={`M${x} ${yy - 4}l1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1z`} className="jg-i-estrella" />)}

      <path d="M40 80V58c22-18 48-20 72-6 26-20 58-20 82-2 24-14 52-12 88 8v22z" className="jg-libro-capa-1" />
      <g className={final ? 'jg-castillo jg-castillo-abierto' : 'jg-castillo'}>
        <path d="M252 30V17" className="jg-libro-asta" />
        <path d="M252 17h9l-3 3 3 3h-9z" className="jg-libro-pendon" />
        <rect x="244" y="30" width="16" height="36" className="jg-castillo-muro" />
        <rect x="234" y="40" width="12" height="26" className="jg-castillo-torre" />
        <rect x="258" y="40" width="12" height="26" className="jg-castillo-torre" />
        <path d="M232 40l8-11 8 11zM256 40l8-11 8 11zM242 30l10-10 10 10z" className="jg-castillo-techo" />
        <path d="M248 66v-9a4 4 0 0 1 8 0v9z" className="jg-castillo-puerta" />
        <rect x="238" y="46" width="4" height="6" rx="2" className="jg-castillo-ventana" />
        <rect x="262" y="46" width="4" height="6" rx="2" className="jg-castillo-ventana" />
        <rect x="250" y="36" width="4" height="6" rx="2" className="jg-castillo-ventana" />
      </g>
      <path d="M34 82V66c30-13 62-11 92-1s70 6 100-3 52-3 62 4v16z" className="jg-libro-capa-2" />
      <g className="jg-libro-arbol">
        <path d="M44 66l6-15 6 15zM282 68l5-13 5 13zM150 60l5-12 5 12z" />
      </g>
      {n > 0 && <path d={`M46 68L${senda}L250 64`} className="jg-libro-senda" />}
      {pasos.map((_, i) => (
        <g key={i} transform={`translate(${xs[i]} ${y(i)})`}>
          <ellipse rx="3.4" ry="1.2" className="jg-i-sombra" />
          <g key={clave(props, i)} className={clase(props, i)}>
            <path d="M0 0v-13" className="jg-libro-asta" />
            <path d="M0 -13h9l-3 3.2 3 3.2H0z" className="jg-libro-banderin" />
          </g>
        </g>
      ))}
      <Reactivo reaccion={reaccion} x={pie < 0 ? 44 : xs[Math.min(pie, n - 1)]! + 5} y={pie < 0 ? 68 : y(Math.min(pie, n - 1)) + 1}>
        <Heroe escala={1} />
      </Reactivo>
      <Chispas reaccion={reaccion} x={xs[viva] ?? 160} y={y(viva) - 12} />

      <path d="M22 74c46-8 96-6 138 6 42-12 92-14 138-6v20c-46-8-96-6-138 6-42-12-92-14-138-6z" className="jg-libro-tapa" />
      <path d="M28 70c42-7 90-5 132 6v16c-42-11-90-13-132-6z" className="jg-e-papel" />
      <path d={HOJA} className="jg-e-papel" />
      <path d="M28 73c42-7 90-5 132 6M28 76c42-7 90-5 132 6M292 73c-42-7-90-5-132 6M292 76c-42-7-90-5-132 6" className="jg-libro-canto" />
      <g className="jg-e-tinta">
        <path d="M44 80c30-3 62-1 100 7M176 87c38-8 70-10 100-7" />
      </g>
      {reaccion?.tipo === 'acierto' && <path key={reaccion.sello} d={HOJA} className="jg-e-papel jg-hoja-pasa" />}
      <path d="M160 76v18" className="jg-libro-lomo" />
      <path d="M160 92v4l-4-2.5-4 2.5v-5" className="jg-libro-cinta" />
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'historia_interactiva',
  Escena,
  paso: 'Página',
  alAcertar: {
    avanzar: 'Pasas la página: la historia continúa.',
    desbloquear_zona: 'Pasas la página y se abre un capítulo nuevo.',
    otro: 'La historia sigue adelante.',
  },
  alFallar: 'La historia espera: vuelve a leer con calma.',
};
