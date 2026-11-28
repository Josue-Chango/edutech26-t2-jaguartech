import { Chispas, Panorama, Heroe, Lienzo, Reactivo, descripcion, clase, clave, repartir } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

const COPA = `M-4 -4H324V24${'q-13.7 13-27.3 0'.repeat(12)}z`;
const COPA_LUZ = `M-4 -4H324V12${'q-13.7 10-27.3 0'.repeat(12)}z`;

/** La fruta de un grupo: manzana para los pares, limón para los impares. */
function Fruta({ tipo, r }: { tipo: number; r: number }) {
  return tipo ? (
    <>
      <ellipse rx={r * 1.25} ry={r * 0.9} transform="rotate(-18)" className="jg-fruta jg-fruta-b" />
      <ellipse cx={-r * 0.4} cy={-r * 0.3} rx={r * 0.4} ry={r * 0.22} transform="rotate(-18)" className="jg-i-brillo" />
    </>
  ) : (
    <>
      <circle r={r} className="jg-fruta jg-fruta-a" />
      <path d={`M0 ${-r}q${r * 0.9} ${-r * 0.9} ${r * 1.1} ${-r * 0.1}q${-r * 0.7} ${r * 0.5} ${-r * 1.1} ${r * 0.1}z`} className="jg-fruta-hoja" />
      <circle cx={-r * 0.35} cy={-r * 0.3} r={r * 0.28} className="jg-i-brillo" />
    </>
  );
}

function Cesto({ x, tipo }: { x: number; tipo: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M0 66h64l-7 25H7z" className="jg-cesto" />
      <path d="M2 73h60M4 80h56M5.5 86h53M14 66l4 25M30 66l1 25M48 66l-3 25" className="jg-cesto-trama" />
      <rect x="-4" y="62" width="72" height="6" rx="3" className="jg-cesto-borde" />
      <circle cx="32" cy="79" r="8" className="jg-cesto-rotulo" />
      <g transform="translate(32 79.5)"><Fruta tipo={tipo} r={4} /></g>
    </g>
  );
}

/** Un huerto: la fruta cuelga de las ramas y cada acierto la deja caer en el cesto de su grupo. */
function Escena(props: PropsEscena) {
  const { pasos, actual, reaccion } = props;
  const n = pasos.length;
  const xs = repartir(n, 36, 284);
  const r = Math.min(6.5, 96 / Math.max(1, n));
  const lugar = (i: number) => {
    const cesto = i % 2;
    const k = Math.floor(i / 2);
    const fila = Math.floor(k / 4);
    return pasos[i]!.estado === 'resuelto'
      ? { x: (cesto ? 194 : 74) + (k % 4) * 12.5 + (fila % 2) * 6, y: 61 - (fila % 3) * 7 }
      : { x: xs[i]!, y: 36 + (i % 3) * 5 };
  };
  const fruta = (i: number) => {
    const { x, y } = lugar(i);
    return (
      <g key={i} transform={`translate(${x} ${y})`}>
        <g key={clave(props, i)} className={clase(props, i)}>
          <circle r={r * 1.6} className="jg-fruta-aro" />
          <Fruta tipo={i % 2} r={r} />
        </g>
      </g>
    );
  };
  const indices = pasos.map((_, i) => i);
  const vivo = lugar(Math.max(0, Math.min(actual, n - 1)));
  return (
    <Lienzo nombre="cestos" descripcion={`Huerto con dos cestos. ${descripcion(pasos, 'grupo guardado', 'grupos guardados')}.`}>
      <circle cx="160" cy="52" r="26" className="jg-i-halo" />
      <Panorama>
        <path d="M0 88V68c30-15 62-15 92-4 30-13 72-13 102 0 30-11 70-11 126 2v22z" className="jg-i-lejos" />
        <path d="M0 90V78c40-10 90-10 160-2s120 4 160-2v16z" className="jg-i-colina" />
      </Panorama>
      {indices.filter((i) => pasos[i]!.estado !== 'resuelto').map((i) => (
        <path key={i} d={`M${xs[i]} ${36 + (i % 3) * 5}V20`} className="jg-fruta-rabo" />
      ))}
      <Panorama>
        <path d="M6 20c3 28-1 48-7 72h24c-6-24-9-46-7-72zM314 20c-3 28 1 48 7 72h-24c6-24 9-46 7-72z" className="jg-huerto-tronco" />
        <path d={COPA} className="jg-huerto-copa" />
        <path d={COPA_LUZ} className="jg-huerto-copa-luz" />
        <path d="M-2 92c50-6 110-6 162-3s110 0 162-3v12H-2z" className="jg-i-prado" />
      </Panorama>

      {indices.filter((i) => pasos[i]!.estado === 'resuelto').map(fruta)}
      <Cesto x={62} tipo={0} />
      <Cesto x={182} tipo={1} />
      {indices.filter((i) => pasos[i]!.estado !== 'resuelto').map(fruta)}

      <Reactivo reaccion={reaccion} x={156} y={92}>
        <Heroe escala={1.3} />
      </Reactivo>
      <Chispas reaccion={reaccion} x={vivo.x || 160} y={(vivo.y || 40) - 2} />
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'clasificacion',
  Escena,
  paso: 'Grupo',
  alAcertar: {
    completar_pieza: 'Todo cae en su cesto.',
    otro: 'Un grupo más queda ordenado.',
  },
  alFallar: 'Algo quedó en el cesto equivocado.',
};
