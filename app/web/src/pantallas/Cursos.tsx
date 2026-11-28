// Cursos del docente: cada aula con su grado, su código para estudiantes y su lista.
// El PIN de un estudiante solo se ve una vez, en un diálogo; nunca se guarda en el navegador.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Grado } from '../../../compartido/api.ts';
import type { AulaDetalle, EstudianteDeAula, PinNuevo } from '../../../compartido/api-escuela.ts';
import * as api from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { BotonConfirmar } from '../componentes/BotonConfirmar.tsx';
import { SelectorGrado } from '../componentes/CamposMaterial.tsx';
import { Dialogo } from '../componentes/Dialogo.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { Ficha } from '../componentes/Ilustraciones.tsx';
import { BotonCopiar, Iniciales } from '../componentes/Persona.tsx';
import { enlaces, useTitulo } from '../rutas.ts';
import { mismoGrado, nombreGrado, plural } from '../textos.ts';

interface PinVisible {
  pin: PinNuevo;
  curso: AulaDetalle;
  /** nuevo: se acaba de añadir al curso. renovado: se le dio otro PIN. */
  motivo: 'nuevo' | 'renovado';
}

type Abierto = { tipo: 'crear' } | { tipo: 'editar'; curso: AulaDetalle } | ({ tipo: 'pin' } & PinVisible) | null;

