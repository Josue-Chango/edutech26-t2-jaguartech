// Dibujos propios del panel del docente. Siempre decorativos: el texto de al lado dice lo que son.
// Los colores salen de clases .il-* (estilos.css), que a su vez toman las variables de tema.css.
import type { ReactNode } from 'react';

export type NombreDibujo =
  | 'camara'
  | 'revisar'
  | 'mando'
  | 'cohete'
  | 'estudiantes'
  | 'promedio'
  | 'corazon'
  | 'estudiante'
  | 'libro'
  | 'apoyo'
  | 'tarea'
  | 'pizarra'
  | 'birrete';

export type TonoFicha = 'violeta' | 'oro' | 'azul' | 'verde' | 'rosa' | 'cian';

// Lienzo de 48 x 48. "il-tono" toma el color oscuro de la ficha sobre la que va el dibujo.
const DIBUJOS: Record<NombreDibujo, ReactNode> = {
  camara: (
    <>
      <path className="il-blanco" d="M17.500 16l2.700-4.500h7.600L30.500 16z" />
      <rect className="il-blanco" x="7" y="15" width="34" height="23" rx="6" />
      <circle className="il-tono" cx="24" cy="26.500" r="7.500" />
      <circle className="il-cian" cx="24" cy="26.500" r="4.200" />
      <circle className="il-blanco" cx="22.300" cy="24.800" r="1.300" />
      <circle className="il-oro" cx="35.500" cy="20.500" r="2" />
    </>
  ),
  revisar: (
    <>
      <rect className="il-blanco" x="9" y="6" width="24" height="32" rx="4" />
      <path className="il-trazo-tono" d="M14 14h14M14 19.500h14M14 25h7" />
      <circle className="il-cian il-borde-blanco" cx="31" cy="30" r="7.500" />
      <path className="il-trazo-oro" d="M36.800 35.800l5 5" />
      <path className="il-trazo-tono" d="M27.800 30.200l2.300 2.300 4-4.300" />
    </>
  ),
  mando: (
    <>
      <path
        className="il-blanco"
        d="M15 15h18a9 9 0 0 1 8.800 7.100l1.700 8.300a4.900 4.900 0 0 1-8.500 4.200L31.500 30h-15L13 34.600a4.900 4.900 0 0 1-8.500-4.200l1.700-8.300A9 9 0 0 1 15 15z"
      />
      <path className="il-tono" d="M14.200 19.500h2.800v2.800h2.800v2.800H17v2.800h-2.800v-2.800h-2.800v-2.800h2.800z" />
      <circle className="il-oro" cx="31" cy="21.500" r="2.300" />
      <circle className="il-rosa" cx="35.500" cy="25.800" r="2.300" />
    </>
  ),
  cohete: (
    <>
      <path className="il-naranja" d="M19.500 33h9L24 44z" />
      <path className="il-oro" d="M15.500 24L8 32v6l7.500-3.500zM32.500 24L40 32v6l-7.500-3.500z" />
      <path className="il-blanco" d="M24 4c6.500 4.500 9.500 10.800 9.500 18v12h-19V22C14.500 14.800 17.500 8.500 24 4z" />
      <circle className="il-tono" cx="24" cy="19" r="5" />
      <circle className="il-cian" cx="24" cy="19" r="3.200" />
    </>
  ),
  estudiantes: (
    <>
      <g className="il-blanco" opacity="0.62">
        <circle cx="32.500" cy="16.500" r="5.500" />
        <path d="M23 38a9.500 9.500 0 0 1 19 0z" />
      </g>
      <circle className="il-blanco" cx="18" cy="17.500" r="7" />
      <path className="il-blanco" d="M5 40a13 13 0 0 1 26 0z" />
      <path className="il-oro" d="M18 28.500l2.300 3.500-2.300 5-2.300-5z" />
    </>
  ),
  promedio: (
    <>
      <rect className="il-blanco" x="7" y="26" width="8.500" height="14" rx="2.500" opacity="0.7" />
      <rect className="il-blanco" x="19.800" y="18" width="8.500" height="22" rx="2.500" />
      <rect className="il-oro" x="32.500" y="9" width="8.500" height="31" rx="2.500" />
      <path className="il-trazo-blanco" d="M8 17l8-6 6 3 9-8" />
    </>
  ),
  corazon: (
    <>
      <path className="il-blanco" d="M24 41S7 31 7 18.500A9 9 0 0 1 24 14a9 9 0 0 1 17 4.500C41 31 24 41 24 41z" />
      <path className="il-trazo-tono" d="M13 24h6l2.500-5 4 9 2.500-4H35" />
    </>
  ),
  estudiante: (
    <>
      <path className="il-blanco" d="M8 42a16 16 0 0 1 32 0z" />
      <circle className="il-blanco" cx="24" cy="18" r="9.500" />
      <path className="il-tono" d="M14.500 17a9.500 9.500 0 0 1 19 0c-3 .5-5.500-.8-7-3-2.500 2.500-7 3.500-12 3z" />
      <path className="il-oro" d="M24 30l3 4-3 6-3-6z" />
    </>
  ),
  libro: (
    <>
      <path className="il-blanco" d="M24 13c-4.500-3.200-9.800-4.200-16-3v25c6.200-1.200 11.500-.2 16 3 4.500-3.200 9.800-4.200 16-3V10c-6.200-1.200-11.500-.2-16 3z" />
      <path className="il-trazo-tono" d="M24 14v23M12.500 17c2.800-.2 5.300.3 7.500 1.500M12.500 23c2.800-.2 5.300.3 7.500 1.500" />
      <path className="il-oro" d="M30 10.500v12l3-2.500 3 2.500V9.700c-2.100 0-4.100.3-6 .8z" />
    </>
  ),
  apoyo: (
    <>
      <path className="il-blanco" d="M11 8h26a5 5 0 0 1 5 5v17a5 5 0 0 1-5 5H24l-9 7v-7h-4a5 5 0 0 1-5-5V13a5 5 0 0 1 5-5z" />
      <path className="il-rosa" d="M24 30s-8-4.800-8-10.500A4.500 4.500 0 0 1 24 17a4.500 4.500 0 0 1 8 2.500C32 25.200 24 30 24 30z" />
    </>
  ),
  tarea: (
    <>
      <rect className="il-blanco" x="9" y="8" width="30" height="35" rx="6" />
      <rect className="il-oro" x="17" y="4" width="14" height="9" rx="3.5" />
      <path className="il-trazo-tono" d="M15.500 21h10M15.500 27.500h7M15.500 34h5" />
      <circle className="il-cian il-borde-blanco" cx="31.500" cy="32" r="7.500" />
      <path className="il-trazo-tono" d="M28 32.200l2.500 2.500 4.300-4.700" />
    </>
  ),
  pizarra: (
    <>
      <path className="il-trazo-oro" d="M16 43l8-9 8 9" />
      <rect className="il-blanco" x="5" y="7" width="38" height="27" rx="5" />
      <rect className="il-tono" x="9" y="11" width="30" height="19" rx="2.500" />
      <path className="il-trazo-blanco" d="M14 17.500h10M14 23.500h6" />
      <circle className="il-oro" cx="32" cy="20.500" r="4" />
    </>
  ),
  birrete: (
    <>
      <path className="il-blanco" d="M13 24v9c3 3.200 6.700 4.800 11 4.800S32 36.200 35 33v-9l-11 5.500z" opacity="0.75" />
      <path className="il-blanco" d="M24 9L4 19l20 10 20-10z" />
      <path className="il-trazo-oro" d="M40 21v10" />
      <circle className="il-oro" cx="40" cy="34" r="3.200" />
    </>
  ),
};

