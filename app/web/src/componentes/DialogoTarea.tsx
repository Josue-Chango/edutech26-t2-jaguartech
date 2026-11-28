// Crear o editar una tarea: curso, título, instrucciones, materia y fecha límite opcional.
import { useId, useRef, useState } from 'react';
import type { Materia } from '../../../compartido/api.ts';
import type { AulaDetalle, TareaDetalle } from '../../../compartido/api-escuela.ts';
import * as api from '../api.ts';
import { Aviso } from './Aviso.tsx';
import { SelectorMateria } from './CamposMaterial.tsx';
import { Dialogo } from './Dialogo.tsx';

const MAX_INSTRUCCIONES = 4000;

const dosCifras = (numero: number) => String(numero).padStart(2, '0');

/** Fecha y hora locales de un instante, en el formato de los campos de fecha y hora. */
function partesLocales(iso: string | null): { fecha: string; hora: string } {
  const momento = iso ? new Date(iso) : null;
  if (!momento || Number.isNaN(momento.getTime())) return { fecha: '', hora: '23:59' };
  return {
    fecha: `${momento.getFullYear()}-${dosCifras(momento.getMonth() + 1)}-${dosCifras(momento.getDate())}`,
    hora: `${dosCifras(momento.getHours())}:${dosCifras(momento.getMinutes())}`,
  };
}

function aInstante(fecha: string, hora: string): string | null {
  const momento = new Date(`${fecha}T${hora || '23:59'}`);
  return Number.isNaN(momento.getTime()) ? null : momento.toISOString();
}

interface Props {
  /** null para crear una nueva. */
  tarea: TareaDetalle | null;
  /** Cursos entre los que elegir al crear. */
  cursos: { id: string; nombre: string }[] | AulaDetalle[];
  /** Curso propuesto al crear (el del filtro activo). */
  cursoInicial?: string | null;
  onCerrar: () => void;
  onGuardada: (tarea: TareaDetalle) => void;
}

type Falta = 'curso' | 'titulo' | 'instrucciones' | 'materia' | 'fecha';

const TEXTO_FALTA: Record<Falta, string> = {
  curso: 'Elige el curso.',
  titulo: 'Escribe el título.',
  instrucciones: 'Escribe las instrucciones.',
  materia: 'Elige la materia.',
  fecha: 'Elige el día límite, o desmarca la fecha límite.',
};

