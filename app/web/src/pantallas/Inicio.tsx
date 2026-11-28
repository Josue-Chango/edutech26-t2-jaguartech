// Inicio del docente: perfil, resumen de cada aula, accesos, actividad reciente y derivaciones al psicólogo.
import { useCallback, useEffect, useId, useState } from 'react';
import type { MaterialResumen, Sesion } from '../../../compartido/api.ts';
import type { Derivacion } from '../../../compartido/api-bienestar.ts';
import type { PerfilDocente } from '../../../compartido/api-escuela.ts';
import type { ResumenDocente } from '../../../compartido/api-estudiante.ts';
import type { JuegoResumen } from '../../../compartido/api-juegos.ts';
import * as api from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { BotonDerivar, DialogoDerivar, derivacionAbierta, useDerivaciones } from '../componentes/Derivar.tsx';
import type { Derivaciones, EstudianteDerivable } from '../componentes/Derivar.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { Ficha } from '../componentes/Ilustraciones.tsx';
import { FotoDocente } from '../componentes/Persona.tsx';
import type { NombreDibujo, TonoFicha } from '../componentes/Ilustraciones.tsx';
import { enlaces, useTitulo } from '../rutas.ts';
import {
  ESTADO_DERIVACION,
  MOTIVO_PARA_DOCENTE,
  fechaCercana,
  nombreGrado,
  plural,
  textoEstado,
  textoEstadoJuego,
  tonoEstado,
  tonoEstadoJuego,
} from '../textos.ts';
import type { TonoEstado } from '../textos.ts';

type AulaResumen = ResumenDocente['aulas'][number];

interface Actividad {
  clave: string;
  tipo: 'juego' | 'material';
  titulo: string;
  href: string;
  detalle: string;
  estado: string;
  tono: TonoEstado;
  fecha: string;
}

const MAX_ACTIVIDAD = 5;

/** Lo último que se movió, juegos y materiales juntos, de más reciente a más antiguo. */
function actividadReciente(juegos: JuegoResumen[], materiales: MaterialResumen[]): Actividad[] {
  const deJuegos: Actividad[] = juegos
    .filter((juego) => juego.estado !== 'archivado')
    .map((juego) => ({
      clave: `juego-${juego.id}`,
      tipo: 'juego',
      titulo: juego.titulo.trim() || 'Juego sin título',
      href: enlaces.juego(juego.id),
      // El mismo juego puede existir para varios grados: el grado los distingue.
      detalle: `${juego.nombre_plantilla}, ${nombreGrado(juego.grado)}`,
      estado: textoEstadoJuego(juego),
      tono: tonoEstadoJuego(juego.estado),
      fecha: juego.actualizado_en,
    }));
  const deMateriales: Actividad[] = materiales
    .filter((material) => material.estado !== 'archivado')
    .map((material) => ({
      clave: `material-${material.id}`,
      tipo: 'material',
      titulo: material.titulo.trim() || 'Material sin título',
      href: enlaces.material(material.id),
      detalle: plural(material.paginas, 'página', 'páginas'),
      estado: textoEstado(material),
      tono: tonoEstado(material.estado),
      fecha: material.actualizado_en,
    }));
  return [...deJuegos, ...deMateriales].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, MAX_ACTIVIDAD);
}

interface Props {
  sesion: Sesion;
  /** Foto y nombre del docente. null mientras carga o si no se pudo cargar. */
  perfil: PerfilDocente | null;
  /** false mientras el servidor no tenga cuentas (demostración antigua). */
  conCuentas: boolean;
}

