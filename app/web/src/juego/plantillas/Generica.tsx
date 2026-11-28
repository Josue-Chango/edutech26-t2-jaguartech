import { Lienzo, descripcion, clase, clave, repartir } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

/** Marco de reserva para plantillas que todavía no tienen mundo propio: una fila de metas. */
function Escena(props: PropsEscena) {
  const { pasos } = props;
  const xs = repartir(pasos.length, 16, 304);
  const r = Math.min(14, 120 / Math.max(1, pasos.length));
  return (
    <Lienzo nombre="metas" descripcion={`Recorrido. ${descripcion(pasos, 'desafío resuelto', 'desafíos resueltos')}.`}>
      <path d="M16 48h288" className="jg-e-linea jg-e-tenue" />
      {pasos.map((p, i) => (
        <g key={i} transform={`translate(${xs[i]} 48)`}>
          <g key={clave(props, i)} className={clase(props, i)}>
            <circle r={r} className="jg-piedra" />
            {p.estado === 'resuelto' && <path d={`M${-r * 0.4} 0l${r * 0.3} ${r * 0.34} ${r * 0.52}-${r * 0.6}`} className="jg-meta-visto" />}
          </g>
        </g>
      ))}
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'generica',
  Escena,
  paso: 'Desafío',
  alAcertar: { otro: 'Un desafío más superado.' },
  alFallar: 'Falta poco.',
};
