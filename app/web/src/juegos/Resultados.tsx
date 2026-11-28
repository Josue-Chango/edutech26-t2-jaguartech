// Resultados de un juego publicado, aula por aula.
import { useCallback, useEffect, useState } from 'react';
import type { ResultadosJuego } from '../../../compartido/api-juegos.ts';
import type { Juego } from '../../../compartido/juego.ts';
import * as api from '../api.ts';
import type { Derivacion } from '../../../compartido/api-bienestar.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { BotonDerivar, DialogoDerivar, derivacionAbierta, useDerivaciones } from '../componentes/Derivar.tsx';
import type { Derivaciones, EstudianteDerivable } from '../componentes/Derivar.tsx';
import { clavePalabras, plural, porcentaje } from '../textos.ts';
import { lugarDelDesafio } from './ids.ts';

interface Props {
  juegoId: string;
  juego: Juego;
  onVerDesafio: (desafioId: string) => void;
}

type ResultadoAula = ResultadosJuego['aulas'][number];

export function Resultados({ juegoId, juego, onVerDesafio }: Props) {
  const [resultados, setResultados] = useState<ResultadosJuego | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const derivaciones = useDerivaciones();
  const [porDerivar, setPorDerivar] = useState<EstudianteDerivable | null>(null);
  const [recienDerivado, setRecienDerivado] = useState<Derivacion | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      setResultados(await api.obtenerResultados(juegoId));
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    } finally {
      setCargando(false);
    }
  }, [juegoId]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  return (
    <section className="hoja" aria-labelledby="resultados-titulo">
      <div className="hoja-cabecera">
        {/* Recibe el foco desde el botón "Ver resultados" del principio de la pantalla. */}
        <h2 id="resultados-titulo" className="titulo-destino" tabIndex={-1}>
          Resultados
        </h2>
        <button type="button" className="boton" disabled={cargando} onClick={() => void cargar()}>
          {cargando ? 'Actualizando…' : 'Actualizar'}
        </button>
      </div>
      {error && (
        <Aviso titulo="No se pudieron cargar los resultados">
          <p>{error}</p>
        </Aviso>
      )}
      {!resultados && cargando && (
        <p className="cargando" role="status">
          Cargando los resultados…
        </p>
      )}
      {resultados && resultados.aulas.length === 0 && <p className="entrada">Todavía no hay resultados de ningún aula.</p>}
      {derivaciones.error && (
        <Aviso tono="atencion" titulo="No se pudo consultar a quién has derivado ya">
          <p>{derivaciones.error}</p>
        </Aviso>
      )}
      <div role="status">
        {recienDerivado && (
          <Aviso tono="hecho" titulo={`Derivaste a ${recienDerivado.estudiante.nombre} al psicólogo del colegio`}>
            <p>Ya está en su bandeja. En el inicio, en "Mis derivaciones", verás cómo avanza.</p>
          </Aviso>
        )}
      </div>
      {resultados?.aulas.map((aula) => (
        <ResultadoDeAula key={aula.aula.id} aula={aula} juego={juego} onVerDesafio={onVerDesafio} derivaciones={derivaciones} onDerivar={setPorDerivar} />
      ))}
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
    </section>
  );
}

interface PropsAula {
  aula: ResultadoAula;
  juego: Juego;
  onVerDesafio: (desafioId: string) => void;
  derivaciones: Derivaciones;
  onDerivar: (estudiante: EstudianteDerivable) => void;
}

