import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { NOMBRE_MATERIA } from '../../../compartido/api.ts';
import type { Archivo, MaterialDetalle, Sesion } from '../../../compartido/api.ts';
import * as api from '../api.ts';
import type { ErrorVisible } from '../api.ts';
import { problemaDeImagen } from '../archivos.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { BotonConfirmar } from '../componentes/BotonConfirmar.tsx';
import { aDatosMaterial, CamposMaterial, mismosDatos } from '../componentes/CamposMaterial.tsx';
import type { ValorDatos } from '../componentes/CamposMaterial.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { JuegosDelMaterial } from '../juegos/JuegosDelMaterial.tsx';
import { AnadirPaginas } from '../material/AnadirPaginas.tsx';
import { EditorAjustes } from '../material/EditorAjustes.tsx';
import { BloqueAnalizar, EstadoDelMaterial, motivoSinAnalisis } from '../material/PanelAnalisis.tsx';
import { TarjetaPagina } from '../material/TarjetaPagina.tsx';
import { enlaces, ir, useTitulo } from '../rutas.ts';
import { nombreGrado, plural, textoEstado, tonoEstado, traerALaVista } from '../textos.ts';

interface Props {
  id: string;
  /** Página a la que se llega desde la revisión para repetir su foto. */
  paginaDestacada: number | null;
  sesion: Sesion;
}

function datosDe(material: MaterialDetalle): ValorDatos {
  return {
    titulo: material.titulo,
    materia: material.materia,
    grado: material.grado,
    unidad: material.unidad ?? '',
  };
}

