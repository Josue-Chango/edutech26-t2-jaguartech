// Todos los estudiantes del colegio, con lo necesario para decidir a quién mirar primero.
import { useId, useMemo } from 'react';
import type { SolicitudParaPsicologo } from '../../../compartido/api-bienestar.ts';
import type { EstudianteResumen } from '../../../compartido/api-escuela.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { fechaCercana, plural } from '../textos.ts';
import { enlacesBienestar } from './navegacion.ts';
import { EXPLICACION_ALERTA, TEXTO_ALERTA, sinTildes, textoPrecision } from './textos.ts';
import type { Alerta } from './textos.ts';

export interface FiltrosEstudiantes {
  texto: string;
  /** Identificador del curso, o '' para todos. */
  aula: string;
  alerta: '' | Alerta;
  soloConAviso: boolean;
}

export const SIN_FILTROS: FiltrosEstudiantes = { texto: '', aula: '', alerta: '', soloConAviso: false };

interface Props {
  estudiantes: EstudianteResumen[] | null;
  cargando: boolean;
  error: string | null;
  filtros: FiltrosEstudiantes;
  /** Aviso abierto de cada estudiante que tiene uno, por identificador de estudiante. */
  avisosAbiertos: Map<string, SolicitudParaPsicologo>;
  /** false si la bandeja no se pudo leer: no se sabe quién tiene un aviso abierto. */
  bandejaDisponible: boolean;
  onFiltros: (filtros: FiltrosEstudiantes) => void;
  onRecargar: () => void;
}

