// Ficha de seguimiento de un estudiante, como la ve el psicólogo: actividad, temas, tareas, avisos de ayuda y notas.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { TEXTO_MOTIVO } from '../../../compartido/api-bienestar.ts';
import type { SolicitudParaPsicologo } from '../../../compartido/api-bienestar.ts';
import type { NotaSeguimiento, Seguimiento } from '../../../compartido/api-escuela.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { ESTADO_SOLICITUD, MOTIVO_PARA_DOCENTE, fechaCercana, fechaConHora, fechaLegible, plural } from '../textos.ts';
import * as api from './api.ts';
import { EtiquetaAlerta, Precision } from './Estudiantes.tsx';
import { GraficoActividad } from './GraficoActividad.tsx';
import { enlacesBienestar } from './navegacion.ts';
import {
  EXPLICACION_ALERTA,
  TEXTO_DOMINIO,
  TEXTO_TAREA,
  buscarEnBandeja,
  estaAbierta,
  resumenDeOrigenes,
  textoConfusion,
  textoNota,
  textoOrigen,
  textoPrecision,
} from './textos.ts';

const MAX_NOTA = 4000;

const ORDEN_DOMINIO: Record<Seguimiento['conceptos'][number]['estado'], number> = { con_dificultad: 0, en_progreso: 1, dominado: 2 };

/** "hoy", "ayer", "hace 3 días" o "el 27 de noviembre de 2026". */
function cuando(iso: string): string {
  const texto = fechaCercana(iso);
  return /^\d/.test(texto) ? `el ${texto}` : texto;
}

interface Props {
  id: string;
  /** Avisos de la bandeja, para enlazar cada aviso del historial. null si la bandeja no se pudo leer. */
  solicitudes: SolicitudParaPsicologo[] | null;
}

export function Ficha({ id, solicitudes }: Props) {
  const [seguimiento, setSeguimiento] = useState<Seguimiento | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      setSeguimiento(await api.obtenerSeguimiento(id));
    } catch (fallo) {
      if (!api.esFaltaDeSesion(fallo)) setError(api.mensajeDeError(fallo));
    } finally {
      setCargando(false);
    }
  }, [id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const cambiarNotas = useCallback((cambio: (notas: NotaSeguimiento[]) => NotaSeguimiento[]) => {
    setSeguimiento((previo) => (previo ? { ...previo, notas: cambio(previo.notas) } : previo));
  }, []);

  // Puede haber más de uno a la vez: el que pidió el estudiante y el que derivó su docente.
  const avisosAbiertos = seguimiento ? (solicitudes ?? []).filter((solicitud) => solicitud.estudiante.id === seguimiento.estudiante.id && estaAbierta(solicitud)) : [];
  const avisoAbierto = avisosAbiertos[0] ?? null;

  return (
    <>
      <p>
        <a className="bn-enlace-flecha bn-enlace-atras" href={enlacesBienestar.estudiantes()}>
          <Icono nombre="volver" tamano={16} />
          Todos los estudiantes
        </a>
      </p>

      {/* Un solo título para toda la vida de la ficha: conserva el foco cuando llegan los datos. */}
      <div className="bn-titulo">
        <div>
          <h1 tabIndex={-1}>{seguimiento ? seguimiento.estudiante.nombre : 'Seguimiento del estudiante'}</h1>
          {seguimiento && <p className="bn-quien">{seguimiento.estudiante.aula.nombre}</p>}
        </div>
        {seguimiento && (
          <button type="button" className="bn-boton" disabled={cargando} onClick={() => void cargar()}>
            {cargando ? 'Actualizando…' : 'Actualizar'}
          </button>
        )}
      </div>

      {error && (
        <Aviso titulo="No se pudo cargar el seguimiento">
          <p>{error}</p>
          <button type="button" className="bn-boton" onClick={() => void cargar()}>
            Volver a intentar
          </button>
        </Aviso>
      )}

      {!seguimiento && cargando && (
        <p className="cargando" role="status">
          Cargando el seguimiento…
        </p>
      )}

      {seguimiento && (
        <>
          {(seguimiento.resumen.alerta !== 'ninguna' || avisoAbierto) && (
            <ul className="bn-llamadas">
              {avisoAbierto && (
                <li className="bn-llamada bn-llamada-aviso">
                  <Icono nombre="mensaje" tamano={18} />
                  {avisosAbiertos.length > 1 ? (
                    <span>
                      <strong>Tiene más de un aviso abierto</strong> ({resumenDeOrigenes(avisosAbiertos)}).{' '}
                      <a href={enlacesBienestar.aviso(avisoAbierto.id)}>Verlos en la bandeja</a>
                    </span>
                  ) : (
                    <span>
                      <strong>Tiene un aviso abierto</strong> ({ESTADO_SOLICITUD[avisoAbierto.estado].toLowerCase()}), recibido {cuando(avisoAbierto.creada_en)}.{' '}
                      <a href={enlacesBienestar.aviso(avisoAbierto.id)}>Verlo en la bandeja</a>
                    </span>
                  )}
                </li>
              )}
              {seguimiento.resumen.alerta !== 'ninguna' && (
                <li className={`bn-llamada bn-llamada-${seguimiento.resumen.alerta}`}>
                  <EtiquetaAlerta alerta={seguimiento.resumen.alerta} />
                  <span>{EXPLICACION_ALERTA[seguimiento.resumen.alerta]}</span>
                </li>
              )}
            </ul>
          )}

          <Resumen seguimiento={seguimiento} />

          <div className="bn-ficha">
            <div className="bn-ficha-columna">
              <Seccion titulo="Actividad de los últimos 14 días" nota="Partidas jugadas cada día">
                <GraficoActividad actividad={seguimiento.actividad} />
              </Seccion>
              <Temas conceptos={seguimiento.conceptos} />
              <Confusiones confusiones={seguimiento.confusiones} />
              <Juegos juegos={seguimiento.juegos} />
              <Tareas tareas={seguimiento.tareas} />
            </div>
            <div className="bn-ficha-columna">
              <HistorialDeAvisos seguimiento={seguimiento} solicitudes={solicitudes} />
              <Notas estudianteId={seguimiento.estudiante.id} notas={seguimiento.notas} onCambio={cambiarNotas} />
            </div>
          </div>
        </>
      )}
    </>
  );
}

