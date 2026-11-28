// Ficha de seguimiento de un estudiante: resumen, actividad de 14 días, temas, confusiones, juegos, tareas,
// derivaciones al psicólogo y notas del docente. Nada de esto se guarda en el navegador.
import { useCallback, useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import type { Derivacion } from '../../../compartido/api-bienestar.ts';
import type { NotaSeguimiento, Seguimiento } from '../../../compartido/api-escuela.ts';
import * as api from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { BotonConfirmar } from '../componentes/BotonConfirmar.tsx';
import { BotonDerivar, DialogoDerivar, derivacionAbierta, useDerivaciones } from '../componentes/Derivar.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import type { NombreIcono } from '../componentes/Iconos.tsx';
import { Iniciales } from '../componentes/Persona.tsx';
import { enlaces, useTitulo } from '../rutas.ts';
import {
  ESTADO_DERIVACION,
  ESTADO_TAREA_ESTUDIANTE,
  MOTIVO_PARA_DOCENTE,
  clavePalabras,
  fechaCercana,
  fechaConHora,
  notaLegible,
  plural,
  porcentaje,
  textoPlazo,
} from '../textos.ts';
import { DistintivoAlerta } from './Estudiantes.tsx';

const MAX_NOTA = 2000;

export function PantallaSeguimiento({ id }: { id: string }) {
  const [seguimiento, setSeguimiento] = useState<Seguimiento | null>(null);
  const [error, setError] = useState<string | null>(null);
  const derivaciones = useDerivaciones();
  const [derivando, setDerivando] = useState(false);
  const [recienDerivado, setRecienDerivado] = useState<Derivacion | null>(null);
  useTitulo(seguimiento ? seguimiento.estudiante.nombre : 'Seguimiento');

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setSeguimiento(await api.obtenerSeguimiento(id));
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    }
  }, [id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  if (!seguimiento) {
    return (
      <div className="escuela">
        <a className="volver" href={enlaces.estudiantes()}>
          <Icono nombre="volver" />
          Estudiantes
        </a>
        <h1 className="oculto">Seguimiento</h1>
        {error ? (
          <Aviso titulo="No se pudo cargar el seguimiento">
            <p>{error}</p>
            <button type="button" className="boton" onClick={() => void cargar()}>
              Volver a intentar
            </button>
          </Aviso>
        ) : (
          <p className="cargando" role="status">
            Cargando el seguimiento…
          </p>
        )}
      </div>
    );
  }

  const { estudiante, nivel, resumen } = seguimiento;
  const precision = resumen.precision_media === null ? null : porcentaje(resumen.precision_media);
  const avance = nivel.xp_para_subir > 0 ? Math.max(0, Math.min(1, nivel.xp_en_nivel / nivel.xp_para_subir)) : 0;

  const cifras: { icono: NombreIcono; valor: string; rotulo: string; tono: string }[] = [
    { icono: 'mando', valor: String(resumen.partidas), rotulo: resumen.partidas === 1 ? 'Partida' : 'Partidas', tono: 'azul' },
    { icono: 'grafico', valor: precision === null ? '—' : `${precision} %`, rotulo: 'Precisión media', tono: 'verde' },
    {
      icono: 'corazon',
      valor: String(resumen.conceptos_con_dificultad),
      rotulo: resumen.conceptos_con_dificultad === 1 ? 'Tema con dificultad' : 'Temas con dificultad',
      tono: resumen.conceptos_con_dificultad > 0 ? 'rosa' : 'violeta',
    },
    {
      icono: 'tarea',
      valor: String(resumen.tareas_pendientes),
      rotulo: resumen.tareas_pendientes === 1 ? 'Tarea pendiente' : 'Tareas pendientes',
      tono: resumen.tareas_pendientes > 0 ? 'oro' : 'violeta',
    },
  ];

  return (
    <div className="escuela">
      <a className="volver" href={enlaces.estudiantes({ curso: estudiante.aula.id })}>
        <Icono nombre="volver" />
        Estudiantes
      </a>

      <header className="ficha-portada">
        <div className="ficha-portada-fondo" aria-hidden="true" />
        <span className="ficha-cara">
          <Iniciales nombre={estudiante.nombre} tamano={76} />
        </span>
        <div className="ficha-identidad">
          <h1>{estudiante.nombre}</h1>
          <p className="ficha-aula">
            {estudiante.aula.nombre}
            {' · '}
            {resumen.ultima_actividad ? `última actividad ${fechaCercana(resumen.ultima_actividad)}` : 'todavía sin actividad'}
          </p>
          <DistintivoAlerta alerta={resumen.alerta} />
        </div>
        <div className="ficha-nivel">
          <p className="ficha-nivel-numero">
            <Icono nombre="estrella" tamano={18} />
            Nivel {nivel.numero}
          </p>
          <div className="ek-barra" style={{ ['--ek-avance' as string]: avance }} aria-hidden="true">
            <span />
          </div>
          <p className="ficha-nivel-xp">
            {nivel.xp_en_nivel} de {nivel.xp_para_subir} puntos de experiencia para subir
          </p>
        </div>
      </header>

      <ul className="ficha-cifras">
        {cifras.map((cifra) => (
          <li key={cifra.rotulo} className={`ficha-cifra ficha-cifra-${cifra.tono}`}>
            <span className="ficha-cifra-icono" aria-hidden="true">
              <Icono nombre={cifra.icono} tamano={22} />
            </span>
            <span className="ficha-cifra-valor">{cifra.valor}</span>
            <span className="ficha-cifra-rotulo">{cifra.rotulo}</span>
          </li>
        ))}
      </ul>

      <div className="ficha-rejilla">
        <section className="tarjeta-seccion ficha-ancha" aria-labelledby="ficha-actividad">
          <h2 id="ficha-actividad" className="seccion-titulo">
            <Icono nombre="grafico" />
            Actividad de los últimos 14 días
          </h2>
          <GraficoActividad actividad={seguimiento.actividad} />
        </section>

        <section className="tarjeta-seccion" aria-labelledby="ficha-temas">
          <h2 id="ficha-temas" className="seccion-titulo">
            <Icono nombre="libro" />
            Temas y su dominio
          </h2>
          {seguimiento.conceptos.length === 0 ? (
            <p className="ayuda">Todavía no ha trabajado ningún tema.</p>
          ) : (
            <ul className="temas">
              {[...seguimiento.conceptos]
                .sort((a, b) => a.dominio - b.dominio)
                .map((concepto) => {
                  const dominio = porcentaje(concepto.dominio);
                  return (
                    <li key={concepto.concepto_id} className={`tema tema-${concepto.estado}`}>
                      <span className="tema-nombre">{concepto.nombre}</span>
                      <span className="tema-estado">
                        {concepto.estado === 'dominado' ? 'Dominado' : concepto.estado === 'con_dificultad' ? 'Con dificultad' : 'En progreso'}
                      </span>
                      <span className="tema-barra" aria-hidden="true">
                        <span style={{ width: `${dominio}%` }} />
                      </span>
                      <span className="tema-valor">{dominio} %</span>
                    </li>
                  );
                })}
            </ul>
          )}
        </section>

        <section className="tarjeta-seccion" aria-labelledby="ficha-confusiones">
          <h2 id="ficha-confusiones" className="seccion-titulo">
            <Icono nombre="alerta" />
            Confusiones frecuentes
          </h2>
          {seguimiento.confusiones.length === 0 ? (
            <p className="ayuda">No se ha registrado ninguna confusión conocida.</p>
          ) : (
            <ul className="lista-datos">
              {seguimiento.confusiones.map((confusion) => (
                <li key={confusion.confusion}>
                  <span className="lista-datos-titulo">{clavePalabras(confusion.confusion)}</span>
                  <span className="chip chip-rosa">{plural(confusion.veces, 'vez', 'veces')}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="tarjeta-seccion" aria-labelledby="ficha-juegos">
          <h2 id="ficha-juegos" className="seccion-titulo">
            <Icono nombre="mando" />
            Juegos
          </h2>
          {seguimiento.juegos.length === 0 ? (
            <p className="ayuda">Todavía no ha jugado ningún juego.</p>
          ) : (
            <ul className="lista-datos">
              {seguimiento.juegos.map((juego, indice) => (
                <li key={indice}>
                  <span className="lista-datos-titulo">{juego.titulo}</span>
                  <span className="lista-datos-detalle">
                    {plural(juego.partidas, 'partida', 'partidas')}
                    {juego.mejor_precision !== null && ` · mejor precisión: ${porcentaje(juego.mejor_precision)} %`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="tarjeta-seccion" aria-labelledby="ficha-tareas">
          <h2 id="ficha-tareas" className="seccion-titulo">
            <Icono nombre="tarea" />
            Tareas
          </h2>
          {seguimiento.tareas.length === 0 ? (
            <p className="ayuda">Su curso todavía no tiene tareas.</p>
          ) : (
            <ul className="lista-datos">
              {seguimiento.tareas.map((tarea, indice) => (
                <li key={indice}>
                  <span className="lista-datos-titulo">{tarea.titulo}</span>
                  <span className={`chip chip-fuerte tarea-estado-${tarea.estado}`}>{ESTADO_TAREA_ESTUDIANTE[tarea.estado]}</span>
                  <span className="lista-datos-detalle">
                    {textoPlazo(tarea.entrega_hasta)}
                    {tarea.nota !== null && ` · nota: ${notaLegible(tarea.nota)} / 10`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="tarjeta-seccion ficha-apoyo" aria-labelledby="ficha-apoyo">
          <h2 id="ficha-apoyo" className="seccion-titulo">
            <Icono nombre="apoyo" />
            Psicólogo del colegio
          </h2>
          <div role="status">
            {recienDerivado && (
              <Aviso tono="hecho" titulo={`Derivaste a ${estudiante.nombre} al psicólogo del colegio`}>
                <p>Ya está en su bandeja. Aquí verás cómo avanza.</p>
              </Aviso>
            )}
          </div>
          {seguimiento.ayuda.length === 0 ? (
            <p className="ayuda">No lo has derivado. Si algo te preocupa, avisa al psicólogo o la psicóloga para que converse con {estudiante.nombre} en persona.</p>
          ) : (
            <ul className="lista-datos">
              {seguimiento.ayuda.map((aviso, indice) => (
                <li key={aviso.id ?? indice}>
                  <span className="lista-datos-titulo">{MOTIVO_PARA_DOCENTE[aviso.motivo]}</span>
                  <span className={`solicitud-estado solicitud-estado-${aviso.estado}`}>{ESTADO_DERIVACION[aviso.estado]}</span>
                  <span className="lista-datos-detalle">
                    {aviso.origen === 'docente' ? 'Derivado' : 'Pedido por el estudiante'} {fechaCercana(aviso.creada_en)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {derivaciones.error && <p className="ayuda">No se pudo consultar si ya tiene una derivación abierta: {derivaciones.error}</p>}
          <BotonDerivar estudiante={estudiante} abierta={derivacionAbierta(derivaciones.lista, estudiante.id)} onPedir={() => setDerivando(true)} />
          <p className="ayuda">Solo ves el estado. Lo que el psicólogo anota o conversa es privado.</p>
        </section>

        <Notas
          estudianteId={estudiante.id}
          nombre={estudiante.nombre}
          notas={seguimiento.notas}
          onCambio={(notas) => setSeguimiento((previo) => (previo ? { ...previo, notas } : previo))}
        />
      </div>

      {derivando && (
        <DialogoDerivar
          estudiante={estudiante}
          onCerrar={() => setDerivando(false)}
          onDerivado={(derivacion) => {
            derivaciones.anadir(derivacion);
            setRecienDerivado(derivacion);
            setDerivando(false);
            void cargar();
          }}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------------ gráfico de actividad

const DIAS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

function GraficoActividad({ actividad }: { actividad: Seguimiento['actividad'] }) {
  const total = actividad.reduce((suma, dia) => suma + dia.partidas, 0);
  if (actividad.length === 0 || total === 0) {
    return <p className="ayuda">No ha jugado en los últimos 14 días.</p>;
  }
  const paso = 24;
  const ancho = Math.max(1, actividad.length) * paso;
  const alto = 150;
  const base = 108;
  const techo = 20;
  const maximo = Math.max(1, ...actividad.map((dia) => dia.partidas));
  const diasActivos = actividad.filter((dia) => dia.partidas > 0).length;
  // "2026-11-28" se lee como fecha local, no UTC, para que el día de la semana sea el del colegio.
  const fechaDe = (dia: string) => new Date(`${dia.slice(0, 10)}T12:00:00`);

  return (
    <figure className="grafico">
      <svg
        viewBox={`0 0 ${ancho} ${alto}`}
        role="img"
        aria-label={`Jugó ${plural(total, 'partida', 'partidas')} en ${plural(diasActivos, 'día', 'días')} de los últimos 14. El detalle por día está en la tabla siguiente.`}
      >
        <line className="grafico-base" x1="0" y1={base + 0.5} x2={ancho} y2={base + 0.5} />
        {actividad.map((dia, indice) => {
          const centro = indice * paso + paso / 2;
          const altura = dia.partidas === 0 ? 0 : Math.max(6, ((base - techo) * dia.partidas) / maximo);
          const acierto = dia.intentos > 0 ? dia.aciertos / dia.intentos : null;
          const tono = acierto === null ? 'neutro' : acierto >= 0.7 ? 'alto' : acierto >= 0.4 ? 'medio' : 'bajo';
          const fecha = fechaDe(dia.dia);
          const valida = !Number.isNaN(fecha.getTime());
          return (
            <g key={dia.dia}>
              {dia.partidas === 0 ? (
                <circle className="grafico-vacio" cx={centro} cy={base - 4} r="2" />
              ) : (
                <>
                  <rect className={`grafico-barra grafico-${tono}`} x={centro - 7} y={base - altura} width="14" height={altura} rx="4" />
                  <text className="grafico-valor" x={centro} y={base - altura - 5} textAnchor="middle">
                    {dia.partidas}
                  </text>
                </>
              )}
              <text className="grafico-dia" x={centro} y={base + 16} textAnchor="middle">
                {valida ? DIAS[fecha.getDay()] : ''}
              </text>
              <text className="grafico-numero" x={centro} y={base + 31} textAnchor="middle">
                {valida ? fecha.getDate() : ''}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="grafico-leyenda">
        <span>Partidas por día. Color según los aciertos:</span>
        <span className="grafico-clave grafico-clave-alto">70 % o más</span>
        <span className="grafico-clave grafico-clave-medio">de 40 a 69 %</span>
        <span className="grafico-clave grafico-clave-bajo">menos de 40 %</span>
      </figcaption>
      <table className="oculto">
        <caption>Actividad por día</caption>
        <thead>
          <tr>
            <th scope="col">Día</th>
            <th scope="col">Partidas</th>
            <th scope="col">Aciertos</th>
            <th scope="col">Intentos</th>
          </tr>
        </thead>
        <tbody>
          {actividad.map((dia) => (
            <tr key={dia.dia}>
              <th scope="row">{fechaDe(dia.dia).toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long' })}</th>
              <td>{dia.partidas}</td>
              <td>{dia.aciertos}</td>
              <td>{dia.intentos}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

// ------------------------------------------------------------------ notas de seguimiento

interface PropsNotas {
  estudianteId: string;
  nombre: string;
  notas: NotaSeguimiento[];
  onCambio: (notas: NotaSeguimiento[]) => void;
}

function Notas({ estudianteId, nombre, notas, onCambio }: PropsNotas) {
  const id = useId();
  const [texto, setTexto] = useState('');
  const [compartir, setCompartir] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [borrando, setBorrando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [falta, setFalta] = useState(false);

  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    if (guardando) return;
    if (!texto.trim()) {
      setFalta(true);
      document.getElementById(`${id}-texto`)?.focus();
      return;
    }
    setFalta(false);
    setGuardando(true);
    setError(null);
    try {
      const nota = await api.crearNota(estudianteId, texto.trim(), compartir);
      onCambio([nota, ...notas]);
      setTexto('');
      setCompartir(false);
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    } finally {
      setGuardando(false);
    }
  }

  async function borrar(nota: NotaSeguimiento) {
    setBorrando(nota.id);
    setError(null);
    try {
      await api.borrarNota(nota.id);
      onCambio(notas.filter((otra) => otra.id !== nota.id));
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    } finally {
      setBorrando(null);
    }
  }

  return (
    <section className="tarjeta-seccion ficha-ancha ficha-notas" aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`} className="seccion-titulo">
        <Icono nombre="nota" />
        Notas de seguimiento
      </h2>
      <div className="notas-columnas">
        <form className="formulario nota-nueva" onSubmit={(evento) => void guardar(evento)} noValidate>
          <div className="campo">
            <label htmlFor={`${id}-texto`}>Nueva nota sobre {nombre}</label>
            <textarea
              spellCheck
              lang="es"
              id={`${id}-texto`}
              rows={4}
              maxLength={MAX_NOTA}
              value={texto}
              aria-describedby={falta ? `${id}-falta` : undefined}
              onChange={(evento) => setTexto(evento.target.value)}
            />
            {falta && (
              <p id={`${id}-falta`} className="campo-error" role="alert">
                Escribe la nota antes de guardarla.
              </p>
            )}
          </div>
          <label className="casilla nota-compartir">
            <input type="checkbox" checked={compartir} onChange={(evento) => setCompartir(evento.target.checked)} />
            <span>
              <span className="casilla-titulo">Compartir con el psicólogo</span>
              <span className="casilla-detalle">
                Si no la marcas, <strong>solo tú ves esta nota</strong>. Si la marcas, también la lee el psicólogo o la psicóloga del colegio.
                {' '}
                {nombre} nunca ve las notas.
              </span>
            </span>
          </label>
          {error && (
            <Aviso titulo="No se pudo completar la acción">
              <p>{error}</p>
            </Aviso>
          )}
          <div className="acciones">
            <button type="submit" className="boton boton-principal" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar nota'}
            </button>
          </div>
        </form>

        {notas.length === 0 ? (
          <p className="panel-vacio">Todavía no hay notas. Sirven para recordar acuerdos, avances o cosas que quieres observar.</p>
        ) : (
          <ul className="notas">
            {notas.map((nota) => (
              <li key={nota.id} className={`nota${nota.compartida_con_psicologo ? ' nota-compartida' : ''}`}>
                <p className="nota-cabecera">
                  <span className="nota-autor">{nota.propia ? 'Tú' : nota.autor.nombre}</span>
                  <span className="nota-fecha">{fechaConHora(nota.creada_en)}</span>
                </p>
                <p className="texto-libre">{nota.texto}</p>
                <p className="nota-pie">
                  <span className={`chip ${nota.compartida_con_psicologo ? 'chip-rosa' : 'chip-claro'}`}>
                    <Icono nombre={nota.compartida_con_psicologo ? 'apoyo' : 'candado'} tamano={14} />
                    {nota.compartida_con_psicologo ? 'Compartida con el psicólogo' : 'Solo la ves tú'}
                  </span>
                  {nota.propia && (
                    <BotonConfirmar
                      texto="Borrar"
                      pregunta="¿Borrar esta nota?"
                      textoConfirmar="Borrar"
                      icono="papelera"
                      clase="boton boton-discreto-peligro"
                      disabled={borrando === nota.id}
                      onConfirmar={() => void borrar(nota)}
                    />
                  )}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