export function PantallaCursos() {
  useTitulo('Mis cursos');
  const [cursos, setCursos] = useState<AulaDetalle[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<Abierto>(null);
  const [recienCreado, setRecienCreado] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setCursos(await api.listarCursos());
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const reemplazar = useCallback((curso: AulaDetalle) => {
    setCursos((previos) => (previos ?? []).map((otro) => (otro.id === curso.id ? curso : otro)));
  }, []);

  return (
    <div className="escuela">
      <header className="portada">
        <Ficha dibujo="pizarra" tono="violeta" tamano={60} />
        <div>
          <h1>Mis cursos</h1>
          <p className="entrada">Tus aulas, su código de entrada y sus estudiantes.</p>
        </div>
        <button type="button" className="boton boton-principal" onClick={() => setAbierto({ tipo: 'crear' })}>
          <Icono nombre="mas" />
          Nuevo curso
        </button>
      </header>

      <p className="como-entrar" role="note">
        <Ficha dibujo="estudiante" tono="cian" tamano={40} />
        <span>
          <strong>Cómo entra un estudiante:</strong> en "Soy estudiante" escribe el <strong>código del curso</strong>, elige{' '}
          <strong>su nombre</strong> en la lista y escribe <strong>su PIN</strong>.
        </span>
      </p>

      {error && (
        <Aviso titulo="No se pudieron cargar tus cursos">
          <p>{error}</p>
          <button type="button" className="boton" onClick={() => void cargar()}>
            Volver a intentar
          </button>
        </Aviso>
      )}
      {!cursos && !error && (
        <p className="cargando" role="status">
          Cargando tus cursos…
        </p>
      )}
      {cursos && cursos.length === 0 && (
        <section className="vacio">
          <h2>Todavía no tienes cursos</h2>
          <p>Crea el primero, añade a tus estudiantes y comparte el código para que entren a jugar y a entregar sus tareas.</p>
          <button type="button" className="ek-boton" onClick={() => setAbierto({ tipo: 'crear' })}>
            <Icono nombre="mas" />
            Crear mi primer curso
          </button>
        </section>
      )}
      {cursos && cursos.length > 0 && (
        <ul className="cursos">
          {cursos.map((curso) => (
            <li key={curso.id}>
              <TarjetaCurso
                curso={curso}
                recien={recienCreado === curso.id}
                onCambio={reemplazar}
                onEditar={() => setAbierto({ tipo: 'editar', curso })}
                onPin={(pin) => setAbierto({ tipo: 'pin', ...pin })}
              />
            </li>
          ))}
        </ul>
      )}

      {(abierto?.tipo === 'crear' || abierto?.tipo === 'editar') && (
        <DialogoCurso
          curso={abierto.tipo === 'editar' ? abierto.curso : null}
          onCerrar={() => setAbierto(null)}
          onGuardado={(curso, nuevo) => {
            if (nuevo) {
              setCursos((previos) => [...(previos ?? []), curso]);
              setRecienCreado(curso.id);
            } else {
              reemplazar(curso);
            }
            setAbierto(null);
          }}
        />
      )}
      {abierto?.tipo === 'pin' && <DialogoPin visible={abierto} onCerrar={() => setAbierto(null)} />}
    </div>
  );
}

// ------------------------------------------------------------------ tarjeta de un curso

interface PropsTarjeta {
  curso: AulaDetalle;
  /** Recién creado: se trae a la vista y se invita a añadir estudiantes. */
  recien: boolean;
  onCambio: (curso: AulaDetalle) => void;
  onEditar: () => void;
  onPin: (pin: PinVisible) => void;
}

/** Estudiantes que caben a la vez en la lista de un curso (el alto lo fija escuela.css). */
const VISIBLES = 4;

function TarjetaCurso({ curso, recien, onCambio, onEditar, onPin }: PropsTarjeta) {
  const id = useId();
  const [nombre, setNombre] = useState('');
  const [anadiendo, setAnadiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [opciones, setOpciones] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const tarjeta = useRef<HTMLElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const cuantos = useRef(curso.estudiantes.length);
  /** La lista tiene alto fijo: a partir de aquí se desplaza por dentro. */
  const desplazable = curso.estudiantes.length > VISIBLES;

  useEffect(() => {
    if (recien) tarjeta.current?.scrollIntoView({ block: 'nearest' });
  }, [recien]);

  // Quien se acaba de añadir queda al final de la lista: se lleva la lista hasta ahí para que se vea.
  useEffect(() => {
    const antes = cuantos.current;
    cuantos.current = curso.estudiantes.length;
    if (curso.estudiantes.length > antes && lista.current) lista.current.scrollTop = lista.current.scrollHeight;
  }, [curso.estudiantes.length]);

  // Al abrir las opciones de alguien, su fila entera (con los botones) queda dentro de lo que se ve.
  useEffect(() => {
    if (opciones) document.getElementById(`${id}-fila-${opciones}`)?.scrollIntoView({ block: 'nearest' });
  }, [opciones, id]);

  async function anadir(evento: FormEvent) {
    evento.preventDefault();
    const limpio = nombre.trim();
    if (anadiendo) return;
    if (!limpio) {
      campo.current?.focus();
      return;
    }
    setAnadiendo(true);
    setError(null);
    try {
      const pin = await api.anadirEstudiante(curso.id, limpio);
      const actualizado = { ...curso, estudiantes: [...curso.estudiantes, pin.estudiante] };
      onCambio(actualizado);
      setNombre('');
      onPin({ pin, curso: actualizado, motivo: 'nuevo' });
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    } finally {
      setAnadiendo(false);
    }
  }

  async function renovar(estudiante: EstudianteDeAula) {
    setOcupado(estudiante.id);
    setError(null);
    try {
      const pin = await api.renovarPin(estudiante.id);
      const actualizado = { ...curso, estudiantes: curso.estudiantes.map((otro) => (otro.id === estudiante.id ? pin.estudiante : otro)) };
      onCambio(actualizado);
      onPin({ pin, curso: actualizado, motivo: 'renovado' });
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    } finally {
      setOcupado(null);
    }
  }

  async function sacar(estudiante: EstudianteDeAula) {
    setOcupado(estudiante.id);
    setError(null);
    try {
      await api.sacarEstudiante(curso.id, estudiante.id);
      onCambio({ ...curso, estudiantes: curso.estudiantes.filter((otro) => otro.id !== estudiante.id) });
      setOpciones(null);
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    } finally {
      setOcupado(null);
    }
  }

  return (
    <article ref={tarjeta} className="curso" aria-labelledby={`${id}-nombre`}>
      <header className="curso-cabecera">
        <div className="curso-titulo">
          <h2 id={`${id}-nombre`}>{curso.nombre}</h2>
          <p className="curso-datos">
            <span className="chip chip-claro">{nombreGrado(curso.grado)}</span>
            <span>{plural(curso.estudiantes.length, 'estudiante', 'estudiantes')}</span>
          </p>
        </div>
        <button type="button" className="boton curso-editar" onClick={onEditar}>
          <Icono nombre="lapiz" tamano={18} />
          Editar<span className="oculto"> el curso {curso.nombre}</span>
        </button>
      </header>

      <div className="codigo-curso">
        <p className="codigo-rotulo" id={`${id}-codigo`}>
          Código para estudiantes
        </p>
        <p className="codigo-valor">
          <span aria-hidden="true">{curso.codigo}</span>
          {/* Letra a letra, para que un lector de pantalla no lo lea como una palabra. */}
          <span className="oculto">{[...curso.codigo].join(' ')}</span>
        </p>
        <BotonCopiar texto={curso.codigo} etiqueta="Copiar código" clase="boton codigo-copiar" />
      </div>

      <section className="curso-estudiantes" aria-labelledby={`${id}-lista`}>
        <h3 id={`${id}-lista`}>Estudiantes</h3>
        {curso.estudiantes.length === 0 ? (
          <p className="panel-vacio">Este curso todavía no tiene estudiantes. Añade al primero aquí abajo.</p>
        ) : (
          <ul
            ref={lista}
            className={`estudiantes-curso${opciones ? ' estudiantes-curso-con-opciones' : ''}`}
            aria-label={`Estudiantes de ${curso.nombre}`}
            // Con el foco en la lista, las flechas la desplazan: así se llega al final también sin ratón.
            tabIndex={desplazable ? 0 : undefined}
          >
            {curso.estudiantes.map((estudiante) => {
              const abierto = opciones === estudiante.id;
              return (
                <li key={estudiante.id} id={`${id}-fila-${estudiante.id}`} className={`estudiante-curso${abierto ? ' estudiante-curso-abierto' : ''}`}>
                  <Iniciales nombre={estudiante.nombre} tamano={38} />
                  <span className="estudiante-curso-nombre">
                    {estudiante.nombre}
                    {!estudiante.tiene_pin && <span className="chip chip-oro">Sin PIN: no puede entrar</span>}
                  </span>
                  <button
                    type="button"
                    className="boton boton-discreto estudiante-curso-opciones"
                    aria-expanded={abierto}
                    aria-controls={`${id}-op-${estudiante.id}`}
                    onClick={() => setOpciones(abierto ? null : estudiante.id)}
                  >
                    Opciones<span className="oculto"> de {estudiante.nombre}</span>
                    <Icono nombre="abajo" tamano={16} />
                  </button>
                  <div id={`${id}-op-${estudiante.id}`} className="estudiante-curso-acciones" hidden={!abierto}>
                    <a className="boton" href={enlaces.seguimiento(estudiante.id)}>
                      <Icono nombre="grafico" tamano={18} />
                      Ver seguimiento
                    </a>
                    <BotonConfirmar
                      texto={estudiante.tiene_pin ? 'Renovar PIN' : 'Crear PIN'}
                      pregunta={estudiante.tiene_pin ? '¿Darle un PIN nuevo? El anterior dejará de servir.' : '¿Crear su PIN?'}
                      textoConfirmar={estudiante.tiene_pin ? 'Renovar' : 'Crear'}
                      icono="llave"
                      disabled={ocupado === estudiante.id}
                      onConfirmar={() => void renovar(estudiante)}
                    />
                    <BotonConfirmar
                      texto="Sacar del curso"
                      pregunta={`¿Sacar a ${estudiante.nombre} de ${curso.nombre}? Su historial no se borra.`}
                      textoConfirmar="Sacar"
                      icono="papelera"
                      clase="boton boton-discreto-peligro"
                      disabled={ocupado === estudiante.id}
                      onConfirmar={() => void sacar(estudiante)}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {error && (
          <Aviso titulo="No se pudo completar la acción">
            <p>{error}</p>
          </Aviso>
        )}

        <form className="anadir-estudiante" onSubmit={(evento) => void anadir(evento)} noValidate>
          <div className="campo">
            <label htmlFor={`${id}-nuevo`}>Añadir estudiante</label>
            <input
              ref={campo}
              id={`${id}-nuevo`}
              type="text"
              value={nombre}
              maxLength={120}
              placeholder="Nombre y apellido"
              autoComplete="off"
              aria-describedby={`${id}-nuevo-ayuda`}
              onChange={(evento) => setNombre(evento.target.value)}
            />
          </div>
          <button type="submit" className="boton boton-principal" disabled={anadiendo}>
            <Icono nombre="mas" tamano={18} />
            {anadiendo ? 'Añadiendo…' : 'Añadir'}
          </button>
          <p id={`${id}-nuevo-ayuda`} className="ayuda">
            Al añadirlo verás su PIN una sola vez.
          </p>
        </form>
      </section>
    </article>
  );
}

// ------------------------------------------------------------------ crear o editar un curso

interface PropsDialogoCurso {
  /** null para crear uno nuevo. */
  curso: AulaDetalle | null;
  onCerrar: () => void;
  onGuardado: (curso: AulaDetalle, nuevo: boolean) => void;
}

function DialogoCurso({ curso, onCerrar, onGuardado }: PropsDialogoCurso) {
  const id = useId();
  const [nombre, setNombre] = useState(curso?.nombre ?? '');
  const [grado, setGrado] = useState<Grado | null>(curso?.grado ?? { etapa: 'EGB', nivel: 5 });
  const [guardando, setGuardando] = useState(false);
  const [falta, setFalta] = useState(false);
  const [error, setError] = useState<api.ErrorVisible | null>(null);
  const campo = useRef<HTMLInputElement>(null);

  async function guardar() {
    const limpio = nombre.trim();
    if (!limpio || !grado) {
      setFalta(true);
      if (!limpio) campo.current?.focus();
      return;
    }
    setFalta(false);
    setGuardando(true);
    setError(null);
    try {
      if (curso) {
        const cambios: { nombre?: string; grado?: Grado } = {};
        if (limpio !== curso.nombre) cambios.nombre = limpio;
        if (!mismoGrado(grado, curso.grado)) cambios.grado = grado;
        onGuardado(Object.keys(cambios).length > 0 ? await api.cambiarCurso(curso.id, cambios) : curso, false);
      } else {
        onGuardado(await api.crearCurso(limpio, grado), true);
      }
    } catch (fallo) {
      setError(api.errorVisible(fallo));
      setGuardando(false);
    }
  }

  return (
    <Dialogo
      titulo={curso ? `Editar ${curso.nombre}` : 'Nuevo curso'}
      onCerrar={onCerrar}
      ocupado={guardando}
      onEnviar={() => void guardar()}
      textoCerrar="Cerrar sin guardar"
      pie={
        <>
          <button type="button" className="boton" disabled={guardando} onClick={onCerrar}>
            Cancelar
          </button>
          <button type="submit" className="boton boton-principal" disabled={guardando}>
            {guardando ? 'Guardando…' : curso ? 'Guardar' : 'Crear curso'}
          </button>
        </>
      }
    >
      <div className="campo">
        <label htmlFor={`${id}-nombre`}>Nombre del curso</label>
        <input
          ref={campo}
          id={`${id}-nombre`}
          type="text"
          value={nombre}
          maxLength={80}
          required
          autoComplete="off"
          placeholder='Por ejemplo, "6.º B"'
          aria-invalid={(falta && !nombre.trim()) || undefined}
          aria-describedby={falta && !nombre.trim() ? `${id}-falta` : undefined}
          onChange={(evento) => setNombre(evento.target.value)}
        />
        {falta && !nombre.trim() && (
          <p id={`${id}-falta`} className="campo-error" role="alert">
            Escribe el nombre del curso.
          </p>
        )}
      </div>
      <SelectorGrado valor={grado} opcional={false} disabled={guardando} onCambio={setGrado} />
      {!curso && <p className="ayuda">Al crearlo recibe un código de 6 letras y números: con él tus estudiantes encuentran su curso.</p>}
      {error && (
        <Aviso titulo="No se pudo guardar el curso" detalles={error.detalles}>
          <p>{error.mensaje}</p>
        </Aviso>
      )}
    </Dialogo>
  );
}

// ------------------------------------------------------------------ el PIN, una sola vez

function DialogoPin({ visible, onCerrar }: { visible: PinVisible; onCerrar: () => void }) {
  const { pin, curso, motivo } = visible;
  return (
    <Dialogo
      titulo={motivo === 'nuevo' ? `${pin.estudiante.nombre} ya está en ${curso.nombre}` : `PIN nuevo de ${pin.estudiante.nombre}`}
      onCerrar={onCerrar}
      clase="dialogo-pin"
      textoCerrar="Cerrar: ya anoté el PIN"
      pie={
        <>
          <BotonCopiar texto={pin.pin} etiqueta="Copiar PIN" />
          <button type="button" className="boton boton-principal" onClick={onCerrar}>
            Ya lo anoté
          </button>
        </>
      }
    >
      <div className="pin-caja">
        <p className="pin-rotulo" id="pin-rotulo">
          PIN de {pin.estudiante.nombre}
        </p>
        <p className="pin-valor">
          <span aria-hidden="true">
            {[...pin.pin].map((cifra, indice) => (
              <span key={indice} className="pin-cifra">
                {cifra}
              </span>
            ))}
          </span>
          <span className="oculto">{[...pin.pin].join(' ')}</span>
        </p>
      </div>
      <p className="pin-aviso" role="alert">
        <Icono nombre="alerta" />
        <span>
          <strong>Anótalo: no se volverá a mostrar.</strong> Si se pierde, puedes darle uno nuevo con "Renovar PIN".
        </span>
      </p>
      {motivo === 'renovado' && <p className="ayuda">El PIN anterior ya no sirve.</p>}
      <dl className="pin-pasos">
        <div>
          <dt>Código del curso</dt>
          <dd className="pin-dato-codigo">{curso.codigo}</dd>
        </div>
        <div>
          <dt>Nombre</dt>
          <dd>{pin.estudiante.nombre}</dd>
        </div>
        <div>
          <dt>PIN</dt>
          <dd>El de arriba</dd>
        </div>
      </dl>
    </Dialogo>
  );
}
