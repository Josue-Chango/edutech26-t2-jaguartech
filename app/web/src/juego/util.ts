import { useRef } from 'react';
import type { MouseEvent as EventoRaton, PointerEvent as EventoPuntero } from 'react';

/** Baraja siempre igual para la misma semilla: el orden no cambia entre renders ni entre intentos. */
export function barajar<T>(lista: readonly T[], semilla: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < semilla.length; i++) {
    h ^= semilla.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const azar = () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return copia;
}

export const numero = (n: number) => n.toLocaleString('es', { maximumFractionDigits: 4 });

interface Agarre {
  id: string;
  el: HTMLElement;
  x: number;
  y: number;
  puntero: number;
  moviendo: boolean;
}

/**
 * Arrastre con Pointer Events (ratón y dedo). La ficha se mueve con el puntero y, al soltarla sobre
 * un elemento con data-jg-destino, se avisa con (ficha, destino). Un toque sin movimiento sigue
 * siendo un clic normal: esa es la vía de teclado y de "tocar y luego tocar".
 * Se mueve el antepasado con data-jg-ficha (o el propio elemento si no lo hay).
 */
export function useArrastre(alSoltar: (ficha: string, destino: string) => void, activo = true) {
  const agarre = useRef<Agarre | null>(null);
  const tragarClic = useRef(false);
  const soltar = useRef(alSoltar);
  soltar.current = alSoltar;

  function terminar(e: EventoPuntero<HTMLElement>, cancelado: boolean) {
    const a = agarre.current;
    if (!a || a.puntero !== e.pointerId) return;
    agarre.current = null;
    if (!a.moviendo) return;
    a.el.classList.remove('jg-arrastrando');
    a.el.style.transform = '';
    tragarClic.current = true;
    window.setTimeout(() => { tragarClic.current = false; }, 80);
    if (cancelado) return;
    // La ficha ya volvió a su sitio: lo que hay bajo el puntero es el destino.
    const debajo = document.elementFromPoint(e.clientX, e.clientY);
    const destino = debajo?.closest<HTMLElement>('[data-jg-destino]')?.dataset.jgDestino;
    if (destino) soltar.current(a.id, destino);
  }

  return (id: string) => ({
    onPointerDown(e: EventoPuntero<HTMLElement>) {
      if (!activo || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const el = e.currentTarget.closest<HTMLElement>('[data-jg-ficha]') ?? e.currentTarget;
      agarre.current = { id, el, x: e.clientX, y: e.clientY, puntero: e.pointerId, moviendo: false };
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* sin captura también funciona */ }
    },
    onPointerMove(e: EventoPuntero<HTMLElement>) {
      const a = agarre.current;
      if (!a || a.puntero !== e.pointerId) return;
      const dx = e.clientX - a.x;
      const dy = e.clientY - a.y;
      if (!a.moviendo) {
        if (Math.hypot(dx, dy) < 8) return;
        a.moviendo = true;
        a.el.classList.add('jg-arrastrando');
      }
      a.el.style.transform = `translate(${dx}px, ${dy}px)`;
    },
    onPointerUp(e: EventoPuntero<HTMLElement>) { terminar(e, false); },
    onPointerCancel(e: EventoPuntero<HTMLElement>) { terminar(e, true); },
    onClickCapture(e: EventoRaton<HTMLElement>) {
      if (!tragarClic.current) return;
      tragarClic.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  });
}
