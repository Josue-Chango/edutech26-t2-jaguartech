import { Campana } from '../componentes/Campana.tsx';
// Vista del psicólogo o psicóloga del colegio (DECE). Otra aplicación dentro de la misma página: cabecera
// propia y sobria, sin las pestañas del docente. Tiene su cuenta: sin sesión de psicólogo no se pide ni se
// muestra ningún dato. Información sensible: nada se guarda en el navegador.
//
// Subpantallas (las lee del hash por su cuenta, ver bienestar/navegacion.ts): avisos, estudiantes y ficha.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BandejaPsicologo, SolicitudParaPsicologo } from '../../../compartido/api-bienestar.ts';
import type { EstudianteResumen, Rol, UsuarioSesion } from '../../../compartido/api-escuela.ts';
import { obtenerCuenta } from '../api.ts';
import * as api from '../bienestar/api.ts';
import { Bandeja } from '../bienestar/Bandeja.tsx';
import { Estudiantes, SIN_FILTROS } from '../bienestar/Estudiantes.tsx';
import type { FiltrosEstudiantes } from '../bienestar/Estudiantes.tsx';
import { Ficha } from '../bienestar/Ficha.tsx';
import { enlacesBienestar, useVista } from '../bienestar/navegacion.ts';
import { estaAbierta } from '../bienestar/textos.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { useTitulo } from '../rutas.ts';
import './bienestar.css';
import '../bienestar/seguimiento.css';

type EstadoSesion =
  | { tipo: 'comprobando' }
  | { tipo: 'error'; mensaje: string }
  /** No hay sesión, o la hay de otro rol (`otro`). `terminada`: había sesión y el servidor dejó de aceptarla. */
  | { tipo: 'fuera'; otro: UsuarioSesion | null; terminada: boolean }
  | { tipo: 'dentro'; usuario: UsuarioSesion };

/**
 * La aplicación general recuerda quién entró y lleva a cada cuenta a su sitio. Solo se entera de que ya no hay
 * sesión cuando una llamada hecha con su propia API recibe el 401; sin esto, tras salir desde aquí seguiría
 * creyendo que hay un psicólogo dentro y devolvería de "#/entrar" a "#/bienestar".
 */
async function avisarALaAplicacion(): Promise<void> {
  try {
    await obtenerCuenta();
  } catch {
    // Si no se puede comprobar, esta pantalla ya muestra por su cuenta que hace falta entrar.
  }
}

const NOMBRE_ROL: Record<Rol, string> = { docente: 'docente', psicologo: 'psicólogo', estudiante: 'estudiante' };

const TITULOS = { avisos: 'Avisos de bienestar', estudiantes: 'Estudiantes', estudiante: 'Seguimiento del estudiante' } as const;

