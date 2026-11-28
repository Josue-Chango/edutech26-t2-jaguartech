// Un bloque leído: su tipo, el texto y las acciones para corregirlo. Todo el contenido es texto plano.
import { useId, useState } from 'react';
import { NOMBRE_TIPO_BLOQUE, TEXTO_MOTIVO_ILEGIBLE } from '../../../compartido/api.ts';
import type { BloqueRevision, PaginaRevision } from '../../../compartido/api.ts';
import { errorVisible } from '../api.ts';
import type { ErrorVisible } from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { enlaces } from '../rutas.ts';
import { RecorteBloque } from './RecorteBloque.tsx';

const NOMBRE_ORIGEN: Record<BloqueRevision['origen'], string> = {
  manuscrito: 'Escrito a mano',
  impreso: 'Impreso',
  dibujo: 'Dibujo',
};

interface Props {
  bloque: BloqueRevision;
  orden: number;
  pagina: PaginaRevision;
  materialId: string;
  proporcion: number | null;
  seleccionado: boolean;
  editable: boolean;
  onSeleccionar: () => void;
  /** Guarda la corrección (o la quita con null). Lanza si el servidor la rechaza. */
  onCorregir: (texto: string | null) => Promise<void>;
}

export function TarjetaBloque(props: Props) {
  const { bloque, orden, pagina, proporcion, seleccionado, editable } = props;
  const idCampo = useId();
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorVisible | null>(null);

  const corregido = bloque.texto_docente !== null;
  const ilegible = bloque.nivel === 'ilegible';
  const dudoso = bloque.nivel === 'dudoso' && !corregido;
  const sinLeer = ilegible && !corregido;
  const textoVisible = bloque.texto_docente ?? bloque.texto;
  const nivel = corregido ? 'corregido' : bloque.nivel;
  const verRecorte = bloque.region !== null && proporcion !== null && (seleccionado || dudoso || sinLeer || editando);

  function abrirEdicion() {
    setBorrador(textoVisible ?? '');
    setError(null);
    setEditando(true);
  }

  async function enviar(texto: string | null) {
    setGuardando(true);
    setError(null);
    try {
      await props.onCorregir(texto);
      setEditando(false);
    } catch (fallo) {
      setError(errorVisible(fallo));
    } finally {
      setGuardando(false);
    }
  }

  const motivo =
    pagina.motivo_ilegible && pagina.motivo_ilegible !== 'otro'
      ? ` porque la foto ${TEXTO_MOTIVO_ILEGIBLE[pagina.motivo_ilegible]}`
      : '';

  return (
    <article
      id={`bloque-${bloque.id}`}
      tabIndex={-1}
      className={`bloque bloque-${nivel}${seleccionado ? ' bloque-activo' : ''}`}
      onClick={props.onSeleccionar}
    >
      <header className="bloque-cabecera">
        <button
          type="button"
          className="bloque-tipo"
          aria-pressed={seleccionado}
          aria-label={`Bloque ${orden}, ${NOMBRE_TIPO_BLOQUE[bloque.tipo]}: resaltar en la foto`}
        >
          {/* Sin onClick propio: el clic sube hasta la tarjeta, que es la que selecciona. */}
          <span className="bloque-numero" aria-hidden="true">
            {orden}
          </span>
          {NOMBRE_TIPO_BLOQUE[bloque.tipo]}
        </button>
        <span className="bloque-origen">{NOMBRE_ORIGEN[bloque.origen]}</span>
        {dudoso && <span className="etiqueta etiqueta-dudoso">Revisar</span>}
        {sinLeer && <span className="etiqueta etiqueta-ilegible">No se pudo leer</span>}
        {corregido && (
          <span className="etiqueta etiqueta-corregido">{ilegible ? 'Escrito por ti' : 'Corregido por ti'}</span>
        )}
      </header>

      {verRecorte && bloque.region && proporcion !== null && (
        <RecorteBloque
          url={pagina.imagen_url}
          region={bloque.region}
          proporcion={proporcion}
          descripcion={`Así aparece el bloque ${orden} en la foto de la página ${pagina.numero}`}
        />
      )}

      {!editando && (
        <div className="bloque-contenido">
          {sinLeer ? (
            <p className="bloque-vacio">
              No se pudo leer este fragmento{motivo}. Queda vacío y no se usará en los juegos, salvo que lo escribas tú
              o repitas la foto.
            </p>
          ) : (
            textoVisible !== null &&
            textoVisible !== '' && (
              <p className="bloque-texto">
                <span className={dudoso ? 'resaltado' : undefined}>{textoVisible}</span>
              </p>
            )
          )}

          {bloque.latex && !sinLeer && (
            <div className="bloque-extra">
              <p className="bloque-rotulo">Fórmula en LaTeX</p>
              <pre className="bloque-latex">
                <code>{bloque.latex}</code>
              </pre>
            </div>
          )}

          {bloque.descripcion_visual && (
            <div className="bloque-extra">
              <p className="bloque-rotulo">Lo que se ve en el dibujo</p>
              <p className="bloque-descripcion">{bloque.descripcion_visual}</p>
            </div>
          )}

          {bloque.elementos.length > 0 && (
            <div className="bloque-extra">
              <p className="bloque-rotulo">Partes rotuladas</p>
              <ul className="bloque-partes">
                {bloque.elementos.map((elemento, indice) => (
                  <li key={indice}>
                    {elemento.etiqueta}
                    {elemento.relacion ? ` (${elemento.relacion})` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {corregido && !ilegible && bloque.texto !== null && (
            <p className="bloque-lectura-ia">La IA había leído: {bloque.texto}</p>
          )}
        </div>
      )}

      {editando && (
        <div className="bloque-edicion">
          <div className="campo">
            <label htmlFor={idCampo}>{sinLeer ? 'Escribe lo que dice este fragmento' : 'Texto corregido'}</label>
            <textarea
              spellCheck
              lang="es"
              id={idCampo}
              rows={Math.min(10, Math.max(3, borrador.split('\n').length + 1))}
              value={borrador}
              disabled={guardando}
              autoFocus
              onChange={(evento) => setBorrador(evento.target.value)}
            />
          </div>
          <div className="acciones">
            <button
              type="button"
              className="boton boton-principal"
              disabled={guardando || borrador.trim() === ''}
              onClick={() => void enviar(borrador.trim())}
            >
              {guardando ? 'Guardando…' : 'Guardar texto'}
            </button>
            <button type="button" className="boton" disabled={guardando} onClick={() => setEditando(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {error && (
        <Aviso detalles={error.detalles} traer>
          <p>{error.mensaje}</p>
        </Aviso>
      )}

      {editable && !editando && (
        <div className="acciones bloque-acciones">
          {sinLeer ? (
            <>
              <button type="button" className="boton" disabled={guardando} onClick={abrirEdicion}>
                <Icono nombre="lapiz" />
                Escribirlo a mano
              </button>
              <a className="boton" href={enlaces.material(props.materialId, pagina.numero)}>
                <Icono nombre="camara" />
                Volver a fotografiar
              </a>
            </>
          ) : (
            <button type="button" className="boton boton-discreto" disabled={guardando} onClick={abrirEdicion}>
              <Icono nombre="lapiz" />
              Corregir
            </button>
          )}
          {corregido && (
            <button type="button" className="boton boton-discreto" disabled={guardando} onClick={() => void enviar(null)}>
              <Icono nombre="deshacer" />
              {ilegible ? 'Quitar lo que escribí' : 'Deshacer corrección'}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
