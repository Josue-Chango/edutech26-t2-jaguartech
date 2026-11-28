// Partes de la revisión que solo se leen: avisos de la lectura, temas, ejercicios y juegos sugeridos.
import type { Ejercicio, Incidencia, PropuestaJuego, Unidad } from '../../../compartido/api.ts';
import { plural } from '../textos.ts';

const NOMBRE_INCIDENCIA: Record<Incidencia['tipo'], string> = {
  pagina_ilegible: 'Página sin leer',
  bloque_ilegible: 'Fragmento sin leer',
  formula_dudosa: 'Fórmula dudosa',
  diagrama_incompleto: 'Diagrama incompleto',
  contenido_contradictorio: 'Contenido contradictorio',
  datos_personales: 'Datos personales',
  otro: 'Aviso',
};

interface PropsIncidencias {
  incidencias: Incidencia[];
  onVerBloque: (bloqueId: string) => void;
}

export function Incidencias({ incidencias, onVerBloque }: PropsIncidencias) {
  if (incidencias.length === 0) return null;
  return (
    <section className="hoja hoja-avisos" aria-labelledby="incidencias-titulo">
      <div className="hoja-cabecera">
        <h2 id="incidencias-titulo">Avisos de la lectura</h2>
        <p className="hoja-cuenta">{plural(incidencias.length, 'aviso', 'avisos')}</p>
      </div>
      <ul className="incidencias">
        {incidencias.map((incidencia, indice) => (
          <li key={indice}>
            <p className="incidencia-tipo">
              {NOMBRE_INCIDENCIA[incidencia.tipo]}
              {incidencia.pagina !== null && `, página ${incidencia.pagina}`}
            </p>
            <p>{incidencia.mensaje}</p>
            {incidencia.bloque_id !== null && (
              <button type="button" className="boton boton-discreto" onClick={() => onVerBloque(incidencia.bloque_id ?? '')}>
                Ver el bloque
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Temas({ unidades }: { unidades: Unidad[] }) {
  if (unidades.length === 0) return null;
  return (
    <section className="hoja" aria-labelledby="temas-titulo">
      <h2 id="temas-titulo">Temas detectados</h2>
      <ul className="temas">
        {unidades.map((unidad) => (
          <li key={unidad.id}>
            <p className="tema-unidad">{unidad.titulo}</p>
            {unidad.temas.length > 0 && (
              <ul>
                {unidad.temas.map((tema) => (
                  <li key={tema.id}>
                    {tema.titulo}
                    {tema.subtemas.length > 0 && (
                      <ul>
                        {tema.subtemas.map((subtema, indice) => (
                          <li key={indice}>{subtema}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

const NOMBRE_EJERCICIO: Record<Ejercicio['tipo'], string> = {
  ejercicio: 'Ejercicio',
  ejemplo_resuelto: 'Ejemplo resuelto',
  problema: 'Problema',
  pregunta_abierta: 'Pregunta abierta',
};

function origenDeSolucion(solucion: NonNullable<Ejercicio['solucion']>): string {
  if (solucion.origen === 'material') return 'Solución tomada del material';
  return solucion.verificada ? 'Solución calculada por la IA y verificada' : 'Solución calculada por la IA, sin verificar';
}

export function Ejercicios({ ejercicios }: { ejercicios: Ejercicio[] }) {
  return (
    <section className="hoja" aria-labelledby="ejercicios-titulo">
      <div className="hoja-cabecera">
        <h2 id="ejercicios-titulo">Ejercicios detectados</h2>
        <p className="hoja-cuenta">{plural(ejercicios.length, 'ejercicio', 'ejercicios')}</p>
      </div>
      {ejercicios.length === 0 ? (
        <p className="entrada">No se detectaron ejercicios en este material.</p>
      ) : (
        <ol className="elementos elementos-numerados">
          {ejercicios.map((ejercicio) => (
            <li key={ejercicio.id} className="elemento">
              <p className="elemento-nota">{NOMBRE_EJERCICIO[ejercicio.tipo]}</p>
              <p className="elemento-texto elemento-principal">{ejercicio.enunciado}</p>
              {ejercicio.solucion ? (
                <div className="solucion">
                  <p>
                    <span className="solucion-rotulo">Respuesta:</span> {ejercicio.solucion.valor}
                  </p>
                  <p className={`elemento-nota${ejercicio.solucion.origen === 'calculada' && !ejercicio.solucion.verificada ? ' nota-atencion' : ''}`}>
                    {origenDeSolucion(ejercicio.solucion)}
                  </p>
                  {ejercicio.solucion.pasos.length > 0 && (
                    <details>
                      <summary>Ver los pasos</summary>
                      <ol>
                        {ejercicio.solucion.pasos.map((paso, indice) => (
                          <li key={indice}>{paso}</li>
                        ))}
                      </ol>
                    </details>
                  )}
                </div>
              ) : (
                <p className="elemento-nota">Sin respuesta en el material.</p>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function JuegosSugeridos({ propuesta }: { propuesta: PropuestaJuego[] }) {
  return (
    <section className="hoja" aria-labelledby="juegos-titulo">
      <h2 id="juegos-titulo">Juegos sugeridos</h2>
      <p className="ayuda">
        Son ideas a partir de este contenido. Todavía no se puede jugar: los juegos se generan en la siguiente etapa de
        Wiñay.
      </p>
      {propuesta.length === 0 ? (
        <p className="entrada">Aún no hay sugerencias para este material.</p>
      ) : (
        <ul className="juegos">
          {propuesta.map((juego) => (
            <li key={juego.plantilla} className="juego">
              <p className="juego-nombre">{juego.nombre}</p>
              <p className="juego-motivo">{juego.motivo}</p>
              <p className={`etiqueta ${juego.disponible ? 'etiqueta-corregido' : 'etiqueta-pronto'}`}>
                {juego.disponible ? 'Plantilla lista' : 'Disponible próximamente'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
