// Bandeja de avisos del psicólogo: cada aviso es una solicitud para conversar en persona con un estudiante.
import { useEffect, useId, useRef, useState } from 'react';
import { TEXTO_MOTIVO } from '../../../compartido/api-bienestar.ts';
import type { BandejaPsicologo, EstadoSolicitud, SolicitudParaPsicologo } from '../../../compartido/api-bienestar.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { ESTADO_SOLICITUD, MOTIVO_PARA_DOCENTE, fechaConHora, plural, traerALaVista } from '../textos.ts';
import * as api from './api.ts';
import { enlacesBienestar } from './navegacion.ts';

type Filtro = 'todas' | EstadoSolicitud;

const FILTROS: { clave: Filtro; texto: string }[] = [
  { clave: 'todas', texto: 'Todas' },
  { clave: 'nueva', texto: 'Nuevas' },
  { clave: 'vista', texto: 'Vistas' },
  { clave: 'en_seguimiento', texto: 'En seguimiento' },
  { clave: 'cerrada', texto: 'Cerradas' },
];

/** Estados a los que el psicólogo puede pasar una solicitud. */
const ESTADOS_ELEGIBLES: EstadoSolicitud[] = ['vista', 'en_seguimiento', 'cerrada'];

const MAX_NOTA = 4000;

interface Props {
  bandeja: BandejaPsicologo | null;
  cargando: boolean;
  error: string | null;
  /** Aviso al que se llegó desde una ficha: se trae a la vista y se resalta. */
  destacado: string | null;
  onRecargar: () => void;
  onCambio: (cambiada: SolicitudParaPsicologo) => void;
}

