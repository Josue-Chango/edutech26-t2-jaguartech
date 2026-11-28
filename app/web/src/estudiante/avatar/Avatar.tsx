// El personaje del estudiante, dibujado en SVG a partir de un `Avatar` del contrato, y el dibujo suelto
// de cada artículo de la tienda. Todo es vectorial y propio: sin imágenes ni recursos externos.
//
// Los colores de estas ilustraciones (pieles, pelo, telas) son su paleta de pintura y viven aquí;
// el resto de la interfaz usa solo las variables de tema.css.
import { useId } from 'react';
import type { ReactNode } from 'react';
import { ARTICULOS } from '../../../../compartido/api-estudiante.ts';
import type { Avatar as DatosAvatar } from '../../../../compartido/api-estudiante.ts';

type Piel = DatosAvatar['piel'];
type Peinado = DatosAvatar['peinado'];
type ColorPelo = DatosAvatar['color_pelo'];

/** [base, sombra] */
export const COLOR_PIEL: Record<Piel, [string, string]> = {
  clara: ['#ffe2c9', '#efb48e'],
  trigo: ['#f7c99a', '#e0a06c'],
  canela: ['#dfa16c', '#c17f49'],
  morena: ['#b97745', '#955a2e'],
  oscura: ['#80492a', '#5e331b'],
};

/** [base, luz, sombra] */
export const COLOR_PELO: Record<ColorPelo, [string, string, string]> = {
  negro: ['#2e2638', '#55476a', '#1a1522'],
  castano: ['#70411f', '#9c6532', '#4d2a12'],
  rubio: ['#f3c44f', '#ffe590', '#cf9a22'],
  rojo: ['#dc4a2c', '#f88458', '#a82f18'],
  azul: ['#2f7bff', '#86b9ff', '#1b52c4'],
  morado: ['#8b45e8', '#bd92ff', '#5f24b5'],
};

export const NOMBRE_PIEL: Record<Piel, string> = { clara: 'Clara', trigo: 'Trigo', canela: 'Canela', morena: 'Morena', oscura: 'Oscura' };
export const NOMBRE_PEINADO: Record<Peinado, string> = { corto: 'Corto', puntas: 'De puntas', rizado: 'Rizado', coletas: 'Coletas', largo: 'Largo', trenza: 'Trenza' };
export const NOMBRE_COLOR_PELO: Record<ColorPelo, string> = { negro: 'Negro', castano: 'Castaño', rubio: 'Rubio', rojo: 'Rojo', azul: 'Azul', morado: 'Morado' };

const TINTA = '#2a1b3d';
const TRAZO = 'rgba(20, 12, 50, 0.28)';

// ------------------------------------------------------------------ ropa

interface Tela {
  tela: string;
  oscura: string;
  manga: 'larga' | 'corta';
  pantalon: string;
  zapato: string;
  /** Guantes: color de las manos cuando la prenda las cubre. */
  manos?: string;
}

const TELAS: Record<string, Tela> = {
  sudadera_negra: { tela: '#34384f', oscura: '#22253a', manga: 'larga', pantalon: '#2b3a78', zapato: '#ff5fa8' },
  camiseta_azul: { tela: '#3d8bff', oscura: '#1f5fd6', manga: 'corta', pantalon: '#3a3f66', zapato: '#ffc933' },
  sudadera_blanca: { tela: '#f6f8ff', oscura: '#c9d2f2', manga: 'larga', pantalon: '#4b55a8', zapato: '#36c9f0' },
  sudadera_roja: { tela: '#f0414f', oscura: '#b72438', manga: 'larga', pantalon: '#2f3566', zapato: '#f6f8ff' },
  chaqueta_verde: { tela: '#2fbf71', oscura: '#178a4b', manga: 'larga', pantalon: '#3b3350', zapato: '#ff8a1f' },
  poncho_andino: { tela: '#d8362f', oscura: '#9c1f22', manga: 'larga', pantalon: '#3a2f55', zapato: '#8a5a33' },
  traje_espacial: { tela: '#f2f5ff', oscura: '#bcc6ea', manga: 'larga', pantalon: '#e6eaff', zapato: '#ff8a1f', manos: '#7f8fd0' },
};

const TORSO = 'M92 164 Q92 148 108 148 H132 Q148 148 148 164 L151 202 Q120 211 89 202 Z';
const PONCHO = 'M120 141 Q131 143 139 150 L176 194 Q120 222 64 194 L101 150 Q109 143 120 141 Z';

function Capucha({ tela }: { tela: Tela }) {
  return (
    <>
      <path d="M92 156 Q94 138 120 138 Q146 138 148 156 Q134 166 120 166 Q106 166 92 156 Z" fill={tela.oscura} />
      <path d="M100 154 Q120 166 140 154" fill="none" stroke={TRAZO} strokeWidth="2" strokeLinecap="round" />
    </>
  );
}

