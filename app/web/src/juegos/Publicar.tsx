// Aprobar y publicar: el único paso que pone el juego delante de los estudiantes.
import { useCallback, useEffect, useState } from 'react';
import type { Aula, JuegoDetalle } from '../../../compartido/api-juegos.ts';
import * as api from '../api.ts';
import type { ErrorVisible } from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { nombreGrado, plural } from '../textos.ts';

interface Props {
  detalle: JuegoDetalle;
  /** Hay cambios sin guardar: primero hay que guardarlos. */
  sucio: boolean;
  onPublicado: (detalle: JuegoDetalle) => void;
}

export function Publicar({ detalle, sucio, onPublicado }: Props) {
  const [aulas, setAulas] = useState<Aula[] | null>(null);
  const [errorAulas, setErrorAulas] = useState<string | null>(null);
  const [elegidas, setElegidas] = useState<string[]>(() => detalle.aulas_publicadas.map((aula) => aula.id));
  const [enviando, setEnviando] = useState(false);
  const [faltan, setFaltan] = useState<ErrorVisible | null>(null);
  const [error, setError] = useState<ErrorVisible | null>(null);
  const [hecho, setHecho] = useState(false);

  const cargar = useCallback(async () => {
    setErrorAulas(null);
    try {
      setAulas(await api.listarAulas());
    } catch (fallo) {
      setErrorAulas(api.mensajeDeError(fallo));
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const publicado = detalle.estado === 'publicado';
  const pendientes = detalle.problemas.length;

  async function aprobar() {
    setEnviando(true);
    setFaltan(null);
    setError(null);
    setHecho(false);
    try {
      const nuevo = await api.aprobarJuego(detalle.id, elegidas);
      onPublicado(nuevo);
      setElegidas(nuevo.aulas_publicadas.map((aula) => aula.id));
      setHecho(true);
    } catch (fallo) {
      if (fallo instanceof api.FalloApi && fallo.estado === 422) setFaltan(api.errorVisible(fallo));
      else setError(api.errorVisible(fallo));
    } finally {
      setEnviando(false);
    }
  }

  function alternar(id: string, marcada: boolean) {
    setElegidas((previas) => (marcada ? [...previas.filter((otra) => otra !== id), id] : previas.filter((otra) => otra !== id)));
    setHecho(false);
  }

  let motivo: string | null = null;
  if (sucio) motivo = 'Guarda los cambios antes de aprobar.';
  else if (elegidas.length === 0) motivo = 'Elige al menos un aula.';

  return (
    <section id="publicar" className="hoja" aria-labelledby="publicar-titulo" tabIndex={-1}>
      <h2 id="publicar-titulo">{publicado ? 'Publicación' : 'Aprobar y publicar'}</h2>

      {publicado ? (
        <p>
          Este juego está publicado en {detalle.aulas_publicadas.map((aula) => aula.nombre).join(', ') || 'tus aulas'}. Si lo editas y guardas, vuelve a
          revisión y tendrás que probarlo y aprobarlo otra vez.
        </p>
      ) : (
        <p>
          <strong>Hasta que lo apruebes, ningún estudiante ve este juego.</strong> Al aprobarlo se publica en las aulas que elijas. Si después lo editas,
          vuelve a revisión y tendrás que aprobarlo de nuevo.
        </p>
      )}

      {!publicado && (
        <ul className="requisitos">
          <li className={pendientes === 0 ? 'requisito-listo' : 'requisito-falta'}>
            {pendientes === 0 ? 'No queda nada pendiente de revisar.' : `Quedan ${plural(pendientes, 'cosa', 'cosas')} por resolver (arriba, en "Antes de aprobar").`}
          </li>
          <li className={detalle.probado_por_docente ? 'requisito-listo' : 'requisito-falta'}>
            {detalle.probado_por_docente ? 'Ya lo jugaste entero en la vista previa.' : 'Falta que lo juegues entero en la vista previa.'}
          </li>
        </ul>
      )}

      <fieldset className="grupo-casillas">
        <legend>{publicado ? 'Aulas en las que está publicado' : 'Aulas en las que se publicará'}</legend>
        {errorAulas && (
          <Aviso titulo="No se pudieron cargar tus aulas">
            <p>{errorAulas}</p>
            <button type="button" className="boton" onClick={() => void cargar()}>
              Volver a intentar
            </button>
          </Aviso>
        )}
        {!aulas && !errorAulas && (
          <p className="cargando" role="status">
            Cargando tus aulas…
          </p>
        )}
        {aulas && aulas.length === 0 && <p className="ayuda">Todavía no tienes aulas en las que publicar.</p>}
        {aulas && aulas.length > 0 && (
          <div className="casillas-lista">
            {aulas.map((aula) => (
              <label key={aula.id} className="casilla">
                <input type="checkbox" checked={elegidas.includes(aula.id)} disabled={enviando} onChange={(evento) => alternar(aula.id, evento.target.checked)} />
                <span>
                  <span className="casilla-titulo">{aula.nombre}</span>
                  <span className="casilla-detalle">
                    {nombreGrado(aula.grado)}, {plural(aula.estudiantes, 'estudiante', 'estudiantes')}
                  </span>
                </span>
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {faltan && (
        <Aviso tono="atencion" titulo={faltan.mensaje} detalles={faltan.detalles} traer>
          <p>{faltan.detalles.length > 0 ? 'Esto es lo que falta antes de poder aprobar:' : 'Revisa el juego y vuelve a intentarlo.'}</p>
        </Aviso>
      )}
      {error && (
        <Aviso detalles={error.detalles} traer>
          <p>{error.mensaje}</p>
        </Aviso>
      )}

      <div className="acciones">
        <button
          type="button"
          className="boton boton-principal boton-grande"
          disabled={enviando || motivo !== null || !aulas}
          aria-describedby={motivo ? 'publicar-motivo' : undefined}
          onClick={() => void aprobar()}
        >
          {enviando ? 'Enviando…' : publicado ? 'Guardar las aulas' : 'Aprobar y publicar'}
        </button>
        {motivo && aulas && (
          <span id="publicar-motivo" className="ayuda">
            {motivo}
          </span>
        )}
        <span className="guardado" role="status">
          {hecho ? 'Publicado' : ''}
        </span>
      </div>
    </section>
  );
}
