// Motor de juego de Wiñay SCAN AI: interpreta un Juego descrito como datos y lo hace jugable.
// La plantilla pone el mundo (plantillas/), cada desafío su mecánica (mecanicas/) y el escenario
// la ambientación (escenarios.tsx). Quién acierta lo decide evaluar() o, en una partida, el servidor.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType, KeyboardEvent, ReactNode, RefObject } from 'react';
import { evaluar } from '../../../compartido/evaluar.ts';
import type {
  Desafio, Juego, PropsReproductor, Recurso, Respuesta, ResultadoIntento, ResumenDesafio,
} from '../../../compartido/juego.ts';
import { FondoEscenario, claveEscenario } from './escenarios.tsx';
import { MECANICAS, SE_ENTREGA_SOLA } from './mecanicas/indice.ts';
import { modeloDisponible } from './mecanicas/Simulacion.tsx';
import { plantillaDe } from './plantillas/indice.ts';
import type { Paso, Plantilla, PropsMecanica, Reaccion } from './tipos.ts';
import './juego.css';

type Fase =
  | { tipo: 'presentacion' }
  | { tipo: 'nivel'; n: number }
  | { tipo: 'desafio'; n: number; d: number }
  | { tipo: 'cierre_nivel'; n: number }
  | { tipo: 'final' }
  | { tipo: 'cerrado' };

type Personajes = NonNullable<Juego['configuracion']['personajes']>;

/** Los botones toman el relieve del sistema visual común (tema.css). */
const BOTON_ORO = 'jg-boton jg-boton-principal ek-boton ek-boton-oro';

