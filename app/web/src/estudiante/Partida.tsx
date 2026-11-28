// Jugar: abre una partida, muestra el reproductor a pantalla completa y, al terminar, el resultado.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import type { JuegoEnAula, PartidaIniciada, ResultadoPartida } from '../../../compartido/api-juegos.ts';
import type { PropsReproductor } from '../../../compartido/juego.ts';
import { Reproductor } from '../juego/Reproductor.tsx';
import { ErrorAula, enviarIntento, iniciarPartida, listarJuegos, mensajeDeError, terminarPartida, urlRecurso } from './api.ts';
import { Cargando, ErrorConReintento, Icono } from './piezas.tsx';
import { Resultado } from './Resultado.tsx';
import { rutaJuego } from './rutas.ts';

/** Repaso que le queda al estudiante en este juego: null si ya no hay; undefined si no se pudo saber. */
type RepasoPendiente = JuegoEnAula['refuerzo'] | undefined;

type Fase =
  | { paso: 'iniciando' }
  /** `sinRepaso`: se pidió un repaso y el servidor dijo (409) que no hay nada que repasar: reintentar no sirve. */
  | { paso: 'error_inicio'; mensaje: string; sinRepaso: boolean }
  | { paso: 'jugando'; partida: PartidaIniciada }
  | { paso: 'terminando'; partida: PartidaIniciada; completo: boolean }
  | { paso: 'error_terminar'; partida: PartidaIniciada; completo: boolean; mensaje: string }
  | { paso: 'resultado'; partida: PartidaIniciada; resultado: ResultadoPartida; repasoPendiente: RepasoPendiente };

interface Props {
  jugador: { id: string; nombre: string };
  publicacionId: string;
  /** Repaso a medida: la partida trae solo los desafíos de lo que a este estudiante le cuesta. */
  repaso?: boolean;
  /** Solo para pruebas: sustituye al reproductor real. */
  motor?: ComponentType<PropsReproductor>;
  alActualizarSaldo?: (xp: number, monedas: number) => void;
}

function VolverAMisJuegos() {
  return (
    <a className="ek-boton ek-boton-azul" href="#/estudiante">
      <Icono nombre="atras" tamano={20} />
      Volver al inicio
    </a>
  );
}

