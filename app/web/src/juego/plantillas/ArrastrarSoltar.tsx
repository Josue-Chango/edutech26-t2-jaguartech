import { Chispas, Panorama, Lienzo, MiniRobot, Reactivo, descripcion, clase, clave } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

/**
 * Una lámina de ciencias al aire libre: la planta del centro tiene un hueco por etiqueta. Las etiquetas
 * esperan en el cajón y un robot volador lleva la que toca; cada acierto la pega en su hueco.
 */
function Escena(props: PropsEscena) {
  const { pasos, actual, reaccion } = props;
  const n = pasos.length;
  const izquierda = Math.ceil(n / 2);
  const hueco = (i: number) => {
    const lado = i % 2;
    const cuantos = Math.max(1, lado ? n - izquierda : izquierda);
    const tramo = 62 / cuantos;
    const h = Math.min(13, tramo - 3);
    const k = Math.floor(i / 2);
    const x = lado ? 251 : 129;
    const y = 12 + k * tramo + (tramo - h) / 2;
    // La línea guía va del hueco a un punto de la planta.
    const guia = `M${lado ? x : x + 50} ${y + h / 2}L${lado ? 226 : 204} ${22 + (k + 0.5) * (46 / cuantos)}`;
    return { x, y, h, guia };
  };
  const enEspera = pasos.map((p, i) => ({ p, i })).filter(({ p, i }) => p.estado === 'pendiente' && i !== actual);
  const llevando = pasos[actual]?.estado === 'actual';
  const vivo = hueco(Math.max(0, Math.min(actual, n - 1)));
  return (
    <Lienzo nombre="lamina" descripcion={`Lámina por completar. ${descripcion(pasos, 'etiqueta pegada', 'etiquetas pegadas')}.`}>
      <circle cx="26" cy="18" r="18" className="jg-i-halo" />
      <circle cx="26" cy="18" r="9" className="jg-i-sol" />
      <path d="M58 26a6 6 0 0 1 11-3 5 5 0 0 1 9 2 4 4 0 0 1 1 7.6H61a4.5 4.5 0 0 1-3-6.6z" className="jg-i-nube" />
      <Panorama>
        <path d="M0 80l26-22 22 12 28-20 30 22 14-6v30H0z" className="jg-i-lejos" />
        <path d="M0 86c36-10 80-10 124-4h196v14H0z" className="jg-i-colina" />
        <path d="M-2 91c50-6 110-6 162-3s110 0 162-3v13H-2z" className="jg-i-prado" />
      </Panorama>

      <path d="M138 80l-7 14M292 80l7 14" className="jg-i-palo" />
      <rect x="116" y="3" width="198" height="80" rx="6" className="jg-e-madera" />
      <rect x="121" y="8" width="188" height="70" rx="3" className="jg-lamina-papel" />
      <path d="M197 72c6-7 30-7 36 0z" className="jg-lamina-tierra" />
      <path d="M215 72c-3 3-7 2-10 5M215 72c3 3 6 2 9 5M215 72v5" className="jg-lamina-raiz" />
      <path d="M215 71V32" className="jg-lamina-tallo" />
      <path d="M215 58c-12-9-19-5-21 2 8 4 15 3 21-2zM215 48c12-9 19-5 21 2-8 4-15 3-21-2z" className="jg-lamina-hoja" />
      <g className="jg-lamina-petalo">
        <circle cx="215" cy="16.5" r="5" /><circle cx="222.5" cy="22" r="5" /><circle cx="219.5" cy="30.5" r="5" />
        <circle cx="210.5" cy="30.5" r="5" /><circle cx="207.5" cy="22" r="5" />
      </g>
      <circle cx="215" cy="24" r="4.6" className="jg-e-oro" />

      {pasos.map((p, i) => {
        const { x, y, h, guia } = hueco(i);
        return (
          <g key={i}>
            <path d={guia} className="jg-lamina-guia" />
            <rect x={x} y={y} width="50" height={h} rx="3" className="jg-hueco" />
            {(p.estado === 'resuelto' || p.estado === 'no_resuelto') && (
              <g transform={`translate(${x} ${y})`}>
                <g key={clave(props, i)} className={`${clase(props, i)} jg-et-${i % 6}`}>
                  <rect width="50" height={h} rx="3" className="jg-etq" />
                  <path d={`M7 ${h / 2}h${22 + ((i * 7) % 14)}`} className="jg-etq-letra" />
                </g>
              </g>
            )}
          </g>
        );
      })}

      {enEspera.slice(0, 8).map(({ i }, k) => (
        <rect key={i} x={15 + (k % 2) * 26} y={63 - Math.floor(k / 2) * 6} width="23" height="9" rx="2.5" className={`jg-etq jg-et-${i % 6}`} />
      ))}
      <path d="M10 70h58l-3 20H13z" className="jg-e-madera" />
      <path d="M12 76h54M13 83h52" className="jg-lamina-tabla" />
      <rect x="8" y="67" width="62" height="5" rx="2" className="jg-e-madera" />

      <Reactivo reaccion={reaccion} x={92} y={50}>
        <path d="M-9 -34h18" className="jg-mini-helice" />
        <MiniRobot escala={0.95}>
          {llevando && (
            <g className={`jg-et-${actual % 6}`}>
              <path d="M-6 0v4M6 0v4" className="jg-mini-antena" />
              <rect x="-14" y="4" width="28" height="10" rx="3" className="jg-etq jg-etq-viva" />
              <path d="M-9 9h13" className="jg-etq-letra" />
            </g>
          )}
        </MiniRobot>
      </Reactivo>
      <Chispas reaccion={reaccion} x={vivo.x + 25} y={vivo.y + vivo.h / 2} />
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'arrastrar_soltar',
  Escena,
  paso: 'Etiqueta',
  alAcertar: {
    completar_pieza: 'Una etiqueta más queda pegada en la lámina.',
    otro: 'La lámina se va completando.',
  },
  alFallar: 'Esa etiqueta todavía no pega.',
};
