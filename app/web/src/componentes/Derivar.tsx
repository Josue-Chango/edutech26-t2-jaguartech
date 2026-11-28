// Derivar a un estudiante al psicólogo del colegio: el diálogo, el botón y la lista de derivaciones del docente.
// Nada de esto se guarda en el navegador: siempre se pide al servidor.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { MOTIVOS_AYUDA } from '../../../compartido/api-bienestar.ts';
import type { Derivacion, MotivoAyuda } from '../../../compartido/api-bienestar.ts';
import * as api from '../api.ts';
import { ESTADO_DERIVACION, MOTIVO_PARA_DOCENTE } from '../textos.ts';
import { Aviso } from './Aviso.tsx';
import { Icono } from './Iconos.tsx';

const MAX_NOTA = 1000;

export interface EstudianteDerivable {
  id: string;
  nombre: string;
}

export interface Derivaciones {
  /** null mientras se cargan o si no se pudieron cargar. */
  lista: Derivacion[] | null;
  error: string | null;
  cargar: () => Promise<void>;
  anadir: (derivacion: Derivacion) => void;
}

export function useDerivaciones(): Derivaciones {
  const [lista, setLista] = useState<Derivacion[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setLista(await api.listarDerivaciones());
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const anadir = useCallback((derivacion: Derivacion) => {
    setLista((previas) => [derivacion, ...(previas ?? []).filter((otra) => otra.id !== derivacion.id)]);
  }, []);

  return { lista, error, cargar, anadir };
}

/** La derivación más reciente del estudiante que el psicólogo aún no ha cerrado. */
export function derivacionAbierta(lista: Derivacion[] | null, estudianteId: string): Derivacion | undefined {
  return (lista ?? [])
    .filter((derivacion) => derivacion.estudiante.id === estudianteId && derivacion.estado !== 'cerrada')
    .sort((a, b) => b.creada_en.localeCompare(a.creada_en))[0];
}

interface PropsBoton {
  estudiante: EstudianteDerivable;
  abierta: Derivacion | undefined;
  onPedir: (estudiante: EstudianteDerivable) => void;
}

/** El botón por estudiante; si ya está derivado, en su lugar se lee el estado. */
export function BotonDerivar({ estudiante, abierta, onPedir }: PropsBoton) {
  if (abierta) {
    return (
      <span className="derivado">
        <Icono nombre="apoyo" tamano={18} />
        <span>
          Derivado al psicólogo: <strong>{ESTADO_DERIVACION[abierta.estado].toLowerCase()}</strong>
        </span>
      </span>
    );
  }
  return (
    <button type="button" className="boton boton-derivar" onClick={() => onPedir(estudiante)}>
      <Icono nombre="apoyo" tamano={18} />
      <span>
        Derivar al psicólogo<span className="oculto">: {estudiante.nombre}</span>
      </span>
    </button>
  );
}

interface PropsDialogo {
  estudiante: EstudianteDerivable;
  onCerrar: () => void;
  onDerivado: (derivacion: Derivacion) => void;
}

/** Diálogo modal nativo: el foco queda dentro, Escape lo cierra y al cerrar vuelve al botón que lo abrió. */
export function DialogoDerivar({ estudiante, onCerrar, onDerivado }: PropsDialogo) {
  const id = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [motivo, setMotivo] = useState<MotivoAyuda | null>(null);
  const [nota, setNota] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [faltaMotivo, setFaltaMotivo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const elemento = dialogo.current;
    // Al cerrar, el foco vuelve al botón que abrió el diálogo (para entonces el diálogo ya no está en la página).
    const origen = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (elemento && !elemento.open) elemento.showModal();
    return () => {
      if (elemento?.open) elemento.close();
      if (origen?.isConnected) origen.focus({ preventScroll: true });
    };
  }, []);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    if (!motivo) {
      setFaltaMotivo(true);
      dialogo.current?.querySelector<HTMLInputElement>('input[type="radio"]')?.focus();
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      onDerivado(await api.derivarEstudiante(estudiante.id, motivo, nota));
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
      setEnviando(false);
    }
  }

  return (
    <dialog
      ref={dialogo}
      className="dialogo-derivar"
      aria-labelledby={`${id}-titulo`}
      onCancel={(evento) => {
        evento.preventDefault();
        if (!enviando) onCerrar();
      }}
    >
      <form className="derivar" onSubmit={(evento) => void enviar(evento)} noValidate>
        <header className="derivar-cabecera">
          <h2 id={`${id}-titulo`}>Derivar a {estudiante.nombre} al psicólogo del colegio</h2>
          <button type="button" className="boton boton-discreto boton-icono" disabled={enviando} onClick={onCerrar}>
            <Icono nombre="cerrar" />
            <span className="oculto">Cerrar sin derivar</span>
          </button>
        </header>

        <div className="derivar-cuerpo">
          <p>
            Es un aviso para que el psicólogo o la psicóloga del colegio converse con {estudiante.nombre} en persona. No es un chat
            y nadie responde al instante.
          </p>

          <fieldset className="derivar-motivos" aria-describedby={faltaMotivo ? `${id}-falta` : undefined}>
            <legend>¿Por qué lo derivas?</legend>
            {MOTIVOS_AYUDA.map((clave) => (
              <label key={clave} className={`derivar-motivo${motivo === clave ? ' derivar-motivo-elegido' : ''}`}>
                <input
                  type="radio"
                  name={`${id}-motivo`}
                  value={clave}
                  checked={motivo === clave}
                  onChange={() => {
                    setMotivo(clave);
                    setFaltaMotivo(false);
                  }}
                />
                <span>{MOTIVO_PARA_DOCENTE[clave]}</span>
              </label>
            ))}
            {faltaMotivo && (
              <p id={`${id}-falta`} className="derivar-falta" role="alert">
                Elige un motivo para poder derivar.
              </p>
            )}
          </fieldset>

          <div className="campo">
            <label htmlFor={`${id}-nota`}>Nota para el psicólogo (opcional)</label>
            <textarea
              spellCheck
              lang="es"
              id={`${id}-nota`}
              rows={4}
              maxLength={MAX_NOTA}
              value={nota}
              aria-describedby={`${id}-privacidad ${id}-cuenta`}
              onChange={(evento) => setNota(evento.target.value)}
            />
            <p id={`${id}-cuenta`} className="derivar-cuenta">
              {nota.length} de {MAX_NOTA} caracteres
            </p>
          </div>

          <p id={`${id}-privacidad`} className="derivar-privacidad">
            <Icono nombre="candado" />
            <span>
              <strong>La nota solo la leerá el psicólogo.</strong> Después verás únicamente el estado de la derivación (enviada,
              vista, en seguimiento o cerrada), no lo que el psicólogo anote ni lo que converse con {estudiante.nombre}.
            </span>
          </p>

          <p className="ayuda">Si hay un peligro inmediato, no esperes: avisa enseguida a la autoridad del colegio o llama al ECU 911.</p>

          {error && (
            <Aviso titulo="No se pudo enviar la derivación">
              <p>{error}</p>
            </Aviso>
          )}
        </div>

        <footer className="derivar-pie">
          <button type="button" className="boton" disabled={enviando} onClick={onCerrar}>
            Cancelar
          </button>
          <button type="submit" className="boton boton-principal" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Derivar al psicólogo'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
