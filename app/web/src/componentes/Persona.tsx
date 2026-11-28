// Cómo se ve una persona en las listas: sus iniciales sobre un color estable, o su foto si es el docente.
// También el botón de copiar y las piezas pequeñas que comparten cursos, tareas y seguimiento.
import { useEffect, useRef, useState } from 'react';
import { Icono } from './Iconos.tsx';
import { RetratoDocente } from './Ilustraciones.tsx';

const TONOS = ['violeta', 'azul', 'verde', 'rosa', 'oro', 'cian'] as const;

export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  const primera = partes[0] ?? '?';
  const letras = partes.length >= 2 ? `${[...primera][0] ?? ''}${[...(partes[1] ?? '')][0] ?? ''}` : [...primera].slice(0, 2).join('');
  return letras.toUpperCase();
}

function tonoDe(nombre: string): (typeof TONOS)[number] {
  let suma = 0;
  for (const letra of nombre) suma = (suma * 31 + (letra.codePointAt(0) ?? 0)) % 997;
  return TONOS[suma % TONOS.length] ?? 'violeta';
}

/** Decorativo: el nombre siempre va escrito al lado. */
export function Iniciales({ nombre, tamano = 44 }: { nombre: string; tamano?: number }) {
  return (
    <span
      className={`iniciales iniciales-${tonoDe(nombre)}`}
      style={{ width: tamano, height: tamano, fontSize: Math.round(tamano * 0.4) }}
      aria-hidden="true"
    >
      {iniciales(nombre)}
    </span>
  );
}

/** La foto del docente; si no tiene, el retrato dibujado (grande) o sus iniciales (pequeño). */
export function FotoDocente({ url, nombre, dibujo = false }: { url: string | null; nombre: string; dibujo?: boolean }) {
  // Si la imagen no carga (por ejemplo, se quitó en otra pestaña), se vuelve al dibujo.
  const [rota, setRota] = useState<string | null>(null);
  if (url && rota !== url) {
    return <img className="foto-docente" src={url} alt="" onError={() => setRota(url)} />;
  }
  return dibujo ? <RetratoDocente /> : <span className="foto-docente foto-docente-letras">{iniciales(nombre)}</span>;
}

interface PropsCopiar {
  texto: string;
  /** Qué se copia, para el botón: "Copiar código". */
  etiqueta: string;
  clase?: string;
}

/** Copia al portapapeles y lo confirma en el propio botón. Nada se guarda en el navegador. */
export function BotonCopiar({ texto, etiqueta, clase = 'boton' }: PropsCopiar) {
  const [estado, setEstado] = useState<'reposo' | 'copiado' | 'fallo'>('reposo');
  const reloj = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(reloj.current), []);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setEstado('copiado');
    } catch {
      setEstado('fallo');
    }
    window.clearTimeout(reloj.current);
    reloj.current = window.setTimeout(() => setEstado('reposo'), 2600);
  }

  return (
    <button type="button" className={`${clase} boton-copiar${estado === 'copiado' ? ' boton-copiado' : ''}`} onClick={() => void copiar()}>
      <Icono nombre={estado === 'copiado' ? 'hecho' : 'copiar'} tamano={18} />
      <span aria-live="polite">{estado === 'copiado' ? 'Copiado' : estado === 'fallo' ? 'No se pudo copiar' : etiqueta}</span>
    </button>
  );
}

/** Anillo de avance: cuántos de cuántos. El texto de al lado lo dice con palabras. */
export function Anillo({ valor, total, tamano = 56 }: { valor: number; total: number; tamano?: number }) {
  const radio = 20;
  const largo = 2 * Math.PI * radio;
  const parte = total > 0 ? Math.max(0, Math.min(1, valor / total)) : 0;
  return (
    <svg className={`anillo${total > 0 && valor >= total ? ' anillo-completo' : ''}`} viewBox="0 0 48 48" width={tamano} height={tamano} aria-hidden="true" focusable="false">
      <circle className="anillo-fondo" cx="24" cy="24" r={radio} />
      <circle
        className="anillo-avance"
        cx="24"
        cy="24"
        r={radio}
        strokeDasharray={`${parte * largo} ${largo}`}
        transform="rotate(-90 24 24)"
      />
      <text className="anillo-texto" x="24" y="24" textAnchor="middle" dominantBaseline="central">
        {valor}/{total}
      </text>
    </svg>
  );
}
