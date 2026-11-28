// Perfil del profesor: foto, datos, materias que enseña, cifras, contraseña y cierre de sesión.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { MATERIAS, NOMBRE_MATERIA } from '../../../compartido/api.ts';
import type { Materia } from '../../../compartido/api.ts';
import type { PerfilDocente } from '../../../compartido/api-escuela.ts';
import * as api from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { BotonConfirmar } from '../componentes/BotonConfirmar.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { Ficha } from '../componentes/Ilustraciones.tsx';
import type { NombreDibujo, TonoFicha } from '../componentes/Ilustraciones.tsx';
import { FotoDocente } from '../componentes/Persona.tsx';
import { enlaces, useTitulo } from '../rutas.ts';

const MAX_PRESENTACION = 600;
const MIN_CLAVE = 8;

interface Props {
  /** Lo último que se sabe del perfil (lo carga la aplicación); la pantalla lo vuelve a pedir al abrirse. */
  perfil: PerfilDocente | null;
  onPerfil: (perfil: PerfilDocente) => void;
  /** false mientras el servidor no tenga cuentas: no hay sesión que cerrar. */
  conCuentas: boolean;
  onSalir: () => Promise<void>;
}

export function PantallaPerfil({ perfil, onPerfil, conCuentas, onSalir }: Props) {
  useTitulo('Mi perfil');
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      onPerfil(await api.obtenerPerfil());
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    }
  }, [onPerfil]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  return (
    <div className="perfil-pagina">
      {error && (
        <Aviso titulo="No se pudo cargar tu perfil">
          <p>{error}</p>
          <button type="button" className="boton" onClick={() => void cargar()}>
            Volver a intentar
          </button>
        </Aviso>
      )}
      {!perfil && !error && (
        <p className="cargando" role="status">
          Cargando tu perfil…
        </p>
      )}
      {!perfil && error && <h1 className="oculto">Mi perfil</h1>}
      {perfil && (
        <>
          <Portada perfil={perfil} onPerfil={onPerfil} />
          <div className="perfil-columnas">
            <FormularioDatos key={perfil.id} perfil={perfil} onPerfil={onPerfil} />
            <div className="perfil-lateral">
              <FormularioClave correo={perfil.correo} />
              {conCuentas && <Salir onSalir={onSalir} />}
            </div>
          </div>
        </>
      )}
      {!perfil && error && conCuentas && <Salir onSalir={onSalir} />}
    </div>
  );
}

// ------------------------------------------------------------------ portada: foto, nombre y cifras

const TIPOS_FOTO = ['image/jpeg', 'image/png'];

