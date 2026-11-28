import { useRef } from 'react';
import { TEXTO_AVISO } from '../../../compartido/api.ts';
import type { Archivo } from '../../../compartido/api.ts';
import { imagenReducida } from '../api.ts';
import { BotonConfirmar } from '../componentes/BotonConfirmar.tsx';
import { Icono } from '../componentes/Iconos.tsx';

interface Props {
  archivo: Archivo;
  /** Posición en la lista, desde 0. */
  posicion: number;
  total: number;
  /** El análisis pidió repetir la foto de esta página. */
  porRepetir: boolean;
  /** Se llegó hasta aquí desde la revisión para volver a fotografiarla. */
  destacada: boolean;
  /** La foto se cambió en esta visita: falta analizar de nuevo para leerla. */
  repetida: boolean;
  bloqueada: boolean;
  ocupada: boolean;
  onMover: (delta: -1 | 1) => void;
  onEliminar: () => void;
  onRepetir: (archivo: File) => void;
  onAjustar: () => void;
}

export function TarjetaPagina(props: Props) {
  const { archivo, posicion, total, repetida, bloqueada, ocupada } = props;
  // Una vez cambiada la foto, la página deja de pedir que se repita.
  const porRepetir = props.porRepetir && !repetida;
  const destacada = props.destacada && !repetida;
  const campo = useRef<HTMLInputElement>(null);
  const inactiva = bloqueada || ocupada;
  // El número que manda es el del servidor: es el que usan paginas_por_repetir y la revisión.
  const numero = archivo.pagina;

  return (
    <li
      id={`pagina-${archivo.pagina}`}
      tabIndex={-1}
      className={`pagina-tarjeta${porRepetir || destacada ? ' pagina-por-repetir' : ''}`}
      aria-busy={ocupada}
    >
      <button
        type="button"
        className="pagina-vista"
        disabled={inactiva}
        onClick={props.onAjustar}
        aria-label={`Ver y ajustar la página ${numero}`}
      >
        <img src={imagenReducida(archivo.url_procesada)} alt="" loading="lazy" />
      </button>

      <div className="pagina-info">
        <h3 className="pagina-numero">Página {numero}</h3>
        {(porRepetir || destacada) && (
          <p className="etiqueta etiqueta-ilegible">
            {porRepetir ? 'No se pudo leer: repite esta foto' : 'Repite esta foto y analiza de nuevo'}
          </p>
        )}
        {repetida && <p className="etiqueta etiqueta-corregido">Foto cambiada: analiza de nuevo para leerla</p>}
        {archivo.avisos.length > 0 && (
          <ul className="pagina-avisos">
            {archivo.avisos.map((aviso) => (
              <li key={aviso}>
                <Icono nombre="alerta" tamano={16} />
                {TEXTO_AVISO[aviso]}
              </li>
            ))}
          </ul>
        )}
        {ocupada && (
          <p className="ayuda" role="status">
            Guardando…
          </p>
        )}
      </div>

      <div className="pagina-acciones">
        <button type="button" className="boton" disabled={inactiva} onClick={props.onAjustar}>
          <Icono nombre="recortar" />
          Ajustar
        </button>
        <button
          type="button"
          className={`boton${porRepetir || destacada ? ' boton-principal' : ''}`}
          disabled={inactiva}
          onClick={() => campo.current?.click()}
        >
          <Icono nombre="repetir" />
          Repetir foto
        </button>
        <button
          type="button"
          className="boton"
          disabled={inactiva || posicion === 0}
          onClick={() => props.onMover(-1)}
          aria-label={`Subir la página ${numero} un puesto`}
        >
          <Icono nombre="arriba" />
          Subir
        </button>
        <button
          type="button"
          className="boton"
          disabled={inactiva || posicion === total - 1}
          onClick={() => props.onMover(1)}
          aria-label={`Bajar la página ${numero} un puesto`}
        >
          <Icono nombre="abajo" />
          Bajar
        </button>
        <BotonConfirmar
          texto="Eliminar"
          icono="papelera"
          pregunta={`¿Eliminar la página ${numero}?`}
          textoConfirmar="Sí, eliminar"
          clase="boton boton-discreto-peligro"
          disabled={inactiva}
          onConfirmar={props.onEliminar}
        />
      </div>

      {/* Sin "capture": el teléfono deja elegir entre la cámara y la galería. */}
      <input
        ref={campo}
        className="oculto"
        type="file"
        accept="image/jpeg,image/png"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(evento) => {
          const elegido = evento.target.files?.[0];
          evento.target.value = '';
          if (elegido) props.onRepetir(elegido);
        }}
      />
    </li>
  );
}
