// Pantalla de un juego: seguir su generación, editarlo, probarlo, aprobarlo y ver sus resultados.
import { useCallback, useEffect, useRef, useState } from 'react';
import { NOMBRE_MATERIA } from '../../../compartido/api.ts';
import type { Materia } from '../../../compartido/api.ts';
import type { JuegoDetalle, ProblemaJuego } from '../../../compartido/api-juegos.ts';
import type { Juego, MecanicaClave } from '../../../compartido/juego.ts';
import * as api from '../api.ts';
import type { ErrorVisible } from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import type { TonoAviso } from '../componentes/Aviso.tsx';
import { BotonConfirmar } from '../componentes/BotonConfirmar.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { enlaces, irSinPreguntar, useGuardiaDeSalida, useTitulo } from '../rutas.ts';
import { nombreGrado, plural, prefiereMenosMovimiento, textoEstadoJuego, tonoEstadoJuego, traerALaVista } from '../textos.ts';
import { Editor } from './Editor.tsx';
import { lugarDelDesafio, revisarAntesDeGuardar } from './ids.ts';
import { Prueba } from './Prueba.tsx';
import { Publicar } from './Publicar.tsx';
import { Resultados } from './Resultados.tsx';
import { Versiones } from './Versiones.tsx';

interface PruebaAbierta {
  inicio?: { nivel: number; desafio_id: string };
  /** Se abrió sin cambios pendientes: si se juega entera, cuenta como probada. */
  cuenta: boolean;
}

/** Materias en las que es habitual escribir fracciones y fórmulas. */
const MATERIAS_CON_FORMULAS: readonly Materia[] = ['matematicas', 'fisica', 'quimica'];

/** El consejo sobre fórmulas solo se enseña si viene al caso: por la materia o porque el juego ya trae alguna. */
function usaFormulas(materia: Materia, juego: Juego): boolean {
  return MATERIAS_CON_FORMULAS.includes(materia) || JSON.stringify(juego.niveles).includes('"latex":');
}

