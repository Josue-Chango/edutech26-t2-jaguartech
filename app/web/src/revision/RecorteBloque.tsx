// Muestra solo el trozo de la foto que corresponde a un bloque, para comparar con lo que se leyó.
import type { CSSProperties } from 'react';
import type { Region } from '../../../compartido/api.ts';

interface Props {
  url: string;
  region: Region;
  /** Ancho / alto de la foto completa. */
  proporcion: number;
  descripcion: string;
}

const AIRE = 0.015;

export function RecorteBloque({ url, region, proporcion, descripcion }: Props) {
  // Un poco de aire alrededor, sin salirse de la foto.
  const x = Math.max(0, region.x - AIRE);
  const y = Math.max(0, region.y - AIRE);
  const ancho = Math.min(1 - x, region.ancho + AIRE * 2);
  const alto = Math.min(1 - y, region.alto + AIRE * 2);
  if (ancho <= 0 || alto <= 0) return null;

  const forma = (ancho * proporcion) / alto;

  return (
    <div className="recorte-vista" style={{ '--forma': forma, aspectRatio: String(forma) } as CSSProperties}>
      <img
        src={url}
        alt={descripcion}
        loading="lazy"
        style={{ width: `${100 / ancho}%`, transform: `translate(${-x * 100}%, ${-y * 100}%)` }}
      />
    </div>
  );
}
