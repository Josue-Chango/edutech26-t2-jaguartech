import { useCallback, useEffect, useRef, useState } from 'react';
import type { Sesion } from '../../compartido/api.ts';
import type { PerfilDocente, UsuarioSesion } from '../../compartido/api-escuela.ts';
import * as api from './api.ts';
import { Aviso } from './componentes/Aviso.tsx';
import { Campana } from './componentes/Campana.tsx';
import { Icono } from './componentes/Iconos.tsx';
import type { NombreIcono } from './componentes/Iconos.tsx';
import { FotoDocente } from './componentes/Persona.tsx';
import { Estudiante } from './estudiante/Estudiante.tsx';
import { PantallaConfigurar } from './juegos/PantallaConfigurar.tsx';
import { PantallaJuego } from './juegos/PantallaJuego.tsx';
import { IlustracionCabecera } from './componentes/Ilustraciones.tsx';
import { PantallaBiblioteca } from './pantallas/Biblioteca.tsx';
import { PantallaBienestar } from './pantallas/Bienestar.tsx';
import { PantallaCursos } from './pantallas/Cursos.tsx';
import { PantallaEntrar } from './pantallas/Entrar.tsx';
import { PantallaEstudiantes } from './pantallas/Estudiantes.tsx';
import { PantallaInicio } from './pantallas/Inicio.tsx';
import { PantallaJuegos } from './pantallas/Juegos.tsx';
import { PantallaMaterial } from './pantallas/Material.tsx';
import { PantallaNuevo } from './pantallas/NuevoMaterial.tsx';
import { PantallaPerfil } from './pantallas/Perfil.tsx';
import { PantallaRevision } from './pantallas/Revision.tsx';
import { PantallaSeguimiento } from './pantallas/Seguimiento.tsx';
import { PantallaTarea } from './pantallas/Tarea.tsx';
import { PantallaTareas } from './pantallas/Tareas.tsx';
import { enlaces, irSinPreguntar, leerRuta, useRuta } from './rutas.ts';
import type { Ruta } from './rutas.ts';

function claveDeRuta(ruta: Ruta): string {
  if (ruta.pantalla === 'estudiante') return `estudiante:${ruta.resto}`;
  if (ruta.pantalla === 'biblioteca') return `biblioteca:${ruta.porRevisar}`;
  if (ruta.pantalla === 'juegos') return `juegos:${ruta.grupo ?? ''}`;
  return 'id' in ruta ? `${ruta.pantalla}:${ruta.id}` : ruta.pantalla;
}

