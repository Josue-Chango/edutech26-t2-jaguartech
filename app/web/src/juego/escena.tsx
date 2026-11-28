// Piezas comunes para dibujar el mundo de una plantilla. Todas las escenas usan un lienzo de 320 x 96.

import type { CSSProperties, ReactNode } from 'react';
import type { Paso, PropsEscena, Reaccion } from './tipos.ts';

export function Lienzo({ nombre, descripcion, children }: { nombre: string; descripcion: string; children: ReactNode }) {
  return (
    <svg className={`jg-escena jg-escena-${nombre}`} viewBox="0 0 320 96" role="img" aria-label={descripcion}>
      {children}
    </svg>
  );
}

/** Centros de n elementos repartidos entre x0 y x1. */
export const repartir = (n: number, x0: number, x1: number) => Array.from({ length: n }, (_, i) => x0 + ((i + 0.5) * (x1 - x0)) / Math.max(1, n));

export const resueltos = (pasos: Paso[]) => pasos.filter((p) => p.estado === 'resuelto').length;

export const descripcion = (pasos: Paso[], uno: string, varios: string) => `${resueltos(pasos)} de ${pasos.length} ${pasos.length === 1 ? uno : varios}`;

/**
 * Clase y key del dibujo de un paso. La key cambia con cada reacción sobre el paso en curso,
 * así su animación (jg-acierta o jg-tiembla) vuelve a empezar.
 */
export function clave({ actual, reaccion }: PropsEscena, i: number): string {
  return `${i}-${reaccion && i === actual ? reaccion.sello : 0}`;
}

export function clase({ pasos, actual, reaccion }: PropsEscena, i: number): string {
  const viva = reaccion && i === actual ? reaccion : null;
  return `jg-p jg-p-${pasos[i]!.estado}${viva ? (viva.tipo === 'acierto' ? ' jg-acierta' : ' jg-tiembla') : ''}`;
}

/** Desafíos ya cerrados, con acierto o sin él. */
export const cerrados = (pasos: Paso[]) => pasos.filter((p) => p.estado === 'resuelto' || p.estado === 'no_resuelto').length;

/** Paso sobre el que está parado el protagonista: el último cerrado (-1 = todavía en la salida). */
export function pieDe({ pasos, actual }: PropsEscena): number {
  const enCurso = pasos[actual]?.estado;
  return enCurso === 'resuelto' || enCurso === 'no_resuelto' ? actual : actual - 1;
}

/**
 * Un protagonista colocado en (x, y) que se desliza al cambiar de sitio y reacciona: brinca al acertar
 * y tiembla al fallar. El dibujo de dentro tiene los pies en el origen.
 */
export function Reactivo({ reaccion, x, y, lento, children }: { reaccion: Reaccion | null; x: number; y: number; lento?: boolean; children: ReactNode }) {
  return (
    <g className={`jg-ficha-mundo${lento ? ' jg-ficha-lenta' : ''}`} style={{ transform: `translate(${x}px, ${y}px)` }}>
      <g key={reaccion?.sello ?? 0} className={`jg-pers${reaccion ? (reaccion.tipo === 'acierto' ? ' jg-brinca' : ' jg-tiembla') : ''}`}>
        {children}
      </g>
    </g>
  );
}

/** El niño explorador de los mundos, con los pies en el origen. */
export function Heroe({ escala = 1.4, children }: { escala?: number; children?: ReactNode }) {
  return (
    <g transform={`scale(${escala})`}>
      <ellipse cy="0.4" rx="6" ry="1.4" className="jg-i-sombra" />
      <path d="M-2.5 -6l-2 6M2.5 -6l2 6" className="jg-heroe-pierna" />
      <path d="M-4.5 -12.5l-3.5 4M4.5 -12.5l4 -2.5" className="jg-heroe-brazo" />
      <rect x="-5" y="-15" width="10" height="10" rx="3" className="jg-heroe-cuerpo" />
      <circle cy="-20" r="5.5" className="jg-heroe-cabeza" />
      <path d="M-5.6 -20.5a5.6 5.6 0 0 1 11.2 0c-2-2.6-4-3-6-1.6-2 1.2-3.6 1.4-5.2 1.6z" className="jg-heroe-pelo" />
      <circle cx="2.2" cy="-19.4" r="0.9" className="jg-heroe-ojo" />
      {children}
    </g>
  );
}

/** Un robot ayudante pequeño (el mismo aire que el guía de las portadas), con la base en el origen. */
export function MiniRobot({ escala = 1, children }: { escala?: number; children?: ReactNode }) {
  return (
    <g transform={`scale(${escala})`}>
      <path d="M0 -25v-4" className="jg-mini-antena" />
      <circle cy="-30.5" r="2" className="jg-mini-luz" />
      <rect x="-10.5" y="-21.5" width="3" height="6" rx="1.5" className="jg-mini-oreja" />
      <rect x="7.5" y="-21.5" width="3" height="6" rx="1.5" className="jg-mini-oreja" />
      <rect x="-8.5" y="-25" width="17" height="13" rx="5.5" className="jg-mini-casco" />
      <rect x="-6.3" y="-22.6" width="12.6" height="7.6" rx="3.8" className="jg-mini-visor" />
      <circle cx="-2.8" cy="-18.8" r="1.5" className="jg-mini-ojo" />
      <circle cx="2.8" cy="-18.8" r="1.5" className="jg-mini-ojo" />
      <path d="M-6 -11.5h12a2 2 0 0 1 2 2V-4a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4v-5.5a2 2 0 0 1 2-2z" className="jg-mini-casco" />
      <circle cy="-6" r="1.8" className="jg-mini-luz" />
      {children}
    </g>
  );
}

/**
 * Repite el paisaje a los lados, en espejo, para que en pantallas anchas la franja del mundo no se
 * corte en los bordes del lienzo. Lo de dentro debe ir de x = 0 a x = 320.
 */
export function Panorama({ children }: { children: ReactNode }) {
  return (
    <>
      <g transform="scale(-1 1)">{children}</g>
      <g transform="translate(640 0) scale(-1 1)">{children}</g>
      <g>{children}</g>
    </>
  );
}

const RAYOS = [[-15, -9], [-5, -17], [8, -16], [16, -6], [-17, 5], [15, 7]] as const;

/** El destello de una reacción: estrellas que saltan al acertar, una nubecilla de polvo al fallar. */
export function Chispas({ reaccion, x, y }: { reaccion: Reaccion | null; x: number; y: number }) {
  if (!reaccion) return null;
  return (
    <g key={reaccion.sello} transform={`translate(${x} ${y})`} className="jg-chispas">
      {reaccion.tipo === 'acierto'
        ? RAYOS.map(([dx, dy], i) => (
          <path
            key={i} d="M0 -4.5l1.3 3.2 3.2 1.3-3.2 1.3L0 4.5l-1.3-3.2L-4.5 0l3.2-1.3z" className="jg-chispa"
            style={{ '--jg-dx': `${dx}px`, '--jg-dy': `${dy}px` } as CSSProperties}
          />
        ))
        : [-5, 0, 5].map((dx, i) => <circle key={i} cx={dx} cy={i === 1 ? -3 : 0} r="3.4" className="jg-humo" style={{ animationDelay: `${i * 0.08}s` }} />)}
    </g>
  );
}
