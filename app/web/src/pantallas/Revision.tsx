// Revisión del contenido: el docente compara la foto con lo que se leyó, corrige y confirma.
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { BloqueRevision, CambiosExtraccion, Extraccion, MaterialDetalle } from '../../../compartido/api.ts';
import * as api from '../api.ts';
import type { ErrorVisible } from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { ListaConceptos } from '../revision/ListaConceptos.tsx';
import type { FuenteBloque } from '../revision/ListaConceptos.tsx';
import { ListaObjetivos } from '../revision/ListaObjetivos.tsx';
import { mismaClasificacion, PanelClasificacion, valorDe } from '../revision/PanelClasificacion.tsx';
import type { ValorClasificacion } from '../revision/PanelClasificacion.tsx';
import { SeccionPagina } from '../revision/SeccionPagina.tsx';
import { Ejercicios, Incidencias, JuegosSugeridos, Temas } from '../revision/Secundarios.tsx';
import { enlaces, useTitulo } from '../rutas.ts';
import { fechaLegible, plural, porcentaje, traerALaVista } from '../textos.ts';

type Carga = 'cargando' | 'lista' | 'sin_contenido' | 'error';

function inicioDe(bloque: BloqueRevision): string {
  const texto = (bloque.texto_docente ?? bloque.texto ?? bloque.descripcion_visual ?? '').replace(/\s+/g, ' ').trim();
  return texto.length > 90 ? `${texto.slice(0, 90)}…` : texto;
}

