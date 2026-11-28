// La foto de una página con las regiones de sus bloques encima. Cada región es un botón.
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { NOMBRE_TIPO_BLOQUE } from '../../../compartido/api.ts';
import type { BloqueRevision, PaginaRevision, Region } from '../../../compartido/api.ts';

interface Props {
  pagina: PaginaRevision;
  seleccion: string | null;
  onSeleccionar: (bloqueId: string) => void;
  /** Avisa de la proporción ancho/alto real de la foto, que hace falta para los recortes. */
  onProporcion: (proporcion: number) => void;
}

function entre0y1(valor: number): number {
  return Math.min(1, Math.max(0, valor));
}

export function cajaDe(region: Region): CSSProperties {
  const x = entre0y1(region.x);
  const y = entre0y1(region.y);
  return {
    left: `${x * 100}%`,
    top: `${y * 100}%`,
    width: `${Math.min(entre0y1(region.ancho), 1 - x) * 100}%`,
    height: `${Math.min(entre0y1(region.alto), 1 - y) * 100}%`,
  };
}

function nombreDeRegion(bloque: BloqueRevision, orden: number): string {
  const base = `Bloque ${orden}, ${NOMBRE_TIPO_BLOQUE[bloque.tipo]}`;
  if (bloque.texto_docente !== null) return `${base}, corregido por ti`;
  if (bloque.nivel === 'ilegible') return `${base}, no se pudo leer`;
  if (bloque.nivel === 'dudoso') return `${base}, para revisar`;
  return base;
}

export function FotoConRegiones({ pagina, seleccion, onSeleccionar, onProporcion }: Props) {
  const [proporcion, setProporcion] = useState<number | null>(null);
  const [fallida, setFallida] = useState(false);

  // Las regiones grandes van primero para que las pequeñas queden encima y se puedan tocar.
  const conRegion = pagina.bloques
    .map((bloque, indice) => ({ bloque, orden: indice + 1 }))
    .filter((entrada): entrada is { bloque: BloqueRevision & { region: Region }; orden: number } => entrada.bloque.region !== null)
    .sort((a, b) => b.bloque.region.ancho * b.bloque.region.alto - a.bloque.region.ancho * a.bloque.region.alto);

  return (
    <figure className="foto">
      <div className="foto-marco" style={proporcion ? ({ '--prop': proporcion } as CSSProperties) : undefined}>
        <img
          src={pagina.imagen_url}
          alt={`Foto de la página ${pagina.numero}`}
          onLoad={(evento) => {
            const { naturalWidth, naturalHeight } = evento.currentTarget;
            if (naturalWidth > 0 && naturalHeight > 0) {
              setProporcion(naturalWidth / naturalHeight);
              onProporcion(naturalWidth / naturalHeight);
            }
          }}
          onError={() => setFallida(true)}
        />
        {proporcion !== null &&
          conRegion.map(({ bloque, orden }) => {
            const corregido = bloque.texto_docente !== null;
            const nivel = corregido ? 'corregido' : bloque.nivel;
            return (
              <button
                key={bloque.id}
                type="button"
                className={`region region-${nivel}${seleccion === bloque.id ? ' region-activa' : ''}`}
                style={cajaDe(bloque.region)}
                aria-pressed={seleccion === bloque.id}
                aria-label={nombreDeRegion(bloque, orden)}
                onClick={() => onSeleccionar(bloque.id)}
              >
                <span className="region-numero" aria-hidden="true">
                  {orden}
                </span>
              </button>
            );
          })}
      </div>
      {fallida && <p className="ayuda">No se pudo cargar la foto de esta página.</p>}
      {conRegion.length > 0 && !fallida && (
        <figcaption className="ayuda">Toca un recuadro de la foto para ir a lo que se leyó ahí.</figcaption>
      )}
    </figure>
  );
}
