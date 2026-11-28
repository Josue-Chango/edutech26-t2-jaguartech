import { Chispas, Lienzo, Reactivo, descripcion, clase, clave, repartir } from '../escena.tsx';
import type { Plantilla, PropsEscena } from '../tipos.ts';

const PALMERA = 'M0 0c1-5 0-9-1-13M-1-13c-4-3-8-2-10 1 4-1 7-1 10-1zM-1-13c4-3 8-2 10 1-4-1-7-1-10-1zM-1-13c-2-4-6-5-9-4 4 1 7 2 9 4zM-1-13c2-4 6-5 9-4-4 1-7 2-9 4z';

/**
 * Un mapa pirata desenrollado: una isla con su ruta de pistas. Cada acierto dibuja el tramo hasta la
 * pista siguiente, la niebla se aparta de las zonas nuevas y, al final, aparece el cofre.
 */
function Escena(props: PropsEscena) {
  const { pasos, actual, reaccion } = props;
  const n = pasos.length;
  const xs = repartir(n + 1, 44, 300);
  const y = (i: number) => 48 + 15 * Math.sin(i * 1.7 + 0.6);
  const terminado = n > 0 && pasos.every((p) => p.estado === 'resuelto' || p.estado === 'no_resuelto');
  const radio = Math.min(7, 100 / (n + 1));
  const aqui = terminado ? n : Math.max(0, Math.min(actual, n - 1));
  return (
    <Lienzo nombre="mapa" descripcion={`Mapa del tesoro. ${descripcion(pasos, 'pista descifrada', 'pistas descifradas')}.${terminado ? ' El cofre del tesoro está a la vista.' : ''}`}>
      <path d="M12 9c40-4 70 3 100 0s70-4 100 0 66 2 96-1c3 26-2 52 0 80-34 3-62-2-96 0s-70 4-100 0-66-3-100 1c-2-28 3-54 0-80z" className="jg-mapa-papel" />
      <path d="M16 13c38-3 66 2 96 0s70-3 100 0 62 2 92-1c2 24-2 48 0 72-32 3-60-1-92 0s-70 4-100 0-62-2-96 1c-2-26 2-48 0-72z" className="jg-mapa-mar" />
      <path d="M52 34c18-16 58-20 96-13s72-12 106-2 46 24 34 40-52 18-92 16-72 9-106 3-58-28-38-44z" className="jg-mapa-arena" />
      <path d="M66 39c16-12 50-15 82-9s64-10 92-2 38 18 28 30-44 14-80 12-62 7-92 2-46-21-30-33z" className="jg-mapa-verde" />
      <g className="jg-mapa-adorno">
        <path d="M24 76c4-3 7 3 11 0s7 3 11 0M22 40c4-3 7 3 11 0M286 20c4-3 7 3 11 0M270 82c4-3 7 3 11 0s7 3 11 0M150 16c4-3 7 3 11 0" />
        <circle cx="30" cy="24" r="8" /><path d="M30 13v22M19 24h22" />
      </g>
      <path d="M30 17l2.4 7-2.4 7-2.4-7z" className="jg-mapa-aguja" />
      <path d="M222 52l10-16 6 8 5-7 11 15z" className="jg-mapa-monte" />
      <path d="M232 36l-4 6 4-1.5 2 2.5 2-3z" className="jg-e-papel" />
      <g className="jg-mapa-palmera">
        <path d={PALMERA} transform="translate(88 44)" />
        <path d={PALMERA} transform="translate(184 74) scale(0.9)" />
        <path d={PALMERA} transform="translate(270 68) scale(0.8)" />
      </g>
      <g transform="translate(26 62)">
        <path d="M-10 0h20l-4 6H-6z" className="jg-cofre" />
        <path d="M0 -1v-13l9 10z" className="jg-e-papel" />
        <path d="M0 0v-14" className="jg-mapa-visto" />
      </g>

      {pasos.map((p, i) => (
        <path
          key={`t${i}`} pathLength={1}
          d={`M${xs[i]} ${y(i)}Q${(xs[i]! + xs[i + 1]!) / 2} ${y(i) + (i % 2 ? -14 : 14)} ${xs[i + 1]} ${y(i + 1)}`}
          className={`jg-mapa-tramo jg-mapa-tramo-${p.estado}${reaccion?.tipo === 'acierto' && i === actual ? ' jg-mapa-traza' : ''}`}
        />
      ))}
      {pasos.map((p, i) => p.alAcertar === 'desbloquear_zona' && (
        <g key={`n${i}`} transform={`translate(${(xs[i]! + xs[i + 1]!) / 2 + 6} ${y(i + 1)}) scale(${Math.min(1, 6 / (n + 1) + 0.4)})`} className={`jg-mapa-niebla${p.estado === 'resuelto' ? ' jg-mapa-niebla-fuera' : ''}`}>
          <ellipse cx="-12" cy="4" rx="18" ry="12" /><ellipse cx="10" cy="-4" rx="20" ry="14" /><ellipse cx="14" cy="10" rx="18" ry="10" />
        </g>
      ))}
      <g transform={`translate(${xs[n]} ${y(n)})`}>
        {terminado ? (
          <g className="jg-e-premio">
            <circle r="17" className="jg-e-resplandor" />
            <path d="M-11 -2a11 9 0 0 1 22 0z" className="jg-cofre-tapa" />
            <rect x="-11" y="-2" width="22" height="13" rx="2" className="jg-cofre" />
            <path d="M-11 3h22" className="jg-mapa-visto" />
            <rect x="-2.5" y="-4" width="5" height="7" rx="1" className="jg-cofre-cierre" />
          </g>
        ) : <path d="M-6 -6l12 12M6 -6l-12 12" className="jg-mapa-equis" />}
      </g>
      {pasos.map((p, i) => (
        <g key={i} transform={`translate(${xs[i]} ${y(i)})`}>
          <g key={clave(props, i)} className={`${clase(props, i)}${i > actual ? ' jg-mapa-oculta' : ''}`}>
            <circle r={radio} className="jg-mapa-pista" />
            {p.estado === 'resuelto'
              ? <path d={`M${-radio * 0.5} 0l${radio * 0.35} ${radio * 0.4} ${radio * 0.6} ${-radio * 0.8}`} className="jg-mapa-visto" />
              : <circle r={radio * 0.32} className="jg-mapa-punto" />}
            {p.estado === 'resuelto' && p.alAcertar === 'recoger_objeto' && (
              <g className="jg-e-premio jg-mapa-llave"><circle cx={radio + 4} cy={radio + 3} r="3.2" /><path d={`M${radio + 7} ${radio + 3}h9v3M${radio + 13} ${radio + 3}v3`} /></g>
            )}
          </g>
        </g>
      ))}
      <Reactivo reaccion={reaccion} x={xs[aqui] ?? 160} y={y(aqui) - radio - (terminado ? 8 : 1)}>
        <path d="M0 0l-3.2 -5h6.4z" className="jg-mapa-yo-punta" />
        <circle cy="-9" r="5.4" className="jg-heroe-cabeza" />
        <path d="M-7.5 -10.5h15M-4.6 -10.5a4.6 4.6 0 0 1 9.2 0z" className="jg-mapa-sombrero" />
        <circle cx="-1.8" cy="-8" r="0.8" className="jg-heroe-ojo" /><circle cx="2" cy="-8" r="0.8" className="jg-heroe-ojo" />
      </Reactivo>
      <Chispas reaccion={reaccion} x={xs[Math.min(actual, n - 1)] ?? 160} y={y(Math.min(actual, n - 1)) - 4} />

      <rect x="3" y="3" width="13" height="90" rx="6.5" className="jg-mapa-rollo" />
      <rect x="304" y="3" width="13" height="90" rx="6.5" className="jg-mapa-rollo" />
      <path d="M7 8v80M308 8v80" className="jg-mapa-rollo-luz" />
    </Lienzo>
  );
}

export const plantilla: Plantilla = {
  clave: 'busqueda_tesoro',
  Escena,
  paso: 'Pista',
  alAcertar: {
    revelar_pista: 'El mapa revela el camino hasta la pista siguiente.',
    desbloquear_zona: 'Se despeja la niebla y aparece una zona nueva del mapa.',
    recoger_objeto: 'Encuentras una llave y la guardas para el cofre.',
    otro: 'Estás un paso más cerca del tesoro.',
  },
  alFallar: 'La pista sigue sin descifrar.',
};
