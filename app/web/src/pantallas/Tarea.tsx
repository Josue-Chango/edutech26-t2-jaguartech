// Una tarea: sus instrucciones, las entregas (para revisar o devolver) y quiénes faltan.
import { useCallback, useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { NOMBRE_MATERIA } from '../../../compartido/api.ts';
import type { ArchivoEntrega, Entrega, TareaDetalle } from '../../../compartido/api-escuela.ts';
import * as api from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { BotonConfirmar } from '../componentes/BotonConfirmar.tsx';
import { Dialogo } from '../componentes/Dialogo.tsx';
import { DialogoTarea } from '../componentes/DialogoTarea.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { Ficha } from '../componentes/Ilustraciones.tsx';
import { Anillo, Iniciales } from '../componentes/Persona.tsx';
import { enlaces, irSinPreguntar, useTitulo } from '../rutas.ts';
import { ESTADO_ENTREGA, fechaConHora, notaLegible, plazoDe, plural, textoPlazo, tonoMateria } from '../textos.ts';

const MAX_COMENTARIO = 1000;

interface Ampliada {
  archivo: ArchivoEntrega;
  texto: string;
}

export function PantallaTarea({ id }: { id: string }) {
  const [tarea, setTarea] = useState<TareaDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [editando, setEditando] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [ampliada, setAmpliada] = useState<Ampliada | null>(null);
  useTitulo(tarea ? tarea.titulo : 'Tarea');

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setTarea(await api.obtenerTarea(id));
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    }
  }, [id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const reemplazarEntrega = useCallback((cambiada: Entrega) => {
    setTarea((previa) => {
      if (!previa) return previa;
      const entregas = previa.entregas.map((otra) => (otra.id === cambiada.id ? cambiada : otra));
      return { ...previa, entregas, por_revisar: entregas.filter((entrega) => entrega.estado === 'entregada').length };
    });
  }, []);

  async function eliminar() {
    setEliminando(true);
    setErrorAccion(null);
    try {
      await api.eliminarTarea(id);
      irSinPreguntar(enlaces.tareas(tarea?.aula.id));
    } catch (fallo) {
      setErrorAccion(api.mensajeDeError(fallo));
      setEliminando(false);
    }
  }

  if (!tarea) {
    return (
      <div className="escuela">
        <a className="volver" href={enlaces.tareas()}>
          <Icono nombre="volver" />
          Tareas
        </a>
        <h1 className="oculto">Tarea</h1>
        {error ? (
          <Aviso titulo="No se pudo cargar la tarea">
            <p>{error}</p>
            <button type="button" className="boton" onClick={() => void cargar()}>
              Volver a intentar
            </button>
          </Aviso>
        ) : (
          <p className="cargando" role="status">
            Cargando la tarea…
          </p>
        )}
      </div>
    );
  }

  const plazo = plazoDe(tarea.entrega_hasta);
  // Primero lo que espera al docente; después lo devuelto y, al final, lo ya revisado.
  const orden = { entregada: 0, devuelta: 1, revisada: 2 } as const;
  const entregas = [...tarea.entregas].sort((a, b) => orden[a.estado] - orden[b.estado] || a.entregada_en.localeCompare(b.entregada_en));
  const total = tarea.entregas.length + tarea.pendientes.length;

  return (
    <div className="escuela">
      <a className="volver" href={enlaces.tareas(tarea.aula.id)}>
        <Icono nombre="volver" />
        Tareas
      </a>

      <header className="tarea-portada">
        <Ficha dibujo="tarea" tono={tonoMateria(tarea.materia)} tamano={60} />
        <div className="tarea-portada-cuerpo">
          <h1>{tarea.titulo}</h1>
          <p className="tarea-linea">
            <span className="chip chip-violeta">{tarea.aula.nombre}</span>
            <span className="chip chip-claro">{NOMBRE_MATERIA[tarea.materia]}</span>
            <span className={`plazo plazo-${plazo}`}>
              <Icono nombre={plazo === 'sin_fecha' ? 'calendario' : 'reloj'} tamano={16} />
              {textoPlazo(tarea.entrega_hasta)}
            </span>
          </p>
        </div>
        <div className="acciones tarea-portada-acciones">
          <button type="button" className="boton" disabled={eliminando} onClick={() => setEditando(true)}>
            <Icono nombre="lapiz" tamano={18} />
            Editar
          </button>
          <BotonConfirmar
            texto="Eliminar"
            pregunta="¿Eliminar esta tarea y sus entregas?"
            textoConfirmar="Eliminar"
            icono="papelera"
            clase="boton boton-discreto-peligro"
            disabled={eliminando}
            onConfirmar={() => void eliminar()}
          />
        </div>
      </header>

      {errorAccion && (
        <Aviso titulo="No se pudo eliminar la tarea">
          <p>{errorAccion}</p>
        </Aviso>
      )}

      <div className="tarea-columnas">
        <div className="tarea-lateral">
          <section className="tarjeta-seccion" aria-labelledby="tarea-instrucciones">
            <h2 id="tarea-instrucciones" className="seccion-titulo">
              <Icono nombre="documento" />
              Instrucciones
            </h2>
            <p className="texto-libre">{tarea.instrucciones}</p>
          </section>

          <section className="tarjeta-seccion tarea-resumen" aria-labelledby="tarea-avance">
            <h2 id="tarea-avance" className="oculto">
              Avance
            </h2>
            <Anillo valor={tarea.entregas.length} total={total} tamano={84} />
            <dl className="tarea-cifras">
              <div>
                <dt>Entregaron</dt>
                <dd>{tarea.entregas.length}</dd>
              </div>
              <div className={tarea.por_revisar > 0 ? 'tarea-cifra-atencion' : undefined}>
                <dt>Por revisar</dt>
                <dd>{tarea.por_revisar}</dd>
              </div>
              <div>
                <dt>Faltan</dt>
                <dd>{tarea.pendientes.length}</dd>
              </div>
            </dl>
          </section>

          <section className="tarjeta-seccion" aria-labelledby="tarea-faltan">
            <h2 id="tarea-faltan" className="seccion-titulo">
              <Icono nombre="reloj" />
              Faltan por entregar
            </h2>
            {tarea.pendientes.length === 0 ? (
              <p className="sin-refuerzo">
                <Icono nombre="hecho" />
                {total === 0 ? 'El curso no tiene estudiantes todavía.' : 'Todo el curso entregó.'}
              </p>
            ) : (
              <ul className="faltan">
                {tarea.pendientes.map((estudiante) => (
                  <li key={estudiante.id}>
                    <a className="faltan-persona" href={enlaces.seguimiento(estudiante.id)}>
                      <Iniciales nombre={estudiante.nombre} tamano={30} />
                      {estudiante.nombre}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="tarea-entregas" aria-labelledby="tarea-entregas">
          <h2 id="tarea-entregas">
            Entregas
            {tarea.por_revisar > 0 && <span className="chip chip-oro chip-fuerte">{plural(tarea.por_revisar, 'por revisar', 'por revisar')}</span>}
          </h2>
          {entregas.length === 0 ? (
            <p className="panel-vacio">Todavía no ha entregado nadie. Cuando un estudiante entregue, aquí verás su texto y sus fotos.</p>
          ) : (
            <ul className="entregas">
              {entregas.map((entrega) => (
                <li key={entrega.id}>
                  <TarjetaEntrega entrega={entrega} onCambio={reemplazarEntrega} onAmpliar={setAmpliada} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {editando && (
        <DialogoTarea
          tarea={tarea}
          cursos={[tarea.aula]}
          onCerrar={() => setEditando(false)}
          onGuardada={(guardada) => {
            setTarea(guardada);
            setEditando(false);
          }}
        />
      )}
      {ampliada && (
        <Dialogo titulo={ampliada.texto} onCerrar={() => setAmpliada(null)} clase="dialogo-imagen">
          <img className="imagen-ampliada" src={ampliada.archivo.url} alt={ampliada.texto} />
        </Dialogo>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ una entrega

/** Acepta "8", "8,5" y "8.5". null si está vacío; undefined si no es una nota de 0 a 10. */
function leerNota(texto: string): number | null | undefined {
  const limpio = texto.trim().replace(',', '.');
  if (!limpio) return null;
  if (!/^\d{1,2}(\.\d)?$/.test(limpio)) return undefined;
  const nota = Number(limpio);
  return nota >= 0 && nota <= 10 ? nota : undefined;
}

interface PropsEntrega {
  entrega: Entrega;
  onCambio: (entrega: Entrega) => void;
  onAmpliar: (ampliada: Ampliada) => void;
}

function TarjetaEntrega({ entrega, onCambio, onAmpliar }: PropsEntrega) {
  const id = useId();
  const [comentario, setComentario] = useState(entrega.comentario_docente ?? '');
  const [nota, setNota] = useState(entrega.nota === null ? '' : notaLegible(entrega.nota));
  const [enviando, setEnviando] = useState<'revisada' | 'devuelta' | null>(null);
  const [notaInvalida, setNotaInvalida] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  // Lo ya revisado se muestra recogido; se abre para corregir la revisión.
  const [abierta, setAbierta] = useState(entrega.estado === 'entregada');
  const nombre = entrega.estudiante.nombre;

  async function enviar(estado: 'revisada' | 'devuelta') {
    if (enviando) return;
    const leida = leerNota(nota);
    if (leida === undefined) {
      setNotaInvalida(true);
      document.getElementById(`${id}-nota`)?.focus();
      return;
    }
    setNotaInvalida(false);
    setEnviando(estado);
    setError(null);
    setHecho(null);
    try {
      const cambiada = await api.revisarEntrega(entrega.id, { estado, comentario: comentario.trim() || null, nota: leida });
      onCambio(cambiada);
      setComentario(cambiada.comentario_docente ?? '');
      setNota(cambiada.nota === null ? '' : notaLegible(cambiada.nota));
      setHecho(estado === 'revisada' ? 'Marcada como revisada.' : `Devuelta: ${nombre} puede volver a entregar.`);
      setAbierta(false);
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    } finally {
      setEnviando(null);
    }
  }

  return (
    <article className={`entrega entrega-${entrega.estado}`} aria-labelledby={`${id}-nombre`}>
      <header className="entrega-cabecera">
        <Iniciales nombre={nombre} tamano={42} />
        <div className="entrega-quien">
          <h3 id={`${id}-nombre`}>
            <a href={enlaces.seguimiento(entrega.estudiante.id)}>{nombre}</a>
          </h3>
          <p className="entrega-cuando">Entregó el {fechaConHora(entrega.entregada_en)}</p>
        </div>
        <p className="entrega-chips">
          <span className={`chip chip-fuerte entrega-estado-${entrega.estado}`}>{ESTADO_ENTREGA[entrega.estado]}</span>
          <span className={`chip ${entrega.a_tiempo ? 'chip-verde' : 'chip-rojo'}`}>
            <Icono nombre={entrega.a_tiempo ? 'hecho' : 'reloj'} tamano={14} />
            {entrega.a_tiempo ? 'A tiempo' : 'Tarde'}
          </span>
        </p>
      </header>

      {entrega.texto && <p className="texto-libre entrega-texto">{entrega.texto}</p>}
      {entrega.archivos.length > 0 && (
        <ul className="entrega-imagenes">
          {entrega.archivos.map((archivo, indice) => {
            const texto = `Imagen ${indice + 1} de ${entrega.archivos.length} de la entrega de ${nombre}`;
            return (
              <li key={archivo.id}>
                <button type="button" className="entrega-imagen" onClick={() => onAmpliar({ archivo, texto })}>
                  <img src={archivo.url} alt="" loading="lazy" />
                  <span className="entrega-imagen-lupa" aria-hidden="true">
                    <Icono nombre="lupa" tamano={16} />
                  </span>
                  <span className="oculto">Ampliar: {texto}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {!entrega.texto && entrega.archivos.length === 0 && <p className="ayuda">La entrega llegó vacía.</p>}

      <div role="status">{hecho && <p className="guardado">{hecho}</p>}</div>

      {!abierta ? (
        <div className="entrega-revision-hecha">
          <dl className="entrega-resultado">
            <div>
              <dt>Nota</dt>
              <dd className="entrega-nota">{entrega.nota === null ? 'Sin nota' : `${notaLegible(entrega.nota)} / 10`}</dd>
            </div>
            <div>
              <dt>Tu comentario</dt>
              <dd className="texto-libre">{entrega.comentario_docente ?? 'Sin comentario'}</dd>
            </div>
          </dl>
          <button type="button" className="boton" onClick={() => setAbierta(true)}>
            <Icono nombre="lapiz" tamano={18} />
            Cambiar la revisión<span className="oculto"> de {nombre}</span>
          </button>
        </div>
      ) : (
        <form
          className="entrega-revision"
          noValidate
          onSubmit={(evento: FormEvent) => {
            evento.preventDefault();
            void enviar('revisada');
          }}
        >
          <div className="campo entrega-campo-comentario">
            <label htmlFor={`${id}-comentario`}>Comentario para {nombre} (opcional)</label>
            <textarea id={`${id}-comentario`} rows={2} maxLength={MAX_COMENTARIO} value={comentario} onChange={(evento) => setComentario(evento.target.value)} />
          </div>
          <div className="campo entrega-campo-nota">
            <label htmlFor={`${id}-nota`}>Nota, de 0 a 10 (opcional)</label>
            <input
              id={`${id}-nota`}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={nota}
              maxLength={4}
              aria-invalid={notaInvalida || undefined}
              aria-describedby={notaInvalida ? `${id}-nota-error` : undefined}
              onChange={(evento) => setNota(evento.target.value)}
            />
            {notaInvalida && (
              <p id={`${id}-nota-error`} className="campo-error" role="alert">
                Escribe un número de 0 a 10, con un decimal como mucho (por ejemplo, 8,5).
              </p>
            )}
          </div>
          {error && (
            <Aviso titulo="No se pudo guardar la revisión">
              <p>{error}</p>
            </Aviso>
          )}
          <div className="acciones entrega-acciones">
            <button type="submit" className="boton boton-principal" disabled={enviando !== null}>
              <Icono nombre="hecho" tamano={18} />
              {enviando === 'revisada' ? 'Guardando…' : 'Marcar revisada'}
            </button>
            <button type="button" className="boton" disabled={enviando !== null} onClick={() => void enviar('devuelta')}>
              <Icono nombre="deshacer" tamano={18} />
              {enviando === 'devuelta' ? 'Devolviendo…' : 'Devolver para corregir'}
            </button>
            {entrega.estado !== 'entregada' && (
              <button type="button" className="boton boton-discreto" disabled={enviando !== null} onClick={() => setAbierta(false)}>
                Cancelar
              </button>
            )}
          </div>
        </form>
      )}
    </article>
  );
}
