import type { ReactNode } from 'react';
import { Chispas, Lienzo, MiniRobot, Reactivo, descripcion, clase, clave, repartir, resueltos } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

/** Las piezas del montaje, en el orden en que se colocan: soporte, mechero, matraz, tubo, vaso y medidor. */
const PIEZAS: ReactNode[] = [
  <>
    <rect x="56" y="71" width="36" height="5" rx="1.5" className="jg-pz-metal" />
    <rect x="66.5" y="9" width="3.4" height="62" rx="1" className="jg-pz-metal" />
    <rect x="68" y="18" width="33" height="3.4" rx="1.7" className="jg-pz-metal" />
  </>,
  <>
    <rect x="95" y="72" width="20" height="4" rx="1.5" className="jg-pz-metal" />
    <rect x="101" y="67" width="8" height="5" rx="1" className="jg-pz-metal" />
  </>,
  <>
    <path d="M101 12v18.5a16 16 0 1 0 8 0V12z" className="jg-pz-vidrio" />
    <path d="M89.5 50a16 16 0 0 0 31 0z" className="jg-pz-liquido" />
    <path d="M98.5 12h13" className="jg-pz-trazo" />
    <path d="M94 40a12 12 0 0 1 5-6" className="jg-pz-reflejo" />
  </>,
  <path d="M105 12V5h64v39" className="jg-pz-tubo" />,
  <>
    <path d="M155 44v26a6 6 0 0 0 6 6h18a6 6 0 0 0 6-6V44z" className="jg-pz-vidrio" />
    <path d="M152 44h36" className="jg-pz-trazo" />
    <path d="M159 54h5M159 62h5" className="jg-pz-reflejo" />
  </>,
  <>
    <path d="M202 58h-8V49h-13v17" className="jg-pz-tubo" />
    <rect x="202" y="44" width="34" height="32" rx="4" className="jg-pz-metal" />
    <rect x="206" y="48" width="26" height="14" rx="2" className="jg-pz-pantalla" />
    <circle cx="211" cy="69" r="2.4" className="jg-pz-boton" /><circle cx="220" cy="69" r="2.4" className="jg-pz-boton" />
  </>,
];

/**
 * Una mesa de laboratorio donde el montaje se completa pieza a pieza y cada paso llena un tubo de la
 * gradilla; al final, el experimento arranca.
 */
function Escena(props: PropsEscena) {
  const { pasos, actual, reaccion } = props;
  const n = Math.max(1, pasos.length);
  // Cada pieza se coloca al resolver el último desafío de su grupo.
  const pasoDe = (j: number) => Math.ceil(((j + 1) * n) / PIEZAS.length) - 1;
  const xs = repartir(pasos.length, 248, 312);
  const ancho = Math.min(9, 64 / n - 2);
  const completo = pasos.length > 0 && resueltos(pasos) === pasos.length;
  return (
    <Lienzo nombre="mesa" descripcion={`Mesa de laboratorio. ${descripcion(pasos, 'paso del montaje completado', 'pasos del montaje completados')}.${completo ? ' El experimento está en marcha.' : ''}`}>
      <path d="M196 30h124M-2 30h46" className="jg-mesa-repisa" />
      <g className="jg-mesa-frasco">
        <path d="M206 30V18h-2v-4h10v4h-2v12zM226 30v-9l3-5h6l3 5v9zM288 30V14h10v16zM270 30v-7a6 6 0 0 1 12 0v7zM6 30V16h10v14zM24 30v-8l4-6 4 6v8z" />
      </g>
      <g className="jg-mesa-frasco-luz">
        <path d="M206 30v-6h6v6zM226 30v-5h12v5zM288 30v-9h10v9zM6 30v-8h10v8z" />
      </g>

      <rect x="-640" y="76" width="1600" height="7" className="jg-mesa-tabla" />
      <rect x="-640" y="83" width="1600" height="15" className="jg-e-madera" />
      <path d="M-640 76.5H960" className="jg-mesa-canto" />
      <path d="M40 89h30M250 89h30" className="jg-i-raya" />

      {completo && (
        <>
          <circle cx="105" cy="64" r="7" className="jg-e-resplandor" />
          <path d="M105 67.5c-4.5-3.5-1.4-6 0-9.5 1.4 3.5 4.5 6 0 9.5z" className="jg-mesa-llama" />
          <g className="jg-e-papel">
            <circle cx="100" cy="52" r="1.8" className="jg-mesa-burbuja" />
            <circle cx="110" cy="54" r="1.4" className="jg-mesa-burbuja jg-mesa-burbuja-2" />
          </g>
          <path d="M156 60h28v10a6 6 0 0 1-6 6h-16a6 6 0 0 1-6-6z" className="jg-pz-liquido jg-pz-liquido-2" />
          <path d="M208 56l3.5-5 3.5 8 3.5-9 3.5 7 3.5-3 3 2" className="jg-panel-onda" />
          <g className="jg-e-papel">
            <circle cx="166" cy="40" r="2.2" className="jg-mesa-burbuja" />
            <circle cx="175" cy="38" r="1.7" className="jg-mesa-burbuja jg-mesa-burbuja-2" />
          </g>
        </>
      )}
      {PIEZAS.map((pieza, j) => {
        const i = pasoDe(j);
        const estado = pasos[i]?.estado ?? 'pendiente';
        const viva = reaccion?.tipo === 'acierto' && i === actual;
        return <g key={`${j}-${viva ? reaccion?.sello : 0}`} className={`jg-pz jg-pz-${estado}${viva ? ' jg-pz-llega' : ''}`}>{pieza}</g>;
      })}

      <rect x="242" y="71" width="76" height="5" rx="2" className="jg-e-madera" />
      {pasos.map((p, i) => (
        <g key={i} transform={`translate(${xs[i]} 0)`}>
          <g key={clave(props, i)} className={`${clase(props, i)} jg-et-${i % 6}`}>
            {p.estado === 'resuelto' && <path d={`M${-ancho / 2} 54v${16 - ancho / 2}a${ancho / 2} ${ancho / 2} 0 0 0 ${ancho} 0V54z`} className="jg-tubo-liquido" />}
            <path d={`M${-ancho / 2} 44v${26 - ancho / 2}a${ancho / 2} ${ancho / 2} 0 0 0 ${ancho} 0V44`} className="jg-tubo" />
            <path d={`M${-ancho / 2 - 1.2} 44h${ancho + 2.4}`} className="jg-tubo-boca" />
          </g>
        </g>
      ))}
      <rect x="242" y="57" width="76" height="3.4" rx="1.7" className="jg-e-madera" />

      <Reactivo reaccion={reaccion} x={28} y={76}>
        <MiniRobot escala={1.2} />
      </Reactivo>
      <Chispas reaccion={reaccion} x={xs[Math.max(0, Math.min(actual, pasos.length - 1))] ?? 280} y={42} />
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'experimento_virtual',
  Escena,
  paso: 'Paso del experimento',
  alAcertar: {
    completar_pieza: 'Una pieza más del montaje queda en su sitio.',
    avanzar: 'El experimento avanza al paso siguiente.',
    otro: 'El montaje avanza.',
  },
  alFallar: 'El montaje todavía no está listo para este paso.',
};
