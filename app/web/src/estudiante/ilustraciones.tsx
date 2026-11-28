// Ilustraciones propias con volumen: moneda, estrella de experiencia, llama, trofeo, cofre, la guía Chispa
// y el emblema de cada materia. Todas son decorativas (van junto a su texto).
import { useId } from 'react';
import type { Materia } from '../../../compartido/api.ts';

const oculto = { 'aria-hidden': true as const, focusable: 'false' as const };

export function Moneda({ tamano = 24 }: { tamano?: number }) {
  return (
    <svg className="es-ilustracion" width={tamano} height={tamano} viewBox="0 0 32 32" {...oculto}>
      <circle cx="16" cy="17" r="13" fill="var(--ek-oro-oscuro)" />
      <circle cx="16" cy="15" r="13" fill="var(--ek-oro)" />
      <circle cx="16" cy="15" r="9.5" fill="none" stroke="var(--ek-oro-oscuro)" strokeWidth="1.6" opacity="0.7" />
      <path d="M16 8.5l2 4.1 4.5.6-3.3 3.2.8 4.5-4-2.1-4 2.1.8-4.5-3.3-3.2 4.5-.6z" fill="#fff6c9" />
      <path d="M7 11 A10.5 10.5 0 0 1 15 4.2" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

export function EstrellaXp({ tamano = 24 }: { tamano?: number }) {
  return (
    <svg className="es-ilustracion" width={tamano} height={tamano} viewBox="0 0 32 32" {...oculto}>
      <path d="M16 3.5l3.9 8 8.8 1.2-6.4 6.2 1.6 8.7L16 23.4l-7.9 4.2 1.6-8.7-6.4-6.2 8.8-1.2z" fill="var(--ek-oro-oscuro)" transform="translate(0 1.6)" />
      <path d="M16 3.5l3.9 8 8.8 1.2-6.4 6.2 1.6 8.7L16 23.4l-7.9 4.2 1.6-8.7-6.4-6.2 8.8-1.2z" fill="var(--ek-oro)" stroke="var(--ek-oro-oscuro)" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M16 7.5l2.4 5.2 5.4.7" fill="none" stroke="#fff6c9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Llama({ tamano = 24, apagada = false }: { tamano?: number; apagada?: boolean }) {
  return (
    <svg className="es-ilustracion" width={tamano} height={tamano} viewBox="0 0 32 32" {...oculto} style={apagada ? { filter: 'grayscale(1)', opacity: 0.7 } : undefined}>
      <path d="M16 2.5c1 5-5.5 7.5-5.5 14 0 1.5.5 2.6 1.2 3.5-.2-3 1.3-4.8 2.8-6-.3 3.5 3 4.5 3 8 1.5-1 2.2-2.5 2.2-4 2 1.5 2.8 3.5 2.8 5.5A6.5 6.5 0 0116 30a8.5 8.5 0 01-8.5-8.5C7.5 13 15 10.5 16 2.5z" fill="var(--ek-naranja)" />
      <path d="M16 15c.5 3.5 4 5 4 8.5a4 4 0 01-8 0c0-3.5 3.5-5 4-8.5z" fill="var(--ek-oro)" />
      <path d="M16 20.5c.3 1.8 1.8 2.5 1.8 4a1.8 1.8 0 01-3.6 0c0-1.5 1.5-2.2 1.8-4z" fill="#fff6c9" />
    </svg>
  );
}

export function Trofeo({ tamano = 160 }: { tamano?: number }) {
  const uid = `tr${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg className="es-ilustracion es-trofeo" width={tamano} height={tamano} viewBox="0 0 200 200" {...oculto}>
      <defs>
        <linearGradient id={`${uid}-oro`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2a8" />
          <stop offset="0.45" stopColor="#ffc933" />
          <stop offset="1" stopColor="#e08f00" />
        </linearGradient>
        <radialGradient id={`${uid}-halo`}>
          <stop offset="0" stopColor="#fff6c9" stopOpacity="0.85" />
          <stop offset="0.6" stopColor="#ffc933" stopOpacity="0.25" />
          <stop offset="1" stopColor="#ffc933" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="92" r="96" fill={`url(#${uid}-halo)`} />
      <g className="es-trofeo-rayos" fill="#ffe27a" opacity="0.5">
        {Array.from({ length: 10 }, (_, i) => (
          <path key={i} d="M100 92 L94 -6 L106 -6 Z" transform={`rotate(${i * 36} 100 92)`} />
        ))}
      </g>
      {/* alas */}
      <g fill="#ffffff" stroke="#cfd6ff" strokeWidth="2" strokeLinejoin="round">
        <path d="M62 78 C40 60 22 62 8 74 C20 76 24 82 22 90 C32 86 38 90 40 98 C48 92 56 94 62 102 Z" />
        <path d="M138 78 C160 60 178 62 192 74 C180 76 176 82 178 90 C168 86 162 90 160 98 C152 92 144 94 138 102 Z" />
      </g>
      {/* asas */}
      <path d="M64 62 C36 60 38 104 72 108 M136 62 C164 60 162 104 128 108" fill="none" stroke={`url(#${uid}-oro)`} strokeWidth="10" strokeLinecap="round" />
      {/* copa */}
      <path d="M58 48 H142 C142 96 126 122 100 124 C74 122 58 96 58 48 Z" fill={`url(#${uid}-oro)`} stroke="#c97e00" strokeWidth="3" strokeLinejoin="round" />
      <ellipse cx="100" cy="48" rx="42" ry="8" fill="#fff2a8" stroke="#c97e00" strokeWidth="3" />
      <path d="M70 58 C70 86 78 104 90 112" fill="none" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
      <path d="M100 66l5.5 11.2 12.3 1.7-8.9 8.7 2.1 12.2-11-5.8-11 5.8 2.1-12.2-8.9-8.7 12.3-1.7z" fill="#fff6c9" stroke="#e08f00" strokeWidth="2" strokeLinejoin="round" />
      {/* pie */}
      <path d="M90 122 H110 L114 146 H86 Z" fill={`url(#${uid}-oro)`} stroke="#c97e00" strokeWidth="3" strokeLinejoin="round" />
      <rect x="66" y="144" width="68" height="20" rx="7" fill="#7c3ff5" stroke="#4f1fc0" strokeWidth="3" />
      <rect x="84" y="149" width="32" height="10" rx="4" fill="#ffc933" />
      <rect x="58" y="162" width="84" height="12" rx="6" fill="#4f1fc0" />
      {/* destellos */}
      <g fill="#ffffff">
        <path d="M30 34l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
        <path d="M168 26l2.5 6.5 6.5 2.5-6.5 2.5-2.5 6.5-2.5-6.5-6.5-2.5 6.5-2.5z" />
        <path d="M176 126l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" opacity="0.8" />
      </g>
    </svg>
  );
}

export function Cofre({ tamano = 44, abierto = false }: { tamano?: number; abierto?: boolean }) {
  return (
    <svg className="es-ilustracion" width={tamano} height={tamano} viewBox="0 0 48 48" {...oculto}>
      {abierto && (
        <>
          <path d="M9 20 L7 9 Q24 1 41 9 L39 20 Z" fill="#b36a1e" stroke="#7a4310" strokeWidth="2" strokeLinejoin="round" />
          <ellipse cx="24" cy="21" rx="14" ry="4" fill="#ffe27a" />
          <circle cx="18" cy="19" r="4" fill="var(--ek-oro)" stroke="var(--ek-oro-oscuro)" strokeWidth="1.5" />
          <circle cx="27" cy="17" r="4.5" fill="var(--ek-oro)" stroke="var(--ek-oro-oscuro)" strokeWidth="1.5" />
          <circle cx="32" cy="20" r="3.5" fill="var(--ek-oro)" stroke="var(--ek-oro-oscuro)" strokeWidth="1.5" />
        </>
      )}
      {!abierto && <path d="M7 22 Q7 9 24 9 Q41 9 41 22 Z" fill="#d98a2b" stroke="#7a4310" strokeWidth="2" strokeLinejoin="round" />}
      <rect x="7" y="21" width="34" height="20" rx="4" fill="#c97a22" stroke="#7a4310" strokeWidth="2" />
      <path d="M7 27 H41" stroke="#7a4310" strokeWidth="2" />
      <path d="M14 21 V41 M34 21 V41" stroke="var(--ek-oro)" strokeWidth="3.5" />
      {!abierto && <path d="M14 21 Q14 11 16 10 M34 21 Q34 11 32 10" stroke="var(--ek-oro)" strokeWidth="3.5" fill="none" />}
      <rect x="20" y="23" width="8" height="9" rx="2.5" fill="var(--ek-oro)" stroke="var(--ek-oro-oscuro)" strokeWidth="1.5" />
      <circle cx="24" cy="27" r="1.5" fill="#7a4310" />
      {!abierto && <path d="M11 17 Q15 12 22 11.5" fill="none" stroke="#ffd9a0" strokeWidth="2" strokeLinecap="round" opacity="0.8" />}
    </svg>
  );
}

/** Chispa: la estrella que acompaña y anima. Personaje propio de Wiñay. */
export function Chispa({ tamano = 72 }: { tamano?: number }) {
  return (
    <svg className="es-ilustracion es-chispa" width={tamano} height={tamano} viewBox="0 0 80 80" {...oculto}>
      <ellipse cx="40" cy="73" rx="18" ry="3.5" fill="rgba(8,10,50,0.35)" />
      <path d="M40 6l9.5 19.5 21.5 3-15.5 15 3.7 21.3L40 54.7 20.8 64.8l3.7-21.3L9 28.5l21.5-3z" fill="var(--ek-oro-oscuro)" transform="translate(0 3)" strokeLinejoin="round" stroke="var(--ek-oro-oscuro)" strokeWidth="6" />
      <path d="M40 6l9.5 19.5 21.5 3-15.5 15 3.7 21.3L40 54.7 20.8 64.8l3.7-21.3L9 28.5l21.5-3z" fill="var(--ek-oro)" strokeLinejoin="round" stroke="var(--ek-oro)" strokeWidth="6" />
      <path d="M33 16 Q36 11 40 10" fill="none" stroke="#fff6c9" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="33" cy="36" rx="3.6" ry="5" fill="#2a1b3d" />
      <ellipse cx="47" cy="36" rx="3.6" ry="5" fill="#2a1b3d" />
      <circle cx="34.2" cy="34" r="1.5" fill="#ffffff" />
      <circle cx="48.2" cy="34" r="1.5" fill="#ffffff" />
      <path d="M34 44 Q40 51 46 44 Q40 46 34 44 Z" fill="#7a2338" stroke="#7a2338" strokeWidth="1.5" strokeLinejoin="round" />
      <ellipse cx="26.5" cy="42" rx="3.5" ry="2.2" fill="var(--ek-rosa)" opacity="0.6" />
      <ellipse cx="53.5" cy="42" rx="3.5" ry="2.2" fill="var(--ek-rosa)" opacity="0.6" />
    </svg>
  );
}

/** Para la pantalla de pedir ayuda: un globo de diálogo con un corazón. Colores tranquilos. */
export function ManoAmiga({ tamano = 84 }: { tamano?: number }) {
  return (
    <svg className="es-ilustracion" width={tamano} height={tamano} viewBox="0 0 84 84" {...oculto}>
      <circle cx="42" cy="42" r="40" fill="var(--ek-azul-claro)" opacity="0.28" />
      <circle cx="42" cy="42" r="31" fill="var(--ek-azul-claro)" opacity="0.3" />
      <path d="M22 24 H62 Q70 24 70 32 V50 Q70 58 62 58 H44 L32 68 V58 H22 Q14 58 14 50 V32 Q14 24 22 24 Z" fill="var(--ek-azul-profundo)" opacity="0.35" transform="translate(0 3)" />
      <path d="M22 24 H62 Q70 24 70 32 V50 Q70 58 62 58 H44 L32 68 V58 H22 Q14 58 14 50 V32 Q14 24 22 24 Z" fill="#ffffff" />
      <path d="M42 52 C34 46 30 42 30 37.500 A6 6 0 0 1 42 35.500 A6 6 0 0 1 54 37.500 C54 42 50 46 42 52 Z" fill="var(--ek-rosa)" />
      <path d="M34 36 a3.500 3.500 0 0 1 4 -2.500" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
      <path d="M20 31 Q22 27 27 27" fill="none" stroke="var(--ek-azul-claro)" strokeWidth="2.500" strokeLinecap="round" />
    </svg>
  );
}

/** Para las tareas: un cuaderno con su visto bueno. */
export function Cuaderno({ tamano = 48 }: { tamano?: number }) {
  return (
    <svg className="es-ilustracion" width={tamano} height={tamano} viewBox="0 0 48 48" {...oculto}>
      <rect x="8" y="7" width="30" height="37" rx="5" fill="var(--ek-azul-profundo)" />
      <rect x="8" y="4" width="30" height="37" rx="5" fill="var(--ek-azul-claro)" />
      <rect x="13" y="8" width="21" height="29" rx="3" fill="#ffffff" />
      <path d="M17 15 H30 M17 21 H30 M17 27 H25" stroke="var(--ek-azul-claro)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M5.500 12 H11 M5.500 20 H11 M5.500 28 H11" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
      <path d="M11 6 Q16 4.500 22 5" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      <circle cx="35" cy="36.500" r="9" fill="var(--ek-verde-oscuro)" />
      <circle cx="35" cy="35" r="9" fill="var(--ek-verde)" stroke="#ffffff" strokeWidth="2" />
      <path d="M30.800 35 l3 3 l5.200 -6" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ------------------------------------------------------------------ insignias de logros

const INSIGNIAS: Record<string, { cara: string; canto: string; dibujo: 'trazo' | 'relleno' | 'texto'; d: string }> = {
  primera_partida: { cara: 'var(--ek-verde)', canto: 'var(--ek-verde-oscuro)', dibujo: 'relleno', d: 'M-6 -9 V9 L10 0 Z' },
  juego_perfecto: { cara: 'var(--ek-oro)', canto: 'var(--ek-oro-oscuro)', dibujo: 'trazo', d: 'M-9 0 l6 6 L9 -7' },
  cinco_partidas: { cara: 'var(--ek-azul)', canto: 'var(--ek-azul-profundo)', dibujo: 'texto', d: '5' },
  racha_3: { cara: 'var(--ek-naranja)', canto: 'var(--ek-rojo-oscuro)', dibujo: 'relleno', d: 'M0 -13 c1 6 -6 8 -6 15 a6 6 0 0 0 12 0 c0 -3 -1 -5 -3 -6.500 c0 2 -1 3 -2 4 c0 -4 -3 -5 -1 -12.500 z' },
  primer_concepto: { cara: 'var(--ek-cian)', canto: 'var(--ek-azul)', dibujo: 'trazo', d: 'M-4 7 h8 M-2.500 11 h5 M0 -11 a7 7 0 0 0 -4 12.700 V4 h8 V1.700 A7 7 0 0 0 0 -11 z' },
  repaso: { cara: 'var(--ek-rosa)', canto: 'var(--ek-rojo-oscuro)', dibujo: 'trazo', d: 'M-8 -1 a8 8 0 0 1 14 -4.500 l2 2 M8 -9 v5.500 h-5.500 M8 1 a8 8 0 0 1 -14 4.500 l-2 -2 M-8 9 v-5.500 h5.500' },
  nivel_3: { cara: 'var(--ek-violeta)', canto: 'var(--ek-violeta-profundo)', dibujo: 'texto', d: '3' },
  coleccionista: { cara: 'var(--ek-epico)', canto: 'var(--ek-violeta-profundo)', dibujo: 'trazo', d: 'M-10 -3 l5 -6 h10 l5 6 l-10 13 z M-10 -3 h20 M-3 -3 l3 13 l3 -13' },
};

/** Medalla de un logro. Conseguida va en color; si no, atenuada (el texto de al lado dice cómo lograrla). */
export function Insignia({ clave, conseguida, tamano = 72 }: { clave: string; conseguida: boolean; tamano?: number }) {
  const i = INSIGNIAS[clave] ?? INSIGNIAS.primera_partida;
  const hexagono = 'M0 -30 L26 -15 V15 L0 30 L-26 15 V-15 Z';
  return (
    <svg className={`es-ilustracion es-insignia-dibujo${conseguida ? '' : ' es-insignia-apagada'}`} width={tamano} height={tamano} viewBox="-36 -36 72 76" {...oculto}>
      <path d="M-16 14 L-22 38 L-11 32 L-5 40 L0 20 Z" fill={i.canto} />
      <path d="M16 14 L22 38 L11 32 L5 40 L0 20 Z" fill={i.canto} />
      <path d={hexagono} fill={i.canto} transform="translate(0 4)" strokeLinejoin="round" stroke={i.canto} strokeWidth="6" />
      <path d={hexagono} fill={i.cara} strokeLinejoin="round" stroke={i.cara} strokeWidth="6" />
      <path d={hexagono} fill="none" stroke="#ffffff" strokeWidth="2.500" strokeLinejoin="round" opacity="0.55" transform="scale(0.86)" />
      <path d="M-20 -14 L0 -26 L10 -20" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      {i.dibujo === 'texto' ? (
        <text x="0" y="10" textAnchor="middle" fontFamily="var(--ek-fuente-titulo)" fontWeight="800" fontSize="30" fill="#ffffff" stroke={i.canto} strokeWidth="1">
          {i.d}
        </text>
      ) : i.dibujo === 'relleno' ? (
        <path d={i.d} fill="#ffffff" stroke="#ffffff" strokeWidth="2" strokeLinejoin="round" />
      ) : (
        <path d={i.d} fill="none" stroke="#ffffff" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

export function Logo() {
  return (
    <span className="es-logo">
      <svg width="34" height="34" viewBox="0 0 40 40" {...oculto}>
        <circle cx="20" cy="21" r="17" fill="var(--ek-azul-profundo)" />
        <circle cx="20" cy="19" r="17" fill="var(--ek-azul)" />
        <path d="M6 14 Q20 4 34 14 Q28 9 20 9 Q12 9 6 14 Z" fill="#ffffff" opacity="0.5" />
        <path d="M20 7l3.7 7.6 8.3 1.1-6 5.9 1.5 8.3L20 26l-7.5 3.9 1.5-8.3-6-5.9 8.3-1.1z" fill="var(--ek-oro)" stroke="var(--ek-oro-oscuro)" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
      <span className="ek-titulo es-logo-texto">Wiñay</span>
    </span>
  );
}

// ------------------------------------------------------------------ materias

/** Color de cada materia (variables del tema) y su emblema. */
export const COLOR_MATERIA: Record<Materia, { cara: string; canto: string }> = {
  matematicas: { cara: 'var(--ek-azul)', canto: '#1b46c9' },
  lengua_literatura: { cara: 'var(--ek-naranja)', canto: 'var(--ek-oro-oscuro)' },
  ciencias_naturales: { cara: 'var(--ek-verde)', canto: 'var(--ek-verde-oscuro)' },
  fisica: { cara: 'var(--ek-violeta)', canto: '#4f1fc0' },
  quimica: { cara: 'var(--ek-rosa)', canto: 'var(--ek-rojo-oscuro)' },
  estudios_sociales: { cara: 'var(--ek-oro)', canto: 'var(--ek-oro-oscuro)' },
  ingles: { cara: 'var(--ek-rojo)', canto: 'var(--ek-rojo-oscuro)' },
  // Las que siguen mezclan variables del tema para que cada materia tenga un tono propio y se distinga de las demás.
  biologia: { cara: 'color-mix(in srgb, var(--ek-verde-oscuro) 62%, var(--ek-cian))', canto: 'color-mix(in srgb, var(--ek-verde-oscuro) 62%, var(--ek-azul-profundo))' },
  historia: { cara: 'color-mix(in srgb, var(--ek-naranja) 58%, var(--ek-texto-oscuro))', canto: 'color-mix(in srgb, var(--ek-naranja) 30%, var(--ek-texto-oscuro))' },
  filosofia: { cara: 'color-mix(in srgb, var(--ek-violeta-claro) 58%, var(--ek-azul-profundo))', canto: 'color-mix(in srgb, var(--ek-violeta-claro) 22%, var(--ek-azul-profundo))' },
  educacion_ciudadania: { cara: 'color-mix(in srgb, var(--ek-azul-claro) 60%, var(--ek-azul-profundo))', canto: 'color-mix(in srgb, var(--ek-azul-claro) 22%, var(--ek-azul-profundo))' },
  emprendimiento: { cara: 'color-mix(in srgb, var(--ek-verde-oscuro) 68%, var(--ek-oro))', canto: 'color-mix(in srgb, var(--ek-verde-oscuro) 60%, var(--ek-oro-oscuro))' },
  educacion_artistica: { cara: 'color-mix(in srgb, var(--ek-epico) 55%, var(--ek-rosa))', canto: 'color-mix(in srgb, var(--ek-violeta-profundo) 60%, var(--ek-rojo-oscuro))' },
  educacion_fisica: { cara: 'color-mix(in srgb, var(--ek-rojo) 52%, var(--ek-naranja))', canto: 'color-mix(in srgb, var(--ek-rojo-oscuro) 70%, var(--ek-naranja))' },
  informatica: { cara: 'color-mix(in srgb, var(--ek-cian) 58%, var(--ek-azul-profundo))', canto: 'color-mix(in srgb, var(--ek-cian) 22%, var(--ek-azul-profundo))' },
  kichwa: { cara: 'color-mix(in srgb, var(--ek-rojo-oscuro) 68%, var(--ek-violeta))', canto: 'color-mix(in srgb, var(--ek-rojo-oscuro) 55%, var(--ek-noche))' },
  otra: { cara: 'var(--ek-comun)', canto: 'var(--ek-texto-oscuro-suave)' },
};

export function EmblemaMateria({ materia, tamano = 40 }: { materia: Materia; tamano?: number }) {
  const trazo = { fill: 'none', stroke: '#ffffff', strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  let dibujo;
  switch (materia) {
    case 'matematicas':
      dibujo = (
        <>
          <rect x="4" y="4" width="32" height="32" rx="8" fill="rgba(255,255,255,0.22)" />
          <path d="M9 13h8M13 9v8M24 13h8M10 24l6 6M16 24l-6 6M24 25h8M24 30h8" {...trazo} />
        </>
      );
      break;
    case 'lengua_literatura':
      dibujo = (
        <>
          <path d="M20 10 C15 6 9 6 4 8 V32 C9 30 15 30 20 34 C25 30 31 30 36 32 V8 C31 6 25 6 20 10 Z" fill="rgba(255,255,255,0.9)" />
          <path d="M20 10 V34" stroke="var(--ek-naranja)" strokeWidth="2.5" />
          <path d="M8 14 q5 -1.5 9 1 M8 20 q5 -1.5 9 1 M23 15 q4 -2.5 9 -1 M23 21 q4 -2.5 9 -1" fill="none" stroke="var(--ek-oro-oscuro)" strokeWidth="2" strokeLinecap="round" />
        </>
      );
      break;
    case 'ciencias_naturales':
      dibujo = (
        <>
          <path d="M34 6 C14 6 6 16 8 30 C22 32 34 24 34 6 Z" fill="rgba(255,255,255,0.9)" />
          <path d="M6 35 C12 24 20 16 30 10" fill="none" stroke="var(--ek-verde-oscuro)" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M14 24 l-1 -6 M20 18 l-1 -6 M16 22 l7 0 M22 16 l6 0" stroke="var(--ek-verde-oscuro)" strokeWidth="2" strokeLinecap="round" />
        </>
      );
      break;
    case 'fisica':
      dibujo = (
        <>
          <ellipse cx="20" cy="20" rx="16" ry="6.5" {...trazo} strokeWidth={2.5} />
          <ellipse cx="20" cy="20" rx="16" ry="6.5" {...trazo} strokeWidth={2.5} transform="rotate(60 20 20)" />
          <ellipse cx="20" cy="20" rx="16" ry="6.5" {...trazo} strokeWidth={2.5} transform="rotate(120 20 20)" />
          <circle cx="20" cy="20" r="4" fill="var(--ek-oro)" />
        </>
      );
      break;
    case 'quimica':
      dibujo = (
        <>
          <path d="M15 5 H25 M17 5 V15 L7 32 Q6 36 10 36 H30 Q34 36 33 32 L23 15 V5" fill="rgba(255,255,255,0.3)" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 26 H28 L32 33 Q32 34.5 30 34.5 H10 Q8 34.5 8 33 Z" fill="#ffffff" />
          <circle cx="17" cy="21" r="1.8" fill="#ffffff" />
          <circle cx="22" cy="17" r="1.3" fill="#ffffff" />
        </>
      );
      break;
    case 'estudios_sociales':
      dibujo = (
        <>
          <circle cx="20" cy="20" r="15" fill="rgba(255,255,255,0.9)" />
          <path d="M5 20h30M20 5c-7 6-7 24 0 30m0-30c7 6 7 24 0 30M8 12h24M8 28h24" fill="none" stroke="var(--ek-oro-oscuro)" strokeWidth="2" strokeLinecap="round" />
        </>
      );
      break;
    case 'ingles':
      dibujo = (
        <>
          <path d="M6 7 H34 Q37 7 37 10 V25 Q37 28 34 28 H18 L10 35 V28 H6 Q3 28 3 25 V10 Q3 7 6 7 Z" fill="rgba(255,255,255,0.92)" />
          <path d="M9 23 L13.5 12 L18 23 M10.7 19.5 H16.3" fill="none" stroke="var(--ek-rojo-oscuro)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M22 14 h9 M22 19 h9 M22 24 h5" stroke="var(--ek-rojo-oscuro)" strokeWidth="2.5" strokeLinecap="round" />
        </>
      );
      break;
    case 'biologia':
      // La doble hélice.
      dibujo = (
        <>
          <path d="M14.5 7.5h11M14.5 20h11M14.5 32.5h11" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.65" />
          <path d="M13 4 C13 14 27 14 27 20 C27 26 13 26 13 36" {...trazo} />
          <path d="M27 4 C27 14 13 14 13 20 C13 26 27 26 27 36" {...trazo} />
        </>
      );
      break;
    case 'historia':
      // Un reloj de arena.
      dibujo = (
        <>
          <path d="M12 6 C12 15 18 17 18 20 C18 23 12 25 12 34 H28 C28 25 22 23 22 20 C22 17 28 15 28 6 Z" fill="rgba(255,255,255,0.28)" />
          <path d="M15 11 H25 C24 14 21 16 20 18 C19 16 16 14 15 11 Z M14.5 33 C15 27.5 25 27.5 25.5 33 Z" fill="#ffffff" />
          <path d="M20 18 V28" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 6 C12 15 18 17 18 20 C18 23 12 25 12 34 M28 6 C28 15 22 17 22 20 C22 23 28 25 28 34" {...trazo} strokeWidth={2.5} />
          <path d="M9 5.5 H31 M9 34.5 H31" {...trazo} strokeWidth={3.5} />
        </>
      );
      break;
    case 'filosofia':
      // Un búho: el que se hace preguntas.
      dibujo = (
        <>
          <path d="M10.5 13 L9 4.5 L17 8 Z M29.5 13 L31 4.5 L23 8 Z" fill="#ffffff" />
          <path d="M20 7 C12 7 9 13 9 20 C9 29 13 35 20 35 C27 35 31 29 31 20 C31 13 28 7 20 7 Z" fill="rgba(255,255,255,0.92)" />
          <circle cx="15.3" cy="17" r="4.8" fill="var(--ek-violeta-profundo)" />
          <circle cx="24.7" cy="17" r="4.8" fill="var(--ek-violeta-profundo)" />
          <circle cx="15.3" cy="17" r="2.6" fill="#ffffff" />
          <circle cx="24.7" cy="17" r="2.6" fill="#ffffff" />
          <circle cx="15.8" cy="17.3" r="1.2" fill="var(--ek-noche)" />
          <circle cx="24.2" cy="17.3" r="1.2" fill="var(--ek-noche)" />
          <path d="M20 20.500 L17.800 23.800 H22.200 Z" fill="var(--ek-oro)" stroke="var(--ek-oro-oscuro)" strokeWidth="0.8" strokeLinejoin="round" />
          <path d="M14.500 28.500 q2.750 2.200 5.500 0 q2.750 2.200 5.500 0" fill="none" stroke="var(--ek-violeta-profundo)" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
        </>
      );
      break;
    case 'educacion_ciudadania':
      // Una balanza: lo justo para todos.
      dibujo = (
        <>
          <path d="M20 8 V32 M13 33.5 H27 M8 12 H32" {...trazo} />
          <path d="M8 12 L4 22 M8 12 L12 22 M32 12 L28 22 M32 12 L36 22" {...trazo} strokeWidth={1.8} />
          <path d="M2.500 22 H13.500 A5.500 5.500 0 0 1 2.500 22 Z M26.500 22 H37.500 A5.500 5.500 0 0 1 26.500 22 Z" fill="#ffffff" />
          <circle cx="20" cy="8" r="3" fill="var(--ek-oro)" stroke="#ffffff" strokeWidth="1.5" />
        </>
      );
      break;
    case 'emprendimiento':
      // Un cohete: las ideas que despegan.
      dibujo = (
        <g transform="rotate(38 20 20)">
          <path d="M14.500 19 L8 28 L15 26 Z M25.500 19 L32 28 L25 26 Z" fill="#ffffff" opacity="0.8" />
          <path d="M16.500 27 H23.500 L20 38 Z" fill="var(--ek-oro)" stroke="var(--ek-naranja)" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M20 2 C26.500 7.500 28 16 26 27 H14 C12 16 13.500 7.500 20 2 Z" fill="rgba(255,255,255,0.94)" />
          <circle cx="20" cy="14" r="3.6" fill="var(--ek-azul)" stroke="var(--ek-azul-profundo)" strokeWidth="1.4" />
          <path d="M15 23 H25" stroke="var(--ek-verde-oscuro)" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
      break;
    case 'educacion_artistica':
      // Una paleta de pintura.
      dibujo = (
        <>
          <path d="M20 5 C10 5 4 12 4 20 C4 29 11 35 19 35 C22 35 23 33 22 31 C21 28 23 26 26 26 H30 C34 26 36 23 36 19 C36 11 29 5 20 5 Z" fill="rgba(255,255,255,0.94)" />
          <circle cx="12" cy="16" r="2.9" fill="var(--ek-rojo)" />
          <circle cx="19.500" cy="11" r="2.9" fill="var(--ek-oro)" />
          <circle cx="27.500" cy="13.500" r="2.9" fill="var(--ek-azul)" />
          <circle cx="11" cy="24.500" r="2.9" fill="var(--ek-verde)" />
          <circle cx="29.500" cy="20.500" r="2.3" fill="var(--ek-violeta)" />
        </>
      );
      break;
    case 'educacion_fisica':
      // Una pelota.
      dibujo = (
        <>
          <circle cx="20" cy="20" r="15.500" fill="rgba(255,255,255,0.94)" />
          <path d="M4.500 20 H35.500 M20 4.500 V35.500 M9 9 C15.500 14 15.500 26 9 31 M31 9 C24.500 14 24.500 26 31 31" fill="none" stroke="var(--ek-rojo-oscuro)" strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
      break;
    case 'informatica':
      // Una pantalla con código.
      dibujo = (
        <>
          <rect x="3.500" y="6" width="33" height="22" rx="4.500" fill="rgba(255,255,255,0.94)" />
          <path d="M20 28 V33.500 M13.500 34 H26.500" {...trazo} />
          <path d="M14.500 12.500 L10 17 L14.500 21.500 M25.500 12.500 L30 17 L25.500 21.500 M22 11.500 L18 22.500" fill="none" stroke="var(--ek-azul-profundo)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
      break;
    case 'kichwa':
      // La chakana, la cruz escalonada de los Andes.
      dibujo = (
        <>
          <path d="M15 5 H25 V10 H30 V15 H35 V25 H30 V30 H25 V35 H15 V30 H10 V25 H5 V15 H10 V10 H15 Z" fill="rgba(255,255,255,0.94)" stroke="#ffffff" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="20" cy="20" r="5" fill="var(--ek-rojo-oscuro)" />
          <circle cx="20" cy="20" r="2" fill="var(--ek-oro)" />
        </>
      );
      break;
    default:
      dibujo = <path d="M20 4l4.9 10 11.1 1.6-8 7.8 1.9 11L20 29.2 10.1 34.4l1.9-11-8-7.8L15.1 14z" fill="rgba(255,255,255,0.92)" />;
  }
  return (
    <svg className="es-ilustracion" width={tamano} height={tamano} viewBox="0 0 40 40" {...oculto}>
      {dibujo}
    </svg>
  );
}
