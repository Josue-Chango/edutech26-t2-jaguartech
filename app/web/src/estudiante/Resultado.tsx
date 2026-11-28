// Resultado de una partida: "¡Misión completada!". Qué ganó, cómo avanza su nivel, cómo va en cada tema y qué hacer después.
import { useEffect, useState } from 'react';
import { ARTICULOS } from '../../../compartido/api-estudiante.ts';
import type { JuegoEnAula, ResultadoPartida } from '../../../compartido/api-juegos.ts';
import { DibujoArticulo } from './avatar/Avatar.tsx';
import { Chispa, EstrellaXp, Moneda, Trofeo } from './ilustraciones.tsx';
import { BarraNivel, Icono, ListaConceptos, monedas, numero, porcentaje, sinMovimiento, textoRepaso, useConteo, useFocoInicial } from './piezas.tsx';
import { enlace, rutaJuego } from './rutas.ts';

type Recomendacion = ResultadoPartida['recomendaciones'][number];

const MOTIVO: Record<Recomendacion['motivo'], string> = {
  reforzar_dificultad: 'Practica un poco más',
  siguiente_concepto: 'Ya puedes seguir con',
  repaso: 'Dale un repaso a',
};

/** "biblioteca:accesorios/gafas_alquimista" -> su artículo del catálogo, o solo un nombre legible. */
function accesorioGanado(referencia: string): { id: string; nombre: string; conocido: boolean } {
  const id = referencia.split(/[:/]/).pop() ?? referencia;
  const articulo = ARTICULOS.find((a) => a.id === id);
  if (articulo) return { id, nombre: articulo.nombre, conocido: true };
  const limpio = id.replace(/[_-]+/g, ' ').trim() || referencia;
  return { id, nombre: limpio.charAt(0).toLocaleUpperCase('es') + limpio.slice(1), conocido: false };
}

function mensajeFinal(resultado: ResultadoPartida, esRepaso: boolean): string {
  if (esRepaso && resultado.completo) {
    if (resultado.precision_pct >= 90) return 'Terminaste tu repaso con casi todo bien. ¡Se nota lo que practicaste!';
    if (resultado.precision_pct >= 60) return 'Terminaste tu repaso. ¡Vas mejorando!';
    return 'Terminaste tu repaso. Cada vez que practicas, te sale un poco mejor.';
  }
  if (!resultado.completo) return 'No pasa nada por salir antes. Lo que practicaste ya cuenta, y puedes volver cuando quieras.';
  if (resultado.precision_pct >= 90) return 'Terminaste el juego con casi todo bien. ¡Excelente trabajo!';
  if (resultado.precision_pct >= 60) return 'Terminaste el juego. ¡Muy buen trabajo!';
  return 'Terminaste el juego. Cada intento te ayuda a aprender más.';
}

interface Props {
  resultado: ResultadoPartida;
  tituloJuego: string;
  nombreJugador: string;
  publicacionId: string;
  /** La partida fue un repaso a medida. */
  esRepaso?: boolean;
  /** Repaso que le queda en este juego después de esta partida: null si ya no hay; undefined si no se sabe. */
  repasoPendiente?: JuegoEnAula['refuerzo'];
  /** Empieza otra partida del mismo tipo: el juego entero o, si esta fue un repaso, otro repaso. */
  alRepetir: () => void;
}

