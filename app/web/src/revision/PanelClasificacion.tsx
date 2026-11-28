// Materia, grado y unidad que propuso la IA, editables antes de confirmar.
import { useId } from 'react';
import { NOMBRE_MATERIA } from '../../../compartido/api.ts';
import type { Clasificacion, Grado, Materia } from '../../../compartido/api.ts';
import type { ErrorVisible } from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { SelectorGrado, SelectorMateria } from '../componentes/CamposMaterial.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { nombreGrado } from '../textos.ts';

/** Por debajo de este valor se avisa de que la IA no estaba segura. */
const CONFIANZA_BAJA = 0.7;

export interface ValorClasificacion {
  materia: Materia;
  grado: Grado;
  unidad: string;
}

export function valorDe(clasificacion: Clasificacion): ValorClasificacion {
  return {
    materia: clasificacion.materia.valor,
    grado: clasificacion.grado.valor,
    unidad: clasificacion.unidad_sugerida ?? '',
  };
}

export function mismaClasificacion(a: ValorClasificacion, b: ValorClasificacion): boolean {
  return (
    a.materia === b.materia &&
    a.grado.etapa === b.grado.etapa &&
    a.grado.nivel === b.grado.nivel &&
    a.unidad.trim() === b.unidad.trim()
  );
}

function Duda() {
  return (
    <p className="duda">
      <Icono nombre="alerta" tamano={16} />
      La IA no estaba segura de este dato: compruébalo.
    </p>
  );
}

interface Props {
  clasificacion: Clasificacion;
  valor: ValorClasificacion;
  editable: boolean;
  cambiada: boolean;
  guardando: boolean;
  error: ErrorVisible | null;
  onCambio: (valor: ValorClasificacion) => void;
  onGuardar: () => void;
  onDescartar: () => void;
}

export function PanelClasificacion(props: Props) {
  const { clasificacion, valor, editable, cambiada, guardando, error } = props;
  const id = useId();
  const dudaMateria = clasificacion.materia.confianza < CONFIANZA_BAJA && valor.materia === clasificacion.materia.valor;
  const dudaGrado =
    clasificacion.grado.confianza < CONFIANZA_BAJA &&
    valor.grado.etapa === clasificacion.grado.valor.etapa &&
    valor.grado.nivel === clasificacion.grado.valor.nivel;

  return (
    <section className="hoja" aria-labelledby="clasificacion-titulo">
      <h2 id="clasificacion-titulo">Materia, grado y unidad</h2>

      {!editable ? (
        <dl className="datos-lista">
          <div>
            <dt>Materia</dt>
            <dd>{NOMBRE_MATERIA[valor.materia]}</dd>
          </div>
          <div>
            <dt>Grado</dt>
            <dd>{nombreGrado(valor.grado)}</dd>
          </div>
          <div>
            <dt>Unidad</dt>
            <dd>{valor.unidad || 'Sin indicar'}</dd>
          </div>
        </dl>
      ) : (
        <>
          <p className="ayuda">Es lo que la IA dedujo del contenido. Cámbialo si no corresponde a tu clase.</p>
          <div className="campos-material">
            <SelectorMateria
              valor={valor.materia}
              opcional={false}
              disabled={guardando}
              nota={dudaMateria ? <Duda /> : undefined}
              onCambio={(materia) => materia && props.onCambio({ ...valor, materia })}
            />
            <SelectorGrado
              valor={valor.grado}
              opcional={false}
              disabled={guardando}
              nota={dudaGrado ? <Duda /> : undefined}
              onCambio={(grado) => grado && props.onCambio({ ...valor, grado })}
            />
            <div className="campo">
              <label htmlFor={`${id}-unidad`}>Unidad</label>
              <input
                id={`${id}-unidad`}
                type="text"
                value={valor.unidad}
                maxLength={120}
                disabled={guardando}
                autoComplete="off"
                onChange={(evento) => props.onCambio({ ...valor, unidad: evento.target.value })}
              />
            </div>
          </div>
          {error && (
            <Aviso detalles={error.detalles} traer>
              <p>{error.mensaje}</p>
            </Aviso>
          )}
          <div className="acciones">
            <button type="button" className="boton boton-principal" disabled={!cambiada || guardando} onClick={props.onGuardar}>
              {guardando ? 'Guardando…' : 'Guardar clasificación'}
            </button>
            {cambiada && !guardando && (
              <button type="button" className="boton" onClick={props.onDescartar}>
                Descartar cambios
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
