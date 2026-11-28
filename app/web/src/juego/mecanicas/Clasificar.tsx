import { useEffect, useMemo, useState } from 'react';
import { VistaContenido } from '../Contenido.tsx';
import type { PropsMecanica } from '../tipos.ts';
import { barajar, useArrastre } from '../util.ts';

/** Bandeja de fichas y una caja por categoría. Tocar ficha y caja, o arrastrar. */
export function Clasificar({ desafio, bloqueado, resolverRecurso, alCambiar, anunciar }: PropsMecanica<'clasificar'>) {
  const { categorias } = desafio.datos;
  const elementos = useMemo(() => barajar(desafio.datos.elementos, desafio.id), [desafio]);
  const [asignacion, setAsignacion] = useState<Record<string, string>>({});
  const [elegida, setElegida] = useState<string | null>(null);

  useEffect(() => {
    alCambiar(elementos.every((e) => asignacion[e.id]) ? { asignacion } : null);
  }, [asignacion, elementos, alCambiar]);

  function asignar(elemento: string, categoria: string | null) {
    setAsignacion((a) => {
      const nuevo = { ...a };
      if (categoria) nuevo[elemento] = categoria;
      else delete nuevo[elemento];
      return nuevo;
    });
    setElegida(null);
    const nombre = categorias.find((c) => c.id === categoria)?.nombre;
    anunciar(nombre ? `Guardada en ${nombre}.` : 'Devuelta a la bandeja.');
  }

  const arrastre = useArrastre((ficha, destino) => {
    if (destino === 'bandeja') asignar(ficha, null);
    else if (destino.startsWith('cat:')) asignar(ficha, destino.slice(4));
  }, !bloqueado);

  const sueltas = elementos.filter((e) => !asignacion[e.id]);

  return (
    <div className="jg-clasificar">
      <p className="jg-ayuda">Toca una ficha y después la caja donde va. También puedes arrastrarla.</p>
      <div className="jg-bandeja" data-jg-destino="bandeja" aria-label="Fichas por guardar" role="group">
        {sueltas.length === 0 && <span className="jg-bandeja-vacia">Todas las fichas están guardadas.</span>}
        {sueltas.map((e) => (
          <button
            key={e.id}
            type="button"
            className="jg-ficha jg-movil"
            aria-pressed={elegida === e.id}
            disabled={bloqueado}
            onClick={() => setElegida(elegida === e.id ? null : e.id)}
            {...arrastre(e.id)}
          >
            <VistaContenido contenido={e.contenido} resolverRecurso={resolverRecurso} />
          </button>
        ))}
      </div>
      <div className="jg-cajas">
        {categorias.map((c) => {
          const dentro = elementos.filter((e) => asignacion[e.id] === c.id);
          const icono = c.icono ? resolverRecurso(c.icono) : null;
          return (
            <div
              key={c.id}
              className={`jg-caja${elegida ? ' jg-destino-vivo' : ''}`}
              data-jg-destino={`cat:${c.id}`}
              onClick={() => { if (elegida && !bloqueado) asignar(elegida, c.id); }}
            >
              <button
                type="button"
                className="jg-caja-titulo"
                disabled={bloqueado}
                aria-disabled={!elegida}
                aria-label={elegida ? `Guardar en ${c.nombre}` : `${c.nombre}, ${dentro.length} fichas`}
              >
                {icono && <img src={icono} alt="" className="jg-caja-icono" />}
                {c.nombre}
              </button>
              <div className="jg-caja-dentro">
                {dentro.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    className="jg-ficha jg-ficha-chica jg-movil"
                    disabled={bloqueado}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      if (!elegida) asignar(e.id, null);
                    }}
                    {...arrastre(e.id)}
                  >
                    <VistaContenido contenido={e.contenido} resolverRecurso={resolverRecurso} />
                    <span className="jg-oculto">. Pulsa para sacarla de la caja.</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
