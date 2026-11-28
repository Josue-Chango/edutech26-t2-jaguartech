import { Chispas, Lienzo, Reactivo, descripcion, clase, clave, resueltos } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

/**
 * Un escritorio de noche: bajo la lámpara, el cuaderno donde cada paso resuelto queda escrito en su
 * renglón. Al lado, la bombilla de las ideas enciende un rayo por paso y brilla más cuanto más se avanza.
 */
function Escena(props: PropsEscena) {
  const { pasos, actual, reaccion } = props;
  const n = pasos.length;
  const porPagina = Math.max(1, Math.ceil(n / 2));
  const salto = Math.min(20, 68 / porPagina);
  const lugar = (i: number) => ({ x: i < porPagina ? 75 : 165, y: 13 + (i % porPagina) * salto + salto / 2 });
  const lapiz = lugar(Math.max(0, Math.min(actual, n - 1)));
  const escribiendo = pasos[actual]?.estado === 'actual';
  const avance = resueltos(pasos) / Math.max(1, n);
  const completo = n > 0 && pasos.every((p) => p.estado === 'resuelto');
  return (
    <Lienzo nombre="cuaderno" descripcion={`Cuaderno de trabajo. ${descripcion(pasos, 'paso anotado', 'pasos anotados')}.${completo ? ' El problema está resuelto.' : ''}`}>
      <path d="M38 34L150 88H56z" className="jg-lampara-luz" />
      <rect x="-640" y="84" width="1600" height="14" className="jg-e-madera" />
      <path d="M-640 84.5H960" className="jg-mesa-canto" />

      <ellipse cx="24" cy="85" rx="15" ry="3.6" className="jg-lampara-pie" />
      <path d="M24 84L14 48l20-22" className="jg-lampara-brazo" />
      <circle cx="14" cy="48" r="2.6" className="jg-lampara-pie" />
      <g transform="translate(37 23) rotate(32)">
        <path d="M-7 -6h14l7 15h-28z" className="jg-lampara-pantalla" />
        <ellipse cy="9" rx="13" ry="2.6" className="jg-i-sol" />
      </g>

      <rect x="66" y="4" width="188" height="85" rx="6" className="jg-cuaderno-tapa" />
      <rect x="71" y="8" width="87" height="77" rx="2" className="jg-e-papel" />
      <rect x="162" y="8" width="87" height="77" rx="2" className="jg-e-papel" />
      {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M73 ${18 + i * 8.5}h83M164 ${18 + i * 8.5}h83`} className="jg-cuaderno-pauta" />)}
      <path d="M84 8v77M175 8v77" className="jg-cuaderno-margen" />
      {pasos.map((p, i) => {
        const { x, y } = lugar(i);
        const tramos = 5 + ((i * 3) % 3);
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <path d="M0 5H80" className="jg-cuaderno-renglon" />
            <g key={clave(props, i)} className={clase(props, i)}>
              <circle cx="4.5" cy="0" r={Math.min(3, salto * 0.2)} className="jg-cuaderno-numero" />
              <path pathLength={1} d={`M14 1q3-5 6 0${'t6 0'.repeat(tramos)}`} className="jg-cuaderno-letra" />
              {p.estado === 'resuelto' && <path d="M66 0l3.2 3.2 6.4-7.4" className="jg-cuaderno-visto" />}
              {i === n - 1 && p.estado === 'resuelto' && <path pathLength={1} d="M13 5H58" className="jg-cuaderno-letra jg-cuaderno-doble" />}
            </g>
          </g>
        );
      })}
      {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M155 ${13 + i * 8.5}h10`} className="jg-cuaderno-anilla" />)}
      {escribiendo && (
        <g className="jg-ficha-mundo" style={{ transform: `translate(${lapiz.x + 14}px, ${lapiz.y + 1}px)` }}>
          <g className="jg-cuaderno-lapiz">
            <path d="M0 0l2-6 14-14 4 4-14 14z" className="jg-e-oro" />
            <path d="M16 -20l3-3 4 4-3 3z" className="jg-cuaderno-goma" />
            <path d="M0 0l2-6 4 4z" className="jg-cuaderno-punta" />
          </g>
        </g>
      )}
      <rect x="258" y="78" width="13" height="7" rx="2" transform="rotate(-10 264 82)" className="jg-cuaderno-goma" />

      <circle cx="292" cy="46" r="24" className="jg-foco-halo" style={{ opacity: 0.08 + 0.3 * avance }} />
      {pasos.map((_, i) => {
        const giro = -110 + ((i + 0.5) * 220) / Math.max(1, n);
        return (
          <g key={i} transform={`rotate(${giro} 292 46)`}>
            <path d="M292 26v-7" key={clave(props, i)} className={`${clase(props, i)} jg-foco-rayo`} />
          </g>
        );
      })}
      <Reactivo reaccion={reaccion} x={292} y={85}>
        <path d="M-3.5 -12v9l-3 3M3.5 -12v9l3 3" className="jg-foco-pata" />
        <rect x="-6" y="-20" width="12" height="8" rx="2" className="jg-foco-rosca" />
        <path d="M-6 -16h12" className="jg-i-tinta" />
        <path d="M0 -54a14.5 14.5 0 0 1 8 26.6V-20h-16v-7.4A14.5 14.5 0 0 1 0 -54z" className="jg-foco-vidrio" />
        <path d="M0 -54a14.5 14.5 0 0 1 8 26.6V-20h-16v-7.4A14.5 14.5 0 0 1 0 -54z" className="jg-foco-brillo" style={{ opacity: 0.12 + 0.88 * avance }} />
        <path d="M-9 -44a10 10 0 0 1 5-5" className="jg-foco-reflejo" />
        <circle cx="-4.6" cy="-40" r="1.7" className="jg-heroe-ojo" /><circle cx="4.6" cy="-40" r="1.7" className="jg-heroe-ojo" />
        <path d={reaccion?.tipo === 'fallo' ? 'M-3.6 -33q3.6 -3 7.2 0' : 'M-4 -35q4 4.4 8 0'} className="jg-i-tinta" />
      </Reactivo>
      <Chispas reaccion={reaccion} x={lapiz.x + 40} y={lapiz.y} />
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'resolucion_problemas',
  Escena,
  paso: 'Paso',
  alAcertar: {
    completar_pieza: 'El paso queda anotado en el cuaderno.',
    avanzar: 'Anotas el paso y sigues con el siguiente renglón.',
    otro: 'El paso queda anotado en el cuaderno.',
  },
  alFallar: 'Ese renglón todavía no cuadra: revisa los datos con calma.',
};
