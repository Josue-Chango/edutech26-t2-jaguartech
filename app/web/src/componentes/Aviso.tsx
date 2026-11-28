import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { prefiereMenosMovimiento } from '../textos.ts';
import { Icono } from './Iconos.tsx';

export type TonoAviso = 'error' | 'atencion' | 'info' | 'hecho';

interface Props {
  tono?: TonoAviso;
  titulo?: string;
  /** Lista de puntos concretos, por ejemplo `error.detalles`. Siempre se muestran como texto. */
  detalles?: string[];
  /** Al aparecer, se desplaza hasta quedar a la vista. */
  traer?: boolean;
  children?: ReactNode;
}

/** Mensaje visible dentro de la página. Los errores se anuncian a los lectores de pantalla. */
export function Aviso({ tono = 'error', titulo, detalles, traer = false, children }: Props) {
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (traer) {
      caja.current?.scrollIntoView({ block: 'nearest', behavior: prefiereMenosMovimiento() ? 'auto' : 'smooth' });
    }
  }, [traer]);

  return (
    <div ref={caja} className={`aviso aviso-${tono}`} role={tono === 'error' ? 'alert' : undefined}>
      <Icono nombre={tono === 'hecho' ? 'hecho' : 'alerta'} />
      <div className="aviso-cuerpo">
        {titulo && <p className="aviso-titulo">{titulo}</p>}
        {children}
        {detalles && detalles.length > 0 && (
          <ul className="aviso-lista">
            {detalles.map((detalle, indice) => (
              <li key={indice}>{detalle}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
