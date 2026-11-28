// Objetivos de aprendizaje: editar, eliminar y añadir. Cada guardado envía la lista completa.
import { useId, useState } from 'react';
import type { CambiosExtraccion, Concepto, NivelBloom, Objetivo } from '../../../compartido/api.ts';
import { errorVisible } from '../api.ts';
import type { ErrorVisible } from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { BotonConfirmar } from '../componentes/BotonConfirmar.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { plural } from '../textos.ts';
import { siguienteId } from './ListaConceptos.tsx';

const NOMBRE_BLOOM: Record<NivelBloom, string> = {
  recordar: 'Recordar',
  comprender: 'Comprender',
  aplicar: 'Aplicar',
  analizar: 'Analizar',
  evaluar: 'Evaluar',
  crear: 'Crear',
};

interface Borrador {
  /** null mientras se crea uno nuevo. */
  id: string | null;
  descripcion: string;
  conceptoIds: string[];
}

interface Props {
  objetivos: Objetivo[];
  conceptos: Concepto[];
  editable: boolean;
  /** Lanza si el servidor rechaza el cambio. */
  onGuardar: (cambios: CambiosExtraccion) => Promise<void>;
}

export function ListaObjetivos({ objetivos, conceptos, editable, onGuardar }: Props) {
  const id = useId();
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorVisible | null>(null);

  const nombrePorId = new Map(conceptos.map((concepto) => [concepto.id, concepto.nombre]));

  async function enviar(lista: Objetivo[]): Promise<boolean> {
    setGuardando(true);
    setError(null);
    try {
      await onGuardar({ objetivos_aprendizaje: lista });
      return true;
    } catch (fallo) {
      setError(errorVisible(fallo));
      return false;
    } finally {
      setGuardando(false);
    }
  }

  async function guardarBorrador() {
    if (!borrador) return;
    const descripcion = borrador.descripcion.trim();
    const faltan: string[] = [];
    if (!descripcion) faltan.push('Escribe el objetivo.');
    if (borrador.conceptoIds.length === 0) faltan.push('Marca al menos un concepto al que apunta este objetivo.');
    if (faltan.length > 0) {
      setError({ mensaje: 'Falta completar el objetivo.', detalles: faltan });
      return;
    }
    const lista: Objetivo[] =
      borrador.id === null
        ? [
            ...objetivos,
            {
              id: siguienteId(objetivos.map((o) => o.id), 'obj'),
              descripcion,
              nivel_bloom: null,
              // Lo escribe el docente: no es una propuesta de la IA.
              origen: 'explicito',
              concepto_ids: borrador.conceptoIds,
            },
          ]
        : objetivos.map((o) => (o.id === borrador.id ? { ...o, descripcion, concepto_ids: borrador.conceptoIds } : o));
    if (await enviar(lista)) setBorrador(null);
  }

  function alternar(conceptoId: string, marcado: boolean) {
    if (!borrador) return;
    const conceptoIds = marcado
      ? [...borrador.conceptoIds, conceptoId]
      : borrador.conceptoIds.filter((existente) => existente !== conceptoId);
    setBorrador({ ...borrador, conceptoIds });
  }

  const formulario = borrador && (
    <div className="formulario">
      <div className="campo">
        <label htmlFor={`${id}-descripcion`}>Objetivo de aprendizaje</label>
        <textarea
              spellCheck
              lang="es"
          id={`${id}-descripcion`}
          rows={3}
          value={borrador.descripcion}
          disabled={guardando}
          autoFocus
          onChange={(evento) => setBorrador({ ...borrador, descripcion: evento.target.value })}
        />
      </div>
      <fieldset className="grupo-casillas">
        <legend>¿A qué conceptos apunta?</legend>
        <p className="ayuda">Marca al menos uno.</p>
        <div className="casillas-lista">
          {conceptos.map((concepto) => (
            <label key={concepto.id} className="casilla casilla-compacta">
              <input
                type="checkbox"
                checked={borrador.conceptoIds.includes(concepto.id)}
                disabled={guardando}
                onChange={(evento) => alternar(concepto.id, evento.target.checked)}
              />
              <span className="casilla-titulo">{concepto.nombre}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="acciones">
        <button type="button" className="boton boton-principal" disabled={guardando} onClick={() => void guardarBorrador()}>
          {guardando ? 'Guardando…' : 'Guardar objetivo'}
        </button>
        <button
          type="button"
          className="boton"
          disabled={guardando}
          onClick={() => {
            setBorrador(null);
            setError(null);
          }}
        >
          Cancelar
        </button>
      </div>
    </div>
  );

  return (
    <section className="hoja" aria-labelledby="objetivos-titulo">
      <div className="hoja-cabecera">
        <h2 id="objetivos-titulo">Objetivos de aprendizaje</h2>
        <p className="hoja-cuenta">{plural(objetivos.length, 'objetivo', 'objetivos')}</p>
      </div>
      <p className="ayuda">
        Lo que el estudiante debería lograr. Mira con más cuidado los que propuso la IA: no estaban escritos en el
        material.
      </p>

      {objetivos.length === 0 && <p className="entrada">No hay objetivos todavía.</p>}

      <ul className="elementos">
        {objetivos.map((objetivo) =>
          borrador?.id === objetivo.id ? (
            <li key={objetivo.id} className="elemento elemento-edicion">
              {formulario}
            </li>
          ) : (
            <li key={objetivo.id} className="elemento">
              {objetivo.origen === 'inferido' && <p className="etiqueta etiqueta-ia">Propuesto por la IA</p>}
              <p className="elemento-texto elemento-principal">{objetivo.descripcion}</p>
              <p className="elemento-nota">
                {objetivo.nivel_bloom && `Tipo de logro: ${NOMBRE_BLOOM[objetivo.nivel_bloom].toLowerCase()}. `}
                {objetivo.concepto_ids.length > 0
                  ? `Conceptos: ${objetivo.concepto_ids.map((cid) => nombrePorId.get(cid) ?? cid).join(', ')}.`
                  : 'Sin conceptos: edítalo y marca al menos uno.'}
              </p>
              {editable && (
                <div className="acciones">
                  <button
                    type="button"
                    className="boton boton-discreto"
                    disabled={guardando || borrador !== null}
                    onClick={() => {
                      setError(null);
                      setBorrador({
                        id: objetivo.id,
                        descripcion: objetivo.descripcion,
                        conceptoIds: objetivo.concepto_ids.filter((cid) => nombrePorId.has(cid)),
                      });
                    }}
                  >
                    <Icono nombre="lapiz" />
                    Editar
                  </button>
                  <BotonConfirmar
                    texto="Eliminar"
                    icono="papelera"
                    pregunta="¿Eliminar este objetivo?"
                    textoConfirmar="Sí, eliminar"
                    clase="boton boton-discreto-peligro"
                    disabled={guardando || borrador !== null}
                    onConfirmar={() => void enviar(objetivos.filter((o) => o.id !== objetivo.id))}
                  />
                </div>
              )}
            </li>
          ),
        )}
        {borrador?.id === null && <li className="elemento elemento-edicion">{formulario}</li>}
      </ul>

      {error && (
        <Aviso detalles={error.detalles} traer>
          <p>{error.mensaje}</p>
        </Aviso>
      )}

      {editable && borrador === null && conceptos.length > 0 && (
        <button
          type="button"
          className="boton"
          disabled={guardando}
          onClick={() => {
            setError(null);
            setBorrador({ id: null, descripcion: '', conceptoIds: [] });
          }}
        >
          <Icono nombre="mas" />
          Añadir objetivo
        </button>
      )}
      {editable && conceptos.length === 0 && (
        <p className="ayuda">Para añadir objetivos, primero tiene que haber al menos un concepto.</p>
      )}
    </section>
  );
}
