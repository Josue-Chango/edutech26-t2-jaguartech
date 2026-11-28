// Conceptos del material: editar, eliminar y añadir. Cada guardado envía la lista completa.
import { useId, useState } from 'react';
import { NOMBRE_TIPO_BLOQUE } from '../../../compartido/api.ts';
import type { CambiosExtraccion, Concepto, Objetivo, TipoBloque } from '../../../compartido/api.ts';
import { errorVisible } from '../api.ts';
import type { ErrorVisible } from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { BotonConfirmar } from '../componentes/BotonConfirmar.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { plural } from '../textos.ts';

/** Un bloque que puede servir de fuente a un concepto. */
export interface FuenteBloque {
  id: string;
  pagina: number;
  tipo: TipoBloque;
  inicio: string;
  utilizable: boolean;
}

/** Siguiente identificador libre con el patrón de los existentes: c1, c2… u obj1, obj2… */
export function siguienteId(existentes: string[], prefijo: string): string {
  let mayor = 0;
  for (const id of existentes) {
    if (!id.startsWith(prefijo)) continue;
    const resto = id.slice(prefijo.length);
    if (/^\d+$/.test(resto)) mayor = Math.max(mayor, Number(resto));
  }
  return `${prefijo}${mayor + 1}`;
}

interface Borrador {
  /** null mientras se crea uno nuevo. */
  id: string | null;
  nombre: string;
  definicion: string;
  fuentes: string[];
}

interface Props {
  conceptos: Concepto[];
  objetivos: Objetivo[];
  fuentes: FuenteBloque[];
  editable: boolean;
  /** Lanza si el servidor rechaza el cambio. */
  onGuardar: (cambios: CambiosExtraccion) => Promise<void>;
  onVerBloque: (bloqueId: string) => void;
}

export function ListaConceptos({ conceptos, objetivos, fuentes, editable, onGuardar, onVerBloque }: Props) {
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorVisible | null>(null);

  const nombrePorId = new Map(conceptos.map((concepto) => [concepto.id, concepto.nombre]));

  async function enviar(cambios: CambiosExtraccion): Promise<boolean> {
    setGuardando(true);
    setError(null);
    try {
      await onGuardar(cambios);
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
    const nombre = borrador.nombre.trim();
    const faltan: string[] = [];
    if (!nombre) faltan.push('Escribe el nombre del concepto.');
    if (borrador.fuentes.length === 0) faltan.push('Marca al menos un bloque del material del que sale este concepto.');
    if (faltan.length > 0) {
      setError({ mensaje: 'Falta completar el concepto.', detalles: faltan });
      return;
    }
    const definicion = borrador.definicion.trim() || null;
    const lista: Concepto[] =
      borrador.id === null
        ? [
            ...conceptos,
            {
              id: siguienteId(conceptos.map((c) => c.id), 'c'),
              nombre,
              definicion,
              prerrequisitos: [],
              bloques_fuente: borrador.fuentes,
            },
          ]
        : conceptos.map((c) => (c.id === borrador.id ? { ...c, nombre, definicion, bloques_fuente: borrador.fuentes } : c));
    if (await enviar({ conceptos: lista })) setBorrador(null);
  }

  function eliminar(concepto: Concepto) {
    const cambios: CambiosExtraccion = {
      conceptos: conceptos
        .filter((c) => c.id !== concepto.id)
        .map((c) => ({ ...c, prerrequisitos: c.prerrequisitos.filter((id) => id !== concepto.id) })),
    };
    // Los objetivos dejan de apuntar al concepto eliminado, en la misma petición.
    if (objetivos.some((objetivo) => objetivo.concepto_ids.includes(concepto.id))) {
      cambios.objetivos_aprendizaje = objetivos.map((objetivo) => ({
        ...objetivo,
        concepto_ids: objetivo.concepto_ids.filter((id) => id !== concepto.id),
      }));
    }
    void enviar(cambios);
  }

  function preguntaEliminar(concepto: Concepto): string {
    const usos = objetivos.filter((objetivo) => objetivo.concepto_ids.includes(concepto.id)).length;
    return usos > 0
      ? `¿Eliminar "${concepto.nombre}"? Lo ${usos === 1 ? 'usa' : 'usan'} ${plural(usos, 'objetivo', 'objetivos')}.`
      : `¿Eliminar "${concepto.nombre}"?`;
  }

  const formulario = borrador && (
    <FormularioConcepto
      borrador={borrador}
      fuentes={fuentes}
      guardando={guardando}
      onCambio={setBorrador}
      onGuardar={() => void guardarBorrador()}
      onCancelar={() => {
        setBorrador(null);
        setError(null);
      }}
    />
  );

  return (
    <section className="hoja" aria-labelledby="conceptos-titulo">
      <div className="hoja-cabecera">
        <h2 id="conceptos-titulo">Conceptos</h2>
        <p className="hoja-cuenta">{plural(conceptos.length, 'concepto', 'conceptos')}</p>
      </div>
      <p className="ayuda">Las ideas que el material enseña. De aquí salen los desafíos de los juegos.</p>

      {conceptos.length === 0 && <p className="entrada">No se detectó ningún concepto. Añade al menos uno.</p>}

      <ul className="elementos">
        {conceptos.map((concepto) =>
          borrador?.id === concepto.id ? (
            <li key={concepto.id} className="elemento elemento-edicion">
              {formulario}
            </li>
          ) : (
            <li key={concepto.id} className="elemento">
              <p className="elemento-titulo">{concepto.nombre}</p>
              {concepto.definicion && <p className="elemento-texto">{concepto.definicion}</p>}
              {concepto.prerrequisitos.length > 0 && (
                <p className="elemento-nota">
                  Conviene saber antes: {concepto.prerrequisitos.map((id) => nombrePorId.get(id) ?? id).join(', ')}
                </p>
              )}
              <p className="elemento-nota">
                {concepto.bloques_fuente.length === 0 ? (
                  'Sin bloques de origen: edítalo y marca de dónde sale.'
                ) : (
                  <>
                    Sale de{' '}
                    {concepto.bloques_fuente.map((id) => (
                      <button key={id} type="button" className="ficha-bloque" onClick={() => onVerBloque(id)}>
                        {id}
                      </button>
                    ))}
                  </>
                )}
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
                        id: concepto.id,
                        nombre: concepto.nombre,
                        definicion: concepto.definicion ?? '',
                        fuentes: concepto.bloques_fuente,
                      });
                    }}
                  >
                    <Icono nombre="lapiz" />
                    Editar
                  </button>
                  <BotonConfirmar
                    texto="Eliminar"
                    icono="papelera"
                    pregunta={preguntaEliminar(concepto)}
                    textoConfirmar="Sí, eliminar"
                    clase="boton boton-discreto-peligro"
                    disabled={guardando || borrador !== null}
                    onConfirmar={() => eliminar(concepto)}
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

      {editable && borrador === null && (
        <button
          type="button"
          className="boton"
          disabled={guardando}
          onClick={() => {
            setError(null);
            setBorrador({ id: null, nombre: '', definicion: '', fuentes: [] });
          }}
        >
          <Icono nombre="mas" />
          Añadir concepto
        </button>
      )}
    </section>
  );
}

