import { useEffect, useId, useState } from 'react';
import { ETAPAS, MATERIAS, NOMBRE_MATERIA } from '../../../compartido/api.ts';
import type { FiltrosBiblioteca, MaterialResumen, RespuestaBiblioteca } from '../../../compartido/api.ts';
import * as api from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { esEtapa, esMateria, nivelesDe } from '../componentes/CamposMaterial.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { Ficha } from '../componentes/Ilustraciones.tsx';
import { enlaces, useTitulo } from '../rutas.ts';
import { NOMBRE_ETAPA, nombreGrado, nombreNivel, plural, textoEstado, tonoEstado } from '../textos.ts';

// Los filtros se conservan al entrar en un material y volver.
let filtrosRecordados: FiltrosBiblioteca = {};

function hayFiltros(filtros: FiltrosBiblioteca): boolean {
  return Boolean(filtros.etapa || filtros.nivel !== undefined || filtros.materia || filtros.unidad || filtros.q);
}

export function PantallaBiblioteca({ soloPorRevisar = false }: { soloPorRevisar?: boolean }) {
  useTitulo('Mis materiales');
  const [filtros, setFiltros] = useState<FiltrosBiblioteca>(filtrosRecordados);
  const [busqueda, setBusqueda] = useState(filtrosRecordados.q ?? '');
  const [datos, setDatos] = useState<RespuestaBiblioteca | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);

  // La búsqueda espera a que el docente deje de escribir.
  useEffect(() => {
    const espera = setTimeout(() => {
      const texto = busqueda.trim();
      setFiltros((previos) => ((previos.q ?? '') === texto ? previos : { ...previos, q: texto || undefined }));
    }, 300);
    return () => clearTimeout(espera);
  }, [busqueda]);

  useEffect(() => {
    filtrosRecordados = filtros;
    let vigente = true;
    api
      .listarMateriales(filtros)
      .then((respuesta) => {
        if (!vigente) return;
        setDatos(respuesta);
        setError(null);
      })
      .catch((fallo: unknown) => {
        if (vigente) setError(api.mensajeDeError(fallo));
      });
    return () => {
      vigente = false;
    };
  }, [filtros, recarga]);

  // Mientras algún material se esté leyendo, la lista se refresca sola.
  const hayLectura = datos?.materiales.some((material) => material.estado === 'analizando') ?? false;
  useEffect(() => {
    if (!hayLectura) return;
    const espera = setInterval(() => setRecarga((n) => n + 1), 4000);
    return () => clearInterval(espera);
  }, [hayLectura]);

  function quitarFiltros() {
    setBusqueda('');
    setFiltros({});
  }

  const filtrando = hayFiltros(filtros);
  // "Contenido por revisar" llega desde el inicio: se filtra aquí, sobre lo que devuelve el servidor.
  const visibles = datos ? (soloPorRevisar ? datos.materiales.filter((material) => material.estado === 'contenido_por_confirmar') : datos.materiales) : [];

  return (
    <>
      <div className="portada">
        <Ficha dibujo="libro" tono="violeta" tamano={60} />
        <div>
          <h1>Crear juegos desde mis materiales</h1>
          <p className="entrada">
            Fotografía tus cuadernos o sube un PDF. Aquí se lee el contenido y tú confirmas que está bien antes de
            convertirlo en juegos.
          </p>
        </div>
        <a className="boton boton-principal boton-grande" href={enlaces.nuevo}>
          <Icono nombre="mas" />
          Crear material
        </a>
      </div>

      <Filtros
        filtros={filtros}
        busqueda={busqueda}
        unidades={datos?.unidades ?? []}
        onBusqueda={setBusqueda}
        onCambio={setFiltros}
      />

      {error && (
        <Aviso titulo="No se pudo cargar la biblioteca">
          <p>{error}</p>
          <button type="button" className="boton" onClick={() => setRecarga((n) => n + 1)}>
            Volver a intentar
          </button>
        </Aviso>
      )}

      {!datos && !error && (
        <p className="cargando" role="status">
          Cargando tus materiales…
        </p>
      )}

      {soloPorRevisar && (
        <p className="filtro-activo">
          <span>Solo se muestra el contenido que espera tu revisión.</span>
          <a className="boton boton-discreto" href={enlaces.biblioteca}>
            Ver todos los materiales
          </a>
        </p>
      )}

      {datos && soloPorRevisar && datos.materiales.length > 0 && visibles.length === 0 && (
        <section className="vacio">
          <h2>No hay contenido por revisar</h2>
          <p>Cuando un material termine de leerse, aparecerá aquí para que confirmes lo que se leyó.</p>
          <a className="boton boton-principal" href={enlaces.biblioteca}>
            Ver todos los materiales
          </a>
        </section>
      )}

      {datos && datos.materiales.length === 0 && !filtrando && (
        <section className="vacio">
          <h2>Todavía no tienes materiales</h2>
          <p>
            Empieza con una sola página: una hoja de cuaderno, una ficha o un PDF de tu clase. Podrás recortarla,
            enderezarla y revisar lo que se leyó.
          </p>
          <a className="boton boton-principal" href={enlaces.nuevo}>
            Crear mi primer material
          </a>
        </section>
      )}

      {datos && datos.materiales.length === 0 && filtrando && (
        <section className="vacio">
          <h2>Ningún material coincide</h2>
          <p>Prueba con otra búsqueda o quita los filtros para ver todos tus materiales.</p>
          <button type="button" className="boton" onClick={quitarFiltros}>
            Quitar filtros
          </button>
        </section>
      )}

      {datos && visibles.length > 0 && (
        <>
          <p className="recuento" role="status">
            {plural(visibles.length, 'material', 'materiales')}
            {filtrando && ' con estos filtros'}
            {filtrando && (
              <button type="button" className="boton-enlace" onClick={quitarFiltros}>
                Quitar filtros
              </button>
            )}
          </p>
          <ul className="materiales">
            {visibles.map((material) => (
              <li key={material.id}>
                <TarjetaMaterial material={material} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

interface PropsFiltros {
  filtros: FiltrosBiblioteca;
  busqueda: string;
  unidades: string[];
  onBusqueda: (texto: string) => void;
  onCambio: (filtros: FiltrosBiblioteca) => void;
}

function Filtros({ filtros, busqueda, unidades, onBusqueda, onCambio }: PropsFiltros) {
  const id = useId();
  // La unidad elegida sigue en la lista aunque el servidor ya no la devuelva.
  const opcionesUnidad =
    filtros.unidad && !unidades.includes(filtros.unidad) ? [filtros.unidad, ...unidades] : unidades;

  return (
    <form className="filtros" role="search" aria-label="Buscar y filtrar materiales" onSubmit={(e) => e.preventDefault()}>
      <div className="campo campo-busqueda">
        <label htmlFor={`${id}-q`}>Buscar por título</label>
        <div className="con-icono">
          <Icono nombre="lupa" />
          <input
            id={`${id}-q`}
            type="search"
            value={busqueda}
            autoComplete="off"
            onChange={(evento) => onBusqueda(evento.target.value)}
          />
        </div>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-etapa`}>Etapa</label>
        <select
          id={`${id}-etapa`}
          value={filtros.etapa ?? ''}
          onChange={(evento) => {
            const valor = evento.target.value;
            onCambio({ ...filtros, etapa: esEtapa(valor) ? valor : undefined, nivel: undefined });
          }}
        >
          <option value="">Todas</option>
          {ETAPAS.map((etapa) => (
            <option key={etapa} value={etapa}>
              {NOMBRE_ETAPA[etapa]}
            </option>
          ))}
        </select>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-nivel`}>Nivel</label>
        <select
          id={`${id}-nivel`}
          value={filtros.nivel ?? ''}
          disabled={!filtros.etapa}
          onChange={(evento) =>
            onCambio({ ...filtros, nivel: evento.target.value ? Number(evento.target.value) : undefined })
          }
        >
          <option value="">{filtros.etapa ? 'Todos' : 'Elige la etapa'}</option>
          {filtros.etapa &&
            nivelesDe(filtros.etapa).map((nivel) => (
              <option key={nivel} value={nivel}>
                {filtros.etapa && nombreNivel(filtros.etapa, nivel)}
              </option>
            ))}
        </select>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-materia`}>Materia</label>
        <select
          id={`${id}-materia`}
          value={filtros.materia ?? ''}
          onChange={(evento) => {
            const valor = evento.target.value;
            onCambio({ ...filtros, materia: esMateria(valor) ? valor : undefined });
          }}
        >
          <option value="">Todas</option>
          {MATERIAS.map((materia) => (
            <option key={materia} value={materia}>
              {NOMBRE_MATERIA[materia]}
            </option>
          ))}
        </select>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-unidad`}>Unidad</label>
        <select
          id={`${id}-unidad`}
          value={filtros.unidad ?? ''}
          disabled={opcionesUnidad.length === 0}
          onChange={(evento) => onCambio({ ...filtros, unidad: evento.target.value || undefined })}
        >
          <option value="">{opcionesUnidad.length === 0 ? 'Aún no hay unidades' : 'Todas'}</option>
          {opcionesUnidad.map((unidad) => (
            <option key={unidad} value={unidad}>
              {unidad}
            </option>
          ))}
        </select>
      </div>
    </form>
  );
}

function TarjetaMaterial({ material }: { material: MaterialResumen }) {
  const tono = tonoEstado(material.estado);
  return (
    <article className={`material material-${tono}`}>
      <div className="material-mini">
        {material.miniatura_url ? (
          <img src={api.imagenReducida(material.miniatura_url)} alt="" loading="lazy" />
        ) : (
          <span className="material-sin-foto">
            <Icono nombre="imagen" tamano={28} />
          </span>
        )}
      </div>
      <div className="material-cuerpo">
        <h2 className="material-titulo">
          <a href={enlaces.material(material.id)}>{material.titulo}</a>
        </h2>
        <p className="material-clase">
          {nombreGrado(material.grado)}, {material.materia ? NOMBRE_MATERIA[material.materia] : 'materia sin indicar'}
        </p>
        <p className="material-datos">
          {material.unidad && <span>Unidad: {material.unidad}</span>}
          <span>{plural(material.paginas, 'página', 'páginas')}</span>
        </p>
        <p className={`estado estado-${tono}`}>{textoEstado(material)}</p>
        {material.mensaje_estado && tono === 'problema' && (
          <p className="material-mensaje">{material.mensaje_estado}</p>
        )}
      </div>
    </article>
  );
}
