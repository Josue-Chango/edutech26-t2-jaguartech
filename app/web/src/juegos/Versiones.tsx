// Versiones del mismo juego para otros grados: verlas y crear una más.
import { useState } from 'react';
import type { FormEvent } from 'react';
import { NIVELES_POR_ETAPA } from '../../../compartido/api.ts';
import type { Grado } from '../../../compartido/api.ts';
import type { JuegoDetalle } from '../../../compartido/api-juegos.ts';
import * as api from '../api.ts';
import type { ErrorVisible } from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { SelectorGrado } from '../componentes/CamposMaterial.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { enlaces, ir } from '../rutas.ts';
import { compararGrados, mismoGrado, nombreGrado, textoEstadoBreve, tonoEstadoJuego } from '../textos.ts';

/** El grado más cercano que todavía no tiene versión: primero hacia arriba, luego hacia abajo. */
function gradoPropuesto(propio: Grado, usados: Grado[]): Grado {
  const tope = NIVELES_POR_ETAPA[propio.etapa];
  const libre = (nivel: number) => nivel >= 1 && nivel <= tope && !usados.some((usado) => mismoGrado(usado, { etapa: propio.etapa, nivel }));
  for (let salto = 1; salto < tope; salto += 1) {
    if (libre(propio.nivel + salto)) return { etapa: propio.etapa, nivel: propio.nivel + salto };
    if (libre(propio.nivel - salto)) return { etapa: propio.etapa, nivel: propio.nivel - salto };
  }
  return propio;
}

interface Props {
  detalle: JuegoDetalle;
  /** false mientras el juego se genera o si falló: se ven las versiones, pero no se crean otras desde aquí. */
  puedeCrear: boolean;
  disabled?: boolean;
}

export function Versiones({ detalle, puedeCrear, disabled = false }: Props) {
  // Un servidor anterior a la fase 2 no envía `versiones`.
  const otras = (detalle.versiones ?? []).filter((version) => version.id !== detalle.id).sort((a, b) => compararGrados(a.grado, b.grado));
  const [grado, setGrado] = useState<Grado>(() => gradoPropuesto(detalle.grado, otras.map((version) => version.grado)));
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorVisible | null>(null);

  async function crear(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const nuevo = await api.crearVariante(detalle.id, grado);
      // La versión nueva es otro juego: se va a su pantalla, donde se sigue su generación.
      ir(enlaces.juego(nuevo.id));
    } catch (fallo) {
      setError(api.errorVisible(fallo));
      setEnviando(false);
    }
  }

  return (
    <section className="hoja" aria-labelledby="versiones-titulo">
      <h2 id="versiones-titulo">Versiones para otros grados</h2>
      <p className="entrada">
        Este juego es para {nombreGrado(detalle.grado)}. Puedes crear el mismo juego adaptado a otro grado: cada versión es un juego aparte que hay que
        revisar, probar y publicar.
      </p>

      {otras.length === 0 ? (
        <p className="ayuda">Todavía no hay versiones para otros grados.</p>
      ) : (
        <ul className="versiones">
          {otras.map((version) => (
            <li key={version.id} className="version-fila">
              <a className="juego-fila-titulo" href={enlaces.juego(version.id)}>
                {nombreGrado(version.grado)}
              </a>
              <span className={`estado estado-${tonoEstadoJuego(version.estado)}`}>{textoEstadoBreve(version.estado)}</span>
              {version.titulo.trim() && <span className="juego-fila-datos">{version.titulo.trim()}</span>}
            </li>
          ))}
        </ul>
      )}

      {puedeCrear && (
        <form className="version-nueva" onSubmit={(evento) => void crear(evento)} noValidate>
          <h3 className="resultado-subtitulo">Crear otra versión</h3>
          <SelectorGrado
            valor={grado}
            opcional={false}
            disabled={disabled || enviando}
            onCambio={(nuevo) => {
              if (!nuevo) return;
              setGrado(nuevo);
              setError(null);
            }}
          />
          {error && (
            <Aviso titulo="No se creó la versión" detalles={error.detalles} traer>
              <p>{error.mensaje}</p>
            </Aviso>
          )}
          <div className="acciones">
            <button type="submit" className="boton boton-principal" disabled={disabled || enviando}>
              <Icono nombre="mas" />
              {enviando ? 'Enviando…' : `Crear la versión para ${nombreGrado(grado)}`}
            </button>
          </div>
          <p className="ayuda">Tarda un poco en generarse. Ningún estudiante la ve hasta que la revises, la pruebes y la publiques.</p>
        </form>
      )}
    </section>
  );
}
