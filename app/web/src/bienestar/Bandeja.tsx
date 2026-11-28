// Bandeja de avisos del psicólogo: cada aviso es una solicitud para conversar en persona con un estudiante.
// Se muestran reunidos por estudiante: una tarjeta por persona con todo su historial, tanto lo que pidió él o
// ella como lo que derivó su docente. Cada aviso conserva su estado y su nota; solo se junta la presentación.
import { useEffect, useId, useRef, useState } from 'react';
import { TEXTO_MOTIVO } from '../../../compartido/api-bienestar.ts';
import type { BandejaPsicologo, EstadoSolicitud, SolicitudParaPsicologo } from '../../../compartido/api-bienestar.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { ESTADO_SOLICITUD, MOTIVO_PARA_DOCENTE, fechaConHora, plural, traerALaVista } from '../textos.ts';
import * as api from './api.ts';
import { enlacesBienestar } from './navegacion.ts';
import { estaAbierta, resumenDeOrigenes, textoOrigen } from './textos.ts';

type Filtro = 'todas' | EstadoSolicitud;

const FILTROS: { clave: Filtro; texto: string }[] = [
  { clave: 'todas', texto: 'Todas' },
  { clave: 'nueva', texto: 'Nuevas' },
  { clave: 'vista', texto: 'Vistas' },
  { clave: 'en_seguimiento', texto: 'En seguimiento' },
  { clave: 'cerrada', texto: 'Cerradas' },
];

/** Cómo se nombran los avisos de cada estado al contar lo que deja ver un filtro. */
const AVISOS_EN_ESTADO: Record<EstadoSolicitud, [uno: string, varios: string]> = {
  nueva: ['aviso nuevo', 'avisos nuevos'],
  vista: ['aviso visto', 'avisos vistos'],
  en_seguimiento: ['aviso en seguimiento', 'avisos en seguimiento'],
  cerrada: ['aviso cerrado', 'avisos cerrados'],
};

/** Estados a los que el psicólogo puede pasar una solicitud. */
const ESTADOS_ELEGIBLES: EstadoSolicitud[] = ['vista', 'en_seguimiento', 'cerrada'];

const MAX_NOTA = 4000;

/** Los avisos de un mismo estudiante. */
interface GrupoEstudiante {
  estudiante: SolicitudParaPsicologo['estudiante'];
  /** Del más reciente al más antiguo. */
  solicitudes: SolicitudParaPsicologo[];
}

/**
 * Lo que se decide al leer la bandeja y no cambia hasta la siguiente lectura: así, al marcar un estado o cerrar
 * un aviso, nada salta de sitio (ni se pierde una nota a medio escribir) mientras se está trabajando con él.
 */
interface Foto {
  lectura: number;
  /** Identificadores de los estudiantes, en el orden de sus tarjetas. */
  orden: string[];
  /** Avisos que ya estaban cerrados: son los que van plegados en "Historial cerrado". */
  cerradas: ReadonlySet<string>;
}

function momento(iso: string): number {
  const valor = new Date(iso).getTime();
  return Number.isNaN(valor) ? 0 : valor;
}

function agruparPorEstudiante(solicitudes: SolicitudParaPsicologo[]): GrupoEstudiante[] {
  const porEstudiante = new Map<string, SolicitudParaPsicologo[]>();
  for (const solicitud of solicitudes) {
    const suyas = porEstudiante.get(solicitud.estudiante.id);
    if (suyas) suyas.push(solicitud);
    else porEstudiante.set(solicitud.estudiante.id, [solicitud]);
  }
  return Array.from(porEstudiante.values(), (suyas) => {
    suyas.sort((a, b) => momento(b.creada_en) - momento(a.creada_en));
    // El nombre y el curso se toman del aviso más reciente.
    return { estudiante: suyas[0].estudiante, solicitudes: suyas };
  });
}

/** Primero quien pide hablar pronto, luego quien tiene un aviso nuevo, y después por el aviso más reciente. */
function prioridad(grupo: GrupoEstudiante): number {
  if (grupo.solicitudes.some((solicitud) => estaAbierta(solicitud) && solicitud.pronto)) return 0;
  return grupo.solicitudes.some((solicitud) => solicitud.estado === 'nueva') ? 1 : 2;
}