function Seccion({ titulo, nota, children }: { titulo: string; nota?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="bn-seccion" aria-labelledby={id}>
      <header className="bn-seccion-cabecera">
        <h2 id={id}>{titulo}</h2>
        {nota && <p className="bn-seccion-nota">{nota}</p>}
      </header>
      {children}
    </section>
  );
}

function Resumen({ seguimiento }: { seguimiento: Seguimiento }) {
  const { resumen, nivel } = seguimiento;
  return (
    <section aria-label="Resumen">
      <dl className="bn-cifras">
        <div>
          <dt>Nivel</dt>
          <dd>{nivel.numero}</dd>
          <dd className="bn-cifra-nota">
            {nivel.xp_en_nivel} de {nivel.xp_para_subir} puntos para subir
          </dd>
        </div>
        <div>
          <dt>Partidas</dt>
          <dd>{resumen.partidas}</dd>
        </div>
        <div>
          <dt>Precisión media</dt>
          <dd>{resumen.precision_media === null ? '—' : textoPrecision(resumen.precision_media)}</dd>
          {resumen.precision_media === null && <dd className="bn-cifra-nota">Todavía no ha jugado</dd>}
        </div>
        <div>
          <dt>Temas con dificultad</dt>
          <dd>{resumen.conceptos_con_dificultad}</dd>
        </div>
        <div>
          <dt>Tareas pendientes</dt>
          <dd>{resumen.tareas_pendientes}</dd>
        </div>
        <div>
          <dt>Última actividad</dt>
          <dd className="bn-cifra-texto">{resumen.ultima_actividad ? fechaCercana(resumen.ultima_actividad) : 'Nunca'}</dd>
        </div>
      </dl>
    </section>
  );
}