/** "Sábado, 28 de noviembre", para la cabecera del inicio. */
function fechaDeHoy(): string {
  const texto = new Date().toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

type Seccion = 'inicio' | 'materiales' | 'juegos' | 'tareas' | 'estudiantes' | 'cursos';

/** Pestaña a la que pertenece cada pantalla. */
function seccionDe(ruta: Ruta): Seccion | null {
  switch (ruta.pantalla) {
    case 'inicio':
      return 'inicio';
    case 'biblioteca':
    case 'nuevo':
    case 'material':
    case 'revision':
    case 'juego_nuevo':
      return 'materiales';
    case 'juegos':
    case 'juego':
      return 'juegos';
    case 'tareas':
    case 'tarea':
      return 'tareas';
    case 'estudiantes':
    case 'seguimiento':
      return 'estudiantes';
    case 'cursos':
      return 'cursos';
    default:
      return null;
  }
}

// En el teléfono caben cinco; "Cursos" se suma en pantallas anchas (en el teléfono está en la cabecera y en el inicio).
const PESTANAS: { seccion: Seccion; texto: string; icono: NombreIcono; href: string; soloAncho?: boolean }[] = [
  { seccion: 'inicio', texto: 'Inicio', icono: 'inicio', href: enlaces.inicio },
  { seccion: 'materiales', texto: 'Materiales', icono: 'libro', href: enlaces.biblioteca },
  { seccion: 'juegos', texto: 'Juegos', icono: 'mando', href: enlaces.juegos() },
  { seccion: 'tareas', texto: 'Tareas', icono: 'tarea', href: enlaces.tareas() },
  { seccion: 'estudiantes', texto: 'Estudiantes', icono: 'personas', href: enlaces.estudiantes() },
  { seccion: 'cursos', texto: 'Cursos', icono: 'pizarra', href: enlaces.cursos, soloAncho: true },
];

/** A dónde hay que ir si esta pantalla no le corresponde a quien tiene (o no tiene) la sesión. null: puede quedarse. */
function destinoPorCuenta(ruta: Ruta, cuenta: api.Cuenta): string | null {
  // La app del estudiante tiene su propia entrada.
  if (ruta.pantalla === 'estudiante') return null;
  if (cuenta.tipo === 'sin_cuentas') return null;
  if (cuenta.tipo === 'anonima') return ruta.pantalla === 'entrar' ? null : enlaces.entrar;
  switch (cuenta.usuario.rol) {
    case 'estudiante':
      return enlaces.estudiante;
    case 'psicologo':
      return ruta.pantalla === 'bienestar' ? null : enlaces.bienestar;
    case 'docente':
      return ruta.pantalla === 'entrar' || ruta.pantalla === 'bienestar' ? enlaces.inicio : null;
  }
}

export function App() {
  const ruta = useRuta();
  const [cuenta, setCuenta] = useState<api.Cuenta | null>(null);
  const [errorCuenta, setErrorCuenta] = useState<string | null>(null);
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [errorSesion, setErrorSesion] = useState<string | null>(null);
  const [perfil, setPerfil] = useState<PerfilDocente | null>(null);
  const [errorSalir, setErrorSalir] = useState<string | null>(null);
  const contenido = useRef<HTMLElement>(null);
  const clave = claveDeRuta(ruta);

  const cargarCuenta = useCallback(async () => {
    setErrorCuenta(null);
    try {
      setCuenta(await api.obtenerCuenta());
    } catch (error) {
      setErrorCuenta(api.mensajeDeError(error));
    }
  }, []);

  useEffect(() => {
    void cargarCuenta();
  }, [cargarCuenta]);

  const olvidar = useCallback(() => {
    setCuenta({ tipo: 'anonima' });
    setSesion(null);
    setPerfil(null);
  }, []);

  // Cualquier 401 "sin_sesion" de la API: la sesión se acabó. La app del estudiante tiene su propia entrada.
  useEffect(() => {
    api.avisarSinSesion(() => {
      if (leerRuta(window.location.hash).pantalla !== 'estudiante') olvidar();
    });
    return () => api.avisarSinSesion(null);
  }, [olvidar]);

  // La vista del psicólogo y la app del estudiante cierran sesión por su cuenta. Por eso, al llegar a "#/entrar"
  // con una cuenta recordada, antes de devolver a nadie a su panel se vuelve a preguntar al servidor.
  const [cuentaFresca, setCuentaFresca] = useState(true);
  const enEntrada = ruta.pantalla === 'entrar';
  const porComprobar = enEntrada && cuenta?.tipo === 'usuario' && !cuentaFresca;
  useEffect(() => {
    if (!enEntrada) setCuentaFresca(false);
  }, [enEntrada]);
  useEffect(() => {
    if (!porComprobar) return;
    setCuentaFresca(true);
    setCuenta(null);
    setSesion(null);
    setPerfil(null);
    void cargarCuenta();
  }, [porComprobar, cargarCuenta]);

  const destino = cuenta && !porComprobar ? destinoPorCuenta(ruta, cuenta) : null;
  useEffect(() => {
    if (destino) irSinPreguntar(destino, true);
  }, [destino]);

  const esDocente = cuenta !== null && (cuenta.tipo === 'sin_cuentas' || (cuenta.tipo === 'usuario' && cuenta.usuario.rol === 'docente'));
  const conCuentas = cuenta?.tipo === 'usuario';

  const cargarSesion = useCallback(async () => {
    setErrorSesion(null);
    try {
      setSesion(await api.obtenerSesion());
    } catch (error) {
      setErrorSesion(api.mensajeDeError(error));
    }
  }, []);

  // Lo que el panel del docente necesita en todas sus pantallas: límites e IA, y el perfil (foto y nombre).
  useEffect(() => {
    if (!esDocente) return;
    void cargarSesion();
    // Si el perfil no carga, la cabecera y el inicio usan el nombre de la sesión; la pantalla de perfil muestra el error.
    api.obtenerPerfil().then(setPerfil, () => undefined);
  }, [esDocente, cargarSesion]);

  // Al cambiar de pantalla, el foco y la lectura empiezan arriba, como en una página nueva.
  const primeraVez = useRef(true);
  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    window.scrollTo(0, 0);
    contenido.current?.focus({ preventScroll: true });
  }, [clave]);

  const alEntrar = useCallback((usuario: UsuarioSesion) => {
    setSesion(null);
    setPerfil(null);
    setErrorSalir(null);
    setCuentaFresca(true);
    setCuenta({ tipo: 'usuario', usuario });
  }, []);

  const salir = useCallback(async () => {
    await api.salir();
    olvidar();
  }, [olvidar]);

  // El modo estudiante es otra aplicación dentro de la misma página: sin la cabecera del docente.
  if (ruta.pantalla === 'estudiante') return <Estudiante ruta={ruta.resto} />;

  if (!cuenta || destino || porComprobar) {
    return (
      <main className="pagina arranque">
        {errorCuenta ? (
          <Aviso titulo="No se pudo abrir Wiñay">
            <p>{errorCuenta}</p>
            <button type="button" className="boton" onClick={() => void cargarCuenta()}>
              Volver a intentar
            </button>
          </Aviso>
        ) : (
          <p className="cargando" role="status">
            Cargando…
          </p>
        )}
      </main>
    );
  }

  if (ruta.pantalla === 'entrar') return <PantallaEntrar sinCuentas={cuenta.tipo === 'sin_cuentas'} onEntrar={alEntrar} rolInicial={ruta.rol} />;
  // La bandeja del psicólogo también es otra aplicación: cabecera propia y sobria, sin las pestañas del docente.
  if (ruta.pantalla === 'bienestar') return <PantallaBienestar />;

  const seccion = seccionDe(ruta);
  // En el inicio, la tarjeta del docente se apoya sobre la cabecera (solo cuando hay sesión que mostrar).
  const cabeceraAmplia = ruta.pantalla === 'inicio' && sesion !== null;
  const nombre = perfil?.nombre ?? (cuenta.tipo === 'usuario' ? cuenta.usuario.nombre : sesion?.docente.nombre) ?? '';

  async function salirDesdeCabecera() {
    setErrorSalir(null);
    try {
      await salir();
    } catch (error) {
      setErrorSalir(api.mensajeDeError(error));
    }
  }

  return (
    <>
      <button type="button" className="saltar" onClick={() => contenido.current?.focus()}>
        Saltar al contenido
      </button>
      <header className={`cabecera${cabeceraAmplia ? ' cabecera-inicio' : ''}`}>
        <div className="cabecera-interior">
          <a className="marca" href={enlaces.inicio}>
            <span className="marca-icono" aria-hidden="true">
              <Icono nombre="birrete" tamano={24} />
            </span>
            <span className="marca-nombre">Wiñay</span>
            <span className="marca-seccion">Docente</span>
          </a>
          <nav className="pestanas" aria-label="Secciones">
            {PESTANAS.map((pestana) => (
              <a
                key={pestana.seccion}
                className={`pestana${seccion === pestana.seccion ? ' pestana-activa' : ''}${pestana.soloAncho ? ' pestana-solo-ancho' : ''}`}
                href={pestana.href}
                aria-current={seccion === pestana.seccion ? 'page' : undefined}
              >
                <span className="pestana-icono" aria-hidden="true">
                  <Icono nombre={pestana.icono} tamano={22} />
                </span>
                <span>{pestana.texto}</span>
              </a>
            ))}
          </nav>
          <div className="cabecera-cuenta">
            <a className={`cabecera-atajo${seccion === 'cursos' ? ' cabecera-atajo-activo' : ''}`} href={enlaces.cursos} aria-current={seccion === 'cursos' ? 'page' : undefined}>
              <Icono nombre="pizarra" tamano={22} />
              <span className="oculto">Mis cursos</span>
            </a>
            {conCuentas && <Campana />}
            <a className="cabecera-perfil" href={enlaces.perfil} aria-current={ruta.pantalla === 'perfil' ? 'page' : undefined}>
              <FotoDocente url={perfil?.foto_url ?? null} nombre={nombre || 'Docente'} />
              <span className="oculto">Mi perfil{nombre ? `: ${nombre}` : ''}</span>
            </a>
            {conCuentas && (
              <button type="button" className="cabecera-salir" onClick={() => void salirDesdeCabecera()}>
                <Icono nombre="salir" tamano={20} />
                <span className="oculto">Cerrar sesión</span>
              </button>
            )}
          </div>
        </div>
        {cabeceraAmplia && (
          <div className="cabecera-escena">
            <p className="cabecera-fecha">{fechaDeHoy()}</p>
            <IlustracionCabecera />
          </div>
        )}
      </header>
      <main id="contenido" className="pagina" tabIndex={-1} ref={contenido}>
        {errorSalir && (
          <Aviso titulo="No se pudo cerrar la sesión">
            <p>{errorSalir}</p>
          </Aviso>
        )}
        {errorSesion && (
          <Aviso titulo="No se pudo iniciar la herramienta">
            <p>{errorSesion}</p>
            <button type="button" className="boton" onClick={() => void cargarSesion()}>
              Volver a intentar
            </button>
          </Aviso>
        )}
        {!sesion && !errorSesion && (
          <p className="cargando" role="status">
            Cargando…
          </p>
        )}
        {sesion && <Pantalla ruta={ruta} sesion={sesion} perfil={perfil} onPerfil={setPerfil} conCuentas={conCuentas} onSalir={salir} />}
      </main>
    </>
  );
}