export function PantallaBienestar() {
  const vista = useVista();
  // El nombre del estudiante no va al título de la pestaña: quedaría en el historial del navegador.
  useTitulo(TITULOS[vista.tipo]);

  const [sesion, setSesion] = useState<EstadoSesion>({ tipo: 'comprobando' });
  const [saliendo, setSaliendo] = useState(false);
  const [errorAlSalir, setErrorAlSalir] = useState<string | null>(null);

  const [bandeja, setBandeja] = useState<BandejaPsicologo | null>(null);
  const [errorBandeja, setErrorBandeja] = useState<string | null>(null);
  const [cargandoBandeja, setCargandoBandeja] = useState(false);
  /** Cuántas veces se ha leído la bandeja del servidor: la bandeja fija el orden de sus tarjetas en cada lectura. */
  const [lecturaBandeja, setLecturaBandeja] = useState(0);

  const [estudiantes, setEstudiantes] = useState<EstudianteResumen[] | null>(null);
  const [errorEstudiantes, setErrorEstudiantes] = useState<string | null>(null);
  const [cargandoEstudiantes, setCargandoEstudiantes] = useState(false);
  const [filtros, setFiltros] = useState<FiltrosEstudiantes>(SIN_FILTROS);

  const contenido = useRef<HTMLElement>(null);

  /** Al quedarse sin sesión no queda en memoria nada de lo que se había leído. */
  const olvidarDatos = useCallback(() => {
    setBandeja(null);
    setErrorBandeja(null);
    setEstudiantes(null);
    setErrorEstudiantes(null);
    setFiltros(SIN_FILTROS);
  }, []);

  const comprobarSesion = useCallback(async () => {
    setSesion({ tipo: 'comprobando' });
    try {
      const respuesta = await api.obtenerSesion();
      const usuario: UsuarioSesion | undefined = respuesta?.usuario;
      if (!usuario || typeof usuario.nombre !== 'string') {
        setSesion({ tipo: 'error', mensaje: 'El servidor no respondió como se esperaba al comprobar la sesión.' });
      } else if (usuario.rol === 'psicologo') {
        setSesion({ tipo: 'dentro', usuario });
      } else {
        setSesion({ tipo: 'fuera', otro: usuario, terminada: false });
      }
    } catch (fallo) {
      if (api.esFaltaDeSesion(fallo)) setSesion({ tipo: 'fuera', otro: null, terminada: false });
      else setSesion({ tipo: 'error', mensaje: api.mensajeDeError(fallo) });
    }
  }, []);

  useEffect(() => {
    void comprobarSesion();
  }, [comprobarSesion]);

  // Un 401 o un 403 en cualquier llamada devuelve a la pantalla de "hace falta entrar".
  useEffect(
    () =>
      api.alPerderSesion(() => {
        olvidarDatos();
        setSesion((previa) => (previa.tipo === 'fuera' ? previa : { tipo: 'fuera', otro: null, terminada: previa.tipo === 'dentro' }));
        void avisarALaAplicacion();
      }),
    [olvidarDatos],
  );

  const conAcceso = sesion.tipo === 'dentro';

  const cargarBandeja = useCallback(async () => {
    setCargandoBandeja(true);
    setErrorBandeja(null);
    try {
      setBandeja(await api.obtenerBandeja());
      setLecturaBandeja((veces) => veces + 1);
    } catch (fallo) {
      if (!api.esFaltaDeSesion(fallo)) setErrorBandeja(api.mensajeDeError(fallo));
    } finally {
      setCargandoBandeja(false);
    }
  }, []);

  const cargarEstudiantes = useCallback(async () => {
    setCargandoEstudiantes(true);
    setErrorEstudiantes(null);
    try {
      setEstudiantes(await api.listarEstudiantes());
    } catch (fallo) {
      if (!api.esFaltaDeSesion(fallo)) setErrorEstudiantes(api.mensajeDeError(fallo));
    } finally {
      setCargandoEstudiantes(false);
    }
  }, []);

  // La bandeja se lee al entrar: la usan las tres subpantallas (recuento, marcas en la lista y enlaces de la ficha).
  useEffect(() => {
    if (conAcceso) void cargarBandeja();
  }, [conAcceso, cargarBandeja]);

  // La lista de estudiantes se lee cada vez que se abre: es una foto del momento.
  const enEstudiantes = vista.tipo === 'estudiantes';
  useEffect(() => {
    if (conAcceso && enEstudiantes) void cargarEstudiantes();
  }, [conAcceso, enEstudiantes, cargarEstudiantes]);

  // La solicitud cambiada se queda en su sitio: no salta de lugar mientras se está leyendo (no cuenta como lectura).
  const reemplazar = useCallback((cambiada: SolicitudParaPsicologo) => {
    setBandeja((previa) =>
      previa ? { ...previa, solicitudes: previa.solicitudes.map((otra) => (otra.id === cambiada.id ? cambiada : otra)) } : previa,
    );
  }, []);

  const avisosAbiertos = useMemo(() => {
    const abiertos = new Map<string, SolicitudParaPsicologo>();
    for (const solicitud of bandeja?.solicitudes ?? []) {
      if (estaAbierta(solicitud) && !abiertos.has(solicitud.estudiante.id)) abiertos.set(solicitud.estudiante.id, solicitud);
    }
    return abiertos;
  }, [bandeja]);

  const nuevas = (bandeja?.solicitudes ?? []).filter((solicitud) => solicitud.estado === 'nueva').length;

  // Al cambiar de subpantalla, el foco y la vista van al título nuevo (salvo al ir a un aviso concreto: la bandeja lo lleva a él).
  const claveVista = vista.tipo === 'estudiante' ? `estudiante:${vista.id}` : vista.tipo;
  const avisoPedido = vista.tipo === 'avisos' ? vista.aviso : null;
  const primeraVista = useRef(true);
  useEffect(() => {
    if (primeraVista.current) {
      primeraVista.current = false;
      return;
    }
    if (avisoPedido) return;
    window.scrollTo(0, 0);
    contenido.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [claveVista, avisoPedido]);

  async function salir() {
    if (saliendo) return;
    setSaliendo(true);
    setErrorAlSalir(null);
    try {
      await api.cerrarSesion();
    } catch (fallo) {
      // Sin sesión que cerrar, el resultado es el mismo.
      if (!api.esFaltaDeSesion(fallo)) {
        setErrorAlSalir(api.mensajeDeError(fallo));
        setSaliendo(false);
        return;
      }
    }
    olvidarDatos();
    setSesion({ tipo: 'fuera', otro: null, terminada: false });
    setSaliendo(false);
    await avisarALaAplicacion();
    window.location.hash = enlacesBienestar.entrar;
  }

  const enAvisos = vista.tipo === 'avisos';

  return (
    <div className="bienestar">
      <header className="bn-cabecera">
        <div className="bn-cabecera-interior">
          <p className="bn-marca">
            <span className="bn-marca-nombre">Wiñay</span>
            <span>Bienestar estudiantil</span>
          </p>

          {sesion.tipo === 'dentro' && (
            <div className="bn-cuenta">
              <p className="bn-cuenta-nombre">
                <Icono nombre="persona" tamano={18} />
                <span className="oculto">Has entrado como </span>
                {sesion.usuario.nombre}
              </p>
              <Campana />
              <button type="button" className="bn-boton bn-boton-cabecera" disabled={saliendo} onClick={() => void salir()}>
                {saliendo ? 'Cerrando…' : 'Cerrar sesión'}
              </button>
            </div>
          )}
        </div>

        {conAcceso && (
          <nav className="bn-secciones" aria-label="Secciones de bienestar">
            <ul>
              <li>
                <a href={enlacesBienestar.avisos} aria-current={enAvisos ? 'page' : undefined}>
                  <Icono nombre="mensaje" tamano={18} />
                  Avisos
                  {nuevas > 0 && (
                    <span className="bn-secciones-cuenta">
                      {nuevas}
                      <span className="oculto"> {nuevas === 1 ? 'nuevo' : 'nuevos'}</span>
                    </span>
                  )}
                </a>
              </li>
              <li>
                <a href={enlacesBienestar.estudiantes()} aria-current={enAvisos ? undefined : 'page'}>
                  <Icono nombre="personas" tamano={18} />
                  Estudiantes
                </a>
              </li>
            </ul>
          </nav>
        )}
      </header>

      <main id="contenido" className="bn-pagina" ref={contenido}>
        {errorAlSalir && (
          <Aviso titulo="No se pudo cerrar la sesión">
            <p>{errorAlSalir}</p>
          </Aviso>
        )}

        {sesion.tipo === 'comprobando' && (
          <p className="cargando" role="status">
            Comprobando la sesión…
          </p>
        )}

        {sesion.tipo === 'error' && (
          <>
            <h1>Bienestar estudiantil</h1>
            <Aviso titulo="No se pudo comprobar la sesión">
              <p>{sesion.mensaje}</p>
              <button type="button" className="bn-boton" onClick={() => void comprobarSesion()}>
                Volver a intentar
              </button>
            </Aviso>
          </>
        )}

        {sesion.tipo === 'fuera' && <SinAcceso otro={sesion.otro} terminada={sesion.terminada} saliendo={saliendo} onSalir={() => void salir()} />}

        {conAcceso && vista.tipo === 'avisos' && (
          <Bandeja
            bandeja={bandeja}
            lectura={lecturaBandeja}
            cargando={cargandoBandeja}
            error={errorBandeja}
            destacado={vista.aviso}
            onRecargar={() => void cargarBandeja()}
            onCambio={reemplazar}
          />
        )}
        {conAcceso && vista.tipo === 'estudiantes' && (
          <Estudiantes
            estudiantes={estudiantes}
            cargando={cargandoEstudiantes}
            error={errorEstudiantes}
            filtros={filtros}
            avisosAbiertos={avisosAbiertos}
            bandejaDisponible={errorBandeja === null}
            onFiltros={setFiltros}
            onRecargar={() => {
              void cargarEstudiantes();
              void cargarBandeja();
            }}
          />
        )}
        {conAcceso && vista.tipo === 'estudiante' && <Ficha key={vista.id} id={vista.id} solicitudes={errorBandeja === null ? (bandeja?.solicitudes ?? []) : null} />}
      </main>
    </div>
  );
}

/** Sin sesión de psicólogo no se muestra ningún dato: solo cómo entrar. */
function SinAcceso({ otro, terminada, saliendo, onSalir }: { otro: UsuarioSesion | null; terminada: boolean; saliendo: boolean; onSalir: () => void }) {
  return (
    <section className="bn-acceso" aria-labelledby="bn-acceso-titulo">
      <span className="bn-acceso-icono" aria-hidden="true">
        <Icono nombre="candado" tamano={26} />
      </span>
      <h1 id="bn-acceso-titulo" tabIndex={-1}>
        Hace falta entrar con una cuenta de psicólogo
      </h1>
      {terminada && (
        <p className="bn-acceso-estado" role="status">
          Tu sesión terminó. Vuelve a entrar para seguir.
        </p>
      )}
      {otro ? (
        <p>
          Has entrado como <strong>{otro.nombre}</strong>, con una cuenta de {NOMBRE_ROL[otro.rol] ?? 'otro tipo'}. Los avisos de ayuda y el
          seguimiento de bienestar solo los puede ver el psicólogo o la psicóloga del colegio.
        </p>
      ) : (
        <p>
          Los avisos de ayuda y el seguimiento de los estudiantes son información reservada: solo los puede ver el psicólogo o la psicóloga
          del colegio, con su propia cuenta.
        </p>
      )}
      <div className="bn-acceso-acciones">
        {otro ? (
          <>
            <button type="button" className="bn-boton bn-boton-principal" disabled={saliendo} onClick={onSalir}>
              {saliendo ? 'Cerrando…' : 'Cerrar sesión y entrar con otra cuenta'}
            </button>
            <a className="bn-boton" href={otro.rol === 'estudiante' ? '#/estudiante' : enlacesBienestar.panelDocente}>
              Volver a mi inicio
            </a>
          </>
        ) : (
          <a className="bn-boton bn-boton-principal" href={enlacesBienestar.entrar}>
            Entrar
          </a>
        )}
      </div>
    </section>
  );
}
