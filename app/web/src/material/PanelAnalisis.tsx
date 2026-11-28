// Estado del material en palabras claras y el botón para pedir la lectura.
import { useId } from 'react';
import type { MaterialDetalle, Sesion } from '../../../compartido/api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { enlaces } from '../rutas.ts';
import { traerALaVista } from '../textos.ts';

/** Motivo por el que no se puede analizar ahora mismo, o null si se puede. */
export function motivoSinAnalisis(material: MaterialDetalle, sesion: Sesion): string | null {
  if (sesion.ia === 'sin_configurar') {
    return 'Falta configurar la IA en el servidor. Hasta que quien administra Wiñay añada la clave de la IA no se puede analizar ningún material. Mientras tanto puedes subir y ajustar las páginas.';
  }
  if (material.paginas === 0) return 'Añade al menos una página para poder analizar.';
  return null;
}

function listaDePaginas(numeros: number[]): string {
  if (numeros.length === 1) return `la página ${numeros[0]}`;
  const ultima = numeros[numeros.length - 1];
  return `las páginas ${numeros.slice(0, -1).join(', ')} y ${ultima}`;
}

interface PropsEstado {
  material: MaterialDetalle;
  puedeAnalizar: boolean;
  pidiendo: boolean;
  onAnalizar: () => void;
}

export function EstadoDelMaterial({ material, puedeAnalizar, pidiendo, onAnalizar }: PropsEstado) {
  switch (material.estado) {
    case 'subido':
      return null;

    case 'analizando': {
      const progreso = material.progreso;
      return (
        <section className="estado-panel estado-panel-proceso" aria-labelledby="estado-titulo">
          <h2 id="estado-titulo">Leyendo el material</h2>
          <div role="status">
            {progreso && progreso.paginas_total > 0 ? (
              <>
                <p>
                  {progreso.paginas_leidas} de {progreso.paginas_total} páginas leídas
                </p>
                <progress max={progreso.paginas_total} value={progreso.paginas_leidas} aria-label="Avance de la lectura" />
              </>
            ) : (
              <p>Preparando la lectura…</p>
            )}
          </div>
          <p className="ayuda">Puedes esperar aquí o volver más tarde: la lectura continúa aunque salgas.</p>
        </section>
      );
    }

    case 'requiere_imagen_clara': {
      const repetir = [...material.paginas_por_repetir].sort((a, b) => a - b);
      return (
        <section className="estado-panel estado-panel-problema" aria-labelledby="estado-titulo">
          <h2 id="estado-titulo">Hace falta una foto más clara</h2>
          {material.mensaje_estado && <p>{material.mensaje_estado}</p>}
          {repetir.length > 0 && (
            <>
              <p>Repite la foto de {listaDePaginas(repetir)} y después analiza de nuevo.</p>
              <div className="acciones">
                {repetir.map((numero) => (
                  <button
                    key={numero}
                    type="button"
                    className="boton"
                    onClick={() => traerALaVista(document.getElementById(`pagina-${numero}`), true)}
                  >
                    Ir a la página {numero}
                  </button>
                ))}
              </div>
            </>
          )}
          {material.tiene_extraccion && (
            <p>
              <a href={enlaces.revision(material.id)}>Ver lo que sí se pudo leer</a>
            </p>
          )}
        </section>
      );
    }

    case 'error_analisis':
      return (
        <section className="estado-panel estado-panel-problema" aria-labelledby="estado-titulo">
          <h2 id="estado-titulo">No se pudo analizar el material</h2>
          <p>{material.mensaje_estado ?? 'El análisis falló. Puedes intentarlo otra vez.'}</p>
          <div className="acciones">
            <button type="button" className="boton boton-principal" disabled={!puedeAnalizar || pidiendo} onClick={onAnalizar}>
              {pidiendo ? 'Enviando…' : 'Volver a intentar el análisis'}
            </button>
          </div>
        </section>
      );

    case 'contenido_por_confirmar':
      return (
        <section className="estado-panel estado-panel-accion" aria-labelledby="estado-titulo">
          <h2 id="estado-titulo">Ya se leyó el material: falta tu revisión</h2>
          <p>Comprueba que el contenido está bien, corrige lo que haga falta y confírmalo.</p>
          <div className="acciones">
            <a className="boton boton-principal boton-grande" href={enlaces.revision(material.id)}>
              Revisar el contenido
            </a>
          </div>
        </section>
      );

    case 'contenido_confirmado':
      return (
        <section className="estado-panel estado-panel-listo" aria-labelledby="estado-titulo">
          <h2 id="estado-titulo">Contenido confirmado</h2>
          <p>Este material está listo para generar juegos.</p>
          <div className="acciones">
            <a className="boton" href={enlaces.revision(material.id)}>
              Ver el contenido confirmado
            </a>
          </div>
        </section>
      );

    case 'archivado':
      return (
        <section className="estado-panel" aria-labelledby="estado-titulo">
          <h2 id="estado-titulo">Material archivado</h2>
          <p>Ya no aparece en tu biblioteca.</p>
        </section>
      );
  }
}

interface PropsAnalizar {
  material: MaterialDetalle;
  sesion: Sesion;
  pidiendo: boolean;
  onAnalizar: () => void;
}

/** Paso final de la pantalla: pedir la lectura (o repetirla tras cambiar páginas). */
export function BloqueAnalizar({ material, sesion, pidiendo, onAnalizar }: PropsAnalizar) {
  const idMotivo = useId();
  const visible =
    material.estado === 'subido' ||
    material.estado === 'requiere_imagen_clara' ||
    material.estado === 'contenido_por_confirmar' ||
    material.estado === 'error_analisis';
  if (!visible) return null;

  const motivo = motivoSinAnalisis(material, sesion);
  const primeraVez = material.estado === 'subido';

  return (
    <section className="hoja analizar" aria-labelledby="analizar-titulo">
      <h2 id="analizar-titulo">{primeraVez ? 'Leer el contenido' : 'Leer el contenido otra vez'}</h2>
      <p>
        {primeraVez
          ? 'Cuando estén todas las páginas y se vean bien, pide la lectura. Después revisarás lo que se entendió.'
          : 'Si cambiaste o repetiste alguna página, analiza de nuevo para que se lea la versión actual.'}
      </p>
      {sesion.ia === 'simulada' && (
        <Aviso tono="info" titulo="Modo de demostración">
          <p>El análisis mostrará contenido de ejemplo, no una lectura real de tus páginas.</p>
        </Aviso>
      )}
      {motivo && sesion.ia === 'sin_configurar' && (
        <Aviso tono="atencion" titulo="La IA no está configurada">
          <p id={idMotivo}>{motivo}</p>
        </Aviso>
      )}
      {motivo && sesion.ia !== 'sin_configurar' && (
        <p id={idMotivo} className="ayuda">
          {motivo}
        </p>
      )}
      <div className="acciones">
        <button
          type="button"
          className={`boton boton-grande${primeraVez ? ' boton-principal' : ''}`}
          disabled={motivo !== null || pidiendo}
          aria-describedby={motivo ? idMotivo : undefined}
          onClick={onAnalizar}
        >
          {pidiendo ? 'Enviando…' : primeraVez ? 'Analizar' : 'Analizar de nuevo'}
        </button>
      </div>
    </section>
  );
}
