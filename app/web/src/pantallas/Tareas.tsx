// Tareas del docente, curso por curso: cuántos entregaron y cuántas entregas faltan por revisar.
import { useCallback, useEffect, useState } from 'react';
import { NOMBRE_MATERIA } from '../../../compartido/api.ts';
import type { AulaDetalle, Tarea } from '../../../compartido/api-escuela.ts';
import * as api from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { DialogoTarea } from '../componentes/DialogoTarea.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { Ficha } from '../componentes/Ilustraciones.tsx';
import { Anillo } from '../componentes/Persona.tsx';
import { enlaces, ir, useTitulo } from '../rutas.ts';
import { plazoDe, plural, textoPlazo, tonoMateria } from '../textos.ts';

/** Primero las que tienen entregas por revisar; después por fecha límite más cercana; al final las que no tienen fecha. */
function ordenar(tareas: Tarea[]): Tarea[] {
  return [...tareas].sort(
    (a, b) =>
      Number(b.por_revisar > 0) - Number(a.por_revisar > 0) ||
      (a.entrega_hasta ?? '9999').localeCompare(b.entrega_hasta ?? '9999') ||
      b.creada_en.localeCompare(a.creada_en),
  );
}

export function PantallaTareas({ curso }: { curso: string | null }) {
  useTitulo('Tareas');
  const [tareas, setTareas] = useState<Tarea[] | null>(null);
  const [cursos, setCursos] = useState<AulaDetalle[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const [lista, aulas] = await Promise.all([api.listarTareas(), api.listarCursos()]);
      setTareas(lista);
      setCursos(aulas);
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  // Cursos que aparecen: los del docente y, por si acaso, cualquiera que venga en una tarea.
  const grupos = new Map<string, { id: string; nombre: string; tareas: Tarea[] }>();
  for (const aula of cursos ?? []) grupos.set(aula.id, { id: aula.id, nombre: aula.nombre, tareas: [] });
  for (const tarea of tareas ?? []) {
    const grupo = grupos.get(tarea.aula.id) ?? { id: tarea.aula.id, nombre: tarea.aula.nombre, tareas: [] };
    grupo.tareas.push(tarea);
    grupos.set(tarea.aula.id, grupo);
  }
  const todos = [...grupos.values()];
  const elegido = curso && grupos.has(curso) ? curso : null;
  const visibles = elegido ? todos.filter((grupo) => grupo.id === elegido) : todos.filter((grupo) => grupo.tareas.length > 0);
  const porRevisar = (tareas ?? []).reduce((suma, tarea) => suma + tarea.por_revisar, 0);
  const listo = tareas !== null && cursos !== null;

  return (
    <div className="escuela">
      <header className="portada">
        <Ficha dibujo="tarea" tono="azul" tamano={60} />
        <div>
          <h1>Tareas</h1>
          <p className="entrada">
            {!listo
              ? 'Lo que envías a tus cursos y lo que te entregan.'
              : porRevisar > 0
                ? `Tienes ${plural(porRevisar, 'entrega por revisar', 'entregas por revisar')}.`
                : 'No tienes entregas por revisar.'}
          </p>
        </div>
        <button type="button" className="boton boton-principal" disabled={!listo || todos.length === 0} onClick={() => setCreando(true)}>
          <Icono nombre="mas" />
          Nueva tarea
        </button>
      </header>

      {error && (
        <Aviso titulo="No se pudieron cargar las tareas">
          <p>{error}</p>
          <button type="button" className="boton" onClick={() => void cargar()}>
            Volver a intentar
          </button>
        </Aviso>
      )}
      {!listo && !error && (
        <p className="cargando" role="status">
          Cargando las tareas…
        </p>
      )}

      {listo && todos.length === 0 && (
        <section className="vacio">
          <h2>Primero crea un curso</h2>
          <p>Las tareas se envían a un curso. Crea el tuyo y añade a tus estudiantes.</p>
          <a className="ek-boton" href={enlaces.cursos}>
            Ir a mis cursos
          </a>
        </section>
      )}

      {listo && todos.length > 1 && (
        <div className="filtro-chips" role="group" aria-label="Filtrar por curso">
          <button type="button" className="filtro-chip" aria-pressed={elegido === null} onClick={() => ir(enlaces.tareas(), true)}>
            Todos los cursos
          </button>
          {todos.map((grupo) => (
            <button key={grupo.id} type="button" className="filtro-chip" aria-pressed={elegido === grupo.id} onClick={() => ir(enlaces.tareas(grupo.id), true)}>
              {grupo.nombre}
              <span className="filtro-chip-cuenta">{grupo.tareas.length}</span>
            </button>
          ))}
        </div>
      )}

      {listo && todos.length > 0 && visibles.every((grupo) => grupo.tareas.length === 0) && (
        <section className="vacio">
          <h2>{elegido ? 'Este curso todavía no tiene tareas' : 'Todavía no has enviado tareas'}</h2>
          <p>Escribe qué hay que hacer y hasta cuándo. Tus estudiantes la verán en su app y te entregarán texto o fotos.</p>
          <button type="button" className="ek-boton" onClick={() => setCreando(true)}>
            <Icono nombre="mas" />
            Crear una tarea
          </button>
        </section>
      )}

      {listo &&
        visibles
          .filter((grupo) => grupo.tareas.length > 0)
          .map((grupo) => (
            <section key={grupo.id} className="tareas-curso" aria-labelledby={`tareas-${grupo.id}`}>
              <div className="juegos-grupo-cabecera">
                <h2 id={`tareas-${grupo.id}`}>{grupo.nombre}</h2>
                <span className="juegos-grupo-cuenta">
                  <span aria-hidden="true">{grupo.tareas.length}</span>
                  <span className="oculto">{plural(grupo.tareas.length, 'tarea', 'tareas')}</span>
                </span>
              </div>
              <ul className="tareas">
                {ordenar(grupo.tareas).map((tarea) => (
                  <li key={tarea.id}>
                    <TarjetaTarea tarea={tarea} />
                  </li>
                ))}
              </ul>
            </section>
          ))}

      {creando && cursos && (
        <DialogoTarea
          tarea={null}
          cursos={cursos}
          cursoInicial={elegido}
          onCerrar={() => setCreando(false)}
          onGuardada={(tarea) => {
            setCreando(false);
            ir(enlaces.tarea(tarea.id));
          }}
        />
      )}
    </div>
  );
}

function TarjetaTarea({ tarea }: { tarea: Tarea }) {
  const plazo = plazoDe(tarea.entrega_hasta);
  const faltan = Math.max(0, tarea.estudiantes - tarea.entregadas);
  return (
    <a className={`tarea-tarjeta${tarea.por_revisar > 0 ? ' tarea-tarjeta-pendiente' : ''}`} href={enlaces.tarea(tarea.id)}>
      <Ficha dibujo="tarea" tono={tonoMateria(tarea.materia)} tamano={48} />
      <span className="tarea-cuerpo">
        <span className="tarea-titulo">{tarea.titulo}</span>
        <span className="tarea-linea">
          <span className="chip chip-claro">{NOMBRE_MATERIA[tarea.materia]}</span>
          <span className={`plazo plazo-${plazo}`}>
            <Icono nombre={plazo === 'sin_fecha' ? 'calendario' : 'reloj'} tamano={16} />
            {textoPlazo(tarea.entrega_hasta)}
          </span>
        </span>
        <span className="tarea-linea">
          {tarea.por_revisar > 0 ? (
            <span className="chip chip-oro chip-fuerte">{plural(tarea.por_revisar, 'por revisar', 'por revisar')}</span>
          ) : tarea.entregadas > 0 ? (
            <span className="chip chip-verde">
              <Icono nombre="hecho" tamano={14} />
              Todo revisado
            </span>
          ) : null}
          {tarea.estudiantes > 0 && faltan > 0 && <span className="tarea-faltan">{faltan === 1 ? 'Falta 1 por entregar' : `Faltan ${faltan} por entregar`}</span>}
        </span>
      </span>
      <span className="tarea-avance">
        <Anillo valor={tarea.entregadas} total={tarea.estudiantes} />
        <span className="oculto">
          Entregaron {tarea.entregadas} de {plural(tarea.estudiantes, 'estudiante', 'estudiantes')}
        </span>
        <span className="tarea-avance-rotulo" aria-hidden="true">
          entregaron
        </span>
      </span>
    </a>
  );
}