export function PantallaInicio({ sesion, perfil, conCuentas }: Props) {
  useTitulo('Inicio');
  // Entregas que esperan revisión. null: todavía no se sabe (o no se pudo saber): el acceso va sin número.
  const [porRevisar, setPorRevisar] = useState<number | null>(null);
  const [resumen, setResumen] = useState<ResumenDocente | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actividad, setActividad] = useState<Actividad[] | null>(null);
  const [errorActividad, setErrorActividad] = useState<string | null>(null);
  const derivaciones = useDerivaciones();
  const [porDerivar, setPorDerivar] = useState<EstudianteDerivable | null>(null);
  const [recienDerivado, setRecienDerivado] = useState<Derivacion | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setResumen(await api.obtenerResumen());
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    }
  }, []);

  const cargarActividad = useCallback(async () => {
    setErrorActividad(null);
    try {
      const [juegos, biblioteca] = await Promise.all([api.listarTodosLosJuegos(), api.listarMateriales({})]);
      setActividad(actividadReciente(juegos, biblioteca.materiales));
    } catch (fallo) {
      setErrorActividad(api.mensajeDeError(fallo));
    }
  }, []);

  useEffect(() => {
    void cargar();
    void cargarActividad();
    api.listarTareas().then(
      (tareas) => setPorRevisar(tareas.reduce((suma, tarea) => suma + tarea.por_revisar, 0)),
      () => setPorRevisar(null),
    );
  }, [cargar, cargarActividad]);

  const nombre = perfil?.nombre ?? resumen?.docente.nombre ?? sesion.docente.nombre;
  const subtitulo = [perfil?.cargo, perfil?.institucion].filter(Boolean).join(' · ');
  const estudiantes = resumen?.aulas.reduce((suma, aula) => suma + aula.estudiantes, 0) ?? 0;
  const sinNada =
    resumen !== null &&
    resumen.materiales === 0 &&
    resumen.materiales_por_revisar === 0 &&
    resumen.juegos_en_revision === 0 &&
    resumen.juegos_publicados === 0;

  return (
    <div className="inicio">
      <section className="perfil" aria-labelledby="perfil-nombre">
        <span className="perfil-retrato">
          <FotoDocente url={perfil?.foto_url ?? null} nombre={nombre} dibujo />
        </span>
        <div className="perfil-cuerpo">
          <p className="perfil-saludo">Hola,</p>
          <h1 id="perfil-nombre" className="perfil-nombre">
            {nombre}
          </h1>
          {subtitulo && <p className="perfil-subtitulo">{subtitulo}</p>}
          <a className="perfil-enlace" href={enlaces.perfil}>
            Mi perfil
            <Icono nombre="derecha" tamano={16} />
          </a>
        </div>
        {resumen && (
          <dl className="perfil-cifras">
            <div>
              <dt>{resumen.aulas.length === 1 ? 'Curso' : 'Cursos'}</dt>
              <dd>{resumen.aulas.length}</dd>
            </div>
            <div>
              <dt>{estudiantes === 1 ? 'Estudiante' : 'Estudiantes'}</dt>
              <dd>{estudiantes}</dd>
            </div>
            <div>
              <dt>{resumen.materiales === 1 ? 'Material' : 'Materiales'}</dt>
              <dd>{resumen.materiales}</dd>
            </div>
          </dl>
        )}
      </section>

      {sesion.ia === 'simulada' && (
        <p className="franja-demo" role="note">
          <Icono nombre="alerta" tamano={18} />
          <span>
            <strong>Modo de demostración:</strong> la lectura y los juegos salen de reglas, sin IA.
          </span>
        </p>
      )}

      {error && (
        <Aviso titulo="No se pudo cargar el resumen de tu clase">
          <p>{error}</p>
          <button type="button" className="boton" onClick={() => void cargar()}>
            Volver a intentar
          </button>
        </Aviso>
      )}

      {!resumen && !error && (
        <p className="cargando" role="status">
          Cargando el resumen de tu clase…
        </p>
      )}

      {sinNada && (
        <section className="primeros-pasos" aria-labelledby="primeros-titulo">
          <Ficha dibujo="camara" tamano={64} />
          <h2 id="primeros-titulo">Sube tu primer material</h2>
          <p>Una hoja de cuaderno, una ficha o un PDF de tu clase bastan para empezar.</p>
          <ol>
            <li>Fotografía o sube las páginas.</li>
            <li>Revisa y confirma lo que se leyó.</li>
            <li>Crea un juego, pruébalo y publícalo en tu aula.</li>
          </ol>
          <a className="ek-boton" href={enlaces.nuevo}>
            <Icono nombre="mas" />
            Crear mi primer material
          </a>
        </section>
      )}

      {/* Siempre presente para que los lectores de pantalla anuncien la confirmación al aparecer. */}
      <div role="status">
        {recienDerivado && (
          <Aviso tono="hecho" titulo={`Derivaste a ${recienDerivado.estudiante.nombre} al psicólogo del colegio`}>
            <p>Ya está en su bandeja. Aquí, en "Mis derivaciones", verás cómo avanza.</p>
          </Aviso>
        )}
      </div>

      {resumen && (
        <div className="inicio-rejilla">
          <section className="inicio-bloque inicio-resumen" aria-labelledby="resumen-titulo">
            <h2 id="resumen-titulo">Resumen de mi clase</h2>
            {resumen.aulas.length === 0 ? (
              <p className="entrada">Todavía no tienes aulas asignadas.</p>
            ) : (
              <ul className="aulas">
                {resumen.aulas.map((aula) => (
                  <li key={aula.id}>
                    <TarjetaAula aula={aula} derivaciones={derivaciones} onDerivar={setPorDerivar} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <nav className="inicio-bloque inicio-accesos" aria-labelledby="accesos-titulo">
            <h2 id="accesos-titulo">Qué quieres hacer</h2>
            <ul className="accesos">
              <li className="accesos-principal">
                <a className="acceso-principal" href={resumen.materiales === 0 ? enlaces.nuevo : enlaces.biblioteca}>
                  <Ficha dibujo="camara" tono="oro" tamano={56} />
                  <span className="acceso-cuerpo">
                    <span className="acceso-titulo">Crear juegos desde mis materiales</span>
                    <span className="acceso-detalle">
                      {resumen.materiales === 0
                        ? 'Fotografía un cuaderno o sube un PDF'
                        : plural(resumen.materiales, 'material en tu biblioteca', 'materiales en tu biblioteca')}
                    </span>
                  </span>
                  <Icono nombre="derecha" tamano={22} />
                </a>
              </li>
              <li>
                <Acceso
                  href={enlaces.porRevisar}
                  dibujo="revisar"
                  tono="violeta"
                  titulo="Contenido por revisar"
                  detalle={resumen.materiales_por_revisar === 0 ? 'Nada pendiente' : 'Confirma lo que se leyó'}
                  numero={resumen.materiales_por_revisar}
                  unidad={['material por revisar', 'materiales por revisar']}
                />
              </li>
              <li>
                <Acceso
                  href={enlaces.juegos('revision')}
                  dibujo="mando"
                  tono="azul"
                  titulo="Juegos en revisión"
                  detalle={resumen.juegos_en_revision === 0 ? 'Nada pendiente' : 'Pruébalos y apruébalos'}
                  numero={resumen.juegos_en_revision}
                  unidad={['juego en revisión', 'juegos en revisión']}
                />
              </li>
              <li>
                <Acceso
                  href={enlaces.juegos('publicados')}
                  dibujo="cohete"
                  tono="verde"
                  titulo="Juegos publicados"
                  detalle="Mira cómo le va a tu clase"
                  numero={resumen.juegos_publicados}
                  unidad={['juego publicado', 'juegos publicados']}
                  pendiente={false}
                />
              </li>
              <li>
                <Acceso
                  href={enlaces.tareas()}
                  dibujo="tarea"
                  tono="oro"
                  titulo="Tareas"
                  detalle={porRevisar === null ? 'Envía tareas y revisa entregas' : porRevisar === 0 ? 'Ninguna entrega por revisar' : 'Entregas que esperan tu revisión'}
                  numero={porRevisar ?? undefined}
                  unidad={['entrega por revisar', 'entregas por revisar']}
                />
              </li>
              <li>
                <Acceso
                  href={enlaces.estudiantes()}
                  dibujo="estudiantes"
                  tono="cian"
                  titulo="Estudiantes"
                  detalle="Seguimiento de cada uno"
                  numero={estudiantes}
                  unidad={['estudiante', 'estudiantes']}
                  pendiente={false}
                />
              </li>
              <li>
                <Acceso
                  href={enlaces.cursos}
                  dibujo="pizarra"
                  tono="rosa"
                  titulo="Mis cursos"
                  detalle="Códigos, estudiantes y PIN"
                  numero={resumen.aulas.length}
                  unidad={['curso', 'cursos']}
                  pendiente={false}
                />
              </li>
            </ul>
          </nav>

          <section className="inicio-bloque inicio-actividad" aria-labelledby="actividad-titulo">
            <h2 id="actividad-titulo">Actividad reciente</h2>
            {errorActividad && (
              <Aviso titulo="No se pudo cargar la actividad reciente">
                <p>{errorActividad}</p>
                <button type="button" className="boton" onClick={() => void cargarActividad()}>
                  Volver a intentar
                </button>
              </Aviso>
            )}
            {!actividad && !errorActividad && (
              <p className="cargando" role="status">
                Cargando la actividad…
              </p>
            )}
            {actividad && actividad.length === 0 && (
              <p className="panel-vacio">Aquí aparecerán tus últimos materiales y juegos en cuanto crees el primero.</p>
            )}
            {actividad && actividad.length > 0 && (
              <ul className="actividad">
                {actividad.map((elemento) => (
                  <li key={elemento.clave}>
                    <a className="actividad-fila" href={elemento.href}>
                      <Ficha dibujo={elemento.tipo === 'juego' ? 'mando' : 'libro'} tono={elemento.tipo === 'juego' ? 'azul' : 'violeta'} tamano={40} />
                      <span className="actividad-cuerpo">
                        <span className="actividad-titulo">
                          <span className="oculto">{elemento.tipo === 'juego' ? 'Juego: ' : 'Material: '}</span>
                          {elemento.titulo}
                        </span>
                        {elemento.detalle && <span className="actividad-detalle">{elemento.detalle}</span>}
                        <span className={`estado estado-${elemento.tono}`}>{elemento.estado}</span>
                      </span>
                      <span className="actividad-fecha">{fechaCercana(elemento.fecha)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="inicio-bloque inicio-derivaciones" aria-labelledby="derivaciones-titulo">
            <h2 id="derivaciones-titulo">Mis derivaciones</h2>
            <MisDerivaciones derivaciones={derivaciones} />
            {/* Con cuentas, la bandeja es solo del psicólogo: el enlace queda para la demostración sin cuentas. */}
            {!conCuentas && (
              <a className="enlace-bandeja" href={enlaces.bienestar}>
                <Icono nombre="candado" tamano={18} />
                Vista del psicólogo (demostración)
                <Icono nombre="derecha" tamano={18} />
              </a>
            )}
          </section>
        </div>
      )}

      {porDerivar && (
        <DialogoDerivar
          estudiante={porDerivar}
          onCerrar={() => setPorDerivar(null)}
          onDerivado={(derivacion) => {
            derivaciones.anadir(derivacion);
            setRecienDerivado(derivacion);
            setPorDerivar(null);
          }}
        />
      )}
    </div>
  );
}

function MisDerivaciones({ derivaciones }: { derivaciones: Derivaciones }) {
  const { lista, error, cargar } = derivaciones;
  if (error) {
    return (
      <Aviso titulo="No se pudieron cargar tus derivaciones">
        <p>{error}</p>
        <button type="button" className="boton" onClick={() => void cargar()}>
          Volver a intentar
        </button>
      </Aviso>
    );
  }
  if (!lista) {
    return (
      <p className="cargando" role="status">
        Cargando tus derivaciones…
      </p>
    );
  }
  if (lista.length === 0) {
    return (
      <p className="panel-vacio">
        No has derivado a nadie. Si te preocupa un estudiante, puedes avisar al psicólogo del colegio desde los resultados de un juego
        publicado o desde la lista de quienes requieren refuerzo.
      </p>
    );
  }
  return (
    <>
      <ul className="derivaciones">
        {lista.map((derivacion) => (
          <li key={derivacion.id} className="derivacion">
            <span className="derivacion-nombre">{derivacion.estudiante.nombre}</span>
            <span className={`solicitud-estado solicitud-estado-${derivacion.estado}`}>{ESTADO_DERIVACION[derivacion.estado]}</span>
            <span className="derivacion-motivo">{MOTIVO_PARA_DOCENTE[derivacion.motivo]}</span>
            <span className="derivacion-fecha">Derivado {fechaCercana(derivacion.creada_en)}</span>
          </li>
        ))}
      </ul>
      <p className="ayuda">Solo ves el estado. Lo que el psicólogo anota o conversa con cada estudiante es privado.</p>
    </>
  );
}

interface PropsAula {
  aula: AulaResumen;
  derivaciones: Derivaciones;
  onDerivar: (estudiante: EstudianteDerivable) => void;
}

function TarjetaAula({ aula, derivaciones, onDerivar }: PropsAula) {
  const id = useId();
  const refuerzo = aula.requieren_refuerzo;
  // Con pocos nombres, la lista se ve de entrada: es donde está el botón de derivar.
  const [abierto, setAbierto] = useState(refuerzo.length <= 3);
  const promedio = aula.promedio === null ? null : Math.max(0, Math.min(100, Math.round(aula.promedio)));

  return (
    <article className="aula" aria-labelledby={`${id}-nombre`}>
      <h3 id={`${id}-nombre`} className="aula-nombre">
        {aula.nombre}
      </h3>
      <div className="cifras">
        <p className="cifra cifra-estudiantes">
          <Ficha dibujo="estudiantes" tono="azul" tamano={44} />
          <span className="cifra-valor">{aula.estudiantes}</span>
          <span className="cifra-rotulo">{aula.estudiantes === 1 ? 'Estudiante' : 'Estudiantes'}</span>
        </p>
        <p className="cifra cifra-promedio">
          <Ficha dibujo="promedio" tono="verde" tamano={44} />
          {promedio === null ? (
            <span className="cifra-valor cifra-sin-datos">Sin partidas</span>
          ) : (
            <span className="cifra-valor">
              {promedio}
              <span className="cifra-unidad"> %</span>
            </span>
          )}
          <span className="cifra-rotulo">Promedio</span>
          {promedio !== null && (
            <span className="cifra-barra" aria-hidden="true">
              <span style={{ width: `${promedio}%` }} />
            </span>
          )}
        </p>
      </div>

      {refuerzo.length > 0 && (
        <div className="refuerzo">
          <div className="refuerzo-fila">
            <Ficha dibujo="corazon" tono="rosa" tamano={44} />
            <p className="refuerzo-texto">
              <a href={enlaces.estudiantes({ curso: aula.id, alerta: 'refuerzo' })}>
                {refuerzo.length === 1 ? '1 estudiante requiere refuerzo' : `${refuerzo.length} estudiantes requieren refuerzo`}
              </a>
            </p>
            <button
              type="button"
              className="refuerzo-boton"
              aria-expanded={abierto}
              aria-controls={`${id}-refuerzo`}
              onClick={() => setAbierto((previo) => !previo)}
            >
              {abierto ? 'Ocultar detalles' : 'Ver detalles'}
              <Icono nombre="derecha" tamano={18} />
            </button>
          </div>
          <ul id={`${id}-refuerzo`} className="refuerzo-lista" hidden={!abierto}>
            {refuerzo.map((estudiante) => (
              <li key={estudiante.id}>
                <a className="refuerzo-nombre" href={enlaces.seguimiento(estudiante.id)}>
                  {estudiante.nombre}
                  <span className="oculto">: ver su seguimiento</span>
                </a>
                <span className="refuerzo-conceptos">
                  {estudiante.conceptos.length > 0 ? `Le cuesta: ${estudiante.conceptos.join(', ')}` : 'Tiene conceptos con dificultad'}
                </span>
                <BotonDerivar estudiante={estudiante} abierta={derivacionAbierta(derivaciones.lista, estudiante.id)} onPedir={onDerivar} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {refuerzo.length === 0 && aula.promedio !== null && (
        <p className="sin-refuerzo">
          <Icono nombre="hecho" />
          Nadie requiere refuerzo por ahora
        </p>
      )}
    </article>
  );
}

interface PropsAcceso {
  href: string;
  dibujo: NombreDibujo;
  tono: TonoFicha;
  titulo: string;
  detalle: string;
  numero?: number;
  /** Para leer el número con sentido: ["juego en revisión", "juegos en revisión"]. */
  unidad?: [string, string];
  /** Si el número distinto de cero pide atención (se destaca). */
  pendiente?: boolean;
}

function Acceso({ href, dibujo, tono, titulo, detalle, numero, unidad, pendiente = true }: PropsAcceso) {
  const destacar = pendiente && numero !== undefined && numero > 0;
  return (
    <a className={`acceso acceso-${tono}${destacar ? ' acceso-pendiente' : ''}`} href={href}>
      <span className="acceso-arriba">
        <Ficha dibujo={dibujo} tono={tono} tamano={48} />
        {numero !== undefined && (
          <span className="acceso-numero">
            <span aria-hidden="true">{numero}</span>
            <span className="oculto">{unidad ? plural(numero, unidad[0], unidad[1]) : numero}</span>
          </span>
        )}
      </span>
      <span className="acceso-titulo">{titulo}</span>
      <span className="acceso-detalle">{detalle}</span>
    </a>
  );
}