function faseInicial(juego: Juego, inicio: PropsReproductor['inicio']): Fase {
  if (!inicio) return { tipo: 'presentacion' };
  const n = juego.niveles.findIndex((nivel) => nivel.numero === inicio.nivel);
  if (n < 0) return { tipo: 'presentacion' };
  const d = inicio.desafio_id ? juego.niveles[n]!.desafios.findIndex((x) => x.id === inicio.desafio_id) : -1;
  return d >= 0 ? { tipo: 'desafio', n, d } : { tipo: 'nivel', n };
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const quedan = (n: number) => (n === 1 ? 'Te queda 1 intento.' : `Te quedan ${n} intentos.`);

export function Reproductor({ juego, modo, resolverRecurso, alIntentar, alTerminar, inicio, nombreJugador }: PropsReproductor) {
  const plantilla = plantillaDe(juego.plantilla.clave);
  const escenario = claveEscenario(juego.configuracion.escenario);
  const accesibilidad = juego.configuracion.accesibilidad ?? {};
  const personajes: Personajes = juego.configuracion.personajes ?? [];
  const guia = personajes.find((p) => p.rol === 'guia') ?? personajes.find((p) => p.rol === 'narrador');
  const niveles = juego.niveles;
  const plano = useMemo(() => juego.niveles.flatMap((nivel, n) => nivel.desafios.map((desafio, d) => ({ desafio, n, d }))), [juego]);

  const [fase, setFase] = useState<Fase>(() => faseInicial(juego, inicio));
  /** id de desafío -> si se resolvió. Solo están los ya cerrados. */
  const [cerrados, setCerrados] = useState<Record<string, boolean>>({});
  const [reaccion, setReaccion] = useState<Reaccion | null>(null);
  const [enPausa, setEnPausa] = useState(false);
  /** Intentos que quedan en el desafío en curso; null = todos. Solo informa: lo pinta la barra superior. */
  const [intentosQuedan, setIntentosQuedan] = useState<number | null>(null);
  const botonPausa = useRef<HTMLButtonElement>(null);
  const [anuncio, setAnuncio] = useState('');
  const resumenes = useRef<Record<string, ResumenDesafio>>({});
  const avisado = useRef(false);
  const sello = useRef(0);
  const titulo = useRef<HTMLHeadingElement>(null);
  const primerDibujo = useRef(true);

  const anunciar = useCallback((texto: string) => {
    // El espacio final alterna para que un mensaje repetido se vuelva a leer.
    setAnuncio((previo) => (previo === texto ? `${texto} ` : texto));
  }, []);

  // Al cambiar de pantalla, el foco va a su título: así se lee y el teclado sigue desde ahí.
  useEffect(() => {
    if (primerDibujo.current) {
      primerDibujo.current = false;
      return;
    }
    titulo.current?.focus();
  }, [fase]);

  function terminar(completo: boolean) {
    if (avisado.current) return;
    avisado.current = true;
    const desafios = plano.map((p) => resumenes.current[p.desafio.id]).filter((r): r is ResumenDesafio => !!r);
    setEnPausa(false);
    setFase({ tipo: 'cerrado' });
    alTerminar({ completo, desafios });
  }

  function ir(nueva: Fase) {
    setReaccion(null);
    setIntentosQuedan(null);
    setFase(nueva);
  }
  function entrarANivel(n: number) {
    const nivel = niveles[n];
    if (!nivel) return ir({ tipo: 'final' });
    // Con un solo nivel y sin introducción, la pantalla de nivel no aporta nada.
    if (niveles.length === 1 && !nivel.introduccion) return nivel.desafios.length ? ir({ tipo: 'desafio', n, d: 0 }) : ir({ tipo: 'final' });
    ir({ tipo: 'nivel', n });
  }
  function trasDesafio(n: number, d: number) {
    if (d + 1 < niveles[n]!.desafios.length) return ir({ tipo: 'desafio', n, d: d + 1 });
    if (niveles.length === 1) return ir({ tipo: 'final' });
    ir({ tipo: 'cierre_nivel', n });
  }

  const registrar = useCallback((resumen: ResumenDesafio, cerrado: boolean, nueva: Omit<Reaccion, 'sello'> | null) => {
    resumenes.current[resumen.desafio_id] = resumen;
    if (cerrado) setCerrados((c) => ({ ...c, [resumen.desafio_id]: resumen.resuelto }));
    if (nueva) setReaccion({ ...nueva, sello: ++sello.current });
  }, []);

  // ---------------------------------------------------------------- estado del mundo

  const actual = (() => {
    const indiceDe = (n: number, d: number) => plano.findIndex((p) => p.n === n && p.d === d);
    if (fase.tipo === 'desafio') return indiceDe(fase.n, fase.d);
    if (fase.tipo === 'nivel') return Math.max(0, indiceDe(fase.n, 0));
    if (fase.tipo === 'cierre_nivel') return indiceDe(fase.n, niveles[fase.n]!.desafios.length - 1);
    return fase.tipo === 'presentacion' ? 0 : plano.length - 1;
  })();
  const pasos: Paso[] = plano.map((p, i) => ({
    estado: p.desafio.id in cerrados ? (cerrados[p.desafio.id] ? 'resuelto' : 'no_resuelto') : i === actual && fase.tipo === 'desafio' ? 'actual' : 'pendiente',
    alAcertar: p.desafio.evento_juego.al_acertar,
  }));
  const hechos = Object.keys(cerrados).length;
  const aciertos = Object.values(cerrados).filter(Boolean).length;
  const escena = plano.length > 0 && <plantilla.Escena pasos={pasos} actual={Math.max(0, actual)} reaccion={reaccion} />;

  // ---------------------------------------------------------------- pantallas

  let pantalla: ReactNode;
  if (fase.tipo === 'presentacion') {
    pantalla = (
      <section className="jg-tarjeta jg-portada jg-portada-inicio">
        <Emblema tipo="inicio" />
        {nombreJugador && <p className="jg-sobretitulo">Hola, {nombreJugador}</p>}
        <h1 className="jg-titulo" ref={titulo} tabIndex={-1}>{juego.titulo}</h1>
        {juego.descripcion && <p className="jg-bajada">{juego.descripcion}</p>}
        {juego.narrativa?.premisa && <Habla personaje={guia} resolverRecurso={resolverRecurso}>{juego.narrativa.premisa}</Habla>}
        <p className="jg-datos">{plural(niveles.length, 'nivel', 'niveles')} · {plural(plano.length, 'desafío', 'desafíos')} · sin prisa: aquí no hay reloj</p>
        <div className="jg-acciones">
          <button type="button" className={BOTON_ORO} onClick={() => entrarANivel(0)}>Empezar<Flecha /></button>
        </div>
      </section>
    );
  } else if (fase.tipo === 'nivel') {
    const nivel = niveles[fase.n]!;
    pantalla = (
      <section className="jg-tarjeta jg-portada jg-portada-nivel">
        <Emblema tipo="nivel" numero={fase.n + 1} />
        <p className="jg-sobretitulo">Nivel {fase.n + 1} de {niveles.length}</p>
        <h1 className="jg-titulo" ref={titulo} tabIndex={-1}>{nivel.titulo}</h1>
        {nivel.introduccion && <Habla personaje={guia} resolverRecurso={resolverRecurso}>{nivel.introduccion}</Habla>}
        <div className="jg-acciones">
          <button
            type="button" className={BOTON_ORO}
            onClick={() => (nivel.desafios.length ? ir({ tipo: 'desafio', n: fase.n, d: 0 }) : ir({ tipo: 'cierre_nivel', n: fase.n }))}
          >
            Entrar<Flecha />
          </button>
        </div>
      </section>
    );
  } else if (fase.tipo === 'desafio') {
    const nivel = niveles[fase.n]!;
    const desafio = nivel.desafios[fase.d]!;
    pantalla = (
      <VistaDesafio
        key={desafio.id}
        desafio={desafio}
        plantilla={plantilla}
        rotulo={`${plantilla.paso} ${actual + 1} de ${plano.length}`}
        intentosMax={Math.max(1, juego.puntuacion.intentos_por_desafio)}
        personajes={personajes}
        leerEnVoz={accesibilidad.lectura_en_voz_alta === true}
        tituloRef={titulo}
        resolverRecurso={resolverRecurso}
        alIntentar={alIntentar}
        alRegistrar={registrar}
        alGastarIntento={setIntentosQuedan}
        alContinuar={() => trasDesafio(fase.n, fase.d)}
        anunciar={anunciar}
      />
    );
  } else if (fase.tipo === 'cierre_nivel') {
    const nivel = niveles[fase.n]!;
    const logrados = nivel.desafios.filter((x) => cerrados[x.id]).length;
    // Se cuentan los jugados: con `inicio` se puede haber entrado a mitad de nivel.
    const total = nivel.desafios.filter((x) => x.id in cerrados).length;
    const superado = total === 0 || (logrados / total) * 100 >= nivel.criterio_superacion.aciertos_min_pct - 1e-9;
    const ultimo = fase.n + 1 >= niveles.length;
    pantalla = (
      <section className="jg-tarjeta jg-portada jg-portada-cierre">
        <Emblema tipo={superado ? 'estrella' : 'animo'} />
        <p className="jg-sobretitulo">Nivel {fase.n + 1} terminado</p>
        <h1 className="jg-titulo" ref={titulo} tabIndex={-1}>{nivel.titulo}</h1>
        <p className="jg-marcador"><strong>{logrados}</strong> de {total} {total === 1 ? 'desafío resuelto' : 'desafíos resueltos'}</p>
        <p className="jg-bajada">
          {superado ? 'Nivel superado. Buen trabajo.' : 'Algunos se resistieron, y no pasa nada: ya viste cómo se resuelven.'}
        </p>
        <div className="jg-acciones">
          <button type="button" className={BOTON_ORO} onClick={() => (ultimo ? ir({ tipo: 'final' }) : entrarANivel(fase.n + 1))}>
            {ultimo ? 'Ver el final' : 'Siguiente nivel'}<Flecha />
          </button>
        </div>
      </section>
    );
  } else if (fase.tipo === 'final') {
    pantalla = (
      <section className="jg-tarjeta jg-portada jg-portada-final">
        <Emblema tipo="trofeo" />
        <p className="jg-sobretitulo">Fin del juego</p>
        <h1 className="jg-titulo" ref={titulo} tabIndex={-1}>{juego.titulo}</h1>
        {juego.narrativa?.cierre && <Habla personaje={guia} resolverRecurso={resolverRecurso}>{juego.narrativa.cierre}</Habla>}
        <p className="jg-marcador"><strong>{aciertos}</strong> de {hechos} {hechos === 1 ? 'desafío resuelto' : 'desafíos resueltos'}</p>
        {juego.objetivos.length > 0 && (
          <div className="jg-practicado">
            <h2>Lo que practicaste</h2>
            <ul>{juego.objetivos.map((o) => <li key={o.id}>{o.descripcion}</li>)}</ul>
          </div>
        )}
        {modo === 'vista_previa' && <p className="jg-ayuda jg-ayuda-chica">Vista previa: no se registró nada.</p>}
        <div className="jg-acciones">
          <button type="button" className={BOTON_ORO} onClick={() => terminar(true)}>Terminar</button>
        </div>
      </section>
    );
  } else {
    pantalla = (
      <section className="jg-tarjeta jg-portada jg-portada-cerrado">
        <h1 className="jg-titulo" ref={titulo} tabIndex={-1}>Juego cerrado</h1>
        <p className="jg-bajada">Ya puedes volver.</p>
      </section>
    );
  }

  const nivelVisible = 'n' in fase ? fase.n : null;
  const intentosMax = Math.max(1, juego.puntuacion.intentos_por_desafio);
  const enDesafio = fase.tipo === 'desafio';
  const subtitulo = nivelVisible !== null && niveles.length > 1 ? `Nivel ${nivelVisible + 1} de ${niveles.length}` : '';

  return (
    <div className={`jg jg-pl-${plantilla.clave} jg-esc-${escenario} jg-fase-${fase.tipo}${accesibilidad.alto_contraste ? ' jg-contraste' : ''}`}>
      <FondoEscenario clave={escenario} />
      <header className="jg-cabecera">
        <div className="jg-cabecera-texto">
          <span className="jg-cabecera-titulo">{juego.titulo}</span>
          {(subtitulo || modo === 'vista_previa') && (
            <span className="jg-cabecera-nivel">
              {modo === 'vista_previa' && <span className="jg-etiqueta">Vista previa</span>}
              {subtitulo && ` ${subtitulo}`}
            </span>
          )}
        </div>
      </header>
      {/* El mundo se queda arriba mientras se juega: con él van los corazones, el avance y la pausa. */}
      {fase.tipo !== 'cerrado' && (
        <div className="jg-mundo">
          <div className="jg-marcadores">
            {enDesafio && <Vidas total={intentosMax} quedan={Math.min(intentosMax, intentosQuedan ?? intentosMax)} />}
            <div className="jg-avance">
              <div
                className="jg-progreso" role="progressbar" aria-label="Avance del juego"
                aria-valuemin={0} aria-valuemax={plano.length} aria-valuenow={hechos} aria-valuetext={`${hechos} de ${plano.length} desafíos`}
              >
                <span style={{ width: `${plano.length ? (hechos / plano.length) * 100 : 0}%` }} />
              </div>
              <span className="jg-avance-cuenta" aria-hidden="true">
                <Estrella />
                {hechos}/{plano.length}
              </span>
            </div>
            <button type="button" className="jg-boton-ronda jg-boton-pausa" ref={botonPausa} aria-label="Pausa" aria-haspopup="dialog" onClick={() => setEnPausa(true)}>
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><rect x="5.5" y="4.5" width="4.6" height="15" rx="1.8" fill="currentColor" /><rect x="13.9" y="4.5" width="4.6" height="15" rx="1.8" fill="currentColor" /></svg>
            </button>
          </div>
          {escena}
        </div>
      )}
      <main className="jg-cuerpo">{pantalla}</main>
      <div className="jg-oculto" aria-live="polite" role="status">{anuncio}</div>
      {enPausa && (
        <PanelPausa
          alSeguir={() => {
            setEnPausa(false);
            botonPausa.current?.focus();
          }}
          alSalir={() => terminar(false)}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------------ un desafío

interface PropsVistaDesafio {
  desafio: Desafio;
  plantilla: Plantilla;
  rotulo: string;
  intentosMax: number;
  personajes: Personajes;
  leerEnVoz: boolean;
  tituloRef: RefObject<HTMLHeadingElement | null>;
  resolverRecurso(recurso: Recurso): string | null;
  alIntentar: PropsReproductor['alIntentar'];
  alRegistrar(resumen: ResumenDesafio, cerrado: boolean, reaccion: Omit<Reaccion, 'sello'> | null): void;
  /** Tras un fallo: cuántos intentos quedan (para los corazones de la barra superior). */
  alGastarIntento(quedan: number): void;
  alContinuar(): void;
  anunciar(texto: string): void;
}

function VistaDesafio(props: PropsVistaDesafio) {
  const { desafio, plantilla, intentosMax, alIntentar, alRegistrar, anunciar } = props;
  const pistas = desafio.pistas ?? [];
  const Mecanica = MECANICAS[desafio.mecanica] as ComponentType<PropsMecanica> | undefined;
  const jugable = !!Mecanica && (desafio.mecanica !== 'simulacion' || modeloDisponible(desafio.datos.modelo));

  const [respuesta, setRespuesta] = useState<Respuesta | null>(null);
  const [estado, setEstado] = useState<'jugando' | 'comprobando' | 'terminado'>('jugando');
  const [errorRed, setErrorRed] = useState(false);
  const [ultimo, setUltimo] = useState<ResultadoIntento | null>(null);
  const [intentos, setIntentos] = useState(0);
  /** Pistas a la vista y, de ellas, cuántas pidió el jugador (las que regala un fallo no cuentan). */
  const [pistasVistas, setPistasVistas] = useState(0);
  const [pistasPedidas, setPistasPedidas] = useState(0);
  const pendiente = useRef<Respuesta | null>(null);
  const ocupado = useRef(false);
  const vivo = useRef(true);
  const inicio = useRef(0);
  const continuar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    vivo.current = true;
    inicio.current = performance.now();
    return () => {
      vivo.current = false;
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    if (estado === 'terminado') continuar.current?.focus();
  }, [estado]);

  const alCambiar = useCallback((r: Respuesta | null) => setRespuesta(r), []);

  async function comprobar(entregada: Respuesta | null) {
    if (!entregada || ocupado.current || estado === 'terminado') return;
    ocupado.current = true;
    pendiente.current = entregada;
    setErrorRed(false);
    setEstado('comprobando');
    const tiempo_ms = Math.round(performance.now() - inicio.current);
    let resultado: ResultadoIntento;
    try {
      if (alIntentar) {
        resultado = await alIntentar(desafio, entregada, { pistas_usadas: pistasPedidas, tiempo_ms });
      } else {
        const intento = intentos + 1;
        resultado = { ...evaluar(desafio, entregada), intento, intentos_restantes: Math.max(0, intentosMax - intento) };
      }
    } catch {
      ocupado.current = false;
      if (!vivo.current) return;
      setErrorRed(true);
      setEstado('jugando');
      anunciar('No se pudo comprobar. Tu respuesta sigue aquí: puedes reintentar.');
      return;
    }
    ocupado.current = false;
    if (!vivo.current) return;
    pendiente.current = null;
    const cerrado = resultado.correcto || resultado.intentos_restantes <= 0;
    setUltimo(resultado);
    setIntentos(resultado.intento);
    setEstado(cerrado ? 'terminado' : 'jugando');
    if (!resultado.correcto) props.alGastarIntento(Math.max(0, resultado.intentos_restantes));
    alRegistrar(
      { desafio_id: desafio.id, resuelto: resultado.correcto, intentos: resultado.intento, pistas_usadas: pistasPedidas, tiempo_ms },
      cerrado,
      resultado.correcto ? { tipo: 'acierto', evento: desafio.evento_juego.al_acertar } : { tipo: 'fallo', evento: desafio.evento_juego.al_fallar },
    );
    if (resultado.correcto) {
      anunciar(`Correcto. ${fraseAcierto(plantilla, desafio)} ${desafio.explicacion}`);
    } else if (cerrado) {
      anunciar(`Esta vez no salió. ${resultado.retroalimentacion ?? ''} ${desafio.explicacion}`);
    } else {
      const regalo = desafio.evento_juego.al_fallar === 'mostrar_pista' && pistasVistas < pistas.length;
      if (regalo) setPistasVistas((v) => v + 1);
      anunciar(`Todavía no. ${resultado.retroalimentacion ?? ''} ${regalo ? `Pista: ${pistas[pistasVistas]}` : ''} ${quedan(resultado.intentos_restantes)}`);
    }
  }

  function pedirPista() {
    if (pistasVistas >= pistas.length) return;
    anunciar(`Pista: ${pistas[pistasVistas]}`);
    setPistasVistas((v) => v + 1);
    setPistasPedidas((p) => p + 1);
  }

  function saltar() {
    alRegistrar({ desafio_id: desafio.id, resuelto: false, intentos: 0, pistas_usadas: 0, tiempo_ms: Math.round(performance.now() - inicio.current) }, true, null);
    props.alContinuar();
  }

  const terminado = estado === 'terminado';
  const comprobando = estado === 'comprobando';
  const seEntregaSola = SE_ENTREGA_SOLA.includes(desafio.mecanica);

  return (
    <section className="jg-desafio">
      <div className="jg-instruccion">
        <p className="jg-sobretitulo">{props.rotulo}</p>
        <div className="jg-instruccion-fila">
          <h1 ref={props.tituloRef} tabIndex={-1}>{desafio.instruccion}</h1>
          {props.leerEnVoz && <BotonLeer texto={desafio.instruccion} />}
        </div>
      </div>

      <div className={`jg-mecanica jg-mecanica-${desafio.mecanica}`}>
        {Mecanica
          ? (
            <Mecanica
              desafio={desafio}
              intento={terminado ? intentos - 1 : intentos}
              bloqueado={terminado || comprobando}
              personajes={props.personajes}
              resolverRecurso={props.resolverRecurso}
              alCambiar={alCambiar}
              alEntregar={comprobar}
              anunciar={anunciar}
            />
          )
          : <p className="jg-aviso-neutro">Este tipo de desafío todavía no está disponible en esta versión del juego.</p>}
      </div>

      {pistasVistas > 0 && (
        <ol className="jg-pistas" aria-label="Pistas">
          {pistas.slice(0, pistasVistas).map((p, i) => (
            <li key={i}>
              <Icono tipo="pista" />
              <span><strong>Pista {i + 1}.</strong> {p}</span>
            </li>
          ))}
        </ol>
      )}

      {errorRed && (
        <div className="jg-aviso jg-aviso-red">
          <Icono tipo="red" />
          <div className="jg-aviso-texto">
            <p><strong>No se pudo comprobar.</strong> Revisa la conexión. Tu respuesta sigue aquí.</p>
            <button type="button" className="jg-boton ek-boton ek-boton-azul" onClick={() => comprobar(pendiente.current ?? respuesta)}>Reintentar</button>
          </div>
        </div>
      )}

      {ultimo && !ultimo.correcto && !terminado && !errorRed && (
        <div key={intentos} className="jg-aviso jg-aviso-casi jg-aviso-fallo">
          <Icono tipo="otra_vez" />
          <div className="jg-aviso-texto">
            <p><strong>Todavía no.</strong> {plantilla.alFallar} Prueba otra vez.</p>
            {ultimo.retroalimentacion && <p>{ultimo.retroalimentacion}</p>}
            <p className="jg-aviso-nota">{quedan(ultimo.intentos_restantes)}</p>
          </div>
        </div>
      )}

      {terminado && ultimo && (
        <div className={`jg-aviso ${ultimo.correcto ? 'jg-aviso-bien' : 'jg-aviso-casi jg-aviso-cierre'}`}>
          <Icono tipo={ultimo.correcto ? 'bien' : 'animo'} />
          <div className="jg-aviso-texto">
            {ultimo.correcto
              ? <p><strong>¡Correcto!</strong> {fraseAcierto(plantilla, desafio)}</p>
              : <p><strong>Esta vez no salió, y no pasa nada.</strong> Mira cómo se resuelve y sigue adelante.</p>}
            {!ultimo.correcto && ultimo.retroalimentacion && <p>{ultimo.retroalimentacion}</p>}
            <p className="jg-explicacion"><strong>Por qué:</strong> {desafio.explicacion}</p>
          </div>
        </div>
      )}

      <div className="jg-acciones">
        {!jugable && <button type="button" className={BOTON_ORO} onClick={saltar}>Seguir con el siguiente</button>}
        {jugable && !terminado && pistas.length > 0 && (
          <button type="button" className="jg-boton jg-boton-pista ek-boton" disabled={comprobando || pistasVistas >= pistas.length} onClick={pedirPista}>
            <Icono tipo="pista" />
            {pistasVistas >= pistas.length ? 'No hay más pistas' : pistasVistas === 0 ? 'Pedir una pista' : 'Otra pista'}
          </button>
        )}
        {jugable && !terminado && !seEntregaSola && (
          <button type="button" className={BOTON_ORO} disabled={!respuesta || comprobando} onClick={() => comprobar(respuesta)}>
            {comprobando ? 'Comprobando…' : 'Comprobar'}
          </button>
        )}
        {jugable && !terminado && seEntregaSola && comprobando && <p className="jg-ayuda jg-ayuda-clara">Comprobando…</p>}
        {terminado && <button type="button" className={BOTON_ORO} ref={continuar} onClick={props.alContinuar}>Continuar<Flecha /></button>}
      </div>
    </section>
  );
}

function fraseAcierto(plantilla: Plantilla, desafio: Desafio): string {
  const evento = desafio.evento_juego.al_acertar;
  return evento === 'ninguno' ? '' : plantilla.alAcertar[evento] ?? plantilla.alAcertar.otro;
}

// ------------------------------------------------------------------ piezas pequeñas

function BotonLeer({ texto }: { texto: string }) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  return (
    <button
      type="button" className="jg-boton-icono jg-boton-leer" aria-label="Escuchar la instrucción"
      onClick={() => {
        const voz = new SpeechSynthesisUtterance(texto);
        voz.lang = document.documentElement.lang || 'es';
        voz.rate = 0.95;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(voz);
      }}
    >
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
        <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
  );
}

/** Burbuja con lo que dice el personaje guía (o el narrador, si no hay guía). */
function Habla({ personaje, resolverRecurso, children }: { personaje: Personajes[number] | undefined; resolverRecurso(r: Recurso): string | null; children: ReactNode }) {
  const retrato = personaje ? resolverRecurso(personaje.recurso) : null;
  return (
    <div className="jg-habla">
      {personaje && (
        <div className="jg-habla-quien">
          {retrato ? <img className="jg-retrato" src={retrato} alt="" /> : <Robot className="jg-retrato" />}
          {personaje.nombre && <span>{personaje.nombre}</span>}
        </div>
      )}
      <p className="jg-habla-texto">{children}</p>
    </div>
  );
}

/** El personaje guía por defecto: un robot amable, dibujado aquí mismo. */
function Robot({ className }: { className?: string }) {
  return (
    <svg className={`jg-robot${className ? ` ${className}` : ''}`} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <circle cx="32" cy="32" r="31" className="jg-robot-halo" />
      <path d="M32 14V8" className="jg-robot-antena" />
      <circle cx="32" cy="7" r="3.6" className="jg-robot-luz" />
      <rect x="8" y="23" width="6" height="12" rx="3" className="jg-robot-oreja" />
      <rect x="50" y="23" width="6" height="12" rx="3" className="jg-robot-oreja" />
      <path d="M17 64c0-11 6-16 15-16s15 5 15 16z" className="jg-robot-cuerpo" />
      <circle cx="32" cy="57" r="3" className="jg-robot-luz" />
      <rect x="12" y="13" width="40" height="32" rx="14" className="jg-robot-cabeza" />
      <rect x="17" y="19" width="30" height="19" rx="9.5" className="jg-robot-visor" />
      <circle cx="25.5" cy="27" r="3.6" className="jg-robot-ojo" />
      <circle cx="38.5" cy="27" r="3.6" className="jg-robot-ojo" />
      <path d="M27.5 32.6q4.5 3 9 0" className="jg-robot-boca" />
    </svg>
  );
}

const TRAZO_ESTRELLA = 'M12 2.6l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6-5.9-3.2-5.9 3.2 1.2-6.6-4.8-4.6 6.6-.9z';

function Estrella() {
  return <svg className="jg-estrella" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={TRAZO_ESTRELLA} /></svg>;
}

function Flecha() {
  return <svg className="jg-flecha" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8 5l10 7-10 7z" fill="currentColor" /></svg>;
}

/** Intentos que quedan en el desafío, como corazones. Es información: al agotarse se muestra la explicación y se sigue. */
function Vidas({ total, quedan }: { total: number; quedan: number }) {
  const texto = quedan === 1 ? 'Te queda 1 intento en este desafío' : `Te quedan ${quedan} intentos en este desafío`;
  const corazon = 'M12 20.6C5.2 15.4 2.6 12.2 2.6 8.7 2.6 6 4.7 4 7.3 4c1.8 0 3.5 1 4.7 2.7C13.2 5 14.9 4 16.7 4c2.6 0 4.7 2 4.7 4.7 0 3.5-2.6 6.7-9.4 11.9z';
  const compacto = total > 5;
  return (
    <span className="jg-vidas" role="img" aria-label={texto}>
      {Array.from({ length: compacto ? 1 : total }, (_, i) => (
        <svg key={i} className={`jg-corazon${compacto || i < quedan ? '' : ' jg-corazon-gastado'}`} viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
          <path d={corazon} className="jg-corazon-forma" />
          <path d="M6.2 8.6c0-1.4 1-2.4 2.3-2.4" className="jg-corazon-brillo" />
        </svg>
      ))}
      {compacto && <span className="jg-vidas-numero" aria-hidden="true">{quedan}</span>}
    </span>
  );
}

type TipoIcono = 'bien' | 'otra_vez' | 'animo' | 'pista' | 'red';

const ICONOS: Record<TipoIcono, ReactNode> = {
  bien: <path d="M5.5 12.5l4.2 4.2 8.8-9.4" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />,
  otra_vez: (
    <>
      <path d="M18.5 12a6.5 6.5 0 1 1-2.2-4.9" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M17.6 3.4v4.4h-4.4" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  animo: <path d={TRAZO_ESTRELLA} fill="currentColor" transform="translate(2.4 2.4) scale(0.8)" />,
  pista: (
    <>
      <path d="M12 3.2a6.3 6.3 0 0 0-3.6 11.5c.6.5.9 1 .9 1.7v.4h5.4v-.4c0-.7.3-1.2.9-1.7A6.3 6.3 0 0 0 12 3.2z" fill="currentColor" />
      <path d="M9.8 19.4h4.4M10.6 21.6h2.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  red: (
    <>
      <path d="M12 6v7.2" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="12" cy="17.8" r="1.9" fill="currentColor" />
    </>
  ),
};

function Icono({ tipo }: { tipo: TipoIcono }) {
  return (
    <span className={`jg-icono jg-icono-${tipo}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="24" height="24">{ICONOS[tipo]}</svg>
    </span>
  );
}

/** Dibujo que encabeza la presentación, la entrada y el cierre de nivel, y el final. */
function Emblema({ tipo, numero }: { tipo: 'inicio' | 'nivel' | 'estrella' | 'animo' | 'trofeo'; numero?: number }) {
  if (tipo === 'inicio' || tipo === 'animo') {
    return (
      <div className={`jg-emblema jg-emblema-${tipo}`} aria-hidden="true">
        <Robot />
      </div>
    );
  }
  const rayos = (
    <g className="jg-emblema-rayos">
      {Array.from({ length: 12 }, (_, i) => <path key={i} d="M60 60L54 2h12z" transform={`rotate(${i * 30} 60 60)`} />)}
    </g>
  );
  if (tipo === 'trofeo') {
    return (
      <div className="jg-emblema jg-emblema-trofeo" aria-hidden="true">
        <svg viewBox="0 0 120 120" focusable="false">
          {rayos}
          <path d="M38 34H22c0 16 6 26 20 28M82 34h16c0 16-6 26-20 28" className="jg-trofeo-asa" />
          <path d="M36 24h48v22c0 16-10 27-24 27S36 62 36 46z" className="jg-trofeo-copa" />
          <path d="M44 30h9v18c0 7 2 12 6 16-9-2-15-9-15-19z" className="jg-trofeo-brillo" />
          <path d="M54 72h12v10H54z" className="jg-trofeo-pie" />
          <rect x="40" y="82" width="40" height="12" rx="4" className="jg-trofeo-base" />
          <path d={TRAZO_ESTRELLA} transform="translate(48 34) scale(1)" className="jg-trofeo-estrella" />
          <g className="jg-emblema-chispas">
            <path d={TRAZO_ESTRELLA} transform="translate(8 14) scale(0.7)" />
            <path d={TRAZO_ESTRELLA} transform="translate(96 10) scale(0.8)" />
            <path d={TRAZO_ESTRELLA} transform="translate(100 78) scale(0.55)" />
            <path d={TRAZO_ESTRELLA} transform="translate(6 80) scale(0.5)" />
          </g>
        </svg>
      </div>
    );
  }
  return (
    <div className={`jg-emblema jg-emblema-${tipo}`} aria-hidden="true">
      <svg viewBox="0 0 120 120" focusable="false">
        {rayos}
        <path d={TRAZO_ESTRELLA} transform="translate(12 10) scale(4)" className="jg-emblema-estrella" />
        {numero !== undefined && <text x="60" y="76" textAnchor="middle" className="jg-emblema-numero">{numero}</text>}
      </svg>
    </div>
  );
}

/** Pausa: "Seguir" o "Salir". Salir pide confirmación antes de cerrar el juego. */
function PanelPausa({ alSeguir, alSalir }: { alSeguir(): void; alSalir(): void }) {
  const [confirmando, setConfirmando] = useState(false);
  const ventana = useRef<HTMLDivElement>(null);
  const principal = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    principal.current?.focus();
  }, [confirmando]);

  function alTeclear(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      alSeguir();
      return;
    }
    if (e.key !== 'Tab') return;
    // El foco no sale del panel mientras está abierto.
    const botones = [...(ventana.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    if (botones.length === 0) return;
    const primero = botones[0]!;
    const ultimo = botones[botones.length - 1]!;
    if (e.shiftKey && document.activeElement === primero) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault();
      primero.focus();
    }
  }

  return (
    <div className="jg-velo" onKeyDown={alTeclear}>
      {confirmando ? (
        <div className="jg-ventana" ref={ventana} role="alertdialog" aria-modal="true" aria-labelledby="jg-salir-titulo" aria-describedby="jg-salir-texto">
          <h2 id="jg-salir-titulo">¿Salir del juego?</h2>
          <p id="jg-salir-texto">Puedes volver a jugar cuando quieras.</p>
          <div className="jg-acciones">
            <button type="button" className="jg-boton ek-boton ek-boton-claro" onClick={alSalir}>Sí, salir</button>
            <button type="button" className={BOTON_ORO} ref={principal} onClick={alSeguir}>Seguir jugando</button>
          </div>
        </div>
      ) : (
        <div className="jg-ventana" ref={ventana} role="dialog" aria-modal="true" aria-labelledby="jg-pausa-titulo" aria-describedby="jg-pausa-texto">
          <div className="jg-ventana-insignia" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="30" height="30"><rect x="5.5" y="4.5" width="4.6" height="15" rx="1.8" fill="currentColor" /><rect x="13.9" y="4.5" width="4.6" height="15" rx="1.8" fill="currentColor" /></svg>
          </div>
          <h2 id="jg-pausa-titulo">Juego en pausa</h2>
          <p id="jg-pausa-texto">Tómate el tiempo que necesites: aquí no hay reloj.</p>
          <div className="jg-acciones jg-acciones-columna">
            <button type="button" className={BOTON_ORO} ref={principal} onClick={alSeguir}>
              <Flecha />
              Seguir
            </button>
            <button type="button" className="jg-boton ek-boton ek-boton-claro" onClick={() => setConfirmando(true)}>Salir</button>
          </div>
        </div>
      )}
    </div>
  );
}