export function Partida({ jugador, publicacionId, repaso = false, motor: Motor = Reproductor, alActualizarSaldo }: Props) {
  const [fase, setFase] = useState<Fase>({ paso: 'iniciando' });
  /** Cada ronda es una partida nueva (reintentar el inicio o jugar otra vez). */
  const [ronda, setRonda] = useState(0);
  // Una sola petición por ronda aunque el efecto se ejecute dos veces (modo estricto de React).
  const inicio = useRef<{ ronda: number; promesa: Promise<PartidaIniciada> } | null>(null);
  const terminadas = useRef(new Set<string>());
  const montado = useRef(true);

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  useEffect(() => {
    if (!inicio.current || inicio.current.ronda !== ronda) {
      inicio.current = { ronda, promesa: iniciarPartida(publicacionId, jugador.id, repaso) };
    }
    let vigente = true;
    inicio.current.promesa.then(
      (partida) => {
        if (vigente) setFase({ paso: 'jugando', partida });
      },
      (error: unknown) => {
        if (!vigente) return;
        const sinRepaso = repaso && error instanceof ErrorAula && error.estado === 409;
        setFase({ paso: 'error_inicio', mensaje: mensajeDeError(error), sinRepaso });
      },
    );
    return () => {
      vigente = false;
    };
  }, [ronda, publicacionId, jugador.id, repaso]);

  const nuevaRonda = () => {
    setFase({ paso: 'iniciando' });
    setRonda((r) => r + 1);
  };

  const terminar = (partida: PartidaIniciada, completo: boolean) => {
    setFase({ paso: 'terminando', partida, completo });
    terminarPartida(partida.partida_id, completo).then(
      async (resultado) => {
        // Con el resultado ya guardado, se mira si a este estudiante le queda algo por repasar en este juego.
        // Si esa consulta falla no pasa nada: el resultado se muestra igual.
        const repasoPendiente: RepasoPendiente = await listarJuegos(jugador.id).then(
          (juegos) => juegos.find((juego) => juego.publicacion_id === publicacionId)?.refuerzo ?? null,
          () => undefined,
        );
        if (!montado.current) return;
        alActualizarSaldo?.(resultado.xp_total, resultado.monedas_total);
        setFase({ paso: 'resultado', partida, resultado, repasoPendiente });
      },
      (error: unknown) => {
        if (montado.current) setFase({ paso: 'error_terminar', partida, completo, mensaje: mensajeDeError(error) });
      },
    );
  };

  const partidaId = 'partida' in fase ? fase.partida.partida_id : null;

  const resolverRecurso = useCallback((recurso: string) => urlRecurso(recurso, publicacionId), [publicacionId]);

  const alIntentar = useCallback<NonNullable<PropsReproductor['alIntentar']>>(
    (desafio, respuesta, datos) => {
      if (!partidaId) return Promise.reject(new Error('La partida todavía no ha empezado.'));
      // Si la petición falla, la promesa se rechaza con un error cuyo mensaje es el error.mensaje de la API.
      return enviarIntento(partidaId, {
        desafio_id: desafio.id,
        respuesta,
        pistas_usadas: datos.pistas_usadas,
        tiempo_ms: datos.tiempo_ms,
      });
    },
    [partidaId],
  );

  if (fase.paso === 'jugando') {
    const { partida } = fase;
    return (
      <div className="es-partida">
        {partida.refuerzo === true && (
          <p className="es-repaso-banda">
            <Icono nombre="brujula" tamano={20} />
            <span>
              <strong>Repaso a tu medida.</strong> Solo lo que te toca practicar.
            </span>
          </p>
        )}
        <Motor
          key={partida.partida_id}
          juego={partida.juego}
          modo="partida"
          nombreJugador={jugador.nombre}
          resolverRecurso={resolverRecurso}
          alIntentar={alIntentar}
          alTerminar={(resumen) => {
            // El reproductor avisa una vez; por si acaso, cada partida se cierra una sola vez.
            if (terminadas.current.has(partida.partida_id)) return;
            terminadas.current.add(partida.partida_id);
            terminar(partida, resumen.completo);
          }}
        />
      </div>
    );
  }

  if (fase.paso === 'resultado') {
    return (
      <Resultado
        key={fase.partida.partida_id}
        resultado={fase.resultado}
        tituloJuego={fase.partida.juego.titulo}
        nombreJugador={jugador.nombre}
        publicacionId={publicacionId}
        esRepaso={fase.partida.refuerzo === true}
        repasoPendiente={fase.repasoPendiente}
        alRepetir={nuevaRonda}
      />
    );
  }

  return (
    <div className="es-raiz es-escena">
      <div className="ek-cristal es-escena-caja">
        {fase.paso === 'iniciando' && <Cargando texto={repaso ? 'Preparando tu repaso…' : 'Preparando tu juego…'} />}
        {fase.paso === 'terminando' && <Cargando texto="Guardando tu resultado…" />}
        {fase.paso === 'error_inicio' && fase.sinRepaso && (
          <>
            <h1 className="ek-titulo es-titulo">Ahora no hay repaso en este juego</h1>
            <div className="es-error es-error-suave" role="alert">
              <Icono nombre="brujula" tamano={28} />
              <div className="es-error-cuerpo">
                <p className="es-error-mensaje">{fase.mensaje}</p>
                <div className="es-acciones">
                  <a className="ek-boton ek-boton-claro" href="#/estudiante">
                    <Icono nombre="atras" tamano={20} />
                    Volver al inicio
                  </a>
                  <a className="ek-boton ek-boton-oro" href={`#/estudiante${rutaJuego(publicacionId)}`}>
                    Jugar el juego completo
                    <Icono nombre="flecha" tamano={20} />
                  </a>
                </div>
              </div>
            </div>
          </>
        )}
        {fase.paso === 'error_inicio' && !fase.sinRepaso && (
          <>
            <h1 className="ek-titulo es-titulo">{repaso ? 'No pudimos abrir el repaso' : 'No pudimos abrir el juego'}</h1>
            <ErrorConReintento mensaje={fase.mensaje} alReintentar={nuevaRonda}>
              <VolverAMisJuegos />
            </ErrorConReintento>
          </>
        )}
        {fase.paso === 'error_terminar' && (
          <>
            <h1 className="ek-titulo es-titulo">No pudimos guardar tu resultado</h1>
            <ErrorConReintento mensaje={fase.mensaje} alReintentar={() => terminar(fase.partida, fase.completo)}>
              <VolverAMisJuegos />
            </ErrorConReintento>
          </>
        )}
      </div>
    </div>
  );
}