function ResultadoDeAula({ aula, juego, onVerDesafio, derivaciones, onDerivar }: PropsAula) {
  const nadie = aula.estudiantes_que_jugaron === 0;
  // Por si el servidor nombra los conceptos con dificultad por su identificador.
  const nombreConcepto = new Map(aula.conceptos.map((concepto) => [concepto.id, concepto.nombre] as const));
  // Primero quienes tienen conceptos con dificultad (más conceptos, más arriba); después quienes jugaron; al final quienes no.
  // Un servidor anterior a la fase 2 no envía `estudiantes`.
  const estudiantes = [...(aula.estudiantes ?? [])].sort(
    (a, b) =>
      (b.conceptos_con_dificultad?.length ?? 0) - (a.conceptos_con_dificultad?.length ?? 0) ||
      Number(b.partidas > 0) - Number(a.partidas > 0) ||
      a.nombre.localeCompare(b.nombre, 'es'),
  );
  const conDificultad = estudiantes.filter((estudiante) => (estudiante.conceptos_con_dificultad?.length ?? 0) > 0).length;

  return (
    <article className="resultado-aula" aria-label={`Resultados de ${aula.aula.nombre}`}>
      <h3>{aula.aula.nombre}</h3>
      <ul className="resumen">
        <li>
          <span className="resumen-numero">
            {aula.estudiantes_que_jugaron} de {aula.estudiantes_total}
          </span>
          <span>{aula.estudiantes_total === 1 ? 'estudiante jugó' : 'estudiantes jugaron'}</span>
        </li>
        <li>
          <span className="resumen-numero">{aula.precision_media === null ? 'Sin datos' : `${porcentaje(aula.precision_media)} %`}</span>
          <span>de precisión media</span>
        </li>
      </ul>

      {nadie && <p className="ayuda">Cuando alguien de esta aula juegue, aquí verás qué conceptos domina y dónde se confunde.</p>}

      {!nadie && aula.conceptos.length > 0 && (
        <div className="tabla-marco">
          <table className="tabla">
            <caption>Estudiantes según su dominio de cada concepto</caption>
            <thead>
              <tr>
                <th scope="col">Concepto</th>
                <th scope="col">Lo dominan</th>
                <th scope="col">En progreso</th>
                <th scope="col">Con dificultad</th>
              </tr>
            </thead>
            <tbody>
              {aula.conceptos.map((concepto) => (
                <tr key={concepto.id}>
                  <th scope="row">{concepto.nombre}</th>
                  <td className="tabla-dominado">{concepto.dominado}</td>
                  <td>{concepto.en_progreso}</td>
                  <td className={concepto.con_dificultad > 0 ? 'tabla-dificultad' : undefined}>{concepto.con_dificultad}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!nadie && estudiantes.length > 0 && (
        <>
          <h4 className="resultado-subtitulo">Estudiante por estudiante</h4>
          <p className="ayuda">
            {conDificultad === 0
              ? 'Nadie tiene conceptos con dificultad.'
              : `Primero, ${conDificultad === 1 ? 'quien tiene' : `los ${conDificultad} que tienen`} conceptos con dificultad.`}
          </p>
          <ul className="estudiantes-aula">
            {estudiantes.map((estudiante) => {
              const jugo = estudiante.partidas > 0;
              const leCuestan = (estudiante.conceptos_con_dificultad ?? []).map((concepto) => nombreConcepto.get(concepto) ?? concepto);
              return (
                <li key={estudiante.id} className={`estudiante-fila${leCuestan.length > 0 ? ' estudiante-fila-dificultad' : ''}`}>
                  <span className="estudiante-nombre">{estudiante.nombre}</span>
                  {!jugo ? (
                    <span className="estudiante-dato estudiante-sin-jugar">Aún no ha jugado</span>
                  ) : (
                    <>
                      <span className="estudiante-dato">
                        {plural(estudiante.partidas, 'partida', 'partidas')}
                        {estudiante.mejor_precision !== null && `, mejor precisión: ${porcentaje(estudiante.mejor_precision)} %`}
                      </span>
                      <span className="estudiante-dato">
                        Domina{' '}
                        {aula.conceptos.length > 0
                          ? `${estudiante.conceptos_dominados} de ${plural(aula.conceptos.length, 'concepto', 'conceptos')}`
                          : plural(estudiante.conceptos_dominados, 'concepto', 'conceptos')}
                      </span>
                      {leCuestan.length > 0 && (
                        <span className="estudiante-dato estudiante-cuesta">
                          <strong>Le {leCuestan.length === 1 ? 'cuesta' : 'cuestan'}:</strong> {leCuestan.join(', ')}
                        </span>
                      )}
                    </>
                  )}
                  <span className="estudiante-dato estudiante-derivar">
                    <BotonDerivar estudiante={estudiante} abierta={derivacionAbierta(derivaciones.lista, estudiante.id)} onPedir={onDerivar} />
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {!nadie && (
        <>
          <h4 className="resultado-subtitulo">Confusiones más frecuentes</h4>
          {aula.confusiones.length === 0 ? (
            <p className="ayuda">No se ha registrado ninguna confusión conocida.</p>
          ) : (
            <ul className="confusiones">
              {aula.confusiones.map((confusion, indice) => {
                const lugar = lugarDelDesafio(juego, confusion.desafio_id);
                const desafio = juego.niveles.flatMap((nivel) => nivel.desafios).find((candidato) => candidato.id === confusion.desafio_id);
                const tipica = desafio?.errores_comunes?.find((comun) => comun.confusion === confusion.confusion)?.respuesta;
                return (
                  <li key={indice}>
                    <span className="confusion-nombre">{clavePalabras(confusion.confusion)}</span>
                    <span className="confusion-veces">{plural(confusion.veces, 'vez', 'veces')}</span>
                    {tipica && <span className="ayuda">Respuesta típica: {tipica}</span>}
                    {lugar && (
                      <button type="button" className="boton-enlace" onClick={() => onVerDesafio(confusion.desafio_id)}>
                        Ver el desafío ({lugar.texto})
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </article>
  );
}
