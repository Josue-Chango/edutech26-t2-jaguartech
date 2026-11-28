import { Chispas, Lienzo, MiniRobot, Reactivo, descripcion, clase, clave, resueltos } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

/**
 * La sala de control del laboratorio: una pantalla cuya señal crece, una aguja que sube y un piloto
 * por meta. El robot operador celebra cada meta registrada.
 */
function Escena(props: PropsEscena) {
  const { pasos, actual, reaccion } = props;
  const n = pasos.length;
  const avance = resueltos(pasos) / Math.max(1, n);
  const completo = n > 0 && resueltos(pasos) === n;
  const columnas = n <= 4 ? Math.max(1, n) : n <= 10 ? Math.ceil(n / 2) : Math.ceil(n / 3);
  const filas = Math.ceil(n / columnas);
  const paso = Math.min(19, 70 / columnas, 40 / filas);
  const radio = Math.min(7, paso * 0.36);
  const x0 = 229 - ((columnas - 1) * paso) / 2;
  const y0 = 35 - ((filas - 1) * paso) / 2;
  const amplitud = 3 + 13 * avance;
  const onda = Array.from({ length: 25 }, (_, i) => `${18 + i * 3.5} ${(35 - Math.sin(i * 0.8) * amplitud).toFixed(1)}`).join('L');
  const piloto = (i: number) => ({ x: x0 + (i % columnas) * paso, y: y0 + Math.floor(i / columnas) * paso });
  const vivo = piloto(Math.max(0, Math.min(actual, n - 1)));
  return (
    <Lienzo nombre="panel" descripcion={`Sala de control del laboratorio. ${descripcion(pasos, 'indicador encendido', 'indicadores encendidos')}.`}>
      <circle cx="298" cy="26" r="15" className="jg-panel-planeta" />
      <ellipse cx="298" cy="26" rx="23" ry="5" transform="rotate(-18 298 26)" className="jg-panel-anillo" />
      <path d="M284 8l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1zM312 50l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" className="jg-i-estrella" />

      <path d="M250 6V-1" className="jg-mini-antena" />
      <circle cx="250" cy="4" r="3.6" className={`jg-panel-faro${completo ? ' jg-panel-faro-listo' : ''}`} />
      <path d="M4 70V15a9 9 0 0 1 9-9h252a9 9 0 0 1 9 9v55z" className="jg-panel-caja" />
      <path d="M8 20a9 9 0 0 1 9-10h244a9 9 0 0 1 9 10" className="jg-panel-filo" />

      <rect x="12" y="12" width="96" height="46" rx="5" className="jg-panel-marco" />
      <rect x="15" y="15" width="90" height="40" rx="3" className="jg-panel-pantalla" />
      <path d="M15 35H105M37.5 15V55M60 15V55M82.5 15V55M15 25H105M15 45H105" className="jg-panel-reja" />
      <path d={`M${onda}V55H18z`} className="jg-panel-onda-relleno" />
      <path d={`M${onda}`} className="jg-panel-onda" />

      <circle cx="148" cy="50" r="32" className="jg-panel-esfera" />
      <path d="M122 50A26 26 0 0 1 135 27.5" className="jg-panel-arco jg-panel-arco-1" />
      <path d="M135 27.5A26 26 0 0 1 161 27.5" className="jg-panel-arco jg-panel-arco-2" />
      <path d="M161 27.5A26 26 0 0 1 174 50" className="jg-panel-arco jg-panel-arco-3" />
      <path d="M148 50V28" className="jg-panel-aguja" style={{ transform: `rotate(${-80 + 160 * avance}deg)` }} />
      <circle cx="148" cy="50" r="4" className="jg-e-papel" />
      <rect x="128" y="57" width="40" height="5" rx="2.5" className="jg-panel-barra" />
      <rect x="128" y="57" width={40 * avance} height="5" rx="2.5" className="jg-e-acento" />

      <rect x="188" y="12" width="82" height="46" rx="5" className="jg-panel-marco" />
      <rect x="191" y="15" width="76" height="40" rx="3" className="jg-panel-pantalla" />
      {pasos.map((_, i) => {
        const { x, y } = piloto(i);
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <g key={clave(props, i)} className={clase(props, i)}>
              <circle r={radio + 2.5} className="jg-piloto-halo" />
              <circle r={radio} className="jg-piloto" />
              <circle cx={-radio * 0.3} cy={-radio * 0.32} r={radio * 0.3} className="jg-piloto-brillo" />
            </g>
          </g>
        );
      })}

      <rect x="278" y="92" width="680" height="6" className="jg-i-sombra" />
      <path d="M-640 68H272l10 9v21H-640z" className="jg-panel-mesa" />
      <path d="M-640 68H272l10 9" className="jg-panel-mesa-luz" />
      {[18, 32, 46].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 75v16`} className="jg-panel-ranura" />
          <rect x={x - 4} y={87 - (i === 1 ? 1 - avance : avance) * 12 - 2} width="8" height="5" rx="1.5" className="jg-panel-mando" />
        </g>
      ))}
      {[70, 84, 98, 112].map((x, i) => <circle key={x} cx={x} cy="83" r="4.4" className={`jg-panel-boton jg-et-${[2, 0, 1, 4][i]}`} />)}
      <rect x="130" y="77" width="60" height="12" rx="3" className="jg-panel-teclado" />
      <path d="M135 81h50M135 85h50" className="jg-panel-tecla" />
      <path d="M232 84l12-13" className="jg-panel-palanca" />
      <circle cx="244" cy="71" r="3.4" className="jg-e-acento" />
      <rect x="222" y="82" width="20" height="6" rx="3" className="jg-panel-teclado" />

      <Reactivo reaccion={reaccion} x={299} y={93}>
        <MiniRobot escala={1.15} />
      </Reactivo>
      <Chispas reaccion={reaccion} x={vivo.x || 229} y={vivo.y || 35} />
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'simulacion',
  Escena,
  paso: 'Meta',
  alAcertar: {
    completar_pieza: 'Se enciende un indicador del panel.',
    avanzar: 'El panel registra la meta y la aguja sube.',
    otro: 'El panel registra la meta.',
  },
  alFallar: 'El indicador sigue apagado: mueve los controles y observa qué cambia.',
};