export function PantallaMaterial({ id, paginaDestacada, sesion }: Props) {
  const [material, setMaterial] = useState<MaterialDetalle | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [fallo, setFallo] = useState<ErrorVisible | null>(null);
  const [falloSondeo, setFalloSondeo] = useState<string | null>(null);
  const [ocupada, setOcupada] = useState<string | null>(null);
  const [enEditor, setEnEditor] = useState<string | null>(null);
  const [pidiendoAnalisis, setPidiendoAnalisis] = useState(false);
  /** Páginas cuya foto se cambió en esta visita. */
  const [repetidas, setRepetidas] = useState<string[]>([]);

  useTitulo(material?.titulo ?? 'Material');

  const cargar = useCallback(async () => {
    try {
      setMaterial(await api.obtenerMaterial(id));
      setErrorCarga(null);
    } catch (error) {
      setErrorCarga(api.mensajeDeError(error));
    }
  }, [id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  // Mientras se analiza, se consulta el material cada 2 segundos.
  const analizando = material?.estado === 'analizando';
  useEffect(() => {
    if (!analizando) return;
    let vigente = true;
    let enCurso = false;
    const reloj = setInterval(async () => {
      if (enCurso) return;
      enCurso = true;
      try {
        const actual = await api.obtenerMaterial(id);
        if (vigente) {
          setMaterial(actual);
          setFalloSondeo(null);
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
  }, [analizando, id]);

  // Llegada desde "Volver a fotografiar": se lleva al docente a la página indicada, una sola vez.
  const yaDestacada = useRef(false);
  const cargado = material !== null;
  useEffect(() => {
    if (!cargado || paginaDestacada === null || yaDestacada.current) return;
    yaDestacada.current = true;
    traerALaVista(document.getElementById(`pagina-${paginaDestacada}`), true);
  }, [cargado, paginaDestacada]);

  if (!material) {
    return (
      <>
        <EnlaceVolver />
        {errorCarga ? (
          <Aviso titulo="No se pudo abrir el material">
            <p>{errorCarga}</p>
            <button type="button" className="boton" onClick={() => void cargar()}>
              Volver a intentar
            </button>
          </Aviso>
        ) : (
          <p className="cargando" role="status">
            Cargando el material…
          </p>
        )}
      </>
    );
  }

  const actual = material;
  const bloqueado = analizando || actual.estado === 'archivado';
  const puedeAnalizar = motivoSinAnalisis(actual, sesion) === null;

  /** Ejecuta un cambio sobre una página y deja el error a la vista si falla. */
  async function conPagina(clave: string, tarea: () => Promise<void>) {
    setOcupada(clave);
    setFallo(null);
    try {
      await tarea();
    } catch (error) {
      setFallo(api.errorVisible(error));
      await cargar();
    } finally {
      setOcupada(null);
    }
  }

  function mover(archivo: Archivo, delta: -1 | 1) {
    const ids = actual.archivos.map((a) => a.id);
    const desde = ids.indexOf(archivo.id);
    const hasta = desde + delta;
    if (desde < 0 || hasta < 0 || hasta >= ids.length) return;
    [ids[desde], ids[hasta]] = [ids[hasta], ids[desde]];
    void conPagina(archivo.id, async () => {
      setMaterial(await api.ordenarPaginas(actual.id, ids));
    });
  }

  function eliminar(archivo: Archivo) {
    void conPagina(archivo.id, async () => {
      await api.eliminarPagina(archivo.id);
      await cargar();
    });
  }

  function repetir(archivo: Archivo, foto: File) {
    const problema = problemaDeImagen(foto, sesion.limites);
    if (problema) {
      setFallo({ mensaje: `No se cambió la foto. ${problema}`, detalles: [] });
      return;
    }
    void conPagina(archivo.id, async () => {
      await api.reemplazarPagina(archivo.id, { contenido: foto, nombre: foto.name || 'foto.jpg' });
      setRepetidas((previas) => [...previas, archivo.id]);
      await cargar();
    });
  }

  async function analizar() {
    setPidiendoAnalisis(true);
    setFallo(null);
    try {
      setMaterial(await api.analizarMaterial(actual.id));
      setRepetidas([]);
      window.scrollTo({ top: 0 });
    } catch (error) {
      setFallo(api.errorVisible(error));
    } finally {
      setPidiendoAnalisis(false);
    }
  }

  async function archivar() {
    setFallo(null);
    try {
      await api.archivarMaterial(actual.id);
      ir(enlaces.biblioteca);
    } catch (error) {
      setFallo(api.errorVisible(error));
    }
  }

  const archivoEnEditor = actual.archivos.find((a) => a.id === enEditor) ?? null;
  const tono = tonoEstado(actual.estado);

  return (
    <>
      <EnlaceVolver />
      <header className="titulo-pantalla">
        <h1>{actual.titulo}</h1>
        <p className="titulo-datos">
          {nombreGrado(actual.grado)}, {actual.materia ? NOMBRE_MATERIA[actual.materia] : 'materia sin indicar'}
          {actual.unidad ? `, ${actual.unidad}` : ''}
        </p>
        <p className={`estado estado-${tono}`}>{textoEstado(actual)}</p>
      </header>

      <EstadoDelMaterial
        material={actual}
        puedeAnalizar={puedeAnalizar}
        pidiendo={pidiendoAnalisis}
        onAnalizar={() => void analizar()}
      />

      {actual.estado === 'contenido_confirmado' && <JuegosDelMaterial materialId={actual.id} />}

      {falloSondeo && analizando && (
        <Aviso tono="atencion" titulo="No se pudo consultar el avance">
          <p>{falloSondeo} Se seguirá intentando.</p>
        </Aviso>
      )}

      {fallo && (
        <Aviso detalles={fallo.detalles} traer>
          <p>{fallo.mensaje}</p>
        </Aviso>
      )}

      <section className="hoja" aria-labelledby="paginas-titulo">
        <div className="hoja-cabecera">
          <h2 id="paginas-titulo">Páginas</h2>
          <p className="hoja-cuenta">{plural(actual.archivos.length, 'página', 'páginas')}</p>
        </div>

        {actual.archivos.length === 0 && (
          <p className="entrada">
            Este material aún no tiene páginas. Fotografía la hoja con buena luz, de frente y sin sombras de la mano.
          </p>
        )}

        {analizando && <p className="ayuda">Mientras se lee el material no se pueden cambiar las páginas.</p>}

        {actual.archivos.length > 0 && (
          <ol className="paginas">
            {actual.archivos.map((archivo, posicion) => (
              <TarjetaPagina
                key={archivo.id}
                archivo={archivo}
                posicion={posicion}
                total={actual.archivos.length}
                porRepetir={
                  actual.estado === 'requiere_imagen_clara' && actual.paginas_por_repetir.includes(archivo.pagina)
                }
                destacada={paginaDestacada === archivo.pagina}
                repetida={repetidas.includes(archivo.id)}
                bloqueada={bloqueado}
                ocupada={ocupada === archivo.id}
                onMover={(delta) => mover(archivo, delta)}
                onEliminar={() => eliminar(archivo)}
                onRepetir={(foto) => repetir(archivo, foto)}
                onAjustar={() => setEnEditor(archivo.id)}
              />
            ))}
          </ol>
        )}

        <h3 className="subtitulo">{actual.archivos.length === 0 ? 'Añadir páginas' : 'Añadir más páginas'}</h3>
        <AnadirPaginas
          materialId={actual.id}
          paginas={actual.archivos.length}
          limites={sesion.limites}
          bloqueado={bloqueado}
          onCambio={cargar}
        />
      </section>

      <BloqueAnalizar material={actual} sesion={sesion} pidiendo={pidiendoAnalisis} onAnalizar={() => void analizar()} />

      <FormularioDatos material={actual} disabled={bloqueado} onGuardado={setMaterial} />

      {actual.estado !== 'archivado' && (
        <div className="zona-archivar">
          <BotonConfirmar
            texto="Archivar este material"
            pregunta="¿Archivar este material? Dejará de aparecer en tu biblioteca."
            textoConfirmar="Sí, archivar"
            clase="boton boton-discreto-peligro"
            disabled={analizando}
            onConfirmar={() => void archivar()}
          />
        </div>
      )}

      {archivoEnEditor && (
        <EditorAjustes
          key={archivoEnEditor.id}
          archivo={archivoEnEditor}
          numero={archivoEnEditor.pagina}
          onCerrar={() => setEnEditor(null)}
          onGuardado={() => {
            setEnEditor(null);
            void cargar();
          }}
        />
      )}
    </>
  );
}

function EnlaceVolver() {
  return (
    <a className="volver" href={enlaces.biblioteca}>
      <Icono nombre="volver" />
      Mis materiales
    </a>
  );
}

interface PropsDatos {
  material: MaterialDetalle;
  disabled: boolean;
  onGuardado: (material: MaterialDetalle) => void;
}

function FormularioDatos({ material, disabled, onGuardado }: PropsDatos) {
  const guardados = datosDe(material);
  const [datos, setDatos] = useState<ValorDatos>(guardados);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorVisible | null>(null);
  const [hecho, setHecho] = useState(false);
  const cambiado = !mismosDatos(datos, guardados);

  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    if (!datos.titulo.trim()) {
      setError({ mensaje: 'El material necesita un título.', detalles: [] });
      return;
    }
    setGuardando(true);
    setError(null);
    setHecho(false);
    try {
      const actualizado = await api.actualizarMaterial(material.id, aDatosMaterial(datos));
      onGuardado(actualizado);
      setDatos(datosDe(actualizado));
      setHecho(true);
    } catch (fallo) {
      setError(api.errorVisible(fallo));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className="hoja formulario" aria-labelledby="datos-titulo" onSubmit={(evento) => void guardar(evento)} noValidate>
      <h2 id="datos-titulo">Datos del material</h2>
      <CamposMaterial
        valor={datos}
        disabled={disabled || guardando}
        onCambio={(valor) => {
          setDatos(valor);
          setHecho(false);
        }}
      />
      {error && (
        <Aviso detalles={error.detalles} traer>
          <p>{error.mensaje}</p>
        </Aviso>
      )}
      <div className="acciones">
        <button type="submit" className="boton boton-principal" disabled={disabled || guardando || !cambiado}>
          {guardando ? 'Guardando…' : 'Guardar datos'}
        </button>
        {cambiado && !guardando && (
          <button type="button" className="boton" onClick={() => setDatos(guardados)}>
            Descartar cambios
          </button>
        )}
        <span className="guardado" role="status">
          {hecho && !cambiado ? 'Datos guardados' : ''}
        </span>
      </div>
    </form>
  );
}