export function PantallaRevision({ id }: { id: string }) {
  const [material, setMaterial] = useState<MaterialDetalle | null>(null);
  const [extraccion, setExtraccion] = useState<Extraccion | null>(null);
  const [carga, setCarga] = useState<Carga>('cargando');
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const [clasificacion, setClasificacion] = useState<ValorClasificacion | null>(null);
  const [guardandoClasificacion, setGuardandoClasificacion] = useState(false);
  const [errorClasificacion, setErrorClasificacion] = useState<ErrorVisible | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [errorConfirmar, setErrorConfirmar] = useState<ErrorVisible | null>(null);
  const [faltan, setFaltan] = useState<ErrorVisible | null>(null);

  useTitulo(material ? `Revisar: ${material.titulo}` : 'Revisar el contenido');

  const cargar = useCallback(async () => {
    setCarga('cargando');
    try {
      const [materialActual, extraccionActual] = await Promise.all([api.obtenerMaterial(id), api.obtenerExtraccion(id)]);
      setMaterial(materialActual);
      setExtraccion(extraccionActual);
      setClasificacion(extraccionActual ? valorDe(extraccionActual.clasificacion) : null);
      setCarga(extraccionActual ? 'lista' : 'sin_contenido');
    } catch (error) {
      setErrorCarga(api.mensajeDeError(error));
      setCarga('error');
    }
  }, [id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const fuentes = useMemo<FuenteBloque[]>(
    () =>
      (extraccion?.paginas ?? []).flatMap((pagina) =>
        pagina.bloques.map((bloque) => ({
          id: bloque.id,
          pagina: pagina.numero,
          tipo: bloque.tipo,
          inicio: inicioDe(bloque),
          utilizable: bloque.utilizable,
        })),
      ),
    [extraccion],
  );

  const volver = (
    <a className="volver" href={enlaces.material(id)}>
      <Icono nombre="volver" />
      Volver al material
    </a>
  );

  if (carga === 'cargando' && !extraccion) {
    return (
      <>
        {volver}
        <p className="cargando" role="status">
          Cargando lo que se leyó…
        </p>
      </>
    );
  }

  if (carga === 'error' && !extraccion) {
    return (
      <>
        {volver}
        <Aviso titulo="No se pudo abrir la revisión">
          <p>{errorCarga}</p>
          <button type="button" className="boton" onClick={() => void cargar()}>
            Volver a intentar
          </button>
        </Aviso>
      </>
    );
  }

  if (!extraccion || !clasificacion) {
    return (
      <>
        {volver}
        <section className="vacio">
          <h1>Todavía no hay nada que revisar</h1>
          <p>Este material aún no se ha leído. Añade sus páginas y pulsa "Analizar".</p>
          <a className="boton boton-principal" href={enlaces.material(id)}>
            Ir al material
          </a>
        </section>
      </>
    );
  }

  const actual = extraccion;
  const editable = actual.estado === 'por_confirmar';
  const confirmada = actual.estado === 'confirmada';
  const guardada = valorDe(actual.clasificacion);
  const clasificacionCambiada = !mismaClasificacion(clasificacion, guardada);

  const bloques = actual.paginas.flatMap((pagina) => pagina.bloques);
  const porRevisar = bloques.filter((b) => b.nivel === 'dudoso' && b.texto_docente === null).length;
  const sinLeer = bloques.filter((b) => b.nivel === 'ilegible' && b.texto_docente === null).length;

  function seleccionarEnFoto(bloqueId: string) {
    setSeleccion(bloqueId);
    traerALaVista(document.getElementById(`bloque-${bloqueId}`), true);
  }

  async function corregir(bloqueId: string, texto: string | null) {
    const corregido = await api.corregirBloque(actual.id, bloqueId, { texto });
    setExtraccion((previa) =>
      previa && {
        ...previa,
        paginas: previa.paginas.map((pagina) => ({
          ...pagina,
          bloques: pagina.bloques.map((bloque) => (bloque.id === corregido.id ? corregido : bloque)),
        })),
      },
    );
    setFaltan(null);
  }

  async function cambiar(cambios: CambiosExtraccion) {
    setExtraccion(await api.cambiarExtraccion(actual.id, cambios));
    setFaltan(null);
  }

  async function guardarClasificacion(): Promise<boolean> {
    if (!clasificacion) return false;
    setGuardandoClasificacion(true);
    setErrorClasificacion(null);
    try {
      const nueva = await api.cambiarExtraccion(actual.id, {
        clasificacion: {
          materia: clasificacion.materia,
          grado: clasificacion.grado,
          unidad_sugerida: clasificacion.unidad.trim() || null,
        },
      });
      setExtraccion(nueva);
      setClasificacion(valorDe(nueva.clasificacion));
      return true;
    } catch (error) {
      setErrorClasificacion(api.errorVisible(error));
      return false;
    } finally {
      setGuardandoClasificacion(false);
    }
  }

  async function confirmar() {
    setConfirmando(true);
    setErrorConfirmar(null);
    setFaltan(null);
    try {
      // Si quedaron cambios de clasificación sin guardar, se guardan antes de confirmar.
      if (clasificacionCambiada && !(await guardarClasificacion())) {
        setErrorConfirmar({
          mensaje: 'No se confirmó: primero hay que resolver el problema al guardar la materia, el grado y la unidad.',
          detalles: [],
        });
        return;
      }
      const confirmadaAhora = await api.confirmarExtraccion(actual.id);
      setExtraccion(confirmadaAhora);
      window.scrollTo({ top: 0 });
    } catch (error) {
      if (error instanceof api.FalloApi && error.estado === 422) setFaltan(api.errorVisible(error));
      else setErrorConfirmar(api.errorVisible(error));
    } finally {
      setConfirmando(false);
    }
  }

  return (
    <div className={`revision${actual.simulada ? ' revision-simulada' : ''}`}>
      {volver}
      <header className="titulo-pantalla">
        <h1>{confirmada ? 'Contenido confirmado' : 'Revisa lo que se leyó'}</h1>
        {material && <p className="titulo-datos">{material.titulo}</p>}
      </header>

      {actual.simulada && (
        <div className="demo" role="note">
          <Icono nombre="alerta" />
          <p>
            <strong>Contenido de demostración.</strong> Esto no es una lectura real de tu material: sirve para probar el
            recorrido.
          </p>
        </div>
      )}

      {confirmada && (
        <Aviso tono="hecho" titulo="Este material está listo para generar juegos">
          <p>
            Confirmaste el contenido{actual.confirmado_en ? ` el ${fechaLegible(actual.confirmado_en)}` : ''}. Ya no se
            puede modificar desde aquí.
          </p>
          <a className="boton" href={enlaces.biblioteca}>
            Volver a mis materiales
          </a>
        </Aviso>
      )}

      {actual.estado === 'descartada' && (
        <Aviso tono="atencion" titulo="Esta lectura ya no está vigente">
          <p>El material cambió después de leerse. Vuelve al material y analízalo de nuevo.</p>
        </Aviso>
      )}

      {actual.estado === 'en_proceso' && (
        <Aviso tono="info" titulo="La lectura sigue en curso">
          <p>Lo que ves puede estar incompleto. Vuelve al material para seguir el avance.</p>
        </Aviso>
      )}

      {editable && (
        <p className="entrada">
          Compara cada foto con lo que se leyó. Lo marcado con "Revisar" se leyó con dudas; lo que no se pudo leer queda
          vacío hasta que lo escribas o repitas la foto. Nada se inventa.
        </p>
      )}

      <ul className="resumen">
        {actual.legibilidad_global !== null && (
          <li>
            <span className="resumen-numero">{porcentaje(actual.legibilidad_global)} %</span>
            <span>del material se leyó con claridad</span>
          </li>
        )}
        <li className={porRevisar > 0 ? 'resumen-dudoso' : undefined}>
          <span className="resumen-numero">{porRevisar}</span>
          <span>{porRevisar === 1 ? 'bloque para revisar' : 'bloques para revisar'}</span>
        </li>
        <li className={sinLeer > 0 ? 'resumen-ilegible' : undefined}>
          <span className="resumen-numero">{sinLeer}</span>
          <span>{sinLeer === 1 ? 'fragmento sin leer' : 'fragmentos sin leer'}</span>
        </li>
      </ul>

      <Incidencias incidencias={actual.incidencias} onVerBloque={seleccionarEnFoto} />

      <section aria-labelledby="paginas-rev-titulo">
        <h2 id="paginas-rev-titulo">La foto y lo que se leyó</h2>
        {actual.paginas.length === 0 && <p className="entrada">Esta lectura no tiene páginas.</p>}
        {actual.paginas.map((pagina) => (
          <SeccionPagina
            key={pagina.archivo_id}
            pagina={pagina}
            materialId={id}
            seleccion={seleccion}
            editable={editable}
            onSeleccionarEnFoto={seleccionarEnFoto}
            onSeleccionarEnLista={setSeleccion}
            onCorregir={corregir}
          />
        ))}
      </section>

      <div className="rev-resto">
        <PanelClasificacion
          clasificacion={actual.clasificacion}
          valor={clasificacion}
          editable={editable}
          cambiada={clasificacionCambiada}
          guardando={guardandoClasificacion}
          error={errorClasificacion}
          onCambio={setClasificacion}
          onGuardar={() => void guardarClasificacion()}
          onDescartar={() => {
            setClasificacion(guardada);
            setErrorClasificacion(null);
          }}
        />

        <ListaConceptos
          conceptos={actual.conceptos}
          objetivos={actual.objetivos_aprendizaje}
          fuentes={fuentes}
          editable={editable}
          onGuardar={cambiar}
          onVerBloque={seleccionarEnFoto}
        />

        <ListaObjetivos
          objetivos={actual.objetivos_aprendizaje}
          conceptos={actual.conceptos}
          editable={editable}
          onGuardar={cambiar}
        />

        <Temas unidades={actual.unidades} />
        <Ejercicios ejercicios={actual.ejercicios} />
        <JuegosSugeridos propuesta={actual.propuesta} />
      </div>

      {/* Los avisos van fuera de la barra fija para que una lista larga no tape la pantalla. */}
      {editable && faltan && (
        <div role="alert">
          <Aviso tono="atencion" titulo={faltan.mensaje} detalles={faltan.detalles} traer>
            <p>
              {faltan.detalles.length > 0
                ? 'Esto es lo que falta antes de poder confirmar:'
                : 'Revisa el contenido y vuelve a confirmar.'}
            </p>
          </Aviso>
        </div>
      )}
      {editable && errorConfirmar && (
        <Aviso detalles={errorConfirmar.detalles} traer>
          <p>{errorConfirmar.mensaje}</p>
        </Aviso>
      )}

      {editable && (
        <div className="confirmar-barra">
          <div className="confirmar-interior">
            <div className="confirmar-fila">
              <p className="confirmar-resumen">
                {porRevisar + sinLeer === 0
                  ? 'Todo se leyó con claridad.'
                  : `Quedan ${plural(porRevisar, 'bloque', 'bloques')} para revisar y ${plural(sinLeer, 'fragmento', 'fragmentos')} sin leer.`}
              </p>
              <button
                type="button"
                className="boton boton-principal boton-grande"
                disabled={confirmando || guardandoClasificacion}
                onClick={() => void confirmar()}
              >
                {confirmando ? 'Confirmando…' : 'Confirmar contenido'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
