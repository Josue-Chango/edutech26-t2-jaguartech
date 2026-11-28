// Campos compartidos por la creación de un material, su edición y la clasificación del contenido.
import { useId } from 'react';
import type { ReactNode } from 'react';
import { ETAPAS, MATERIAS, NIVELES_POR_ETAPA, NOMBRE_MATERIA } from '../../../compartido/api.ts';
import type { DatosMaterial, Etapa, Grado, Materia } from '../../../compartido/api.ts';
import { NOMBRE_ETAPA, nombreNivel } from '../textos.ts';

export function esEtapa(valor: string): valor is Etapa {
  return (ETAPAS as readonly string[]).includes(valor);
}

export function esMateria(valor: string): valor is Materia {
  return (MATERIAS as readonly string[]).includes(valor);
}

export function nivelesDe(etapa: Etapa): number[] {
  return Array.from({ length: NIVELES_POR_ETAPA[etapa] }, (_, indice) => indice + 1);
}

interface PropsGrado {
  valor: Grado | null;
  onCambio: (grado: Grado | null) => void;
  /** Si es false, no se ofrece la opción "Sin indicar". */
  opcional?: boolean;
  disabled?: boolean;
  nota?: ReactNode;
}

export function SelectorGrado({ valor, onCambio, opcional = true, disabled, nota }: PropsGrado) {
  const id = useId();

  function cambiarEtapa(texto: string) {
    if (!esEtapa(texto)) return onCambio(null);
    const nivel = Math.min(valor?.nivel ?? 1, NIVELES_POR_ETAPA[texto]);
    onCambio({ etapa: texto, nivel });
  }

  return (
    <fieldset className="grupo-grado">
      <legend>Grado</legend>
      <div className="grado-campos">
        <div className="campo">
          <label htmlFor={`${id}-etapa`}>Etapa</label>
          <select
            id={`${id}-etapa`}
            value={valor?.etapa ?? ''}
            disabled={disabled}
            onChange={(evento) => cambiarEtapa(evento.target.value)}
          >
            {opcional && <option value="">Sin indicar</option>}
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
            value={valor?.nivel ?? ''}
            disabled={disabled || !valor}
            onChange={(evento) => valor && onCambio({ etapa: valor.etapa, nivel: Number(evento.target.value) })}
          >
            {!valor && <option value="">Elige la etapa</option>}
            {valor &&
              nivelesDe(valor.etapa).map((nivel) => (
                <option key={nivel} value={nivel}>
                  {nombreNivel(valor.etapa, nivel)}
                </option>
              ))}
          </select>
        </div>
      </div>
      {nota}
    </fieldset>
  );
}

interface PropsMateria {
  valor: Materia | null;
  onCambio: (materia: Materia | null) => void;
  opcional?: boolean;
  disabled?: boolean;
  nota?: ReactNode;
}

export function SelectorMateria({ valor, onCambio, opcional = true, disabled, nota }: PropsMateria) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>Materia</label>
      <select
        id={id}
        value={valor ?? ''}
        disabled={disabled}
        onChange={(evento) => onCambio(esMateria(evento.target.value) ? evento.target.value : null)}
      >
        {opcional && <option value="">Sin indicar</option>}
        {MATERIAS.map((materia) => (
          <option key={materia} value={materia}>
            {NOMBRE_MATERIA[materia]}
          </option>
        ))}
      </select>
      {nota}
    </div>
  );
}

export interface ValorDatos {
  titulo: string;
  materia: Materia | null;
  grado: Grado | null;
  unidad: string;
}

export const DATOS_VACIOS: ValorDatos = { titulo: '', materia: null, grado: null, unidad: '' };

export function aDatosMaterial(valor: ValorDatos): DatosMaterial {
  return {
    titulo: valor.titulo.trim(),
    materia: valor.materia,
    grado: valor.grado,
    unidad: valor.unidad.trim() || null,
  };
}

export function mismosDatos(a: ValorDatos, b: ValorDatos): boolean {
  return (
    a.titulo.trim() === b.titulo.trim() &&
    a.materia === b.materia &&
    a.unidad.trim() === b.unidad.trim() &&
    a.grado?.etapa === b.grado?.etapa &&
    a.grado?.nivel === b.grado?.nivel
  );
}

interface PropsCampos {
  valor: ValorDatos;
  onCambio: (valor: ValorDatos) => void;
  disabled?: boolean;
}

export function CamposMaterial({ valor, onCambio, disabled }: PropsCampos) {
  const id = useId();
  return (
    <div className="campos-material">
      <div className="campo campo-ancho">
        <label htmlFor={`${id}-titulo`}>Título</label>
        <input
          id={`${id}-titulo`}
          type="text"
          value={valor.titulo}
          maxLength={160}
          required
          disabled={disabled}
          autoComplete="off"
          aria-describedby={`${id}-titulo-ayuda`}
          onChange={(evento) => onCambio({ ...valor, titulo: evento.target.value })}
        />
        <p id={`${id}-titulo-ayuda`} className="ayuda">
          Un nombre que reconozcas después, como "Fracciones equivalentes, cuaderno de 6.º".
        </p>
      </div>
      <SelectorGrado valor={valor.grado} disabled={disabled} onCambio={(grado) => onCambio({ ...valor, grado })} />
      <SelectorMateria
        valor={valor.materia}
        disabled={disabled}
        onCambio={(materia) => onCambio({ ...valor, materia })}
      />
      <div className="campo">
        <label htmlFor={`${id}-unidad`}>Unidad</label>
        <input
          id={`${id}-unidad`}
          type="text"
          value={valor.unidad}
          maxLength={120}
          disabled={disabled}
          autoComplete="off"
          onChange={(evento) => onCambio({ ...valor, unidad: evento.target.value })}
        />
      </div>
    </div>
  );
}