/** Lo que se dibuja encima del torso y las mangas: lo que hace reconocible a cada prenda. */
function DetallesRopa({ id, uid }: { id: string; uid: string }) {
  const tela = TELAS[id] ?? TELAS.sudadera_negra;
  switch (id) {
    case 'camiseta_azul':
      return (
        <>
          <path d="M108 148 Q120 160 132 148" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
          <path d="M91 176 Q120 184 149 176 L150 186 Q120 194 90 186 Z" fill="#ffffff" />
          <path d="M90.5 189 Q120 197 149.5 189" fill="none" stroke="#ffd95a" strokeWidth="3" />
        </>
      );
    case 'sudadera_blanca':
      return (
        <>
          <Capucha tela={tela} />
          <path d="M104 186 H136 L140 203 Q120 208 100 203 Z" fill={tela.oscura} />
          <path d="M113 160 V176 M127 160 V176" stroke="#5fb8ff" strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case 'sudadera_roja':
      return (
        <>
          <Capucha tela={tela} />
          <path d="M104 186 H136 L140 203 Q120 208 100 203 Z" fill={tela.oscura} />
          <path d="M113 160 V178 M127 160 V178" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
          <path d="M120 168 l2.6 5.2 5.7.8-4.1 4 1 5.7-5.2-2.7-5.2 2.7 1-5.7-4.1-4 5.7-.8z" fill="#ffd95a" transform="translate(0 -3)" />
        </>
      );
    case 'chaqueta_verde':
      return (
        <>
          <path d="M111 148 H129 L127 207 Q120 208.5 113 207 Z" fill="#fff3c4" />
          <path d="M111 148 L104 160 L113 172 Z M129 148 L136 160 L127 172 Z" fill={tela.oscura} />
          <path d="M113 172 V207 M127 172 V207" stroke={tela.oscura} strokeWidth="2.5" />
          <path d="M94 188 H106 M134 188 H146" stroke={tela.oscura} strokeWidth="3" strokeLinecap="round" />
          <circle cx="110" cy="182" r="1.8" fill="#ffd95a" />
          <circle cx="110" cy="192" r="1.8" fill="#ffd95a" />
        </>
      );
    case 'poncho_andino':
      return (
        <>
          <clipPath id={`${uid}-poncho`}>
            <path d={PONCHO} />
          </clipPath>
          <path d={PONCHO} fill={tela.tela} />
          <g clipPath={`url(#${uid}-poncho)`}>
            <rect x="60" y="164" width="120" height="7" fill="#ffc933" />
            <rect x="60" y="171" width="120" height="5" fill="#1fb8a6" />
            <rect x="60" y="183" width="120" height="8" fill="#7c3ff5" />
            <path d="M60 187 l6 -3 6 3 6 -3 6 3 6 -3 6 3 6 -3 6 3 6 -3 6 3 6 -3 6 3 6 -3 6 3 6 -3 6 3 6 -3 6 3 6 -3 6 3" fill="none" stroke="#ffffff" strokeWidth="2" />
            <rect x="60" y="198" width="120" height="5" fill="#ffc933" />
            <path d="M64 194 Q120 222 176 194 L176 230 H64 Z" fill="rgba(0,0,0,0.12)" />
          </g>
          <path d="M70 199 v7 M80 203 v7 M90 206 v7 M100 208 v7 M110 210 v7 M120 210.5 v7 M130 210 v7 M140 208 v7 M150 206 v7 M160 203 v7 M170 199 v7" stroke="#ffe27a" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M108 147 Q120 158 132 147" fill="none" stroke="#ffc933" strokeWidth="4" strokeLinecap="round" />
        </>
      );
    case 'traje_espacial':
      return (
        <>
          <ellipse cx="120" cy="150" rx="25" ry="9" fill="#dfe5ff" stroke="#8fa0d8" strokeWidth="3" />
          <rect x="106" y="168" width="28" height="19" rx="5" fill="#2b3a78" />
          <circle cx="113" cy="174" r="2.6" fill="#36e0ff" />
          <circle cx="120" cy="174" r="2.6" fill="#ffc933" />
          <circle cx="127" cy="174" r="2.6" fill="#ff5fa8" />
          <rect x="110" y="179.5" width="20" height="3.5" rx="1.7" fill="#5fb8ff" />
          <path d="M89 196 Q120 205 151 196" fill="none" stroke="#ff8a1f" strokeWidth="5" />
          <path d="M83 181 l12 3 M145 184 l12 -3" stroke="#ff8a1f" strokeWidth="5" strokeLinecap="round" />
          <path d="M94 160 q-5 4 -8 9 M146 160 q5 4 8 9" stroke="#3d8bff" strokeWidth="4" strokeLinecap="round" fill="none" />
        </>
      );
    case 'sudadera_negra':
    default:
      return (
        <>
          <Capucha tela={tela} />
          <path d="M104 186 H136 L140 203 Q120 208 100 203 Z" fill={tela.oscura} />
          <path d="M113 160 V176 M127 160 V176" stroke="#cfd6ff" strokeWidth="3" strokeLinecap="round" />
          <path d="M122.5 165 l-7 9 h5 l-2.5 8 8 -10 h-5.5 z" fill="#ffc933" />
        </>
      );
  }
}

/** Torso, mangas y manos. Con `maniqui` se dibuja la prenda sola (para la tienda), sin piel. */
function Cuerpo({ ropa, piel, uid, maniqui = false }: { ropa: string; piel: [string, string]; uid: string; maniqui?: boolean }) {
  const tela = TELAS[ropa] ?? TELAS.sudadera_negra;
  const brazo = { fill: 'none', strokeLinecap: 'round' as const };
  const mano = tela.manos ?? piel[0];
  const izq = 'M95 161 Q83 176 80 193';
  const der = 'M145 161 Q157 176 160 193';
  return (
    <g>
      {tela.manga === 'corta' && !maniqui && (
        <>
          <path d={izq} {...brazo} stroke={piel[0]} strokeWidth="14" />
          <path d={der} {...brazo} stroke={piel[0]} strokeWidth="14" />
        </>
      )}
      {tela.manga === 'corta' ? (
        <>
          <path d="M95 161 Q89 168 86.5 175" {...brazo} stroke={tela.tela} strokeWidth="19" />
          <path d="M145 161 Q151 168 153.5 175" {...brazo} stroke={tela.tela} strokeWidth="19" />
        </>
      ) : (
        <>
          <path d={izq} {...brazo} stroke={tela.tela} strokeWidth="17" />
          <path d={der} {...brazo} stroke={tela.tela} strokeWidth="17" />
          <path d="M73.5 189 l14 3.5 M152.5 192.5 l14 -3.5" stroke={tela.oscura} strokeWidth="4" strokeLinecap="round" />
        </>
      )}
      {!maniqui && (
        <>
          <circle cx="79" cy="199" r="8.5" fill={mano} />
          <circle cx="161" cy="199" r="8.5" fill={mano} />
        </>
      )}
      <path d={TORSO} fill={tela.tela} />
      <path d={TORSO} fill={`url(#${uid}-vol)`} />
      <DetallesRopa id={ropa} uid={uid} />
    </g>
  );
}

function Piernas({ ropa, uid }: { ropa: string; uid: string }) {
  const tela = TELAS[ropa] ?? TELAS.sudadera_negra;
  return (
    <g>
      <rect x="101" y="196" width="17" height="46" rx="7" fill={tela.pantalon} />
      <rect x="122" y="196" width="17" height="46" rx="7" fill={tela.pantalon} />
      <rect x="101" y="196" width="38" height="46" fill={`url(#${uid}-vol)`} opacity="0.6" />
      <path d="M94 247 q0 -11 13 -11 h6 q7 0 7 8 v3 z" fill={tela.zapato} />
      <path d="M146 247 q0 -11 -13 -11 h-6 q-7 0 -7 8 v3 z" fill={tela.zapato} />
      <rect x="93" y="245" width="28" height="5" rx="2.5" fill="#ffffff" />
      <rect x="119" y="245" width="28" height="5" rx="2.5" fill="#ffffff" />
    </g>
  );
}

// ------------------------------------------------------------------ pelo

const CASCO = 'M66 98 C60 48 88 33 120 33 C152 33 180 48 174 98 C171 82 162 71 148 66 C132 73 104 73 88 63 C77 71 69 82 66 98 Z';

function PeloAtras({ estilo, color }: { estilo: Peinado; color: [string, string, string] }) {
  const [base, , sombra] = color;
  if (estilo === 'largo') {
    return (
      <>
        <path d="M62 92 C54 34 186 34 178 92 L186 172 Q172 184 158 174 L154 100 H86 L82 174 Q68 184 54 172 Z" fill={base} />
        <path d="M62 150 q4 16 12 24 M178 150 q-4 16 -12 24" stroke={sombra} strokeWidth="3" fill="none" strokeLinecap="round" />
      </>
    );
  }
  if (estilo === 'coletas') {
    return (
      <>
        <path d="M66 96 C40 98 36 132 50 152 C56 138 66 126 74 112 Z" fill={base} />
        <path d="M174 96 C200 98 204 132 190 152 C184 138 174 126 166 112 Z" fill={base} />
        <path d="M52 118 q2 14 0 26 M188 118 q-2 14 0 26" stroke={sombra} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </>
    );
  }
  if (estilo === 'trenza') {
    return <path d="M64 96 C58 40 182 40 176 96 L172 120 H68 Z" fill={sombra} />;
  }
  if (estilo === 'rizado') {
    return (
      <g fill={sombra}>
        <circle cx="66" cy="104" r="15" />
        <circle cx="174" cy="104" r="15" />
      </g>
    );
  }
  return null;
}

function PeloFrente({ estilo, color, conGorro }: { estilo: Peinado; color: [string, string, string]; conGorro: boolean }) {
  const [base, luz, sombra] = color;
  const brillo = <path d="M84 56 Q104 40 132 42" fill="none" stroke={luz} strokeWidth="5" strokeLinecap="round" opacity="0.85" />;
  switch (estilo) {
    case 'puntas':
      return (
        <>
          {!conGorro && <path d="M68 76 L56 46 L78 54 L80 22 L101 42 L116 10 L131 40 L152 18 L156 50 L182 40 L172 76 Z" fill={base} strokeLinejoin="round" stroke={base} strokeWidth="6" />}
          <path d={CASCO} fill={base} />
          <path d="M88 63 L96 84 L106 68 L116 88 L128 70 L138 86 L148 66 Z" fill={base} stroke={base} strokeWidth="3" strokeLinejoin="round" />
          {!conGorro && <path d="M84 30 L98 46 M118 20 L128 42 M150 28 L152 46" stroke={luz} strokeWidth="4" strokeLinecap="round" opacity="0.8" />}
        </>
      );
    case 'rizado': {
      const rizos: ReactNode[] = [];
      if (!conGorro) {
        for (let i = 0; i < 9; i++) {
          const a = ((188 + i * 20.5) * Math.PI) / 180;
          rizos.push(<circle key={`a${i}`} cx={(120 + 55 * Math.cos(a)).toFixed(1)} cy={(84 + 52 * Math.sin(a)).toFixed(1)} r="16" />);
        }
        for (let i = 0; i < 6; i++) {
          const a = ((200 + i * 28) * Math.PI) / 180;
          rizos.push(<circle key={`b${i}`} cx={(120 + 34 * Math.cos(a)).toFixed(1)} cy={(80 + 30 * Math.sin(a)).toFixed(1)} r="15" />);
        }
      }
      return (
        <>
          <path d={CASCO} fill={base} />
          <g fill={base}>
            {rizos}
            <circle cx="74" cy="80" r="12" />
            <circle cx="166" cy="80" r="12" />
            <circle cx="92" cy="68" r="11" />
            <circle cx="112" cy="72" r="11" />
            <circle cx="132" cy="72" r="11" />
            <circle cx="150" cy="68" r="11" />
          </g>
          {!conGorro && (
            <g fill="none" stroke={luz} strokeWidth="3.5" strokeLinecap="round" opacity="0.8">
              <path d="M82 44 a9 9 0 0 1 14 -6" />
              <path d="M112 30 a9 9 0 0 1 15 -3" />
              <path d="M146 40 a9 9 0 0 1 13 4" />
            </g>
          )}
        </>
      );
    }
    case 'coletas':
      return (
        <>
          <path d={CASCO} fill={base} />
          <path d="M120 34 Q112 54 88 63 M120 34 Q130 56 148 66" fill="none" stroke={sombra} strokeWidth="2.5" strokeLinecap="round" />
          {brillo}
          <circle cx="68" cy="100" r="7" fill="#ff5fa8" />
          <circle cx="172" cy="100" r="7" fill="#ff5fa8" />
          <circle cx="66" cy="98" r="2.5" fill="#ffffff" opacity="0.7" />
          <circle cx="170" cy="98" r="2.5" fill="#ffffff" opacity="0.7" />
        </>
      );
    case 'largo':
      return (
        <>
          <path d="M64 100 C58 46 88 33 120 33 C152 33 182 46 176 100 C174 84 168 74 158 68 C128 70 104 62 96 50 C90 66 74 76 64 100 Z" fill={base} />
          <path d="M96 50 Q108 64 134 68" fill="none" stroke={sombra} strokeWidth="2.5" strokeLinecap="round" />
          {brillo}
        </>
      );
    case 'trenza':
      return (
        <>
          <path d={CASCO} fill={base} />
          <path d="M148 66 Q130 60 120 34" fill="none" stroke={sombra} strokeWidth="2.5" strokeLinecap="round" />
          {brillo}
          <g fill={base} stroke={sombra} strokeWidth="2">
            <ellipse cx="174" cy="112" rx="11" ry="12" />
            <ellipse cx="178" cy="130" rx="10.5" ry="12" />
            <ellipse cx="177" cy="148" rx="10" ry="12" />
            <ellipse cx="174" cy="165" rx="9" ry="11" />
            <path d="M168 178 Q174 196 180 178 Z" />
          </g>
          <rect x="166" y="173" width="16" height="7" rx="3.5" fill="#36e0ff" />
        </>
      );
    case 'corto':
    default:
      return (
        <>
          <path d={CASCO} fill={base} />
          <path d="M88 63 Q100 78 112 68 Q124 80 138 70" fill={base} stroke={base} strokeWidth="4" strokeLinejoin="round" />
          {brillo}
        </>
      );
  }
}

// ------------------------------------------------------------------ accesorios

function AccesorioAtras({ id }: { id: string }) {
  if (id === 'alas_dragon') {
    const ala = (
      <>
        <path d="M104 170 C84 122 44 104 10 116 C24 130 28 142 22 156 C36 150 46 156 50 168 C60 160 70 164 74 176 C84 170 96 176 104 190 Z" fill="#8b45e8" stroke="#4f1fc0" strokeWidth="3" strokeLinejoin="round" />
        <path d="M100 168 C76 138 48 124 22 156 M98 170 C78 150 62 146 50 168 M98 174 C88 164 80 166 74 176" fill="none" stroke="#4f1fc0" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M100 166 C82 128 50 112 16 118" fill="none" stroke="#d2b3ff" strokeWidth="4" strokeLinecap="round" />
        <path d="M10 116 l-6 -9 l11 4 z" fill="#ffe27a" />
      </>
    );
    return (
      <g>
        {ala}
        <g transform="translate(240 0) scale(-1 1)">{ala}</g>
      </g>
    );
  }
  if (id === 'mochila') {
    return (
      <g>
        <path d="M106 150 Q120 132 134 150" fill="none" stroke="#c96a12" strokeWidth="5" strokeLinecap="round" />
        <rect x="78" y="150" width="84" height="56" rx="16" fill="#ff8a1f" />
        <rect x="78" y="150" width="84" height="56" rx="16" fill="none" stroke="#c96a12" strokeWidth="3" />
      </g>
    );
  }
  return null;
}

function AccesorioFrente({ id }: { id: string }) {
  switch (id) {
    case 'mochila':
      return (
        <g>
          <path d="M102 149 Q98 176 97 203 M138 149 Q142 176 143 203" fill="none" stroke="#ff8a1f" strokeWidth="8" strokeLinecap="round" />
          <path d="M102 149 Q98 176 97 203 M138 149 Q142 176 143 203" fill="none" stroke="#ffd0a0" strokeWidth="2" strokeLinecap="round" strokeDasharray="2 6" />
          <rect x="94" y="176" width="10" height="7" rx="2" fill="#ffe27a" />
          <rect x="136" y="176" width="10" height="7" rx="2" fill="#ffe27a" />
        </g>
      );
    case 'audifonos':
      return (
        <g>
          <path d="M64 100 C54 14 186 14 176 100" fill="none" stroke="#2b3a78" strokeWidth="9" strokeLinecap="round" />
          <path d="M78 46 C100 26 140 26 162 46" fill="none" stroke="#5fb8ff" strokeWidth="3" strokeLinecap="round" />
          <rect x="52" y="82" width="22" height="38" rx="10" fill="#36e0ff" stroke="#1b46c9" strokeWidth="3" />
          <rect x="166" y="82" width="22" height="38" rx="10" fill="#36e0ff" stroke="#1b46c9" strokeWidth="3" />
          <rect x="57" y="90" width="5" height="16" rx="2.5" fill="#ffffff" opacity="0.8" />
          <rect x="171" y="90" width="5" height="16" rx="2.5" fill="#ffffff" opacity="0.8" />
        </g>
      );
    case 'gorro_gamer':
      return (
        <g>
          <path d="M62 76 C56 20 184 20 178 76 Q120 60 62 76 Z" fill="#7c3ff5" />
          <path d="M120 33 C150 33 166 46 170 72 Q146 64 120 64 Z" fill="#5a26cf" />
          <circle cx="120" cy="33" r="5" fill="#b08bff" />
          <path d="M58 78 Q120 56 182 78 Q188 90 176 91 Q120 72 64 91 Q52 90 58 78 Z" fill="#36e0ff" stroke="#149cc2" strokeWidth="2.5" strokeLinejoin="round" />
          <g transform="translate(120 49)">
            <rect x="-15" y="-8" width="30" height="16" rx="8" fill="#ffffff" />
            <path d="M-10 0 h6 M-7 -3 v6" stroke="#7c3ff5" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="6" cy="-2" r="2" fill="#ff5fa8" />
            <circle cx="10" cy="2" r="2" fill="#2fd27a" />
          </g>
        </g>
      );
    case 'gafas_pro':
      return (
        <g>
          <path d="M70 96 L86 94 M154 94 L170 96" stroke="#14162e" strokeWidth="4" strokeLinecap="round" />
          <path d="M84 88 H117 Q120 88 119 93 L116 106 Q114 113 106 113 H95 Q87 113 85 106 Z" fill="#14162e" />
          <path d="M156 88 H123 Q120 88 121 93 L124 106 Q126 113 134 113 H145 Q153 113 155 106 Z" fill="#14162e" />
          <path d="M116 91 H124" stroke="#14162e" strokeWidth="5" />
          <path d="M90 92 L102 92 L94 104 Z M129 92 L141 92 L133 104 Z" fill="#5fb8ff" opacity="0.75" />
          <path d="M84 88 H156" stroke="#ffc933" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 'gafas_alquimista':
      return (
        <g>
          <path d="M68 96 Q120 86 172 96" fill="none" stroke="#7a4a22" strokeWidth="6" />
          <circle cx="101" cy="99" r="15" fill="#3fe0a0" stroke="#c98a2b" strokeWidth="5.5" />
          <circle cx="139" cy="99" r="15" fill="#3fe0a0" stroke="#c98a2b" strokeWidth="5.5" />
          <path d="M115 97 H125" stroke="#c98a2b" strokeWidth="5" />
          <path d="M93 93 a10 10 0 0 1 9 -5 M131 93 a10 10 0 0 1 9 -5" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.9" />
          <circle cx="86" cy="99" r="2" fill="#ffe27a" />
          <circle cx="154" cy="99" r="2" fill="#ffe27a" />
          <circle cx="101" cy="114" r="1.8" fill="#ffe27a" />
          <circle cx="139" cy="114" r="1.8" fill="#ffe27a" />
        </g>
      );
    case 'corona':
      return (
        <g>
          <path d="M90 46 L82 14 L102 28 L120 6 L138 28 L158 14 L150 46 Z" fill="#ffc933" stroke="#e08f00" strokeWidth="3" strokeLinejoin="round" />
          <path d="M90 46 Q120 38 150 46 L149 52 Q120 44 91 52 Z" fill="#ffe27a" stroke="#e08f00" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="120" cy="30" r="5" fill="#ff5fa8" stroke="#c92370" strokeWidth="1.5" />
          <circle cx="100" cy="37" r="3.5" fill="#36e0ff" />
          <circle cx="140" cy="37" r="3.5" fill="#36e0ff" />
          <circle cx="82" cy="14" r="3.5" fill="#ffe27a" />
          <circle cx="120" cy="6" r="3.5" fill="#ffe27a" />
          <circle cx="158" cy="14" r="3.5" fill="#ffe27a" />
          <path d="M96 30 L100 42" stroke="#fff6c9" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    default:
      return null;
  }
}

/** Orden de dibujo: las gafas debajo del gorro y la corona encima de todo. */
const ORDEN_FRENTE = ['mochila', 'gafas_pro', 'gafas_alquimista', 'audifonos', 'gorro_gamer', 'corona'];

// ------------------------------------------------------------------ mascotas (centradas en 0,0; caben en ±32)

function Ojos({ x, y, r = 3.6 }: { x: number; y: number; r?: number }) {
  return (
    <>
      <circle cx={-x} cy={y} r={r} fill={TINTA} />
      <circle cx={x} cy={y} r={r} fill={TINTA} />
      <circle cx={-x + r * 0.35} cy={y - r * 0.35} r={r * 0.4} fill="#ffffff" />
      <circle cx={x + r * 0.35} cy={y - r * 0.35} r={r * 0.4} fill="#ffffff" />
    </>
  );
}

function Mascota({ id }: { id: string }) {
  const sombra = <ellipse cx="0" cy="29" rx="22" ry="4.5" fill="rgba(8,10,50,0.35)" />;
  switch (id) {
    case 'panda':
      return (
        <g>
          {sombra}
          <ellipse cx="0" cy="15" rx="16" ry="14" fill="#ffffff" />
          <ellipse cx="-14" cy="13" rx="6" ry="9" fill="#2b2b3a" transform="rotate(18 -14 13)" />
          <ellipse cx="14" cy="13" rx="6" ry="9" fill="#2b2b3a" transform="rotate(-18 14 13)" />
          <ellipse cx="-8" cy="26" rx="7" ry="4.5" fill="#2b2b3a" />
          <ellipse cx="8" cy="26" rx="7" ry="4.5" fill="#2b2b3a" />
          <circle cx="-18" cy="-25" r="8.5" fill="#2b2b3a" />
          <circle cx="18" cy="-25" r="8.5" fill="#2b2b3a" />
          <ellipse cx="0" cy="-9" rx="25" ry="21" fill="#ffffff" />
          <ellipse cx="-9" cy="-24" rx="9" ry="4" fill="#ffffff" opacity="0.9" />
          <ellipse cx="-10" cy="-9" rx="7" ry="8.5" fill="#2b2b3a" transform="rotate(-18 -10 -9)" />
          <ellipse cx="10" cy="-9" rx="7" ry="8.5" fill="#2b2b3a" transform="rotate(18 10 -9)" />
          <circle cx="-9.5" cy="-9" r="3" fill="#ffffff" />
          <circle cx="9.5" cy="-9" r="3" fill="#ffffff" />
          <circle cx="-9" cy="-9" r="1.6" fill="#14162e" />
          <circle cx="9" cy="-9" r="1.6" fill="#14162e" />
          <ellipse cx="0" cy="0" rx="3.6" ry="2.6" fill="#2b2b3a" />
          <path d="M-4 4.5 Q0 8 4 4.5" fill="none" stroke="#2b2b3a" strokeWidth="1.8" strokeLinecap="round" />
          <ellipse cx="-17" cy="1" rx="4" ry="2.5" fill="#ff5fa8" opacity="0.45" />
          <ellipse cx="17" cy="1" rx="4" ry="2.5" fill="#ff5fa8" opacity="0.45" />
        </g>
      );
    case 'zorro':
      return (
        <g>
          {sombra}
          <path d="M10 22 C34 26 40 2 28 -8 C30 6 22 12 8 12 Z" fill="#ff8a1f" />
          <path d="M28 -8 C36 -2 36 8 31 14 C30 6 28 0 28 -8 Z" fill="#ffffff" />
          <ellipse cx="0" cy="16" rx="14" ry="13" fill="#ff8a1f" />
          <ellipse cx="0" cy="19" rx="8" ry="9" fill="#fff3e0" />
          <path d="M-24 -12 L-22 -38 L-5 -24 Z" fill="#ff8a1f" />
          <path d="M24 -12 L22 -38 L5 -24 Z" fill="#ff8a1f" />
          <path d="M-20 -18 L-19.5 -31 L-11 -23 Z" fill="#4a2c1a" />
          <path d="M20 -18 L19.5 -31 L11 -23 Z" fill="#4a2c1a" />
          <path d="M-26 -8 Q-24 -26 0 -26 Q24 -26 26 -8 Q20 8 0 12 Q-20 8 -26 -8 Z" fill="#ff8a1f" />
          <path d="M-26 -8 Q-14 -2 -6 -6 Q0 2 6 -6 Q14 -2 26 -8 Q20 8 0 12 Q-20 8 -26 -8 Z" fill="#ffffff" />
          <Ojos x={10} y={-10} />
          <ellipse cx="0" cy="2" rx="3.4" ry="2.6" fill="#2b2b3a" />
          <path d="M-4 6 Q0 9 4 6" fill="none" stroke="#2b2b3a" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M-12 -22 Q0 -27 12 -22" fill="none" stroke="#ffc27a" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
        </g>
      );
    case 'robot':
      return (
        <g>
          {sombra}
          <path d="M0 -30 V-38" stroke="#8fa3c8" strokeWidth="3" strokeLinecap="round" />
          <circle cx="0" cy="-39" r="4" fill="#ff5fa8" />
          <rect x="-28" y="-18" width="8" height="12" rx="4" fill="#5fb8ff" />
          <rect x="20" y="-18" width="8" height="12" rx="4" fill="#5fb8ff" />
          <rect x="-13" y="2" width="26" height="22" rx="9" fill="#e9eeff" />
          <circle cx="0" cy="12" r="5" fill="#36e0ff" />
          <circle cx="0" cy="12" r="2.2" fill="#ffffff" />
          <rect x="-21" y="6" width="8" height="13" rx="4" fill="#bcc6ea" />
          <rect x="13" y="6" width="8" height="13" rx="4" fill="#bcc6ea" />
          <rect x="-11" y="22" width="9" height="7" rx="3.5" fill="#5fb8ff" />
          <rect x="2" y="22" width="9" height="7" rx="3.5" fill="#5fb8ff" />
          <rect x="-23" y="-31" width="46" height="34" rx="14" fill="#ffffff" />
          <rect x="-23" y="-31" width="46" height="34" rx="14" fill="none" stroke="#bcc6ea" strokeWidth="2" />
          <rect x="-17" y="-24" width="34" height="19" rx="9.5" fill="#1b2a8f" />
          <ellipse cx="-8" cy="-14.5" rx="4" ry="5" fill="#36e0ff" />
          <ellipse cx="8" cy="-14.5" rx="4" ry="5" fill="#36e0ff" />
          <path d="M-4 -8.5 Q0 -6 4 -8.5" fill="none" stroke="#36e0ff" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M-16 -27 Q-6 -30 2 -29" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 'condor':
      return (
        <g>
          {sombra}
          <path d="M-12 2 C-34 2 -34 22 -22 28 C-20 20 -16 16 -10 16 Z" fill="#23202e" />
          <path d="M12 2 C34 2 34 22 22 28 C20 20 16 16 10 16 Z" fill="#23202e" />
          <path d="M-29 12 Q-24 8 -15 9 M29 12 Q24 8 15 9" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" fill="none" />
          <ellipse cx="0" cy="13" rx="16" ry="15" fill="#2f2b3d" />
          <path d="M-9 28 l-3 4 M-6 28 v4 M6 28 v4 M9 28 l3 4" stroke="#ffc933" strokeWidth="2.5" strokeLinecap="round" />
          <g fill="#ffffff">
            <circle cx="-13" cy="-3" r="6.5" />
            <circle cx="-5" cy="0" r="7" />
            <circle cx="5" cy="0" r="7" />
            <circle cx="13" cy="-3" r="6.5" />
          </g>
          <ellipse cx="0" cy="-18" rx="14" ry="14" fill="#e9a3a0" />
          <path d="M-8 -30 Q-4 -40 0 -31 Q4 -40 8 -30 Q0 -34 -8 -30 Z" fill="#c2596a" />
          <Ojos x={6.5} y={-20} r={2.8} />
          <path d="M-5 -14 Q0 -17 5 -14 Q4 -6 -1 -3 Q1 -9 -5 -14 Z" fill="#fff3c4" stroke="#c9a04a" strokeWidth="1.5" strokeLinejoin="round" />
        </g>
      );
    case 'dragoncito':
      return (
        <g>
          {sombra}
          <path d="M-12 6 C-30 -8 -38 4 -34 14 C-28 8 -22 12 -14 16 Z" fill="#a65bff" stroke="#6a2fd0" strokeWidth="2" strokeLinejoin="round" />
          <path d="M12 6 C30 -8 38 4 34 14 C28 8 22 12 14 16 Z" fill="#a65bff" stroke="#6a2fd0" strokeWidth="2" strokeLinejoin="round" />
          <path d="M10 22 C24 28 32 20 30 12 l5 -2 l-2 8 l6 2 l-8 3 C28 30 16 32 8 27 Z" fill="#2fd27a" />
          <ellipse cx="0" cy="16" rx="14" ry="13" fill="#2fd27a" />
          <ellipse cx="0" cy="19" rx="8.5" ry="9" fill="#ffe27a" />
          <path d="M-6 15 h12 M-7 20 h14 M-5 25 h10" stroke="#e0a82a" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M-16 -26 L-13 -40 L-6 -29 Z M16 -26 L13 -40 L6 -29 Z" fill="#fff3c4" stroke="#c9a04a" strokeWidth="1.5" strokeLinejoin="round" />
          <ellipse cx="0" cy="-10" rx="24" ry="20" fill="#2fd27a" />
          <ellipse cx="-8" cy="-23" rx="9" ry="4" fill="#8af0b6" opacity="0.8" />
          <ellipse cx="0" cy="-1" rx="13" ry="9" fill="#5ee69a" />
          <circle cx="-10" cy="-13" r="7" fill="#ffffff" />
          <circle cx="10" cy="-13" r="7" fill="#ffffff" />
          <Ojos x={9.5} y={-12.5} r={3.8} />
          <circle cx="-4" cy="-3" r="1.4" fill="#169a52" />
          <circle cx="4" cy="-3" r="1.4" fill="#169a52" />
          <path d="M-6 3 Q0 7 6 3" fill="none" stroke="#169a52" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M5 4 l1.5 3 l1.5 -3.5 z" fill="#ffffff" />
        </g>
      );
    default:
      return null;
  }
}

// ------------------------------------------------------------------ el avatar

function Degradados({ uid }: { uid: string }) {
  return (
    <defs>
      <linearGradient id={`${uid}-vol`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.2" />
        <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
        <stop offset="1" stopColor="#0a0c3c" stopOpacity="0.28" />
      </linearGradient>
      <radialGradient id={`${uid}-cara`} cx="0.38" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.3" />
        <stop offset="0.55" stopColor="#ffffff" stopOpacity="0" />
        <stop offset="1" stopColor="#501e3c" stopOpacity="0.22" />
      </radialGradient>
    </defs>
  );
}

export interface PropsAvatar {
  avatar: DatosAvatar;
  /** Ancho en píxeles. El alto sale del encuadre. */
  tamano?: number;
  /** cuerpo: de pies a cabeza, con mascota. busto: cabeza y hombros, para miniaturas. */
  encuadre?: 'cuerpo' | 'busto';
  /** Texto alternativo. Sin él, el dibujo es decorativo. */
  titulo?: string;
  className?: string;
}

export function Avatar({ avatar, tamano = 160, encuadre = 'cuerpo', titulo, className }: PropsAvatar) {
  const uid = `av${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const piel = COLOR_PIEL[avatar.piel] ?? COLOR_PIEL.trigo;
  const pelo = COLOR_PELO[avatar.color_pelo] ?? COLOR_PELO.castano;
  const accesorios = avatar.accesorios ?? [];
  const conGorro = accesorios.includes('gorro_gamer');
  const busto = encuadre === 'busto';
  const caja = busto ? '50 2 140 140' : '0 0 240 264';
  const alto = busto ? tamano : Math.round((tamano * 264) / 240);

  return (
    <svg
      className={`es-avatar${className ? ` ${className}` : ''}`}
      width={tamano}
      height={alto}
      viewBox={caja}
      role={titulo ? 'img' : undefined}
      aria-label={titulo}
      aria-hidden={titulo ? undefined : true}
      focusable="false"
    >
      <Degradados uid={uid} />
      {!busto && <ellipse cx="120" cy="250" rx="50" ry="8" fill="rgba(8,10,50,0.38)" />}
      {accesorios.map((id) => (
        <AccesorioAtras key={id} id={id} />
      ))}
      <PeloAtras estilo={avatar.peinado} color={pelo} />
      {!busto && <Piernas ropa={avatar.ropa} uid={uid} />}
      <rect x="112" y="134" width="16" height="20" rx="6" fill={piel[1]} />
      <Cuerpo ropa={avatar.ropa} piel={piel} uid={uid} />

      {/* cabeza */}
      <ellipse cx="69" cy="100" rx="9" ry="10.5" fill={piel[0]} />
      <ellipse cx="171" cy="100" rx="9" ry="10.5" fill={piel[0]} />
      <ellipse cx="69" cy="100" rx="4" ry="5.5" fill={piel[1]} />
      <ellipse cx="171" cy="100" rx="4" ry="5.5" fill={piel[1]} />
      <ellipse cx="120" cy="92" rx="52" ry="50" fill={piel[0]} />
      <ellipse cx="120" cy="92" rx="52" ry="50" fill={`url(#${uid}-cara)`} />

      {/* cara */}
      <path d="M90 85 Q100 79 111 84 M129 84 Q140 79 150 85" fill="none" stroke={pelo[2]} strokeWidth="3.5" strokeLinecap="round" />
      <ellipse cx="101" cy="101" rx="7.5" ry="9.5" fill={TINTA} />
      <ellipse cx="139" cy="101" rx="7.5" ry="9.5" fill={TINTA} />
      <circle cx="103.5" cy="97" r="3.2" fill="#ffffff" />
      <circle cx="141.5" cy="97" r="3.2" fill="#ffffff" />
      <circle cx="98.5" cy="105" r="1.5" fill="#ffffff" opacity="0.7" />
      <circle cx="136.5" cy="105" r="1.5" fill="#ffffff" opacity="0.7" />
      <ellipse cx="85" cy="114" rx="8.5" ry="5.5" fill="#ff5f7f" opacity="0.32" />
      <ellipse cx="155" cy="114" rx="8.5" ry="5.5" fill="#ff5f7f" opacity="0.32" />
      <path d="M117 110 q3 2.5 6 0" fill="none" stroke={piel[1]} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M107 119 Q120 123 133 119 Q129 132 120 132 Q111 132 107 119 Z" fill="#7a2338" />
      <path d="M113 127.5 Q120 124 127 127.5 Q124 132 120 132 Q116 132 113 127.5 Z" fill="#ff7d93" />

      <PeloFrente estilo={avatar.peinado} color={pelo} conGorro={conGorro} />
      {ORDEN_FRENTE.filter((id) => accesorios.includes(id)).map((id) => (
        <AccesorioFrente key={id} id={id} />
      ))}
      {!busto && avatar.mascota && (
        <g transform="translate(198 221)">
          <Mascota id={avatar.mascota} />
        </g>
      )}
    </svg>
  );
}

// ------------------------------------------------------------------ dibujo suelto de cada artículo (tienda y editor)

const CAJA_ACCESORIO: Record<string, string> = {
  audifonos: '40 12 160 160',
  gorro_gamer: '50 -12 140 140',
  gafas_pro: '76 56 88 88',
  gafas_alquimista: '72 52 96 96',
  corona: '72 -18 96 96',
  alas_dragon: '0 30 240 240',
};

function MochilaSuelta() {
  return (
    <g>
      <path d="M28 26 Q40 4 52 26" fill="none" stroke="#c96a12" strokeWidth="5" strokeLinecap="round" />
      <path d="M14 34 Q10 52 14 66 M66 34 Q70 52 66 66" fill="none" stroke="#c96a12" strokeWidth="6" strokeLinecap="round" />
      <rect x="14" y="20" width="52" height="54" rx="16" fill="#ff8a1f" stroke="#c96a12" strokeWidth="3" />
      <path d="M17 34 Q40 44 63 34" fill="none" stroke="#c96a12" strokeWidth="2.5" />
      <rect x="24" y="48" width="32" height="20" rx="7" fill="#ffb054" stroke="#c96a12" strokeWidth="2.5" />
      <rect x="36" y="45" width="8" height="8" rx="2.5" fill="#ffe27a" stroke="#c96a12" strokeWidth="1.5" />
      <path d="M22 28 Q30 23 40 23" fill="none" stroke="#ffd0a0" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

export function DibujoArticulo({ id, tamano = 96, titulo }: { id: string; tamano?: number; titulo?: string }) {
  const uid = `ar${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const articulo = ARTICULOS.find((a) => a.id === id);
  const comunes = {
    className: 'es-articulo-dibujo',
    width: tamano,
    height: tamano,
    role: titulo ? ('img' as const) : undefined,
    'aria-label': titulo,
    'aria-hidden': titulo ? undefined : (true as const),
    focusable: 'false' as const,
  };

  if (articulo?.tipo === 'mascota') {
    return (
      <svg {...comunes} viewBox="-42 -46 84 84">
        <Mascota id={id} />
      </svg>
    );
  }
  if (articulo?.tipo === 'ropa') {
    return (
      <svg {...comunes} viewBox="62 124 116 116">
        <Degradados uid={uid} />
        <g transform="translate(0 4)">
          <Cuerpo ropa={id} piel={COLOR_PIEL.trigo} uid={uid} maniqui />
        </g>
      </svg>
    );
  }
  if (id === 'mochila') {
    return (
      <svg {...comunes} viewBox="0 4 80 80">
        <MochilaSuelta />
      </svg>
    );
  }
  if (CAJA_ACCESORIO[id]) {
    return (
      <svg {...comunes} viewBox={CAJA_ACCESORIO[id]}>
        <AccesorioAtras id={id} />
        <AccesorioFrente id={id} />
      </svg>
    );
  }
  // Un artículo que el catálogo aún no sabe dibujar: una caja de regalo.
  return (
    <svg {...comunes} viewBox="0 0 80 80">
      <rect x="14" y="34" width="52" height="34" rx="6" fill="#a65bff" />
      <rect x="10" y="24" width="60" height="14" rx="5" fill="#b98bff" />
      <rect x="35" y="24" width="10" height="44" fill="#ffc933" />
      <path d="M40 24 C30 8 16 16 26 24 Z M40 24 C50 8 64 16 54 24 Z" fill="#ffc933" />
    </svg>
  );
}
