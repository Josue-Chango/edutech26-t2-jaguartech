// Seguimiento: todos los estudiantes del docente, con su nivel, su actividad y su alerta.
import { useCallback, useEffect, useState } from 'react';
import type { EstudianteResumen } from '../../../compartido/api-escuela.ts';
import * as api from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { Ficha } from '../componentes/Ilustraciones.tsx';
import { Iniciales } from '../componentes/Persona.tsx';
import { enlaces, ir, useTitulo } from '../rutas.ts';
import { TEXTO_ALERTA, esAlerta, fechaCercana, plural, porcentaje } from '../textos.ts';
import type { Alerta } from '../textos.ts';

const ORDEN_ALERTA: Record<Alerta, number> = { refuerzo: 0, inactivo: 1, ninguna: 2 };

const FILTROS_ALERTA: { clave: Alerta | null; texto: string }[] = [
  { clave: null, texto: 'Todos' },
  { clave: 'refuerzo', texto: 'Requieren refuerzo' },
  { clave: 'inactivo', texto: 'Sin actividad' },
  { clave: 'ninguna', texto: 'Al día' },
];

export function PantallaEstudiantes({ curso, alerta }: { curso: string | null; alerta: string | null }) {
  useTitulo('Estudiantes');
  const [estudiantes, setEstudiantes] = useState<EstudianteResumen[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setEstudiantes(await api.listarEstudiantes());
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const todos = estudiantes ?? [];
  const cursos = [...new Map(todos.map((estudiante) => [estudiante.aula.id, estudiante.aula] as const)).values()].sort((a, b) =>
    a.nombre.localeCompare(b.nombre, 'es'),
  );
  const cursoElegido = curso && cursos.some((aula) => aula.id === curso) ? curso : null;
  const alertaElegida = esAlerta(alerta) ? alerta : null;
  const delCurso = cursoElegido ? todos.filter((estudiante) => estudiante.aula.id === cursoElegido) : todos;
  const visibles = (alertaElegida ? delCurso.filter((estudiante) => estudiante.alerta === alertaElegida) : delCurso).sort(
    (a, b) => ORDEN_ALERTA[a.alerta] - ORDEN_ALERTA[b.alerta] || a.nombre.localeCompare(b.nombre, 'es'),
  );
  const cuenta = (clave: Alerta | null) => (clave ? delCurso.filter((estudiante) => estudiante.alerta === clave).length : delCurso.length);
  const filtrar = (cambios: { curso?: string | null; alerta?: Alerta | null }) =>
    ir(enlaces.estudiantes({ curso: cursoElegido, alerta: alertaElegida, ...cambios }), true);

  return (
    <div className="escuela">
      <header className="portada">
        <Ficha dibujo="estudiantes" tono="verde" tamano={60} />
        <div>
          <h1>Estudiantes</h1>
          <p className="entrada">Cómo va cada uno: lo que juega, lo que entrega y dónde necesita ayuda.</p>
        </div>
        <a className="boton" href={enlaces.cursos}>
          <Icono nombre="pizarra" tamano={18} />
          Mis cursos
        </a>
      </header>

      {error && (
        <Aviso titulo="No se pudo cargar la lista de estudiantes">
          <p>{error}</p>
          <button type="button" className="boton" onClick={() => void cargar()}>
            Volver a intentar
          </button>
        </Aviso>
      )}
      {!estudiantes && !error && (
        <p className="cargando" role="status">
          Cargando a tus estudiantes…
        </p>
      )}

      {estudiantes && estudiantes.length === 0 && (
        <section className="vacio">
          <h2>Todavía no tienes estudiantes</h2>
          <p>Añádelos a un curso y aquí verás cómo le va a cada uno.</p>
          <a className="ek-boton" href={enlaces.cursos}>
            Ir a mis cursos
          </a>
        </section>
      )}

      {estudiantes && estudiantes.length > 0 && (
        <>
          <div className="filtros-seguimiento">
            {cursos.length > 1 && (
              <div className="campo filtro-curso">
                <label htmlFor="filtro-curso">Curso</label>
                <select id="filtro-curso" value={cursoElegido ?? ''} onChange={(evento) => filtrar({ curso: evento.target.value || null })}>
                  <option value="">Todos los cursos</option>
                  {cursos.map((aula) => (
                    <option key={aula.id} value={aula.id}>
                      {aula.nombre}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="filtro-chips" role="group" aria-label="Filtrar por alerta">
              {FILTROS_ALERTA.map((filtro) => (
                <button
                  key={filtro.clave ?? 'todos'}
                  type="button"
                  className={`filtro-chip${filtro.clave ? ` filtro-chip-${filtro.clave}` : ''}`}
                  aria-pressed={alertaElegida === filtro.clave}
                  onClick={() => filtrar({ alerta: filtro.clave })}
                >
                  {filtro.texto}
                  <span className="filtro-chip-cuenta">{cuenta(filtro.clave)}</span>
                </button>
              ))}
            </div>
          </div>

          <p className="recuento" role="status">
            {plural(visibles.length, 'estudiante', 'estudiantes')}
            {(alertaElegida || cursoElegido) && visibles.length !== todos.length ? ` de ${todos.length}` : ''}
          </p>

          {visibles.length === 0 ? (
            <p className="panel-vacio">Nadie coincide con este filtro.</p>
          ) : (
            <ul className="seguidos">
              {visibles.map((estudiante) => (
                <li key={estudiante.id}>
                  <TarjetaEstudiante estudiante={estudiante} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

export function DistintivoAlerta({ alerta }: { alerta: Alerta }) {
  return (
    <span className={`alerta alerta-${alerta}`}>
      <Icono nombre={alerta === 'refuerzo' ? 'corazon' : alerta === 'inactivo' ? 'reloj' : 'hecho'} tamano={15} />
      {TEXTO_ALERTA[alerta]}
    </span>
  );
}

function TarjetaEstudiante({ estudiante }: { estudiante: EstudianteResumen }) {
  const precision = estudiante.precision_media === null ? null : porcentaje(estudiante.precision_media);
  return (
    <a className={`seguido seguido-${estudiante.alerta}`} href={enlaces.seguimiento(estudiante.id)}>
      <span className="seguido-cara">
        <Iniciales nombre={estudiante.nombre} tamano={52} />
        <span className="nivel-insignia">
          <span className="oculto">Nivel </span>
          {estudiante.nivel}
        </span>
      </span>
      <span className="seguido-cuerpo">
        <span className="seguido-nombre">{estudiante.nombre}</span>
        <span className="seguido-aula">{estudiante.aula.nombre}</span>
        <DistintivoAlerta alerta={estudiante.alerta} />
      </span>
      <Icono nombre="derecha" tamano={20} />
      <span className="seguido-datos">
        <span className="dato">
          <span className="dato-valor">{estudiante.partidas}</span>
          <span className="dato-rotulo">{estudiante.partidas === 1 ? 'partida' : 'partidas'}</span>
        </span>
        <span className="dato">
          <span className="dato-valor">{precision === null ? '—' : `${precision} %`}</span>
          <span className="dato-rotulo">{precision === null ? 'sin jugar' : 'precisión'}</span>
        </span>
        <span className={`dato${estudiante.tareas_pendientes > 0 ? ' dato-atencion' : ''}`}>
          <span className="dato-valor">{estudiante.tareas_pendientes}</span>
          <span className="dato-rotulo">{estudiante.tareas_pendientes === 1 ? 'tarea pendiente' : 'tareas pendientes'}</span>
        </span>
      </span>
      <span className="seguido-actividad">
        {estudiante.ultima_actividad ? `Última actividad: ${fechaCercana(estudiante.ultima_actividad)}` : 'Todavía sin actividad'}
        {estudiante.conceptos_con_dificultad > 0 && ` · ${plural(estudiante.conceptos_con_dificultad, 'tema con dificultad', 'temas con dificultad')}`}
      </span>
    </a>
  );
}