interface PropsFormulario {
  borrador: Borrador;
  fuentes: FuenteBloque[];
  guardando: boolean;
  onCambio: (borrador: Borrador) => void;
  onGuardar: () => void;
  onCancelar: () => void;
}

function FormularioConcepto({ borrador, fuentes, guardando, onCambio, onGuardar, onCancelar }: PropsFormulario) {
  const id = useId();
  // Se ofrecen los bloques utilizables y, además, los que el concepto ya tenía marcados.
  const opciones = fuentes.filter((fuente) => fuente.utilizable || borrador.fuentes.includes(fuente.id));
  const conocidos = new Set(fuentes.map((fuente) => fuente.id));
  const huerfanos = borrador.fuentes.filter((fuenteId) => !conocidos.has(fuenteId));

  function alternar(fuenteId: string, marcado: boolean) {
    const fuentesNuevas = marcado
      ? [...borrador.fuentes, fuenteId]
      : borrador.fuentes.filter((existente) => existente !== fuenteId);
    onCambio({ ...borrador, fuentes: fuentesNuevas });
  }

  return (
    <div className="formulario">
      <div className="campo">
        <label htmlFor={`${id}-nombre`}>Nombre del concepto</label>
        <input
          id={`${id}-nombre`}
          type="text"
          value={borrador.nombre}
          disabled={guardando}
          autoFocus
          autoComplete="off"
          onChange={(evento) => onCambio({ ...borrador, nombre: evento.target.value })}
        />
      </div>
      <div className="campo">
        <label htmlFor={`${id}-definicion`}>Definición (opcional)</label>
        <textarea
              spellCheck
              lang="es"
          id={`${id}-definicion`}
          rows={3}
          value={borrador.definicion}
          disabled={guardando}
          onChange={(evento) => onCambio({ ...borrador, definicion: evento.target.value })}
        />
      </div>
      <fieldset className="grupo-casillas">
        <legend>¿De qué bloques del material sale?</legend>
        <p className="ayuda">Marca al menos uno. Solo aparecen los bloques que se pudieron leer.</p>
        {opciones.length === 0 && huerfanos.length === 0 && (
          <p className="ayuda">No hay bloques legibles. Escribe a mano alguno o repite las fotos.</p>
        )}
        <div className="casillas-lista">
          {opciones.map((fuente) => (
            <label key={fuente.id} className="casilla casilla-compacta">
              <input
                type="checkbox"
                checked={borrador.fuentes.includes(fuente.id)}
                disabled={guardando}
                onChange={(evento) => alternar(fuente.id, evento.target.checked)}
              />
              <span>
                <span className="casilla-titulo">
                  <code>{fuente.id}</code> {NOMBRE_TIPO_BLOQUE[fuente.tipo]}, página {fuente.pagina}
                  {!fuente.utilizable && ' (no se pudo leer)'}
                </span>
                {fuente.inicio && <span className="casilla-detalle">{fuente.inicio}</span>}
              </span>
            </label>
          ))}
          {huerfanos.map((fuenteId) => (
            <label key={fuenteId} className="casilla casilla-compacta">
              <input type="checkbox" checked disabled={guardando} onChange={() => alternar(fuenteId, false)} />
              <span>
                <span className="casilla-titulo">
                  <code>{fuenteId}</code> (ya no está en la lectura)
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="acciones">
        <button type="button" className="boton boton-principal" disabled={guardando} onClick={onGuardar}>
          {guardando ? 'Guardando…' : 'Guardar concepto'}
        </button>
        <button type="button" className="boton" disabled={guardando} onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