export function Resultado({ resultado, tituloJuego, nombreJugador, publicacionId, esRepaso = false, repasoPendiente, alRepetir }: Props) {
  const titulo = useFocoInicial<HTMLHeadingElement>();
  const { completo, nivel, subida } = resultado;
  const enlaceJuegoEntero = enlace(rutaJuego(publicacionId));
  /** Tras un repaso: ya no queda nada que repasar aquí, así que "otra vez" no puede ser otro repaso. */
  const repasoAgotado = esRepaso && repasoPendiente === null;

  const xp = useConteo(resultado.xp_ganado, { ms: 900, espera: 250 });
  const oro = useConteo(resultado.monedas_ganadas, { ms: 900, espera: 500 });

  // La barra de nivel arranca donde estaba antes de la partida (o vacía si subió de nivel) y avanza hasta donde está ahora.
  const meta = nivel.xp_para_subir > 0 ? nivel.xp_en_nivel / nivel.xp_para_subir : 0;
  const antes = subida || nivel.xp_para_subir <= 0 ? 0 : Math.max(0, nivel.xp_en_nivel - resultado.xp_ganado) / nivel.xp_para_subir;
  const [avance, setAvance] = useState(() => (sinMovimiento() ? meta : antes));
  useEffect(() => {
    const espera = window.setTimeout(() => setAvance(meta), 700);
    return () => window.clearTimeout(espera);
  }, [meta]);

  const ganados = resultado.accesorios.map(accesorioGanado);

  return (
    <div className={`es-raiz es-resultado${completo ? ' es-resultado-completo' : ''}`}>
      <main className="es-columna es-columna-sola">
        <header className="es-final">
          {completo ? (
            <div className="es-final-trofeo">
              <Trofeo tamano={190} />
            </div>
          ) : (
            <div className="es-final-animo">
              <Chispa tamano={120} />
            </div>
          )}
          {esRepaso && (
            <p className="es-rotulo es-rotulo-neutro">
              <Icono nombre="brujula" tamano={18} />
              Repaso a tu medida
            </p>
          )}
          <h1 className={`ek-titulo es-final-titulo${completo ? ' es-cinta' : ''}`} tabIndex={-1} ref={titulo}>
            {completo ? (esRepaso ? '¡Repaso completado!' : '¡Misión completada!') : `¡Buen intento, ${nombreJugador}!`}
          </h1>
          <p className="es-final-juego">{tituloJuego}</p>
          <p className="es-entrada">{mensajeFinal(resultado, esRepaso)}</p>
        </header>

        <section className="es-botin" aria-label="Lo que ganaste">
          <p className="ek-titulo es-botin-cifra" aria-label={`Ganaste ${numero(resultado.xp_ganado)} puntos de experiencia`}>
            <EstrellaXp tamano={40} />
            <span aria-hidden="true">+{numero(xp)} XP</span>
          </p>
          <p className="ek-titulo es-botin-cifra" aria-label={`Ganaste ${monedas(resultado.monedas_ganadas)}`}>
            <Moneda tamano={40} />
            <span aria-hidden="true">+{numero(oro)}</span>
          </p>
        </section>

        {subida && (
          <p className="es-subida" role="status">
            <EstrellaXp tamano={44} />
            <span>
              <strong className="ek-titulo">¡Subiste al nivel {numero(subida.nivel_despues)}!</strong>
              <span>Antes estabas en el nivel {numero(subida.nivel_antes)}. ¡Sigue así!</span>
            </span>
          </p>
        )}

        <section className="ek-cristal es-final-nivel" aria-labelledby="es-final-nivel-titulo">
          <div className="es-final-nivel-cabeza">
            <h2 id="es-final-nivel-titulo" className="ek-titulo es-subtitulo">
              Nivel {numero(nivel.numero)}
            </h2>
            <p className="es-final-saldo" aria-label={`Ahora tienes ${monedas(resultado.monedas_total)}`}>
              <Moneda tamano={20} />
              <span aria-hidden="true">{numero(resultado.monedas_total)}</span>
            </p>
          </div>
          <BarraNivel nivel={nivel} avance={avance} />
        </section>

        <dl className="es-cifras">
          <div className="ek-cristal es-cifra">
            <dt>Aciertos</dt>
            <dd>
              <strong className="ek-titulo">{numero(resultado.aciertos)}</strong> de {numero(resultado.desafios)}
            </dd>
          </div>
          <div className="ek-cristal es-cifra">
            <dt>Precisión</dt>
            <dd>
              <strong className="ek-titulo">{porcentaje(resultado.precision_pct)}</strong>
            </dd>
          </div>
        </dl>

        {ganados.length > 0 && (
          <section className="ek-cristal es-bloque es-premios" aria-labelledby="es-premios-titulo">
            <h2 id="es-premios-titulo" className="ek-titulo es-subtitulo">
              <Icono nombre="regalo" />
              {ganados.length === 1 ? '¡Ganaste un accesorio!' : '¡Ganaste accesorios!'}
            </h2>
            <ul className="es-accesorios">
              {ganados.map((accesorio) => (
                <li key={accesorio.id}>
                  <span className="es-accesorio-dibujo">
                    <DibujoArticulo id={accesorio.id} tamano={64} />
                  </span>
                  {accesorio.nombre}
                </li>
              ))}
            </ul>
            {ganados.some((a) => a.conocido) && (
              <a className="es-enlace" href={enlace('/perfil')}>
                Ponérmelo en mi avatar
                <Icono nombre="flecha" tamano={18} />
              </a>
            )}
          </section>
        )}

        {resultado.conceptos.length > 0 && (
          <section className="es-bloque" aria-labelledby="es-temas-titulo">
            <h2 id="es-temas-titulo" className="ek-titulo es-subtitulo">
              Cómo vas en cada tema
            </h2>
            <ListaConceptos conceptos={resultado.conceptos} />
          </section>
        )}

        {resultado.recomendaciones.length > 0 && (
          <section className="es-bloque" aria-labelledby="es-sigue-titulo">
            <h2 id="es-sigue-titulo" className="ek-titulo es-subtitulo">
              Qué puedes hacer ahora
            </h2>
            <ul className="es-recomendaciones">
              {resultado.recomendaciones.map((recomendacion, indice) => (
                <li key={indice} className="ek-cristal es-recomendacion">
                  <p>
                    <span className="es-recomendacion-motivo">{MOTIVO[recomendacion.motivo] ?? 'Te sugerimos'}:</span> <strong>{recomendacion.concepto}</strong>
                  </p>
                  {recomendacion.publicacion_id !== null &&
                    (recomendacion.publicacion_id === publicacionId && esRepaso ? (
                      <a className="ek-boton ek-boton-azul" href={enlaceJuegoEntero}>
                        Jugar el juego completo
                        <Icono nombre="flecha" tamano={20} />
                      </a>
                    ) : recomendacion.publicacion_id === publicacionId ? (
                      <button type="button" className="ek-boton ek-boton-azul" onClick={alRepetir}>
                        Jugar este juego otra vez
                        <Icono nombre="flecha" tamano={20} />
                      </button>
                    ) : (
                      <a className="ek-boton ek-boton-azul" href={enlace(rutaJuego(recomendacion.publicacion_id))}>
                        Jugar el juego recomendado
                        <Icono nombre="flecha" tamano={20} />
                      </a>
                    ))}
                </li>
              ))}
            </ul>
          </section>
        )}

        {repasoAgotado && (
          <p className="es-hoja-nota" role="status">
            <Icono nombre="visto" tamano={22} />
            <span>
              <strong>¡Ya no te queda nada por repasar en este juego!</strong> Si quieres, puedes jugarlo completo.
            </span>
          </p>
        )}
        {esRepaso && repasoPendiente && (
          <p className="es-hoja-nota" role="status">
            <Icono nombre="brujula" tamano={22} />
            <span>Todavía puedes practicar un poco más: {textoRepaso(repasoPendiente)}.</span>
          </p>
        )}
        {!esRepaso && repasoPendiente && (
          <p className="es-hoja-nota" role="status">
            <Icono nombre="brujula" tamano={22} />
            <span>Hay un repaso hecho a tu medida: {textoRepaso(repasoPendiente)}.</span>
          </p>
        )}

        <div className="es-acciones-finales">
          <a className={`ek-boton es-boton-enorme ${completo ? 'ek-boton-oro' : 'ek-boton-claro'}`} href={enlace('')}>
            Continuar
            <Icono nombre="flecha" tamano={22} />
          </a>
          {repasoAgotado ? (
            <a className="ek-boton ek-boton-azul" href={enlaceJuegoEntero}>
              <Icono nombre="repetir" tamano={20} />
              Jugar el juego completo
            </a>
          ) : (
            <button type="button" className={`ek-boton ${completo ? 'ek-boton-azul' : 'ek-boton-oro es-boton-enorme'}`} onClick={alRepetir}>
              <Icono nombre="repetir" tamano={20} />
              {esRepaso ? 'Repasar otra vez' : completo ? 'Jugar otra vez' : 'Intentarlo otra vez'}
            </button>
          )}
          {!esRepaso && repasoPendiente && (
            <a className="ek-boton" href={enlace(rutaJuego(publicacionId, true))}>
              <Icono nombre="brujula" tamano={20} />
              Repasar lo que me cuesta
            </a>
          )}
        </div>
      </main>
    </div>
  );
}