interface PropsPantalla {
  ruta: Ruta;
  sesion: Sesion;
  perfil: PerfilDocente | null;
  onPerfil: (perfil: PerfilDocente) => void;
  conCuentas: boolean;
  onSalir: () => Promise<void>;
}

function Pantalla({ ruta, sesion, perfil, onPerfil, conCuentas, onSalir }: PropsPantalla) {
  switch (ruta.pantalla) {
    case 'inicio':
      return <PantallaInicio sesion={sesion} perfil={perfil} conCuentas={conCuentas} />;
    case 'biblioteca':
      return <PantallaBiblioteca soloPorRevisar={ruta.porRevisar} />;
    case 'juegos':
      return <PantallaJuegos key={ruta.grupo ?? ''} grupo={ruta.grupo} />;
    case 'nuevo':
      return <PantallaNuevo />;
    case 'material':
      return <PantallaMaterial key={ruta.id} id={ruta.id} paginaDestacada={ruta.pagina} sesion={sesion} />;
    case 'revision':
      return <PantallaRevision key={ruta.id} id={ruta.id} />;
    case 'juego_nuevo':
      return <PantallaConfigurar key={ruta.id} id={ruta.id} />;
    case 'juego':
      return <PantallaJuego key={ruta.id} id={ruta.id} />;
    case 'perfil':
      return <PantallaPerfil perfil={perfil} onPerfil={onPerfil} conCuentas={conCuentas} onSalir={onSalir} />;
    case 'cursos':
      return <PantallaCursos />;
    case 'tareas':
      return <PantallaTareas curso={ruta.curso} />;
    case 'tarea':
      return <PantallaTarea key={ruta.id} id={ruta.id} />;
    case 'estudiantes':
      return <PantallaEstudiantes curso={ruta.curso} alerta={ruta.alerta} />;
    case 'seguimiento':
      return <PantallaSeguimiento key={ruta.id} id={ruta.id} />;
    case 'estudiante':
    case 'bienestar':
    case 'entrar':
      return null;
    case 'desconocida':
      return (
        <section className="vacio">
          <h1>Esta página no existe</h1>
          <p>Puede que el enlace esté incompleto.</p>
          <a className="boton boton-principal" href={enlaces.inicio}>
            Ir al inicio
          </a>
        </section>
      );
  }
}