export function Bandeja({ bandeja, cargando, error, destacado, onRecargar, onCambio }: Props) {
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const lista = useRef<HTMLUListElement>(null);
  /** Aviso al que ya se llevó la vista: no se repite al cambiar de filtro. */
  const llevado = useRef<string | null>(null);

  const solicitudes = bandeja?.solicitudes ?? [];
  const cuenta = (clave: Filtro) => (clave === 'todas' ? solicitudes.length : solicitudes.filter((solicitud) => solicitud.estado === clave).length);
  const visibles = filtro === 'todas' ? solicitudes : solicitudes.filter((solicitud) => solicitud.estado === filtro);
  const nuevas = cuenta('nueva');
  const hayDestacado = destacado !== null && solicitudes.some((solicitud) => solicitud.id === destacado);

  // Al llegar desde una ficha, el aviso pedido tiene que estar entre los visibles.
  useEffect(() => {
    if (hayDestacado) setFiltro('todas');
  }, [hayDestacado, destacado]);

  useEffect(() => {
    if (!hayDestacado || filtro !== 'todas' || llevado.current === destacado) return;
    const tarjeta = lista.current?.querySelector<HTMLElement>('[data-destacado="true"]');
    if (!tarjeta) return;
    llevado.current = destacado;
    traerALaVista(tarjeta, true);
  }, [hayDestacado, destacado, filtro]);

  return (
    <>
      <div className="bn-titulo">
        <div>
          <h1 tabIndex={-1}>Avisos</h1>
          <p className="bn-quien">Solicitudes para conversar en persona</p>
        </div>
        <button type="button" className="bn-boton" disabled={cargando} onClick={onRecargar}>
          {cargando ? 'Actualizando…' : 'Actualizar'}
        </button>
      </div>
      <p className="bn-entrada">
        Cada solicitud es un aviso para conversar en persona con el estudiante. Nadie recibe una respuesta automática, y tus notas no
        las ve ni el estudiante ni su docente.
      </p>

      {error && (
        <Aviso titulo="No se pudo cargar la bandeja">
          <p>{error}</p>
          <button type="button" className="bn-boton" onClick={onRecargar}>
            Volver a intentar
          </button>
        </Aviso>
      )}

      {!bandeja && cargando && (
        <p className="cargando" role="status">
          Cargando las solicitudes…
        </p>
      )}

      {bandeja && (
        <>
          <p className="bn-recuento" role="status">
            {solicitudes.length === 0
              ? 'No hay solicitudes.'
              : `${plural(solicitudes.length, 'solicitud', 'solicitudes')}, ${nuevas === 0 ? 'ninguna nueva' : plural(nuevas, 'nueva', 'nuevas')}.`}
          </p>

          <div className="bn-filtros" role="group" aria-label="Filtrar por estado">
            {FILTROS.map(({ clave, texto }) => (
              <button key={clave} type="button" className="bn-filtro" aria-pressed={filtro === clave} onClick={() => setFiltro(clave)}>
                {texto}
                <span className="bn-filtro-cuenta">{cuenta(clave)}</span>
              </button>
            ))}
          </div>

          {destacado !== null && !hayDestacado && (
            <Aviso tono="atencion" titulo="Ese aviso ya no está en la bandeja">
              <p>Puede que se haya abierto desde un enlace antiguo. Aquí están todos los avisos actuales.</p>
            </Aviso>
          )}

          {solicitudes.length === 0 && (
            <p className="bn-vacio">Cuando un estudiante pida ayuda o un docente derive a alguien, la solicitud aparecerá aquí.</p>
          )}
          {solicitudes.length > 0 && visibles.length === 0 && <p className="bn-vacio">Ninguna solicitud está en este estado.</p>}

          <ul className="bn-lista" ref={lista}>
            {visibles.map((solicitud) => (
              <li key={solicitud.id}>
                <TarjetaSolicitud solicitud={solicitud} destacada={solicitud.id === destacado} onCambio={onCambio} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function TarjetaSolicitud({
  solicitud,
  destacada,
  onCambio,
}: {
  solicitud: SolicitudParaPsicologo;
  destacada: boolean;
  onCambio: (cambiada: SolicitudParaPsicologo) => void;
}) {
  const id = useId();
  const [nota, setNota] = useState(solicitud.nota_privada ?? '');
  const [ocupado, setOcupado] = useState<'estado' | 'nota' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);

  const notaGuardada = solicitud.nota_privada ?? '';
  const notaCambiada = nota.trim() !== notaGuardada.trim();
  const deEstudiante = solicitud.origen === 'estudiante';

  async function guardar(que: 'estado' | 'nota', cambios: { estado?: EstadoSolicitud; nota_privada?: string | null }, aviso: string) {
    if (ocupado) return;
    setOcupado(que);
    setError(null);
    setHecho(null);
    try {
      const cambiada = await api.actualizarSolicitud(solicitud.id, cambios);
      onCambio(cambiada);
      if (que === 'nota') setNota(cambiada.nota_privada ?? '');
      setHecho(aviso);
    } catch (fallo) {
      // Sin sesión, la pantalla entera pasa a pedir que se entre de nuevo: no hace falta repetirlo aquí.
      if (!api.esFaltaDeSesion(fallo)) setError(api.mensajeDeError(fallo));
    } finally {
      setOcupado(null);
    }
  }

  return (
    <article
      className={`bn-solicitud bn-solicitud-${solicitud.estado}${solicitud.pronto ? ' bn-solicitud-pronto' : ''}${destacada ? ' bn-solicitud-destacada' : ''}`}
      aria-labelledby={`${id}-nombre`}
      data-destacado={destacada ? 'true' : undefined}
      tabIndex={destacada ? -1 : undefined}
    >
      <header className="bn-solicitud-cabecera">
        <div>
          <h2 id={`${id}-nombre`}>{solicitud.estudiante.nombre}</h2>
          <p className="bn-aula">{solicitud.estudiante.aula}</p>
        </div>
        <p className="bn-distintivos">
          {solicitud.pronto && (
            <span className="bn-distintivo bn-distintivo-pronto">
              <Icono nombre="reloj" tamano={16} />
              Pide hablar pronto
            </span>
          )}
          <span className={`solicitud-estado solicitud-estado-${solicitud.estado}`}>{ESTADO_SOLICITUD[solicitud.estado]}</span>
        </p>
      </header>

      <dl className="bn-datos">
        <div>
          <dt>Origen</dt>
          <dd>{deEstudiante ? 'La pidió el estudiante' : `Derivada por ${solicitud.derivada_por ?? 'su docente'}`}</dd>
        </div>
        <div>
          <dt>Motivo</dt>
          <dd>{deEstudiante ? `"${TEXTO_MOTIVO[solicitud.motivo]}"` : MOTIVO_PARA_DOCENTE[solicitud.motivo]}</dd>
        </div>
        <div>
          <dt>Recibida</dt>
          <dd>{fechaConHora(solicitud.creada_en)}</dd>
        </div>
        {solicitud.actualizada_en !== solicitud.creada_en && (
          <div>
            <dt>Último cambio</dt>
            <dd>{fechaConHora(solicitud.actualizada_en)}</dd>
          </div>
        )}
      </dl>

      <div className="bn-mensaje">
        <h3>{deEstudiante ? 'Lo que escribió el estudiante' : 'Nota del docente'}</h3>
        {solicitud.mensaje ? <p className="bn-mensaje-texto">{solicitud.mensaje}</p> : <p className="bn-sin-mensaje">No escribió ningún mensaje.</p>}
      </div>

      <p>
        <a className="bn-enlace-flecha" href={enlacesBienestar.estudiante(solicitud.estudiante.id)}>
          Ver el seguimiento de {solicitud.estudiante.nombre}
          <Icono nombre="derecha" tamano={16} />
        </a>
      </p>

      <div className="bn-gestion">
        <div className="bn-estados" role="group" aria-labelledby={`${id}-estado`}>
          <h3 id={`${id}-estado`}>Marcar como</h3>
          <div className="bn-estados-botones">
            {ESTADOS_ELEGIBLES.map((estado) => (
              <button
                key={estado}
                type="button"
                className="bn-boton bn-boton-estado"
                aria-pressed={solicitud.estado === estado}
                disabled={ocupado !== null}
                onClick={() => {
                  if (solicitud.estado !== estado) void guardar('estado', { estado }, `Estado cambiado a "${ESTADO_SOLICITUD[estado]}".`);
                }}
              >
                {ESTADO_SOLICITUD[estado]}
              </button>
            ))}
          </div>
        </div>

        <div className="bn-nota">
          <label htmlFor={`${id}-nota`}>Nota privada sobre este aviso</label>
          <textarea
            id={`${id}-nota`}
            rows={3}
            maxLength={MAX_NOTA}
            value={nota}
            aria-describedby={`${id}-nota-ayuda`}
            onChange={(evento) => {
              setNota(evento.target.value);
              setHecho(null);
            }}
          />
          <div className="bn-nota-pie">
            <p id={`${id}-nota-ayuda`} className="bn-nota-ayuda">
              <Icono nombre="candado" tamano={16} />
              Solo la ves tú.
            </p>
            <button
              type="button"
              className="bn-boton bn-boton-principal"
              disabled={!notaCambiada || ocupado !== null}
              onClick={() => void guardar('nota', { nota_privada: nota.trim() || null }, 'Nota guardada.')}
            >
              {ocupado === 'nota' ? 'Guardando…' : 'Guardar nota'}
            </button>
          </div>
        </div>
      </div>

      <p className="bn-hecho" role="status">
        {hecho && (
          <>
            <Icono nombre="hecho" tamano={18} />
            {hecho}
          </>
        )}
      </p>
      {error && (
        <Aviso titulo="No se pudo guardar el cambio">
          <p>{error}</p>
        </Aviso>
      )}
    </article>
  );
}
