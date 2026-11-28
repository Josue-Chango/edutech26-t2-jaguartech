// Una página en la revisión: la foto con regiones a un lado y los bloques leídos al otro.
import { useState } from 'react';
import { TEXTO_MOTIVO_ILEGIBLE } from '../../../compartido/api.ts';
import type { PaginaRevision } from '../../../compartido/api.ts';
import { enlaces } from '../rutas.ts';
import { FotoConRegiones } from './FotoConRegiones.tsx';
import { TarjetaBloque } from './TarjetaBloque.tsx';

interface Props {
  pagina: PaginaRevision;
  materialId: string;
  seleccion: string | null;
  editable: boolean;
  onSeleccionarEnFoto: (bloqueId: string) => void;
  onSeleccionarEnLista: (bloqueId: string) => void;
  onCorregir: (bloqueId: string, texto: string | null) => Promise<void>;
}

function resumenDeLectura(pagina: PaginaRevision): string | null {
  if (pagina.estado === 'legible') return null;
  const motivo =
    pagina.motivo_ilegible && pagina.motivo_ilegible !== 'otro'
      ? `: la foto ${TEXTO_MOTIVO_ILEGIBLE[pagina.motivo_ilegible]}`
      : '';
  return pagina.estado === 'parcial' ? `Se leyó solo en parte${motivo}.` : `No se pudo leer${motivo}.`;
}

export function SeccionPagina(props: Props) {
  const { pagina, materialId, seleccion, editable } = props;
  const [proporcion, setProporcion] = useState<number | null>(null);
  const resumen = resumenDeLectura(pagina);
  const idTitulo = `pagina-rev-${pagina.numero}`;

  return (
    <section className="rev-pagina" aria-labelledby={idTitulo}>
      <header className="rev-pagina-cabecera">
        <h3 id={idTitulo}>Página {pagina.numero}</h3>
        {resumen && (
          <p className={`rev-pagina-estado rev-pagina-${pagina.estado}`}>
            {resumen}{' '}
            {editable && <a href={enlaces.material(materialId, pagina.numero)}>Repetir la foto de esta página</a>}
          </p>
        )}
      </header>

      <div className="rev-columnas">
        <div className="rev-foto">
          <FotoConRegiones
            pagina={pagina}
            seleccion={seleccion}
            onSeleccionar={props.onSeleccionarEnFoto}
            onProporcion={setProporcion}
          />
        </div>

        <div className="cuaderno">
          {pagina.bloques.length === 0 ? (
            <p className="cuaderno-vacio">No se detectó contenido en esta página.</p>
          ) : (
            pagina.bloques.map((bloque, indice) => (
              <TarjetaBloque
                key={bloque.id}
                bloque={bloque}
                orden={indice + 1}
                pagina={pagina}
                materialId={materialId}
                proporcion={proporcion}
                seleccionado={seleccion === bloque.id}
                editable={editable}
                onSeleccionar={() => props.onSeleccionarEnLista(bloque.id)}
                onCorregir={(texto) => props.onCorregir(bloque.id, texto)}
              />
            ))
          )}
        </div>
      </div>
    </section>
  );
}