/** Ficha con relieve y un dibujo dentro, como los botones de materia de la app del estudiante. */
export function Ficha({ dibujo, tono = 'violeta', tamano = 52 }: { dibujo: NombreDibujo; tono?: TonoFicha; tamano?: number }) {
  return (
    <span className={`ficha ficha-${tono}`} style={{ width: tamano, height: tamano }} aria-hidden="true">
      <svg viewBox="0 0 48 48" width={Math.round(tamano * 0.68)} height={Math.round(tamano * 0.68)} focusable="false">
        {DIBUJOS[dibujo]}
      </svg>
    </span>
  );
}

/** Lo que va a la derecha de la cabecera del inicio: una hoja de cuaderno que se vuelve juego. */
export function IlustracionCabecera() {
  return (
    <svg className="cabecera-dibujo" viewBox="0 0 240 170" aria-hidden="true" focusable="false">
      {/* planeta y órbita, al fondo */}
      <circle className="il-blanco" cx="176" cy="58" r="56" opacity="0.07" />
      <ellipse className="il-orbita" cx="176" cy="58" rx="84" ry="24" transform="rotate(-18 176 58)" />
      <circle className="il-cian" cx="96" cy="33" r="4" opacity="0.9" />
      {/* destellos */}
      <path className="il-oro" d="M40 52l2.600 6.400L49 61l-6.400 2.600L40 70l-2.600-6.400L31 61l6.400-2.600z" />
      <path className="il-blanco" d="M222 18l1.800 4.200L228 24l-4.200 1.800L222 30l-1.800-4.200L216 24l4.200-1.800z" opacity="0.85" />
      <path className="il-blanco" d="M66 104l1.400 3.200 3.200 1.400-3.200 1.400L66 113.200l-1.400-3.200-3.200-1.400 3.200-1.400z" opacity="0.7" />
      {/* hoja de cuaderno */}
      <g transform="rotate(-9 140 92)">
        <rect className="il-sombra" x="100" y="40" width="84" height="108" rx="10" transform="translate(5 7)" />
        <rect className="il-blanco" x="100" y="40" width="84" height="108" rx="10" />
        <path className="il-trazo-rosa" d="M114 40v108" />
        <path className="il-trazo-renglon" d="M121 62h50M121 76h50M121 90h28M121 104h20" />
        {/* un medio, la fracción de la clase */}
        <circle className="il-cian" cx="163" cy="103" r="14" />
        <path className="il-oro" d="M163 89a14 14 0 0 1 0 28z" />
        <path className="il-trazo-blanco-fino" d="M163 89v28" />
      </g>
      {/* lápiz */}
      <g transform="rotate(38 92 118)">
        <rect className="il-oro" x="62" y="113" width="46" height="10" rx="2" />
        <rect className="il-rosa" x="56" y="113" width="9" height="10" rx="3" />
        <path className="il-blanco" d="M108 113l11 5-11 5z" />
        <path className="il-tinta" d="M115 116.200l4 1.800-4 1.800z" />
      </g>
      {/* mando */}
      <g transform="translate(152 82) rotate(8)">
        <path
          className="il-sombra"
          transform="translate(3 5)"
          d="M18 0h36a17 17 0 0 1 16.600 13.400l3.200 15.600a9.200 9.200 0 0 1-16 7.900L51 28H21l-6.800 8.900a9.200 9.200 0 0 1-16-7.900l3.200-15.600A17 17 0 0 1 18 0z"
        />
        <path
          className="il-mando"
          d="M18 0h36a17 17 0 0 1 16.600 13.400l3.200 15.600a9.200 9.200 0 0 1-16 7.900L51 28H21l-6.800 8.900a9.200 9.200 0 0 1-16-7.900l3.200-15.600A17 17 0 0 1 18 0z"
        />
        <path className="il-blanco" d="M16 8h5.500v5.200h5.200v5.500h-5.200V24H16v-5.300h-5.200v-5.500H16z" />
        <circle className="il-oro" cx="49" cy="11" r="4.500" />
        <circle className="il-rosa" cx="58" cy="19" r="4.500" />
      </g>
      {/* monedas */}
      <g>
        <circle className="il-oro-oscuro" cx="222" cy="60" r="11" />
        <circle className="il-oro" cx="222" cy="58" r="11" />
        <circle className="il-oro-brillo" cx="222" cy="58" r="6.500" />
      </g>
    </svg>
  );
}

