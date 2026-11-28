// Sección de la pantalla del material: los juegos creados a partir de él.
import { useCallback, useEffect, useState } from 'react';
import type { JuegoResumen } from '../../../compartido/api-juegos.ts';
import * as api from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { enlaces } from '../rutas.ts';
import { compararGrados, fechaLegible, nombreGrado, plural, textoEstadoJuego, tonoEstadoJuego } from '../textos.ts';

/**
 * Junta las versiones del mismo juego para distintos grados (misma `familia_id`), de menor a mayor grado.
 * Cada familia ocupa el lugar de su primer juego en la lista del servidor.
 */
function agruparPorFamilia(juegos: JuegoResumen[]): JuegoResumen[][] {
  const familias = new Map<string, JuegoResumen[]>();
  for (const juego of juegos) {
    // Un servidor anterior a la fase 2 no envía `familia_id`: cada juego va por su cuenta.
    const clave = juego.familia_id ?? juego.id;
    const familia = familias.get(clave);
    if (familia) familia.push(juego);
    else familias.set(clave, [juego]);
  }
  return [...familias.values()].map((familia) => familia.sort((a, b) => compararGrados(a.grado, b.grado)));
}

export function FilaJuego({ juego }: { juego: JuegoResumen }) {
  return (
    <>
      <a className="juego-fila-titulo" href={enlaces.juego(juego.id)}>
        {juego.titulo.trim() || 'Juego sin título'}
      </a>
      <span className="etiqueta etiqueta-grado">{nombreGrado(juego.grado)}</span>
      <span className="juego-fila-datos">
        {juego.nombre_plantilla}
        {fechaLegible(juego.creado_en) ? `, creado el ${fechaLegible(juego.creado_en)}` : ''}
      </span>
      <span className={`estado estado-${tonoEstadoJuego(juego.estado)}`}>
        {textoEstadoJuego(juego)}
        {juego.estado === 'publicado' && juego.aulas_publicadas.length > 0 ? ` en ${juego.aulas_publicadas.map((aula) => aula.nombre).join(', ')}` : ''}
      </span>
      {juego.estado === 'generacion_fallida' && juego.mensaje_estado && <span className="juego-fila-datos">{juego.mensaje_estado}</span>}
      {juego.simulado && <span className="etiqueta etiqueta-pronto">Demostración, sin IA</span>}
    </>
  );
}

export function JuegosDelMaterial({ materialId }: { materialId: string }) {
  const [juegos, setJuegos] = useState<JuegoResumen[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setJuegos(await api.listarJuegos(materialId));
      setError(null);
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    }
  }, [materialId]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  // Mientras alguno se esté generando, la lista se actualiza sola.
  const generando = juegos?.some((juego) => juego.estado === 'generando') ?? false;
  useEffect(() => {
    if (!generando) return;
    const reloj = setInterval(() => void cargar(), 2000);
    return () => clearInterval(reloj);
  }, [generando, cargar]);

  const visibles = juegos?.filter((juego) => juego.estado !== 'archivado') ?? [];
  const familias = agruparPorFamilia(visibles);

  return (
    <section className="hoja" aria-labelledby="juegos-titulo">
      <div className="hoja-cabecera">
        <h2 id="juegos-titulo">Juegos de este material</h2>
        {juegos && <p className="hoja-cuenta">{plural(visibles.length, 'juego', 'juegos')}</p>}
      </div>

      {error && (
        <Aviso titulo="No se pudo cargar la lista de juegos">
          <p>{error}</p>
          <button type="button" className="boton" onClick={() => void cargar()}>
            Volver a intentar
          </button>
        </Aviso>
      )}
      {!juegos && !error && (
        <p className="cargando" role="status">
          Cargando los juegos…
        </p>
      )}
      {juegos && visibles.length === 0 && (
        <p className="entrada">Todavía no hay juegos. Crea el primero: tú eliges el tipo de juego y lo revisas antes de que lo vea nadie.</p>
      )}

      {familias.length > 0 && (
        <ul className="juegos-material">
          {familias.map((familia) =>
            familia.length === 1 ? (
              <li key={familia[0].id} className="juego-fila">
                <FilaJuego juego={familia[0]} />
              </li>
            ) : (
              <li key={familia[0].id} className="juego-familia">
                <p className="juego-familia-titulo">El mismo juego en {familia.length} grados</p>
                <ul className="juego-familia-lista">
                  {familia.map((juego) => (
                    <li key={juego.id} className="juego-fila">
                      <FilaJuego juego={juego} />
                    </li>
                  ))}
                </ul>
              </li>
            ),
          )}
        </ul>
      )}

      <div className="acciones">
        <a className="boton boton-principal" href={enlaces.juegoNuevo(materialId)}>
          <Icono nombre="mas" />
          Crear juego
        </a>
      </div>
    </section>
  );
}
