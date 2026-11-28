import { Campana } from '../componentes/Campana.tsx';
// App del estudiante, con aspecto de videojuego móvil. Se entra con el código del curso y un PIN (Entrar.tsx);
// la sesión viaja en una cookie que el navegador envía sola, así que aquí no se guarda ningún token.
// Recibe la ruta que sigue a "#/estudiante": "" (inicio), "/mundo", "/tienda", "/perfil", "/tareas",
// "/tareas/<tarea_id>", "/ayuda", "/juego/<publicacion_id>" (jugar) o "/juego/<publicacion_id>?repaso=1" (repaso a medida).
import { useCallback, useEffect, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import type { InicioEstudiante } from '../../../compartido/api-estudiante.ts';
import type { UsuarioSesion } from '../../../compartido/api-escuela.ts';
import type { PropsReproductor } from '../../../compartido/juego.ts';
import '../tema.css';
import { ErrorAula, alPerderSesion, mensajeDeError, obtenerInicio, obtenerSesion, salirDeSesion } from './api.ts';
import { Ayuda } from './Ayuda.tsx';
import { Entrar } from './Entrar.tsx';
import { Logo, Moneda } from './ilustraciones.tsx';
import { Inicio } from './Inicio.tsx';
import { Mundo } from './Mundo.tsx';
import { Partida } from './Partida.tsx';
import { Perfil } from './Perfil.tsx';
import { Cargando, ErrorConReintento, Hoja, Icono, monedas, numero, useCarga } from './piezas.tsx';
import type { NombreIcono } from './piezas.tsx';
import { RUTA_PESTANA, enlace, esRutaDeAyuda, irA, juegoDeRuta, pestanaDeRuta, tareasDeRuta } from './rutas.ts';
import type { Pestana } from './rutas.ts';
import { Tareas } from './Tareas.tsx';
import { Tienda } from './Tienda.tsx';
import './estudiante.css';

/** Quién está jugando. */
interface Jugador {
  id: string;
  nombre: string;
}

const PESTANAS: { clave: Pestana; nombre: string; icono: NombreIcono }[] = [
  { clave: 'inicio', nombre: 'Inicio', icono: 'casa' },
  { clave: 'mundo', nombre: 'Mundo', icono: 'mundo' },
  { clave: 'tienda', nombre: 'Tienda', icono: 'bolsa' },
  { clave: 'perfil', nombre: 'Perfil', icono: 'persona' },
];

const TITULO: Record<Pestana, string> = { inicio: 'Inicio', mundo: 'Mundo', tienda: 'Tienda', perfil: 'Mi avatar' };

/** Las cuatro pestañas (más Tareas y Pedir ayuda, que no son pestañas), con la cabecera arriba y la barra fija abajo. */
function Casa({ jugador, ruta, alSalir }: { jugador: Jugador; ruta: string; alSalir: () => void }) {
  const [carga, recargar] = useCarga(() => obtenerInicio(jugador.id), `inicio:${jugador.id}`);
  const [inicio, setInicio] = useState<InicioEstudiante | null>(null);
  const [preguntaSalir, setPreguntaSalir] = useState(false);
  const enAyuda = esRutaDeAyuda(ruta);
  const tareas = tareasDeRuta(ruta);
  const pestana = pestanaDeRuta(ruta);
  const vista = enAyuda ? 'ayuda' : tareas ? 'tareas' : pestana;
  const tituloCabecera = enAyuda ? 'Pedir ayuda' : tareas ? 'Tareas' : TITULO[pestana];

  useEffect(() => {
    if (carga.fase === 'listo') setInicio(carga.datos);
  }, [carga]);

  const actualizar = (cambio: Partial<InicioEstudiante>) => setInicio((actual) => (actual ? { ...actual, ...cambio } : actual));
  const pedirSalir = () => setPreguntaSalir(true);

  return (
    <div className={`es-raiz es-en-${vista}`}>
      <div className="es-columna">
        <header className="es-cabecera">
          {vista === 'inicio' ? <Logo /> : <p className="ek-titulo es-cabecera-titulo" aria-hidden="true">{tituloCabecera}</p>}
          <div className="es-cabecera-lado">
            {inicio && !enAyuda && (
              <p className="ek-contador es-monedas" aria-label={`Tienes ${monedas(inicio.monedas)}`}>
                <Moneda tamano={26} />
                <span aria-hidden="true">{numero(inicio.monedas)}</span>
              </p>
            )}
            <Campana />
            <button type="button" className="es-boton-redondo" onClick={pedirSalir} aria-label="Salir" title="Salir" aria-haspopup="dialog">
              <Icono nombre="salir" tamano={22} />
            </button>
          </div>
        </header>

        <main className="es-contenido" key={vista}>
          {!inicio && carga.fase === 'cargando' && <Cargando texto="Abriendo tu mundo…" />}
          {!inicio && carga.fase === 'error' && <ErrorConReintento mensaje={carga.mensaje} alReintentar={recargar} />}
          {inicio && enAyuda && <Ayuda inicio={inicio} />}
          {inicio && tareas && <Tareas estudianteId={inicio.estudiante.id} tareaId={tareas.tareaId} />}
          {inicio && vista === 'inicio' && <Inicio inicio={inicio} alActualizar={setInicio} />}
          {inicio && vista === 'mundo' && <Mundo inicio={inicio} />}
          {inicio && vista === 'tienda' && <Tienda inicio={inicio} ruta={ruta} alActualizar={actualizar} />}
          {inicio && vista === 'perfil' && <Perfil inicio={inicio} alActualizar={actualizar} alCambiarJugador={pedirSalir} />}
        </main>
      </div>

      <nav className="es-pestanas" aria-label="Secciones">
        <ul>
          {PESTANAS.map((p) => (
            <li key={p.clave}>
              <a href={enlace(RUTA_PESTANA[p.clave])} className={`es-pestana${p.clave === vista ? ' es-pestana-activa' : ''}`} aria-current={p.clave === vista ? 'page' : undefined}>
                <span className="es-pestana-icono">
                  <Icono nombre={p.icono} tamano={26} />
                </span>
                {p.nombre}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {preguntaSalir && (
        <Hoja titulo="¿Quieres salir?" alCerrar={() => setPreguntaSalir(false)}>
          <p className="es-hoja-texto">Tu avance queda guardado. Para volver a entrar necesitarás tu PIN.</p>
          <div className="es-hoja-acciones">
            <button type="button" className="ek-boton ek-boton-oro es-boton-enorme" onClick={() => setPreguntaSalir(false)}>
              Seguir jugando
            </button>
            <button
              type="button"
              className="ek-boton ek-boton-claro"
              onClick={() => {
                setPreguntaSalir(false);
                alSalir();
              }}
            >
              <Icono nombre="salir" tamano={20} />
              Salir
            </button>
          </div>
        </Hoja>
      )}
    </div>
  );
}

const NOMBRE_ROL: Record<UsuarioSesion['rol'], string> = { docente: 'docente', psicologo: 'psicología', estudiante: 'estudiante' };

type Estado =
  | { fase: 'comprobando' }
  | { fase: 'error'; mensaje: string }
  /** Nadie ha entrado. `aviso` explica por qué se volvió aquí (por ejemplo, la sesión terminó). */
  | { fase: 'entrada'; aviso: string | null }
  /** Hay una sesión abierta, pero de docente o de psicólogo. */
  | { fase: 'otro_rol'; usuario: UsuarioSesion }
  | { fase: 'saliendo' }
  | { fase: 'dentro'; jugador: Jugador };

/** Pantalla suelta (sin pestañas): comprobaciones, entrada y avisos. */
function Sola({ children }: { children: ReactNode }) {
  return (
    <div className="es-raiz">
      <div className="es-columna es-columna-sola">{children}</div>
    </div>
  );
}

export function Estudiante({ ruta, motor }: { ruta: string; motor?: ComponentType<PropsReproductor> }) {
  const [estado, setEstado] = useState<Estado>({ fase: 'comprobando' });
  const [vuelta, setVuelta] = useState(0);

  // Al abrir (y al reintentar): ¿hay ya una sesión?
  useEffect(() => {
    let vigente = true;
    setEstado({ fase: 'comprobando' });
    obtenerSesion().then(
      (sesion) => {
        if (!vigente) return;
        if (!sesion) setEstado({ fase: 'entrada', aviso: null });
        else if (sesion.usuario.rol === 'estudiante') setEstado({ fase: 'dentro', jugador: { id: sesion.usuario.id, nombre: sesion.usuario.nombre } });
        else setEstado({ fase: 'otro_rol', usuario: sesion.usuario });
      },
      (error: unknown) => {
        if (vigente) setEstado({ fase: 'error', mensaje: mensajeDeError(error) });
      },
    );
    return () => {
      vigente = false;
    };
  }, [vuelta]);

  // Cualquier 401 "sin_sesion" del servidor devuelve a la entrada.
  useEffect(
    () =>
      alPerderSesion(() => {
        setEstado((actual) => (actual.fase === 'entrada' ? actual : { fase: 'entrada', aviso: 'Tu sesión se cerró. Entra otra vez para seguir.' }));
      }),
    [],
  );

  const salir = useCallback(() => {
    irA('');
    setEstado({ fase: 'saliendo' });
    salirDeSesion().then(
      () => setEstado({ fase: 'entrada', aviso: null }),
      (error: unknown) => {
        // Sin sesión ya no hay nada que cerrar; cualquier otro fallo se cuenta, porque la sesión sigue abierta.
        if (error instanceof ErrorAula && error.estado === 401) setEstado({ fase: 'entrada', aviso: null });
        else setEstado({ fase: 'error', mensaje: `No se pudo cerrar la sesión. ${mensajeDeError(error)}` });
      },
    );
  }, []);

  if (estado.fase === 'comprobando' || estado.fase === 'saliendo') {
    return (
      <Sola>
        <main className="es-quien">
          <div className="es-quien-marca">
            <Logo />
          </div>
          <Cargando texto={estado.fase === 'saliendo' ? 'Cerrando tu sesión…' : 'Un momento…'} />
        </main>
      </Sola>
    );
  }

  if (estado.fase === 'error') {
    return (
      <Sola>
        <main className="es-quien">
          <div className="es-quien-marca">
            <Logo />
          </div>
          <ErrorConReintento mensaje={estado.mensaje} alReintentar={() => setVuelta((v) => v + 1)} />
        </main>
      </Sola>
    );
  }

  if (estado.fase === 'otro_rol') {
    return (
      <Sola>
        <main className="es-quien" aria-labelledby="es-otro-titulo">
          <div className="es-quien-marca">
            <Logo />
          </div>
          <h1 id="es-otro-titulo" className="ek-titulo es-titulo">
            Esta cuenta no es de estudiante
          </h1>
          <div className="ek-cristal es-vacio">
            <p>
              En este dispositivo está abierta la cuenta de <strong>{estado.usuario.nombre}</strong>, que es de {NOMBRE_ROL[estado.usuario.rol]}. Aquí solo se juega con una cuenta de estudiante.
            </p>
            <p>Para entrar con tu código de curso y tu PIN, primero cierra esa sesión.</p>
            <div className="es-acciones">
              <button type="button" className="ek-boton ek-boton-oro" onClick={salir}>
                <Icono nombre="salir" tamano={20} />
                Cerrar esa sesión
              </button>
              <a className="ek-boton ek-boton-claro" href="#/">
                Volver a esa cuenta
              </a>
            </div>
          </div>
        </main>
      </Sola>
    );
  }

  if (estado.fase === 'entrada') {
    return (
      <Sola>
        <Entrar aviso={estado.aviso} alEntrar={(usuario) => setEstado(usuario.rol === 'estudiante' ? { fase: 'dentro', jugador: { id: usuario.id, nombre: usuario.nombre } } : { fase: 'otro_rol', usuario })} />
      </Sola>
    );
  }

  const { jugador } = estado;
  const juego = juegoDeRuta(ruta);
  if (juego) {
    return <Partida key={`${jugador.id}:${juego.publicacionId}:${juego.repaso ? 'repaso' : 'juego'}`} jugador={jugador} publicacionId={juego.publicacionId} repaso={juego.repaso} motor={motor} />;
  }

  return <Casa key={jugador.id} jugador={jugador} ruta={ruta} alSalir={salir} />;
}
