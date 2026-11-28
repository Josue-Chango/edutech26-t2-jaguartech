// Iconos en línea, siempre decorativos: el texto del botón es el que nombra la acción.
import type { ReactNode } from 'react';

export type NombreIcono =
  | 'camara'
  | 'imagen'
  | 'documento'
  | 'arriba'
  | 'abajo'
  | 'papelera'
  | 'girar_izquierda'
  | 'girar_derecha'
  | 'recortar'
  | 'lupa'
  | 'mas'
  | 'lapiz'
  | 'volver'
  | 'alerta'
  | 'hecho'
  | 'repetir'
  | 'deshacer'
  | 'inicio'
  | 'libro'
  | 'mando'
  | 'persona'
  | 'personas'
  | 'birrete'
  | 'grafico'
  | 'derecha'
  | 'corazon'
  | 'ojo'
  | 'cohete'
  | 'reloj'
  | 'mensaje'
  | 'candado'
  | 'cerrar'
  | 'apoyo'
  | 'salir'
  | 'copiar'
  | 'calendario'
  | 'llave'
  | 'tarea'
  | 'pizarra'
  | 'correo'
  | 'nota'
  | 'estrella';

const TRAZOS: Record<NombreIcono, ReactNode> = {
  camara: (
    <>
      <path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  imagen: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="M21 16l-5-5-8 8" />
    </>
  ),
  documento: (
    <>
      <path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7z" />
      <path d="M14 3v4h4M9 12h6M9 16h6" />
    </>
  ),
  arriba: <path d="M12 19V5M6 11l6-6 6 6" />,
  abajo: <path d="M12 5v14M6 13l6 6 6-6" />,
  papelera: <path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />,
  girar_izquierda: <path d="M4 5v5h5M4.6 10A8 8 0 1 1 5 15.5" />,
  girar_derecha: <path d="M20 5v5h-5M19.4 10A8 8 0 1 0 19 15.5" />,
  recortar: <path d="M7 2v15h15M2 7h15v15" />,
  lupa: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l5 5" />
    </>
  ),
  mas: <path d="M12 5v14M5 12h14" />,
  lapiz: <path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" />,
  volver: <path d="M15 5l-7 7 7 7" />,
  alerta: (
    <>
      <path d="M12 3.5l9.5 16.5h-19z" />
      <path d="M12 10v4.5M12 17.2v.3" />
    </>
  ),
  hecho: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  repetir: <path d="M4 12a8 8 0 0 1 13.7-5.7L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.7L4 15.5M4 20v-4.5h4.5" />,
  deshacer: <path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />,
  inicio: <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" />,
  libro: <path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500v13" />,
  mando: (
    <>
      <path d="M7.500 8h9a4.500 4.500 0 0 1 4.400 3.600l.9 4.300a2.300 2.300 0 0 1-4 2L16 16H8l-1.800 1.900a2.300 2.300 0 0 1-4-2l.9-4.300A4.500 4.500 0 0 1 7.500 8z" />
      <path d="M8 10.500v3M6.500 12h3M15.500 11v.2M17.500 13v.2" />
    </>
  ),
  persona: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.500 20a7.500 7.500 0 0 1 15 0" />
    </>
  ),
  personas: (
    <>
      <circle cx="9" cy="8.500" r="3.500" />
      <path d="M2.500 19.500a6.500 6.500 0 0 1 13 0M15.500 5.300a3.500 3.500 0 0 1 0 6.400M18 14.200a6.500 6.500 0 0 1 3.500 5.300" />
    </>
  ),
  birrete: <path d="M12 4L2 9l10 5 10-5zM6 11.500V16c1.500 1.700 3.500 2.500 6 2.500s4.500-.8 6-2.500v-4.500M22 9v5.500" />,
  grafico: <path d="M4 20h16M7 20v-6M12 20V5M17 20v-9" />,
  derecha: <path d="M9 5l7 7-7 7" />,
  corazon: <path d="M12 20s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.300a4.300 4.300 0 0 1 7.500 2.500C19.500 15.400 12 20 12 20z" />,
  ojo: (
    <>
      <path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  cohete: (
    <>
      <path d="M12 15l-3-3c.8-4 3.500-7.500 9-8.500-1 5.500-4.500 8.200-8.500 9zM9 12l-4 .5 2.500-3.500 3 .5M12 15l-.5 4 3.500-2.500-.5-3" />
      <circle cx="14.500" cy="9.500" r="1.200" />
      <path d="M6.500 16.500c-1.200.6-2 2.500-2 3 .5 0 2.400-.8 3-2" />
    </>
  ),
  reloj: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  mensaje: <path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-7l-4.500 3.500V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 9.500h8M8 12.500h5" />,
  candado: (
    <>
      <rect x="5" y="10.500" width="14" height="9.500" rx="2" />
      <path d="M8 10.500V8a4 4 0 0 1 8 0v2.500M12 14.500v2" />
    </>
  ),
  cerrar: <path d="M6 6l12 12M18 6L6 18" />,
  // Dos manos que sostienen: derivar a quien puede acompañar.
  apoyo: (
    <>
      <path d="M12 12.500s-3.500-2.200-3.500-4.700A2 2 0 0 1 12 6.600a2 2 0 0 1 3.500 1.200c0 2.500-3.500 4.700-3.500 4.700z" />
      <path d="M3 13.500l3.200-.8c1-.2 2 .1 2.700.8l1.600 1.500h3a1.500 1.500 0 0 1 0 3H10M3 19.500l5 1.500h6.500l6-3.500a1.400 1.400 0 0 0-1.400-2.400l-3.600 1.700" />
    </>
  ),
  salir: <path d="M10 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M15 8l4 4-4 4M19 12H9" />,
  copiar: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V5a1 1 0 0 1 1-1h10" />
    </>
  ),
  calendario: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M8 3v4M16 3v4" />
    </>
  ),
  llave: (
    <>
      <circle cx="8" cy="15.5" r="4" />
      <path d="M11 12.5L19.5 4M16 7.5l3 3M13.5 10l2 2" />
    </>
  ),
  tarea: (
    <>
      <path d="M9 5.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6.5a1 1 0 0 0-1-1h-3" />
      <rect x="9" y="3.5" width="6" height="4" rx="1" />
      <path d="M8.5 14l2.5 2.5 4.5-5" />
    </>
  ),
  pizarra: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="1.5" />
      <path d="M8 20.5l4-4.5 4 4.5M7 8.5h6M7 11.5h3" />
    </>
  ),
  correo: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3.5 7.5l8.5 6 8.5-6" />
    </>
  ),
  nota: <path d="M5 4h14v11l-5 5H5zM14 20v-5h5M8 9h8M8 12.5h5" />,
  estrella: <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.200 2.700 1-5.800-4.300-4.100 5.900-.900z" />,
};

export function Icono({ nombre, tamano = 20 }: { nombre: NombreIcono; tamano?: number }) {
  return (
    <svg
      className="icono"
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {TRAZOS[nombre]}
    </svg>
  );
}