/** Retrato del docente para la tarjeta de perfil. No representa a nadie en concreto. */
export function RetratoDocente() {
  return (
    <svg className="retrato" viewBox="0 0 72 72" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="retrato-marco">
          <circle cx="36" cy="36" r="36" />
        </clipPath>
      </defs>
      <g clipPath="url(#retrato-marco)">
        <rect className="il-retrato-fondo" width="72" height="72" />
        <circle className="il-blanco" cx="58" cy="14" r="20" opacity="0.14" />
        {/* hombros y cuello de camisa */}
        <path className="il-retrato-ropa" d="M8 74c0-13 12-20 28-20s28 7 28 20z" />
        <path className="il-blanco" d="M27 54.500l9 8 9-8-3.500-2.500h-11z" />
        <path className="il-piel-sombra" d="M30.500 44h11v8.500a5.500 5.500 0 0 1-11 0z" />
        {/* cara y pelo */}
        <ellipse className="il-piel" cx="36" cy="32" rx="12.500" ry="14" />
        <path className="il-pelo" d="M22.500 32c-1.500-12 4-19.500 13.500-19.500S51 20 49.500 32c-1-5-3.500-8.500-6.500-10-4 3-10.500 4.500-16.500 3.500-2 1.500-3.300 3.800-4 6.500z" />
        <circle className="il-pelo" cx="31" cy="33" r="1.400" />
        <circle className="il-pelo" cx="41" cy="33" r="1.400" />
        <path className="il-trazo-sonrisa" d="M31.500 39.500c2.800 2.400 6.200 2.400 9 0" />
      </g>
    </svg>
  );
}