export function DialogoTarea({ tarea, cursos, cursoInicial, onCerrar, onGuardada }: Props) {
  const id = useId();
  const inicial = partesLocales(tarea?.entrega_hasta ?? null);
  const [curso, setCurso] = useState(tarea?.aula.id ?? cursoInicial ?? (cursos.length === 1 ? (cursos[0]?.id ?? '') : ''));
  const [titulo, setTitulo] = useState(tarea?.titulo ?? '');
  const [instrucciones, setInstrucciones] = useState(tarea?.instrucciones ?? '');
  const [materia, setMateria] = useState<Materia | null>(tarea?.materia ?? null);
  const [conFecha, setConFecha] = useState(Boolean(tarea?.entrega_hasta));
  const [fecha, setFecha] = useState(inicial.fecha);
  const [hora, setHora] = useState(inicial.hora);
  const [guardando, setGuardando] = useState(false);
  const [falta, setFalta] = useState<Falta | null>(null);
  const [error, setError] = useState<api.ErrorVisible | null>(null);
  const caja = useRef<HTMLDivElement>(null);

  function senalar(cual: Falta) {
    setFalta(cual);
    caja.current?.querySelector<HTMLElement>(`[data-campo="${cual}"], [data-campo-grupo="${cual}"] select`)?.focus();
  }

  async function guardar() {
    if (!curso) return senalar('curso');
    if (!titulo.trim()) return senalar('titulo');
    if (!instrucciones.trim()) return senalar('instrucciones');
    if (!materia) return senalar('materia');
    const limite = conFecha ? aInstante(fecha, hora) : null;
    if (conFecha && !limite) return senalar('fecha');
    setFalta(null);
    setGuardando(true);
    setError(null);
    const datos = { titulo: titulo.trim(), instrucciones: instrucciones.trim(), materia, entrega_hasta: limite };
    try {
      onGuardada(tarea ? await api.cambiarTarea(tarea.id, datos) : await api.crearTarea({ aula_id: curso, ...datos }));
    } catch (fallo) {
      setError(api.errorVisible(fallo));
      setGuardando(false);
    }
  }

  const mensajeFalta = (cual: Falta) =>
    falta === cual && (
      <p id={`${id}-falta`} className="campo-error" role="alert">
        {TEXTO_FALTA[cual]}
      </p>
    );
  const describe = (cual: Falta) => (falta === cual ? `${id}-falta` : undefined);

  return (
    <Dialogo
      titulo={tarea ? 'Editar tarea' : 'Nueva tarea'}
      onCerrar={onCerrar}
      ocupado={guardando}
      onEnviar={() => void guardar()}
      textoCerrar="Cerrar sin guardar"
      pie={
        <>
          <button type="button" className="boton" disabled={guardando} onClick={onCerrar}>
            Cancelar
          </button>
          <button type="submit" className="boton boton-principal" disabled={guardando}>
            {guardando ? 'Guardando…' : tarea ? 'Guardar cambios' : 'Crear tarea'}
          </button>
        </>
      }
    >
      <div ref={caja} className="formulario">
        <div className="campo">
          <label htmlFor={`${id}-curso`}>Curso</label>
          {tarea ? (
            <>
              <input id={`${id}-curso`} type="text" value={tarea.aula.nombre} readOnly aria-describedby={`${id}-curso-ayuda`} />
              <p id={`${id}-curso-ayuda`} className="ayuda">
                El curso de una tarea no se puede cambiar.
              </p>
            </>
          ) : (
            <select id={`${id}-curso`} data-campo="curso" value={curso} aria-describedby={describe('curso')} onChange={(evento) => setCurso(evento.target.value)}>
              <option value="">Elige un curso</option>
              {cursos.map((opcion) => (
                <option key={opcion.id} value={opcion.id}>
                  {opcion.nombre}
                </option>
              ))}
            </select>
          )}
          {mensajeFalta('curso')}
        </div>

        <div className="campo">
          <label htmlFor={`${id}-titulo`}>Título</label>
          <input
            id={`${id}-titulo`}
            data-campo="titulo"
            type="text"
            value={titulo}
            maxLength={160}
            required
            autoComplete="off"
            aria-describedby={describe('titulo')}
            onChange={(evento) => setTitulo(evento.target.value)}
          />
          {mensajeFalta('titulo')}
        </div>

        <div className="campo">
          <label htmlFor={`${id}-instrucciones`}>Instrucciones</label>
          <textarea
              spellCheck
              lang="es"
            id={`${id}-instrucciones`}
            data-campo="instrucciones"
            rows={5}
            maxLength={MAX_INSTRUCCIONES}
            required
            value={instrucciones}
            aria-describedby={[describe('instrucciones'), `${id}-instrucciones-ayuda`].filter(Boolean).join(' ')}
            onChange={(evento) => setInstrucciones(evento.target.value)}
          />
          <p id={`${id}-instrucciones-ayuda`} className="ayuda">
            Qué hay que hacer y cómo entregarlo: los estudiantes responden con texto o con fotos de su cuaderno.
          </p>
          {mensajeFalta('instrucciones')}
        </div>

        <div data-campo-grupo="materia">
          <SelectorMateria valor={materia} opcional={materia === null} onCambio={setMateria} nota={mensajeFalta('materia')} />
        </div>

        <fieldset className="plazo-campo">
          <legend>Fecha límite</legend>
          <label className="casilla">
            <input type="checkbox" checked={conFecha} onChange={(evento) => setConFecha(evento.target.checked)} />
            <span>
              <span className="casilla-titulo">Tiene fecha límite</span>
              <span className="casilla-detalle">Lo que llegue después se marca como entregado tarde.</span>
            </span>
          </label>
          {conFecha && (
            <div className="grado-campos">
              <div className="campo">
                <label htmlFor={`${id}-fecha`}>Día</label>
                <input
                  id={`${id}-fecha`}
                  data-campo="fecha"
                  type="date"
                  value={fecha}
                  required
                  aria-describedby={describe('fecha')}
                  onChange={(evento) => setFecha(evento.target.value)}
                />
              </div>
              <div className="campo">
                <label htmlFor={`${id}-hora`}>Hora</label>
                <input id={`${id}-hora`} type="time" value={hora} onChange={(evento) => setHora(evento.target.value)} />
              </div>
            </div>
          )}
          {mensajeFalta('fecha')}
        </fieldset>

        {error && (
          <Aviso titulo="No se pudo guardar la tarea" detalles={error.detalles}>
            <p>{error.mensaje}</p>
          </Aviso>
        )}
      </div>
    </Dialogo>
  );
}