function Portada({ perfil, onPerfil }: { perfil: PerfilDocente; onPerfil: (perfil: PerfilDocente) => void }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  const selector = useRef<HTMLInputElement>(null);

  async function cambiar(accion: () => Promise<PerfilDocente>, mensaje: string) {
    setOcupado(true);
    setError(null);
    setHecho(null);
    try {
      onPerfil(await accion());
      setHecho(mensaje);
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    } finally {
      setOcupado(false);
    }
  }

  function elegir(evento: ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0];
    // Permite volver a elegir el mismo archivo después de un error.
    evento.target.value = '';
    if (!archivo) return;
    if (!TIPOS_FOTO.includes(archivo.type)) {
      setHecho(null);
      setError('La foto debe ser una imagen JPG o PNG.');
      return;
    }
    void cambiar(() => api.subirFotoDePerfil(archivo), 'Foto actualizada.');
  }

  const cifras: { rotulo: [string, string]; valor: number; dibujo: NombreDibujo; tono: TonoFicha; href: string }[] = [
    { rotulo: ['Curso', 'Cursos'], valor: perfil.aulas, dibujo: 'pizarra', tono: 'violeta', href: enlaces.cursos },
    { rotulo: ['Estudiante', 'Estudiantes'], valor: perfil.estudiantes, dibujo: 'estudiantes', tono: 'azul', href: enlaces.estudiantes() },
    { rotulo: ['Material', 'Materiales'], valor: perfil.materiales, dibujo: 'libro', tono: 'oro', href: enlaces.biblioteca },
    { rotulo: ['Juego publicado', 'Juegos publicados'], valor: perfil.juegos_publicados, dibujo: 'cohete', tono: 'verde', href: enlaces.juegos('publicados') },
  ];
  const subtitulo = [perfil.cargo, perfil.institucion].filter(Boolean).join(' · ');

  return (
    <section className="perfil-portada" aria-labelledby="perfil-titulo">
      <div className="perfil-portada-fondo" aria-hidden="true" />
      <div className="perfil-portada-cuerpo">
        <div className="perfil-foto">
          <span className="perfil-retrato perfil-retrato-grande">
            <FotoDocente url={perfil.foto_url} nombre={perfil.nombre} dibujo />
          </span>
        </div>
        <div className="perfil-identidad">
          <p className="perfil-sobre">Mi perfil</p>
          <h1 id="perfil-titulo">{perfil.nombre}</h1>
          {subtitulo && <p className="perfil-subtitulo">{subtitulo}</p>}
          {perfil.materias.length > 0 && (
            <ul className="chips" aria-label="Materias que enseñas">
              {perfil.materias.map((materia) => (
                <li key={materia} className="chip chip-violeta">
                  {NOMBRE_MATERIA[materia]}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="perfil-foto-acciones">
          <input ref={selector} type="file" accept="image/jpeg,image/png" className="oculto" tabIndex={-1} aria-hidden="true" onChange={elegir} />
          <button type="button" className="boton" disabled={ocupado} onClick={() => selector.current?.click()}>
            <Icono nombre="camara" tamano={18} />
            {ocupado ? 'Guardando…' : perfil.foto_url ? 'Cambiar foto' : 'Subir foto'}
          </button>
          {perfil.foto_url && (
            <BotonConfirmar
              texto="Quitar foto"
              pregunta="¿Quitar tu foto?"
              textoConfirmar="Quitar"
              icono="papelera"
              clase="boton boton-discreto-peligro"
              disabled={ocupado}
              onConfirmar={() => void cambiar(() => api.quitarFotoDePerfil(), 'Foto quitada.')}
            />
          )}
        </div>
      </div>
      <div role="status" className="perfil-portada-estado">
        {hecho && <p className="guardado">{hecho}</p>}
      </div>
      {error && (
        <Aviso titulo="No se pudo cambiar la foto">
          <p>{error}</p>
        </Aviso>
      )}
      <ul className="perfil-logros">
        {cifras.map((cifra) => (
          <li key={cifra.rotulo[1]}>
            <a className={`logro logro-${cifra.tono}`} href={cifra.href}>
              <Ficha dibujo={cifra.dibujo} tono={cifra.tono} tamano={46} />
              <span className="logro-valor">{cifra.valor}</span>
              <span className="logro-rotulo">{cifra.valor === 1 ? cifra.rotulo[0] : cifra.rotulo[1]}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ------------------------------------------------------------------ datos

function FormularioDatos({ perfil, onPerfil }: { perfil: PerfilDocente; onPerfil: (perfil: PerfilDocente) => void }) {
  const id = useId();
  const [nombre, setNombre] = useState(perfil.nombre);
  const [institucion, setInstitucion] = useState(perfil.institucion ?? '');
  const [cargo, setCargo] = useState(perfil.cargo ?? '');
  const [materias, setMaterias] = useState<Materia[]>(perfil.materias);
  const [presentacion, setPresentacion] = useState(perfil.presentacion ?? '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<api.ErrorVisible | null>(null);
  const [guardado, setGuardado] = useState(false);
  const campoNombre = useRef<HTMLInputElement>(null);

  const sinCambios =
    nombre.trim() === perfil.nombre &&
    institucion.trim() === (perfil.institucion ?? '') &&
    cargo.trim() === (perfil.cargo ?? '') &&
    presentacion.trim() === (perfil.presentacion ?? '') &&
    materias.length === perfil.materias.length &&
    materias.every((materia) => perfil.materias.includes(materia));

  function alternar(materia: Materia) {
    setGuardado(false);
    // Se conserva el orden del contrato, no el orden en que se marcaron.
    setMaterias((previas) => MATERIAS.filter((otra) => (otra === materia ? !previas.includes(otra) : previas.includes(otra))));
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    if (guardando) return;
    if (!nombre.trim()) {
      setError({ mensaje: 'Escribe tu nombre.', detalles: [] });
      campoNombre.current?.focus();
      return;
    }
    setGuardando(true);
    setError(null);
    setGuardado(false);
    try {
      onPerfil(
        await api.guardarPerfil({
          nombre: nombre.trim(),
          institucion: institucion.trim() || null,
          cargo: cargo.trim() || null,
          materias,
          presentacion: presentacion.trim() || null,
        }),
      );
      setGuardado(true);
    } catch (fallo) {
      setError(api.errorVisible(fallo));
    } finally {
      setGuardando(false);
    }
  }

  const alEscribir = (fijar: (valor: string) => void) => (evento: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setGuardado(false);
    fijar(evento.target.value);
  };

  return (
    <form className="tarjeta-seccion formulario" onSubmit={(evento) => void guardar(evento)} noValidate aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`} className="seccion-titulo">
        <Icono nombre="persona" />
        Mis datos
      </h2>
      <div className="campos-material">
        <div className="campo campo-ancho">
          <label htmlFor={`${id}-nombre`}>Nombre</label>
          <input ref={campoNombre} id={`${id}-nombre`} type="text" value={nombre} maxLength={120} required autoComplete="name" onChange={alEscribir(setNombre)} />
        </div>
        <div className="campo campo-ancho">
          <label htmlFor={`${id}-correo`}>Correo</label>
          <input id={`${id}-correo`} type="email" value={perfil.correo} readOnly aria-describedby={`${id}-correo-ayuda`} />
          <p id={`${id}-correo-ayuda`} className="ayuda">
            Con este correo entras a Wiñay. Solo lo puede cambiar la administración del colegio.
          </p>
        </div>
        <div className="campo">
          <label htmlFor={`${id}-institucion`}>Institución</label>
          <input id={`${id}-institucion`} type="text" value={institucion} maxLength={160} autoComplete="organization" onChange={alEscribir(setInstitucion)} />
        </div>
        <div className="campo">
          <label htmlFor={`${id}-cargo`}>Cargo</label>
          <input id={`${id}-cargo`} type="text" value={cargo} maxLength={120} autoComplete="organization-title" onChange={alEscribir(setCargo)} />
        </div>
      </div>

      <fieldset className="materias-campo">
        <legend>Materias que enseño</legend>
        <div className="materias-casillas">
          {MATERIAS.map((materia) => (
            <label key={materia} className={`materia-casilla${materias.includes(materia) ? ' materia-casilla-marcada' : ''}`}>
              <input type="checkbox" checked={materias.includes(materia)} onChange={() => alternar(materia)} />
              <span>{NOMBRE_MATERIA[materia]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="campo">
        <label htmlFor={`${id}-presentacion`}>Presentación</label>
        <textarea
          id={`${id}-presentacion`}
          rows={4}
          maxLength={MAX_PRESENTACION}
          value={presentacion}
          aria-describedby={`${id}-presentacion-ayuda`}
          onChange={alEscribir(setPresentacion)}
        />
        <p id={`${id}-presentacion-ayuda`} className="ayuda">
          Unas líneas sobre ti. <strong>La leen tus estudiantes.</strong> {presentacion.length} de {MAX_PRESENTACION} caracteres.
        </p>
      </div>

      {error && (
        <Aviso titulo="No se pudo guardar tu perfil" detalles={error.detalles}>
          <p>{error.mensaje}</p>
        </Aviso>
      )}
      <div className="acciones">
        <button type="submit" className="boton boton-principal" disabled={guardando || sinCambios}>
          {guardando ? 'Guardando…' : 'Guardar cambios'}
        </button>
        <span role="status">{guardado && sinCambios && <span className="guardado">Cambios guardados</span>}</span>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ contraseña

function FormularioClave({ correo }: { correo: string }) {
  const id = useId();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [falta, setFalta] = useState<{ campo: 'actual' | 'nueva' | 'repetida'; mensaje: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState(false);
  const formulario = useRef<HTMLFormElement>(null);

  function senalar(campo: 'actual' | 'nueva' | 'repetida', mensaje: string) {
    setFalta({ campo, mensaje });
    formulario.current?.querySelector<HTMLInputElement>(`#${CSS.escape(`${id}-${campo}`)}`)?.focus();
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    setError(null);
    setHecho(false);
    if (!actual) return senalar('actual', 'Escribe tu contraseña actual.');
    if (nueva.length < MIN_CLAVE) return senalar('nueva', `La contraseña nueva debe tener ${MIN_CLAVE} caracteres o más.`);
    if (nueva !== repetida) return senalar('repetida', 'Las dos contraseñas nuevas no coinciden.');
    setFalta(null);
    setEnviando(true);
    try {
      await api.cambiarClave(actual, nueva);
      setActual('');
      setNueva('');
      setRepetida('');
      setHecho(true);
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    } finally {
      setEnviando(false);
    }
  }

  const campo = (clave: 'actual' | 'nueva' | 'repetida', rotulo: string, valor: string, fijar: (valor: string) => void, autocompletar: string, ayuda?: string) => (
    <div className="campo">
      <label htmlFor={`${id}-${clave}`}>{rotulo}</label>
      <input
        id={`${id}-${clave}`}
        type="password"
        value={valor}
        autoComplete={autocompletar}
        required
        aria-invalid={falta?.campo === clave || undefined}
        aria-describedby={[falta?.campo === clave ? `${id}-falta` : '', ayuda ? `${id}-${clave}-ayuda` : ''].filter(Boolean).join(' ') || undefined}
        onChange={(evento) => {
          setHecho(false);
          fijar(evento.target.value);
        }}
      />
      {ayuda && (
        <p id={`${id}-${clave}-ayuda`} className="ayuda">
          {ayuda}
        </p>
      )}
      {falta?.campo === clave && (
        <p id={`${id}-falta`} className="campo-error" role="alert">
          {falta.mensaje}
        </p>
      )}
    </div>
  );

  return (
    <form ref={formulario} className="tarjeta-seccion formulario" onSubmit={(evento) => void enviar(evento)} noValidate aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`} className="seccion-titulo">
        <Icono nombre="llave" />
        Cambiar contraseña
      </h2>
      {/* Para que el gestor de contraseñas sepa de qué cuenta es la contraseña nueva. */}
      <input type="text" name="correo" autoComplete="username" value={correo} readOnly hidden />
      {campo('actual', 'Contraseña actual', actual, setActual, 'current-password')}
      {campo('nueva', 'Contraseña nueva', nueva, setNueva, 'new-password', `De ${MIN_CLAVE} caracteres o más.`)}
      {campo('repetida', 'Repite la contraseña nueva', repetida, setRepetida, 'new-password')}
      {error && (
        <Aviso titulo="No se pudo cambiar la contraseña">
          <p>{error}</p>
        </Aviso>
      )}
      <div role="status">
        {hecho && (
          <Aviso tono="hecho" titulo="Contraseña cambiada">
            <p>La próxima vez entra con la nueva.</p>
          </Aviso>
        )}
      </div>
      <div className="acciones">
        <button type="submit" className="boton boton-principal" disabled={enviando}>
          {enviando ? 'Cambiando…' : 'Cambiar contraseña'}
        </button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ cerrar sesión

function Salir({ onSalir }: { onSalir: () => Promise<void> }) {
  const [saliendo, setSaliendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function salir() {
    setSaliendo(true);
    setError(null);
    try {
      await onSalir();
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
      setSaliendo(false);
    }
  }

  return (
    <section className="tarjeta-seccion perfil-salir" aria-label="Sesión">
      <div>
        <h2 className="seccion-titulo">
          <Icono nombre="salir" />
          Sesión
        </h2>
        <p className="ayuda">Si compartes este equipo, cierra la sesión al terminar.</p>
      </div>
      <button type="button" className="boton boton-peligro" disabled={saliendo} onClick={() => void salir()}>
        <Icono nombre="salir" tamano={18} />
        {saliendo ? 'Cerrando…' : 'Cerrar sesión'}
      </button>
      {error && (
        <Aviso titulo="No se pudo cerrar la sesión">
          <p>{error}</p>
        </Aviso>
      )}
    </section>
  );
}
