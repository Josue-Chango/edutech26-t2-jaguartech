import { Lienzo, descripcion, clase, clave, repartir, resueltos } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

/** Una pared con un candado por desafío y una puerta que se abre un poco más con cada acierto. */
function Escena(props: PropsEscena) {
  const { pasos } = props;
  const xs = repartir(pasos.length, 12, 236);
  const escala = Math.min(1.25, 224 / pasos.length / 30);
  const abierto = resueltos(pasos) / Math.max(1, pasos.length);
  return (
    <Lienzo nombre="escape" descripcion={`Sala cerrada. ${descripcion(pasos, 'cerradura abierta', 'cerraduras abiertas')}.`}>
      <rect x="-4" y="86" width="328" height="12" className="jg-e-piedra" />
      <path d="M0 86h320" className="jg-e-linea" />
      <ellipse cx="280" cy="50" rx="46" ry="48" className="jg-e-resplandor" />
      <path d="M0 30h236M0 58h236" className="jg-e-linea jg-e-tenue" />
      <rect x="252" y="12" width="56" height="74" rx="4" className="jg-e-acento" />
      <path d="M266 86l28-40M280 86l20-28" className="jg-e-linea jg-e-tenue" />
      <g className="jg-puerta-hoja" style={{ transform: `scaleX(${1 - abierto * 0.82})` }}>
        <rect x="252" y="12" width="56" height="74" rx="4" className="jg-e-madera" />
        <rect x="260" y="20" width="40" height="26" rx="2" className="jg-e-linea jg-e-tenue" />
        <rect x="260" y="52" width="40" height="26" rx="2" className="jg-e-linea jg-e-tenue" />
        <circle cx="298" cy="50" r="3" className="jg-e-acento" />
      </g>
      <rect x="250" y="10" width="60" height="77" rx="5" className="jg-e-linea" />
      {pasos.map((p, i) => (
        <g key={i} transform={`translate(${xs[i]} 50) scale(${escala})`}>
          <g key={clave(props, i)} className={clase(props, i)}>
            {p.estado === 'resuelto' && p.alAcertar === 'recoger_objeto' && (
              <g className="jg-e-acento jg-e-premio"><circle cx="-4" cy="-24" r="4" /><rect x="-1" y="-25.5" width="11" height="3" rx="1" /><rect x="6" y="-24" width="2.5" height="5" /></g>
            )}
            {p.estado === 'resuelto' && p.alAcertar === 'revelar_pista' && (
              <g className="jg-e-premio"><rect x="-7" y="-31" width="14" height="13" rx="2" className="jg-e-papel" /><path d="M-4 -27h8M-4 -23h5" className="jg-e-tinta" /></g>
            )}
            <path d="M-6 -2v-6a6 6 0 0 1 12 0v6" className="jg-candado-arco" />
            <rect x="-10" y="-2" width="20" height="16" rx="3" className="jg-candado-cuerpo" />
            <circle cx="0" cy="5" r="2.4" className="jg-candado-ojo" />
          </g>
        </g>
      ))}
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'escape_room',
  Escena,
  paso: 'Cerradura',
  alAcertar: {
    abrir_puerta: 'La cerradura se abre y la puerta cede un poco más.',
    revelar_pista: 'El candado cae y deja ver una nota escondida.',
    recoger_objeto: 'El candado cae y guardas una llave.',
    otro: 'Un candado menos en la puerta.',
  },
  alFallar: 'El candado no cede todavía.',
};