export function PantallaJuego({ id }: { id: string }) {
  const [detalle, setDetalle] = useState<JuegoDetalle | null>(null);
  /** Copia que se edita. Es el mismo objeto que `detalle.contenido` mientras no haya cambios. */
  const [borrador, setBorrador] = useState<Juego | null>(null);
  /** Cambia cada vez que llega contenido del servidor o se descartan cambios: reinicia los formularios. */
  const [version, setVersion] = useState(0);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [falloSondeo, setFalloSondeo] = useState<string | null>(null);
  const [fallo, setFallo] = useState<ErrorVisible | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState<ErrorVisible | null>(null);
  const [incompletos, setIncompletos] = useState<ProblemaJuego[]>([]);
  const [guardado, setGuardado] = useState(false);
  /** Número de intentos de guardado: hace que el aviso de error vuelva a traerse a la vista cada vez. */
  const [intento, setIntento] = useState(0);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [prueba, setPrueba] = useState<PruebaAbierta | null>(null);
  const [avisoPrueba, setAvisoPrueba] = useState<{ tono: TonoAviso; texto: string } | null>(null);
  const botonProbar = useRef<HTMLButtonElement>(null);
  /** Mecánicas que admite el tipo de juego. null mientras no se sepa: el editor se arregla con las que el juego ya usa. */
  const [mecanicas, setMecanicas] = useState<MecanicaClave[] | null>(null);

  useTitulo(detalle?.titulo.trim() || 'Juego');

  const plantilla = detalle?.plantilla;
  useEffect(() => {
    if (!plantilla) return;
    let vigente = true;
    api
      .listarPlantillas()
      .then((lista) => {
        if (vigente) setMecanicas(lista.find((candidata) => candidata.clave === plantilla)?.mecanicas ?? null);
      })
      .catch(() => {
        if (vigente) setMecanicas(null);
      });
    return () => {
      vigente = false;
    };
  }, [plantilla]);

  const recibir = useCallback((nuevo: JuegoDetalle) => {
    setDetalle(nuevo);
    setBorrador(nuevo.contenido);
    setVersion((previa) => previa + 1);
  }, []);

  const cargar = useCallback(async () => {
    try {
      recibir(await api.obtenerJuego(id));
      setErrorCarga(null);
    } catch (error) {
      setErrorCarga(api.mensajeDeError(error));
    }
  }, [id, recibir]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  // Mientras se genera, se consulta el juego cada 2 segundos.
  const generando = detalle?.estado === 'generando';
  useEffect(() => {
    if (!generando) return;
    let vigente = true;
    let enCurso = false;
    const reloj = setInterval(async () => {
      if (enCurso) return;
      enCurso = true;
      try {
        const actual = await api.obtenerJuego(id);
        if (vigente) {
          setFalloSondeo(null);
          if (actual.estado !== 'generando') recibir(actual);
        }
      } catch (error) {
        if (vigente) setFalloSondeo(api.mensajeDeError(error));
      } finally {
        enCurso = false;
      }
    }, 2000);
    return () => {
      vigente = false;
      clearInterval(reloj);
    };
  }, [generando, id, recibir]);

  const sucio = detalle !== null && borrador !== detalle.contenido;
  const guardia = useGuardiaDeSalida(sucio);

  if (!detalle) {
    return (
      <>
        <a className="volver" href={enlaces.biblioteca}>
          <Icono nombre="volver" />
          Mis materiales
        </a>
        {errorCarga ? (
          <Aviso titulo="No se pudo abrir el juego">
            <p>{errorCarga}</p>
            <button type="button" className="boton" onClick={() => void cargar()}>
              Volver a intentar
            </button>
          </Aviso>
        ) : (
          <p className="cargando" role="status">
            Cargando el juego…
          </p>
        )}
      </>
    );
  }

  const actual = detalle;
  const editable = actual.estado === 'en_revision' || actual.estado === 'aprobado' || actual.estado === 'publicado';
  const bloqueado = guardando || ocupado;

  function verDesafio(desafioId: string) {
    setAbierto(desafioId);
    requestAnimationFrame(() => traerALaVista(document.getElementById(`desafio-${desafioId}`), true));
  }

  /** Al desplegar un desafío se cierra el anterior: se lleva el nuevo arriba para no perderlo de vista. */
  function abrir(desafioId: string | null) {
    setAbierto(desafioId);
    if (!desafioId) return;
    requestAnimationFrame(() => {
      document.getElementById(`desafio-${desafioId}`)?.scrollIntoView({ block: 'start' });
    });
  }

  function editar(juego: Juego) {
    setBorrador(juego);
    setGuardado(false);
  }

  /** Lleva a la sección de resultados, que queda al final de la página, y deja el foco en su título. */
  function verResultados() {
    const titulo = document.getElementById('resultados-titulo');
    if (!titulo) return;
    titulo.scrollIntoView({ block: 'start', behavior: prefiereMenosMovimiento() ? 'auto' : 'smooth' });
    titulo.focus({ preventScroll: true });
  }

  function descartar() {
    setBorrador(actual.contenido);
    setVersion((previa) => previa + 1);
    setErrorGuardar(null);
    setIncompletos([]);
  }

  async function guardar(): Promise<boolean> {
    if (!borrador) return false;
    const pendientes = revisarAntesDeGuardar(borrador);
    setIncompletos(pendientes);
    setErrorGuardar(null);
    setIntento((previo) => previo + 1);
    if (pendientes.length > 0) return false;

    setGuardando(true);
    try {
      recibir(await api.guardarJuego(actual.id, borrador));
      setGuardado(true);
      setAvisoPrueba(null);
      return true;
    } catch (error) {
      setErrorGuardar(api.errorVisible(error));
      return false;
    } finally {
      setGuardando(false);
    }
  }

  /** Acciones sobre el juego entero: dejan el error a la vista si fallan. */
  async function hacer(tarea: () => Promise<void>) {
    setOcupado(true);
    setFallo(null);
    try {
      await tarea();
    } catch (error) {
      setFallo(api.errorVisible(error));
    } finally {
      setOcupado(false);
    }
  }

  function terminarPrueba(completo: boolean) {
    const terminada = prueba;
    setPrueba(null);
    requestAnimationFrame(() => botonProbar.current?.focus());
    if (!terminada || terminada.inicio) return;
    if (!completo) {
      if (!actual.probado_por_docente) {
        setAvisoPrueba({ tono: 'info', texto: 'Saliste antes del final. Para poder aprobar el juego hay que jugarlo entero al menos una vez.' });
      }
      return;
    }
    if (!terminada.cuenta) {
      setAvisoPrueba({ tono: 'atencion', texto: 'Jugaste una versión con cambios sin guardar, así que no cuenta. Guarda los cambios y vuelve a probarlo entero.' });
      return;
    }
    void hacer(async () => {
      const nuevo = await api.marcarJuegoProbado(actual.id);
      // Solo cambia lo que el servidor sabe del juego: el borrador sigue como estaba.
      setDetalle((previo) => (previo ? { ...nuevo, contenido: previo.contenido } : nuevo));
      setAvisoPrueba({ tono: 'hecho', texto: 'Prueba completa registrada.' });
    });
  }

  const tono = tonoEstadoJuego(actual.estado);
  const volver = (
    <a className="volver" href={enlaces.material(actual.material_id)}>
      <Icono nombre="volver" />
      Volver al material
    </a>
  );

  return (
    <div className={actual.simulado ? 'revision-simulada' : undefined}>
      {volver}
      <header className="titulo-pantalla">
        <h1>{(borrador?.titulo ?? actual.titulo).trim() || 'Juego sin título'}</h1>
        <p className="titulo-datos">
          {actual.nombre_plantilla}, {nombreGrado(actual.grado)}, {NOMBRE_MATERIA[actual.materia]}
        </p>
        <p className={`estado estado-${tono}`}>
          {textoEstadoJuego(actual)}
          {actual.estado === 'publicado' && actual.aulas_publicadas.length > 0 ? ` en ${actual.aulas_publicadas.map((aula) => aula.nombre).join(', ')}` : ''}
        </p>
        {actual.estado === 'publicado' && borrador && (
          <div className="acciones titulo-acciones">
            <button type="button" className="boton" onClick={verResultados}>
              <Icono nombre="grafico" />
              Ver resultados
            </button>
          </div>
        )}
      </header>

      {actual.simulado && (
        <div className="demo" role="note">
          <Icono nombre="alerta" />
          <p>
            <strong>Generado en modo de demostración, por reglas y sin IA.</strong> Sirve para probar el recorrido completo.
          </p>
        </div>
      )}

      {fallo && (
        <Aviso detalles={fallo.detalles} traer>
          <p>{fallo.mensaje}</p>
        </Aviso>
      )}

      {actual.estado === 'generando' && (
        <section className="estado-panel estado-panel-proceso" aria-labelledby="juego-estado">
          <h2 id="juego-estado">Se está generando el juego</h2>
          <p role="status">Se están escribiendo y comprobando los desafíos a partir de tu material. Suele tardar menos de un minuto.</p>
          <progress aria-label="Generando el juego" />
          <p className="ayuda">Puedes esperar aquí o volver más tarde: la generación continúa aunque salgas.</p>
          {falloSondeo && (
            <Aviso tono="atencion" titulo="No se pudo consultar el avance">
              <p>{falloSondeo} Se seguirá intentando.</p>
            </Aviso>
          )}
        </section>
      )}

      {actual.estado === 'generacion_fallida' && (
        <section className="estado-panel estado-panel-problema" aria-labelledby="juego-estado">
          <h2 id="juego-estado">No se pudo generar el juego</h2>
          <p>{actual.mensaje_estado ?? 'La generación falló. Puedes intentarlo otra vez.'}</p>
          <div className="acciones">
            <button type="button" className="boton boton-principal" disabled={ocupado} onClick={() => void hacer(async () => recibir(await api.regenerarJuego(actual.id)))}>
              <Icono nombre="repetir" />
              {ocupado ? 'Enviando…' : 'Generar de nuevo'}
            </button>
          </div>
        </section>
      )}

      {actual.estado === 'archivado' && (
        <section className="estado-panel" aria-labelledby="juego-estado">
          <h2 id="juego-estado">Juego archivado</h2>
          <p>Ya no aparece en el material ni lo ve ningún estudiante.</p>
        </section>
      )}

      {editable && !borrador && (
        <Aviso tono="atencion" titulo="Este juego no tiene contenido">
          <p>Genera el juego de nuevo desde las opciones del final de la página.</p>
        </Aviso>
      )}

      {editable && borrador && (
        <>
          {actual.problemas.length > 0 && (
            <section className="aviso aviso-atencion" aria-labelledby="problemas-titulo">
              <Icono nombre="alerta" />
              <div className="aviso-cuerpo">
                <h2 id="problemas-titulo" className="aviso-titulo">
                  Antes de aprobar: {plural(actual.problemas.length, 'cosa por resolver', 'cosas por resolver')}
                </h2>
                <ul className="problemas">
                  {actual.problemas.map((problema, indice) => {
                    const lugar = problema.desafio_id ? lugarDelDesafio(borrador, problema.desafio_id) : null;
                    return (
                      <li key={indice}>
                        <span>{problema.mensaje}</span>
                        {problema.desafio_id && lugar && (
                          <button type="button" className="boton-enlace" onClick={() => verDesafio(problema.desafio_id as string)}>
                            Ir al desafío ({lugar.texto})
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </section>
          )}

          <section className="hoja" aria-labelledby="probar-titulo">
            <h2 id="probar-titulo">Probar el juego</h2>
            <p>
              Juégalo como lo verá un estudiante. {actual.probado_por_docente ? 'Ya lo jugaste entero.' : 'Para poder aprobarlo hay que jugarlo entero al menos una vez.'}{' '}
              Si guardas cambios después, habrá que probarlo de nuevo.
            </p>
            {avisoPrueba && (
              <Aviso tono={avisoPrueba.tono}>
                <p>{avisoPrueba.texto}</p>
              </Aviso>
            )}
            <div className="acciones">
              <button ref={botonProbar} type="button" className="boton boton-principal boton-grande" disabled={bloqueado} onClick={() => setPrueba({ cuenta: !sucio })}>
                Probar el juego entero
              </button>
              {sucio && <span className="ayuda">Tienes cambios sin guardar: puedes probarlos, pero la prueba solo cuenta con el juego guardado.</span>}
            </div>
          </section>

          <p className="entrada ed-entrada">
            Revisa cada desafío y cambia lo que haga falta. También puedes añadir desafíos tuyos o eliminar los que no te sirvan.
            {actual.estado !== 'en_revision' && ' Este juego ya está aprobado: si guardas cambios, vuelve a revisión.'}
          </p>

          {usaFormulas(actual.materia, borrador) && (
            <details className="consejo">
              <summary>Consejo: ¿cómo escribo una fracción?</summary>
              <div className="consejo-cuerpo">
                <p>
                  Solo hace falta en las casillas que se llaman «Fórmula». Ahí se escribe con unos códigos para que el estudiante vea la fracción bien dibujada, con su raya:
                </p>
                <ul className="consejo-ejemplos">
                  <li>
                    <span>Para mostrar un medio, escribe</span> <code>\frac{'{1}{2}'}</code>
                  </li>
                  <li>
                    <span>Para mostrar 3 × 4, escribe</span> <code>3 \times 4</code>
                  </li>
                  <li>
                    <span>Para mostrar una casilla vacía que hay que completar, escribe</span> <code>\square</code>
                  </li>
                </ul>
                <p>Si no necesitas una fórmula, deja esa casilla vacía y usa la casilla «Texto».</p>
              </div>
            </details>
          )}

          <Editor
            key={version}
            juego={borrador}
            fuente={actual.fuente}
            mecanicas={mecanicas}
            disabled={bloqueado}
            abierto={abierto}
            onAbrir={abrir}
            onCambio={editar}
            onProbar={(nivel, desafio_id) => setPrueba({ inicio: { nivel, desafio_id }, cuenta: false })}
          />

          <Publicar detalle={actual} sucio={sucio} onPublicado={recibir} />

          {actual.estado === 'publicado' && <Resultados juegoId={actual.id} juego={borrador} onVerDesafio={verDesafio} />}
        </>
      )}

      {actual.estado !== 'archivado' && <Versiones key={actual.id} detalle={actual} puedeCrear={editable} disabled={bloqueado} />}

      {actual.estado !== 'archivado' && actual.estado !== 'generando' && (
        <div className="zona-archivar acciones">
          {editable && (
            <BotonConfirmar
              texto="Generar de nuevo desde cero"
              icono="repetir"
              pregunta="¿Descartar este contenido y generar el juego otra vez? Se pierde todo lo que hayas editado."
              textoConfirmar="Sí, generar de nuevo"
              clase="boton boton-discreto-peligro"
              disabled={bloqueado}
              onConfirmar={() => void hacer(async () => recibir(await api.regenerarJuego(actual.id)))}
            />
          )}
          <BotonConfirmar
            texto="Archivar este juego"
            pregunta="¿Archivar este juego? Se retira de las aulas y deja de aparecer en el material."
            textoConfirmar="Sí, archivar"
            clase="boton boton-discreto-peligro"
            disabled={bloqueado}
            onConfirmar={() =>
              void hacer(async () => {
                await api.archivarJuego(actual.id);
                // Archivar descarta también lo que no se guardó: se sale sin preguntar.
                irSinPreguntar(enlaces.material(actual.material_id));
              })
            }
          />
        </div>
      )}

      {editable && (incompletos.length > 0 || errorGuardar) && (
        <div key={intento}>
          {incompletos.length > 0 && (
            <Aviso titulo="No se guardó: hay cosas a medias" traer>
              <ul className="problemas">
                  {incompletos.map((problema, indice) => (
                    <li key={indice}>
                      <span>{problema.mensaje}</span>
                      {problema.desafio_id && (
                        <button type="button" className="boton-enlace" onClick={() => verDesafio(problema.desafio_id as string)}>
                          Ir al desafío
                        </button>
                      )}
                    </li>
                  ))}
              </ul>
            </Aviso>
          )}
          {errorGuardar && (
            <Aviso titulo="No se guardaron los cambios" detalles={errorGuardar.detalles} traer>
              <p>{errorGuardar.mensaje}</p>
            </Aviso>
          )}
        </div>
      )}

      {editable && borrador && (sucio || guardado) && (
        <div className="confirmar-barra">
          <div className="confirmar-fila">
            <p className="confirmar-resumen" role="status">
              {sucio
                ? actual.estado === 'en_revision'
                  ? 'Tienes cambios sin guardar.'
                  : 'Tienes cambios sin guardar. Al guardarlos, el juego vuelve a revisión.'
                : 'Cambios guardados.'}
            </p>
            {sucio && (
              <div className="acciones">
                <button type="button" className="boton" disabled={bloqueado} onClick={descartar}>
                  Descartar
                </button>
                <button type="button" className="boton boton-principal boton-grande" disabled={bloqueado} onClick={() => void guardar()}>
                  {guardando ? 'Guardando…' : 'Guardar cambios'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {guardia.destino !== null && (
        <DialogoSalida
          guardando={guardando}
          onQuedarse={guardia.quedarse}
          onSalir={guardia.salir}
          onGuardarYSalir={async () => {
            if (await guardar()) guardia.salir();
            else guardia.quedarse();
          }}
        />
      )}

      {prueba && borrador && <Prueba juego={borrador} inicio={prueba.inicio} onTerminar={terminarPrueba} />}
    </div>
  );
}

interface PropsSalida {
  guardando: boolean;
  onQuedarse: () => void;
  onSalir: () => void;
  onGuardarYSalir: () => Promise<void>;
}

/** Pregunta, dentro de la página, qué hacer con los cambios sin guardar antes de salir. */
function DialogoSalida({ guardando, onQuedarse, onSalir, onGuardarYSalir }: PropsSalida) {
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const elemento = dialogo.current;
    if (elemento && !elemento.open) elemento.showModal();
    return () => {
      if (elemento?.open) elemento.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogo}
      className="dialogo-salida"
      aria-labelledby="salida-titulo"
      onCancel={(evento) => {
        evento.preventDefault();
        onQuedarse();
      }}
    >
      <h2 id="salida-titulo">Tienes cambios sin guardar</h2>
      <p>Si sales ahora, se pierde lo que editaste desde la última vez que guardaste.</p>
      <div className="acciones">
        <button type="button" className="boton boton-principal" disabled={guardando} onClick={() => void onGuardarYSalir()}>
          {guardando ? 'Guardando…' : 'Guardar y salir'}
        </button>
        <button type="button" className="boton" disabled={guardando} onClick={onQuedarse}>
          Seguir editando
        </button>
        <button type="button" className="boton boton-discreto-peligro" disabled={guardando} onClick={onSalir}>
          Salir sin guardar
        </button>
      </div>
    </dialog>
  );
}