export function Estudiantes({ estudiantes, cargando, error, filtros, avisosAbiertos, bandejaDisponible, onFiltros, onRecargar }: Props) {
  const id = useId();

  const aulas = useMemo(() => {
    const vistas = new Map<string, string>();
    for (const estudiante of estudiantes ?? []) vistas.set(estudiante.aula.id, estudiante.aula.nombre);
    return [...vistas].map(([aulaId, nombre]) => ({ id: aulaId, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
  }, [estudiantes]);

  const visibles = useMemo(() => {
    const buscado = sinTildes(filtros.texto);
    return (estudiantes ?? [])
      .filter(
        (estudiante) =>
          (!buscado || sinTildes(estudiante.nombre).includes(buscado)) &&
          (!filtros.aula || estudiante.aula.id === filtros.aula) &&
          (!filtros.alerta || estudiante.alerta === filtros.alerta) &&
          (!filtros.soloConAviso || avisosAbiertos.has(estudiante.id)),
      )
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [estudiantes, filtros, avisosAbiertos]);

  const total = estudiantes?.length ?? 0;
  const hayFiltros = filtros.texto.trim() !== '' || filtros.aula !== '' || filtros.alerta !== '' || filtros.soloConAviso;
  const cuentaAlerta = (alerta: Alerta) => (estudiantes ?? []).filter((estudiante) => estudiante.alerta === alerta).length;

  return (
    <>
      <div className="bn-titulo">
        <div>
          <h1 tabIndex={-1}>Estudiantes</h1>
          <p className="bn-quien">Seguimiento de todo el colegio</p>
        </div>
        <button type="button" className="bn-boton" disabled={cargando} onClick={onRecargar}>
          {cargando ? 'Actualizando…' : 'Actualizar'}
        </button>
      </div>

      {error && (
        <Aviso titulo="No se pudo cargar la lista de estudiantes">
          <p>{error}</p>
          <button type="button" className="bn-boton" onClick={onRecargar}>
            Volver a intentar
          </button>
        </Aviso>
      )}

      {!estudiantes && cargando && (
        <p className="cargando" role="status">
          Cargando los estudiantes…
        </p>
      )}

      {estudiantes && (
        <>
          {total > 0 && (
            <dl className="bn-cifras">
              <div>
                <dt>Estudiantes</dt>
                <dd>{total}</dd>
              </div>
              <div>
                <dt>Necesitan refuerzo</dt>
                <dd>{cuentaAlerta('refuerzo')}</dd>
              </div>
              <div>
                <dt>Sin actividad reciente</dt>
                <dd>{cuentaAlerta('inactivo')}</dd>
              </div>
              <div>
                <dt>Con un aviso abierto</dt>
                <dd>{bandejaDisponible ? estudiantes.filter((estudiante) => avisosAbiertos.has(estudiante.id)).length : '—'}</dd>
              </div>
            </dl>
          )}

          <form className="bn-busqueda" role="search" aria-label="Buscar y filtrar estudiantes" onSubmit={(evento) => evento.preventDefault()}>
            <div className="bn-campo bn-campo-ancho">
              <label htmlFor={`${id}-texto`}>Buscar por nombre</label>
              <input
                id={`${id}-texto`}
                type="search"
                autoComplete="off"
                value={filtros.texto}
                onChange={(evento) => onFiltros({ ...filtros, texto: evento.target.value })}
              />
            </div>
            <div className="bn-campo">
              <label htmlFor={`${id}-aula`}>Curso</label>
              <select id={`${id}-aula`} value={filtros.aula} onChange={(evento) => onFiltros({ ...filtros, aula: evento.target.value })}>
                <option value="">Todos los cursos</option>
                {aulas.map((aula) => (
                  <option key={aula.id} value={aula.id}>
                    {aula.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div className="bn-campo">
              <label htmlFor={`${id}-alerta`}>Alerta</label>
              <select
                id={`${id}-alerta`}
                value={filtros.alerta}
                onChange={(evento) => onFiltros({ ...filtros, alerta: evento.target.value as FiltrosEstudiantes['alerta'] })}
              >
                <option value="">Cualquiera</option>
                <option value="refuerzo">{TEXTO_ALERTA.refuerzo}</option>
                <option value="inactivo">{TEXTO_ALERTA.inactivo}</option>
                <option value="ninguna">{TEXTO_ALERTA.ninguna}</option>
              </select>
            </div>
            <label className="bn-casilla">
              <input
                type="checkbox"
                checked={filtros.soloConAviso}
                disabled={!bandejaDisponible}
                onChange={(evento) => onFiltros({ ...filtros, soloConAviso: evento.target.checked })}
              />
              Solo con un aviso abierto
            </label>
          </form>

          <div className="bn-recuento-fila">
            <p className="bn-recuento" role="status">
              {total === 0
                ? 'Todavía no hay estudiantes en el colegio.'
                : hayFiltros
                  ? `${visibles.length} de ${plural(total, 'estudiante', 'estudiantes')}.`
                  : `${plural(total, 'estudiante', 'estudiantes')}.`}
            </p>
            {hayFiltros && (
              <button type="button" className="bn-boton-texto" onClick={() => onFiltros(SIN_FILTROS)}>
                Quitar filtros
              </button>
            )}
          </div>

          {!bandejaDisponible && (
            <p className="bn-nota-al-margen">No se pudo leer la bandeja de avisos: la lista no indica quién tiene un aviso abierto.</p>
          )}

          {total > 0 && visibles.length === 0 && <p className="bn-vacio">Ningún estudiante coincide con la búsqueda y los filtros.</p>}

          {visibles.length > 0 && (
            <div className="bn-tabla-marco">
              <table className="bn-tabla bn-tabla-estudiantes">
                <caption className="oculto">Estudiantes del colegio y su seguimiento</caption>
                <thead>
                  <tr>
                    <th scope="col">Estudiante</th>
                    <th scope="col">Curso</th>
                    <th scope="col" className="bn-num">
                      Nivel
                    </th>
                    <th scope="col" className="bn-num">
                      Partidas
                    </th>
                    <th scope="col">Precisión</th>
                    <th scope="col" className="bn-num">
                      Tareas pendientes
                    </th>
                    <th scope="col">Última actividad</th>
                    <th scope="col">Alerta</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((estudiante) => (
                    <FilaEstudiante key={estudiante.id} estudiante={estudiante} aviso={avisosAbiertos.get(estudiante.id) ?? null} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}

function FilaEstudiante({ estudiante, aviso }: { estudiante: EstudianteResumen; aviso: SolicitudParaPsicologo | null }) {
  return (
    <tr>
      <th scope="row" className="bn-celda-nombre">
        <a className="bn-nombre-enlace" href={enlacesBienestar.estudiante(estudiante.id)}>
          {estudiante.nombre}
        </a>
        {aviso && (
          <a className="bn-marca-aviso" href={enlacesBienestar.aviso(aviso.id)}>
            <Icono nombre="mensaje" tamano={14} />
            Aviso abierto<span className="oculto"> de {estudiante.nombre}: verlo en la bandeja</span>
          </a>
        )}
      </th>
      <td data-etiqueta="Curso">{estudiante.aula.nombre}</td>
      <td data-etiqueta="Nivel" className="bn-num">
        {estudiante.nivel}
      </td>
      <td data-etiqueta="Partidas" className="bn-num">
        {estudiante.partidas}
      </td>
      <td data-etiqueta="Precisión">
        <Precision valor={estudiante.precision_media} />
      </td>
      <td data-etiqueta="Tareas pendientes" className="bn-num">
        {estudiante.tareas_pendientes}
      </td>
      <td data-etiqueta="Última actividad">{estudiante.ultima_actividad ? fechaCercana(estudiante.ultima_actividad) : 'Nunca'}</td>
      <td data-etiqueta="Alerta">
        <EtiquetaAlerta alerta={estudiante.alerta} temas={estudiante.conceptos_con_dificultad} />
      </td>
    </tr>
  );
}

/** Precisión con su número y una barra fina: el número es el dato, la barra solo ayuda a comparar filas. */
export function Precision({ valor }: { valor: number | null }) {
  if (valor === null) return <span className="bn-apagado">Sin partidas</span>;
  const pct = Math.max(0, Math.min(100, valor));
  return (
    <span className="bn-precision">
      <span className="bn-precision-numero">{textoPrecision(pct)}</span>
      <span className="bn-medidor" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </span>
    </span>
  );
}

/** Estado con color, icono y texto: nunca solo color. */
export function EtiquetaAlerta({ alerta, temas }: { alerta: Alerta; temas?: number }) {
  if (alerta === 'ninguna') return <span className="bn-apagado">{TEXTO_ALERTA.ninguna}</span>;
  const detalle = alerta === 'refuerzo' && temas ? ` (${plural(temas, 'tema', 'temas')})` : '';
  return (
    <span className={`bn-etiqueta bn-etiqueta-${alerta}`} title={EXPLICACION_ALERTA[alerta]}>
      <Icono nombre={alerta === 'refuerzo' ? 'alerta' : 'reloj'} tamano={14} />
      {TEXTO_ALERTA[alerta]}
      {detalle}
    </span>
  );
}