function Temas({ conceptos }: { conceptos: Seguimiento['conceptos'] }) {
  const ordenados = [...conceptos].sort((a, b) => ORDEN_DOMINIO[a.estado] - ORDEN_DOMINIO[b.estado] || a.dominio - b.dominio);
  return (
    <Seccion titulo="Temas y su dominio" nota={conceptos.length > 0 ? plural(conceptos.length, 'tema trabajado', 'temas trabajados') : undefined}>
      {conceptos.length === 0 ? (
        <p className="bn-sin-datos">Todavía no ha trabajado ningún tema.</p>
      ) : (
        <ul className="bn-temas">
          {ordenados.map((concepto) => {
            const pct = Math.max(0, Math.min(100, Math.round(concepto.dominio * 100)));
            return (
              <li key={concepto.concepto_id} className="bn-tema">
                <span className="bn-tema-nombre">{concepto.nombre}</span>
                <span className={`bn-etiqueta bn-etiqueta-${concepto.estado}`}>{TEXTO_DOMINIO[concepto.estado]}</span>
                <span className="bn-tema-medida">
                  <span className={`bn-medidor bn-medidor-${concepto.estado}`} aria-hidden="true">
                    <span style={{ width: `${pct}%` }} />
                  </span>
                  <span className="bn-tema-pct">
                    {pct} %<span className="oculto"> de dominio</span>
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Seccion>
  );
}

function Confusiones({ confusiones }: { confusiones: Seguimiento['confusiones'] }) {
  const ordenadas = [...confusiones].sort((a, b) => b.veces - a.veces);
  return (
    <Seccion titulo="Confusiones frecuentes" nota="Errores típicos en los que más cae">
      {confusiones.length === 0 ? (
        <p className="bn-sin-datos">No se ha registrado ninguna confusión repetida.</p>
      ) : (
        <ul className="bn-renglones">
          {ordenadas.map((confusion) => (
            <li key={confusion.confusion}>
              <span>{textoConfusion(confusion.confusion)}</span>
              <span className="bn-renglon-dato">{plural(confusion.veces, 'vez', 'veces')}</span>
            </li>
          ))}
        </ul>
      )}
    </Seccion>
  );
}

function Juegos({ juegos }: { juegos: Seguimiento['juegos'] }) {
  return (
    <Seccion titulo="Juegos">
      {juegos.length === 0 ? (
        <p className="bn-sin-datos">Todavía no ha jugado ningún juego.</p>
      ) : (
        <div className="bn-tabla-marco">
          <table className="bn-tabla">
            <thead>
              <tr>
                <th scope="col">Juego</th>
                <th scope="col" className="bn-num">
                  Partidas
                </th>
                <th scope="col">Mejor precisión</th>
              </tr>
            </thead>
            <tbody>
              {juegos.map((juego, indice) => (
                <tr key={`${juego.titulo}-${indice}`}>
                  <th scope="row" className="bn-celda-nombre">
                    {juego.titulo}
                  </th>
                  <td data-etiqueta="Partidas" className="bn-num">
                    {juego.partidas}
                  </td>
                  <td data-etiqueta="Mejor precisión">
                    <Precision valor={juego.mejor_precision} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Seccion>
  );
}

function Tareas({ tareas }: { tareas: Seguimiento['tareas'] }) {
  return (
    <Seccion titulo="Tareas">
      {tareas.length === 0 ? (
        <p className="bn-sin-datos">No tiene tareas asignadas.</p>
      ) : (
        <div className="bn-tabla-marco">
          <table className="bn-tabla">
            <thead>
              <tr>
                <th scope="col">Tarea</th>
                <th scope="col">Estado</th>
                <th scope="col" className="bn-num">
                  Nota
                </th>
                <th scope="col">Fecha de entrega</th>
              </tr>
            </thead>
            <tbody>
              {tareas.map((tarea, indice) => (
                <tr key={`${tarea.titulo}-${indice}`}>
                  <th scope="row" className="bn-celda-nombre">
                    {tarea.titulo}
                  </th>
                  <td data-etiqueta="Estado">
                    <span className={`bn-etiqueta bn-etiqueta-tarea-${tarea.estado}`}>{TEXTO_TAREA[tarea.estado]}</span>
                  </td>
                  <td data-etiqueta="Nota" className="bn-num">
                    {tarea.nota === null ? <span className="bn-apagado">Sin nota</span> : `${textoNota(tarea.nota)} / 10`}
                  </td>
                  <td data-etiqueta="Fecha de entrega">{tarea.entrega_hasta ? fechaConHora(tarea.entrega_hasta) : <span className="bn-apagado">Sin fecha límite</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Seccion>
  );
}

function HistorialDeAvisos({ seguimiento, solicitudes }: { seguimiento: Seguimiento; solicitudes: SolicitudParaPsicologo[] | null }) {
  const avisos = [...seguimiento.ayuda].sort((a, b) => new Date(b.creada_en).getTime() - new Date(a.creada_en).getTime());
  return (
    <Seccion titulo="Avisos de ayuda" nota={avisos.length > 0 ? resumenDeOrigenes(avisos) : undefined}>
      {avisos.length === 0 ? (
        <p className="bn-sin-datos">Nunca ha pedido ayuda ni ha sido derivado por un docente.</p>
      ) : (
        <ul className="bn-historial">
          {avisos.map((aviso, indice) => {
            const enBandeja = solicitudes ? buscarEnBandeja(aviso, seguimiento.estudiante.id, solicitudes) : null;
            const deEstudiante = aviso.origen === 'estudiante';
            return (
              <li key={`${aviso.creada_en}-${indice}`} className="bn-historial-aviso">
                <p className="bn-historial-cabecera">
                  <span className="bn-historial-fecha">{fechaConHora(aviso.creada_en)}</span>
                  <span className={`solicitud-estado solicitud-estado-${aviso.estado}`}>{ESTADO_SOLICITUD[aviso.estado]}</span>
                </p>
                <p className="bn-historial-motivo">{deEstudiante ? `"${TEXTO_MOTIVO[aviso.motivo]}"` : MOTIVO_PARA_DOCENTE[aviso.motivo]}</p>
                <p className="bn-historial-origen">
                  <Icono nombre={deEstudiante ? 'persona' : 'pizarra'} tamano={16} />
                  <span>{textoOrigen(aviso.origen, enBandeja?.derivada_por)}</span>
                </p>
                {enBandeja && (
                  <p>
                    <a className="bn-enlace-flecha" href={enlacesBienestar.aviso(enBandeja.id)}>
                      Ver en la bandeja<span className="oculto"> el aviso del {fechaLegible(aviso.creada_en)}</span>
                      <Icono nombre="derecha" tamano={16} />
                    </a>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {avisos.length > 0 && solicitudes === null && <p className="bn-nota-al-margen">No se pudo leer la bandeja: faltan los enlaces a cada aviso.</p>}
    </Seccion>
  );
}

function porFecha(a: NotaSeguimiento, b: NotaSeguimiento): number {
  return new Date(b.creada_en).getTime() - new Date(a.creada_en).getTime();
}

function Notas({
  estudianteId,
  notas,
  onCambio,
}: {
  estudianteId: string;
  notas: NotaSeguimiento[];
  onCambio: (cambio: (notas: NotaSeguimiento[]) => NotaSeguimiento[]) => void;
}) {
  const id = useId();
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  const campo = useRef<HTMLTextAreaElement>(null);

  const delDocente = notas.filter((nota) => nota.autor.rol === 'docente').sort(porFecha);
  const propias = notas.filter((nota) => nota.autor.rol === 'psicologo').sort(porFecha);

  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    const limpio = texto.trim();
    if (!limpio || guardando) return;
    setGuardando(true);
    setError(null);
    setHecho(null);
    try {
      const creada = await api.crearNota(estudianteId, limpio);
      onCambio((previas) => [creada, ...previas]);
      setTexto('');
      setHecho('Nota guardada.');
    } catch (fallo) {
      if (!api.esFaltaDeSesion(fallo)) setError(api.mensajeDeError(fallo));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      <Seccion titulo="Tus notas privadas">
        <p className="bn-privado">
          <Icono nombre="candado" tamano={18} />
          <span>
            <strong>Solo las ves tú.</strong> No las ve el estudiante, ni su docente, ni nadie más.
          </span>
        </p>

        <form className="bn-nota bn-nota-nueva" onSubmit={(evento) => void guardar(evento)}>
          <label htmlFor={`${id}-nota`}>Escribir una nota</label>
          <textarea
            ref={campo}
            id={`${id}-nota`}
            rows={4}
            maxLength={MAX_NOTA}
            value={texto}
            onChange={(evento) => {
              setTexto(evento.target.value);
              setHecho(null);
            }}
          />
          <div className="bn-nota-pie">
            <p className="bn-hecho" role="status">
              {hecho && (
                <>
                  <Icono nombre="hecho" tamano={18} />
                  {hecho}
                </>
              )}
            </p>
            <button type="submit" className="bn-boton bn-boton-principal" disabled={!texto.trim() || guardando}>
              {guardando ? 'Guardando…' : 'Guardar nota'}
            </button>
          </div>
          {error && (
            <Aviso titulo="No se pudo guardar la nota">
              <p>{error}</p>
            </Aviso>
          )}
        </form>

        {propias.length === 0 ? (
          <p className="bn-sin-datos">Todavía no has escrito ninguna nota sobre este estudiante.</p>
        ) : (
          <ul className="bn-notas">
            {propias.map((nota) => (
              <li key={nota.id}>
                <NotaVista
                  nota={nota}
                  onBorrada={() => {
                    onCambio((previas) => previas.filter((otra) => otra.id !== nota.id));
                    setHecho('Nota borrada.');
                    campo.current?.focus();
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </Seccion>

      <Seccion titulo="Notas del docente" nota="Las que su docente decidió compartir contigo">
        {delDocente.length === 0 ? (
          <p className="bn-sin-datos">Ningún docente ha compartido notas sobre este estudiante.</p>
        ) : (
          <ul className="bn-notas">
            {delDocente.map((nota) => (
              <li key={nota.id}>
                <NotaVista nota={nota} />
              </li>
            ))}
          </ul>
        )}
      </Seccion>
    </>
  );
}

function NotaVista({ nota, onBorrada }: { nota: NotaSeguimiento; onBorrada?: () => void }) {
  const [confirmando, setConfirmando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const botonBorrar = useRef<HTMLButtonElement>(null);
  const botonCancelar = useRef<HTMLButtonElement>(null);
  const puedeBorrar = nota.propia && onBorrada !== undefined;
  const esDocente = nota.autor.rol === 'docente';

  useEffect(() => {
    if (confirmando) botonCancelar.current?.focus();
  }, [confirmando]);

  async function borrar() {
    if (borrando) return;
    setBorrando(true);
    setError(null);
    try {
      await api.borrarNota(nota.id);
      onBorrada?.();
    } catch (fallo) {
      if (!api.esFaltaDeSesion(fallo)) setError(api.mensajeDeError(fallo));
      setBorrando(false);
    }
  }

  return (
    <article className={`bn-nota-vista${esDocente ? ' bn-nota-vista-docente' : ''}`}>
      <p className="bn-nota-meta">
        <span className="bn-nota-autor">{esDocente ? `${nota.autor.nombre}, docente` : nota.propia ? 'Tú' : nota.autor.nombre}</span>
        <span>{fechaConHora(nota.creada_en)}</span>
      </p>
      <p className="bn-nota-texto">{nota.texto}</p>
      {puedeBorrar && !confirmando && (
        <p>
          <button ref={botonBorrar} type="button" className="bn-boton-texto bn-boton-texto-peligro" onClick={() => setConfirmando(true)}>
            <Icono nombre="papelera" tamano={16} />
            Borrar<span className="oculto"> la nota del {fechaConHora(nota.creada_en)}</span>
          </button>
        </p>
      )}
      {puedeBorrar && confirmando && (
        <div className="bn-confirmar" role="group" aria-label="Confirmar el borrado">
          <p>¿Borrar esta nota? No se puede deshacer.</p>
          <div className="bn-confirmar-botones">
            <button type="button" className="bn-boton bn-boton-peligro" disabled={borrando} onClick={() => void borrar()}>
              {borrando ? 'Borrando…' : 'Sí, borrar'}
            </button>
            <button
              ref={botonCancelar}
              type="button"
              className="bn-boton"
              disabled={borrando}
              onClick={() => {
                setConfirmando(false);
                setError(null);
                window.setTimeout(() => botonBorrar.current?.focus(), 0);
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
      {error && (
        <Aviso titulo="No se pudo borrar la nota">
          <p>{error}</p>
        </Aviso>
      )}
    </article>
  );
}