function tomarFoto(lectura: number, solicitudes: SolicitudParaPsicologo[]): Foto {
  const orden = agruparPorEstudiante(solicitudes)
    .sort((a, b) => prioridad(a) - prioridad(b) || momento(b.solicitudes[0].creada_en) - momento(a.solicitudes[0].creada_en))
    .map((grupo) => grupo.estudiante.id);
  const cerradas = new Set(solicitudes.filter((solicitud) => !estaAbierta(solicitud)).map((solicitud) => solicitud.id));
  return { lectura, orden, cerradas };
}

interface Props {
  bandeja: BandejaPsicologo | null;
  /** Cambia cada vez que la bandeja se lee del servidor (no al cambiar un aviso desde aquí). */
  lectura: number;
  cargando: boolean;
  error: string | null;
  /** Aviso al que se llegó desde una ficha: se trae a la vista y se resalta. */
  destacado: string | null;
  onRecargar: () => void;
  onCambio: (cambiada: SolicitudParaPsicologo) => void;
}

export function Bandeja({ bandeja, lectura, cargando, error, destacado, onRecargar, onCambio }: Props) {
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [fotoGuardada, setFotoGuardada] = useState<Foto | null>(null);
  const lista = useRef<HTMLUListElement>(null);
  /** Aviso al que ya se llevó la vista: no se repite al cambiar de filtro. */
  const llevado = useRef<string | null>(null);

  const solicitudes = bandeja?.solicitudes ?? [];

  // Con cada lectura de la bandeja (y al abrir esta pantalla) se vuelve a decidir el orden.
  let foto = fotoGuardada;
  if (bandeja && foto?.lectura !== lectura) {
    foto = tomarFoto(lectura, solicitudes);
    setFotoGuardada(foto);
  }
  const orden = foto?.orden ?? [];
  const cerradasAlLeer: ReadonlySet<string> = foto?.cerradas ?? new Set<string>();

  const lugar = (grupo: GrupoEstudiante) => {
    const indice = orden.indexOf(grupo.estudiante.id);
    return indice === -1 ? orden.length : indice;
  };
  const grupos = agruparPorEstudiante(solicitudes).sort((a, b) => lugar(a) - lugar(b));

  // Los filtros cuentan avisos, no estudiantes: un estudiante aparece si al menos uno de sus avisos coincide.
  const coincide = (solicitud: SolicitudParaPsicologo) => filtro === 'todas' || solicitud.estado === filtro;
  const cuenta = (clave: Filtro) => (clave === 'todas' ? solicitudes.length : solicitudes.filter((solicitud) => solicitud.estado === clave).length);
  const visibles = grupos.filter((grupo) => grupo.solicitudes.some(coincide));
  const nuevas = cuenta('nueva');
  const hayDestacado = destacado !== null && solicitudes.some((solicitud) => solicitud.id === destacado);

  // Al llegar desde una ficha, el aviso pedido tiene que estar entre los visibles.
  useEffect(() => {
    if (hayDestacado) setFiltro('todas');
  }, [hayDestacado, destacado]);

  useEffect(() => {
    if (!hayDestacado || filtro !== 'todas' || llevado.current === destacado) return;
    const aviso = lista.current?.querySelector<HTMLElement>('[data-destacado="true"]');
    if (!aviso) return;
    llevado.current = destacado;
    // Un aviso cerrado está plegado en el historial de su estudiante: se despliega para poder mostrarlo.
    const plegado = aviso.closest('details');
    if (plegado) plegado.open = true;
    traerALaVista(aviso, true);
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
        Cada aviso es una solicitud para conversar en persona con el estudiante. Cada tarjeta reúne todos los avisos de un mismo
        estudiante: los que pidió él o ella y los que derivó su docente. Nadie recibe una respuesta automática, y tus notas no las ve
        ni el estudiante ni su docente.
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
          Cargando los avisos…
        </p>
      )}

      {bandeja && (
        <>
          <p className="bn-recuento" role="status">
            {solicitudes.length === 0
              ? 'No hay avisos.'
              : `${plural(solicitudes.length, 'aviso', 'avisos')} de ${plural(grupos.length, 'estudiante', 'estudiantes')}, ${nuevas === 0 ? 'ninguno nuevo' : plural(nuevas, 'nuevo', 'nuevos')}.`}
          </p>

          <div className="bn-filtros" role="group" aria-label="Filtrar los avisos por estado">
            {FILTROS.map(({ clave, texto }) => (
              <button key={clave} type="button" className="bn-filtro" aria-pressed={filtro === clave} onClick={() => setFiltro(clave)}>
                {texto}
                <span className="bn-filtro-cuenta">
                  {cuenta(clave)}
                  <span className="oculto"> {cuenta(clave) === 1 ? 'aviso' : 'avisos'}</span>
                </span>
              </button>
            ))}
          </div>

          <p className="bn-filtrado" role="status">
            {filtro !== 'todas' &&
              visibles.length > 0 &&
              `${plural(cuenta(filtro), ...AVISOS_EN_ESTADO[filtro])} de ${plural(visibles.length, 'estudiante', 'estudiantes')}. En cada tarjeta van primero; debajo sigue el resto del historial de ese estudiante.`}
          </p>

          {destacado !== null && !hayDestacado && (
            <Aviso tono="atencion" titulo="Ese aviso ya no está en la bandeja">
              <p>Puede que se haya abierto desde un enlace antiguo. Aquí están todos los avisos actuales.</p>
            </Aviso>
          )}

          {solicitudes.length === 0 && (
            <p className="bn-vacio">Cuando un estudiante pida ayuda o un docente derive a alguien, el aviso aparecerá aquí.</p>
          )}
          {solicitudes.length > 0 && visibles.length === 0 && <p className="bn-vacio">Ningún aviso está en este estado.</p>}

          <ul className="bn-lista" ref={lista}>
            {visibles.map((grupo) => (
              <li key={grupo.estudiante.id}>
                <TarjetaEstudiante grupo={grupo} filtro={filtro} cerradasAlLeer={cerradasAlLeer} destacado={destacado} onCambio={onCambio} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/** Un estudiante y su historial de avisos. */
function TarjetaEstudiante({
  grupo,
  filtro,
  cerradasAlLeer,
  destacado,
  onCambio,
}: {
  grupo: GrupoEstudiante;
  filtro: Filtro;
  cerradasAlLeer: ReadonlySet<string>;
  destacado: string | null;
  onCambio: (cambiada: SolicitudParaPsicologo) => void;
}) {
  const id = useId();
  const { estudiante, solicitudes } = grupo;
  const abiertas = solicitudes.filter(estaAbierta);
  const pronto = abiertas.some((solicitud) => solicitud.pronto);
  const nuevas = solicitudes.filter((solicitud) => solicitud.estado === 'nueva').length;

  // Arriba, los avisos del filtro elegido y los demás que siguen abiertos. Los que ya estaban cerrados quedan
  // plegados debajo, salvo que no haya otra cosa que mostrar.
  const delFiltro = (solicitud: SolicitudParaPsicologo) => filtro !== 'todas' && solicitud.estado === filtro;
  const principales = [
    ...solicitudes.filter(delFiltro),
    ...solicitudes.filter((solicitud) => !delFiltro(solicitud) && !cerradasAlLeer.has(solicitud.id)),
  ];
  const yaCerradas = solicitudes.filter((solicitud) => !delFiltro(solicitud) && cerradasAlLeer.has(solicitud.id));
  const aLaVista = principales.length > 0 ? principales : yaCerradas;
  const plegadas = principales.length > 0 ? yaCerradas : [];

  const elemento = (solicitud: SolicitudParaPsicologo) => (
    <li key={solicitud.id}>
      <AvisoDelHistorial solicitud={solicitud} destacado={solicitud.id === destacado} onCambio={onCambio} />
    </li>
  );

  return (
    <article
      className={`bn-solicitud bn-estudiante${nuevas > 0 ? ' bn-solicitud-nueva' : ''}${pronto ? ' bn-solicitud-pronto' : ''}${abiertas.length === 0 ? ' bn-solicitud-cerrada' : ''}`}
      aria-labelledby={`${id}-nombre`}
    >
      <header className="bn-solicitud-cabecera">
        <div>
          <h2 id={`${id}-nombre`}>{estudiante.nombre}</h2>
          <p className="bn-aula">{estudiante.aula}</p>
        </div>
        {(pronto || nuevas > 0) && (
          <p className="bn-distintivos">
            {pronto && (
              <span className="bn-distintivo bn-distintivo-pronto">
                <Icono nombre="reloj" tamano={16} />
                Pide hablar pronto
              </span>
            )}
            {nuevas > 0 && <span className="solicitud-estado solicitud-estado-nueva">{plural(nuevas, 'aviso nuevo', 'avisos nuevos')}</span>}
          </p>
        )}
      </header>

      <p className="bn-resumen-avisos">
        {resumenDeOrigenes(solicitudes)}.{abiertas.length === 0 && ' Ninguno sigue abierto.'}
      </p>

      <p>
        <a className="bn-enlace-flecha" href={enlacesBienestar.estudiante(estudiante.id)}>
          Ver el seguimiento de {estudiante.nombre}
          <Icono nombre="derecha" tamano={16} />
        </a>
      </p>

      <ol className="bn-avisos" aria-label={`Historial de avisos de ${estudiante.nombre}`}>
        {aLaVista.map(elemento)}
      </ol>

      {plegadas.length > 0 && (
        <details className="bn-detalles bn-cerrados">
          <summary>Historial cerrado ({plegadas.length})</summary>
          <ol className="bn-avisos" aria-label={`Avisos cerrados de ${estudiante.nombre}`}>
            {plegadas.map(elemento)}
          </ol>
        </details>
      )}
    </article>
  );
}

/** Un aviso dentro del historial de su estudiante, con su propio estado y su propia nota. */
function AvisoDelHistorial({
  solicitud,
  destacado,
  onCambio,
}: {
  solicitud: SolicitudParaPsicologo;
  destacado: boolean;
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
      className={`bn-aviso bn-aviso-${solicitud.estado}${solicitud.pronto ? ' bn-aviso-pronto' : ''}${destacado ? ' bn-solicitud-destacada' : ''}`}
      aria-labelledby={`${id}-origen ${id}-recibida`}
      data-destacado={destacado ? 'true' : undefined}
      tabIndex={destacado ? -1 : undefined}
    >
      <header className="bn-aviso-cabecera">
        <h3 id={`${id}-origen`} className="bn-aviso-titulo">
          <Icono nombre={deEstudiante ? 'persona' : 'pizarra'} tamano={18} />
          <span>{textoOrigen(solicitud.origen, solicitud.derivada_por)}</span>
        </h3>
        <p className="bn-distintivos">
          {solicitud.pronto && (
            <span className="bn-etiqueta bn-etiqueta-pronto">
              <Icono nombre="reloj" tamano={14} />
              Pide hablar pronto
            </span>
          )}
          <span className={`solicitud-estado solicitud-estado-${solicitud.estado}`}>{ESTADO_SOLICITUD[solicitud.estado]}</span>
        </p>
      </header>

      <dl className="bn-datos">
        <div>
          <dt>Motivo</dt>
          <dd>{deEstudiante ? `"${TEXTO_MOTIVO[solicitud.motivo]}"` : MOTIVO_PARA_DOCENTE[solicitud.motivo]}</dd>
        </div>
        <div>
          <dt>Recibida</dt>
          <dd id={`${id}-recibida`}>{fechaConHora(solicitud.creada_en)}</dd>
        </div>
        {solicitud.actualizada_en !== solicitud.creada_en && (
          <div>
            <dt>Último cambio</dt>
            <dd>{fechaConHora(solicitud.actualizada_en)}</dd>
          </div>
        )}
      </dl>

      <div className="bn-mensaje">
        <h4>{deEstudiante ? 'Lo que escribió el estudiante' : 'Nota del docente'}</h4>
        {solicitud.mensaje ? <p className="bn-mensaje-texto">{solicitud.mensaje}</p> : <p className="bn-sin-mensaje">No escribió ningún mensaje.</p>}
      </div>

      <div className="bn-gestion">
        <div className="bn-estados" role="group" aria-labelledby={`${id}-estado`}>
          <h4 id={`${id}-estado`}>Marcar este aviso como</h4>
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
