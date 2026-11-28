// Todos los juegos del docente, de cualquier material, agrupados por estado.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { JuegoResumen } from '../../../compartido/api-juegos.ts';
import type { EstadoJuego } from '../../../compartido/juego.ts';
import * as api from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { Ficha } from '../componentes/Ilustraciones.tsx';
import type { NombreDibujo, TonoFicha } from '../componentes/Ilustraciones.tsx';
import { FilaJuego } from '../juegos/JuegosDelMaterial.tsx';
import { enlaces, useTitulo } from '../rutas.ts';
import { plural, traerALaVista } from '../textos.ts';

interface Grupo {
  /** Coincide con "?ver=" en la dirección. */
  clave: string;
  titulo: string;
  ayuda: string;
  estados: EstadoJuego[];
  dibujo: NombreDibujo;
  tono: TonoFicha;
}

// Primero lo que espera al docente; al final lo que ya está en manos de los estudiantes.
const GRUPOS: Grupo[] = [
  { clave: 'problemas', titulo: 'No se pudieron generar', ayuda: 'Abre el juego para intentarlo de nuevo.', estados: ['generacion_fallida'], dibujo: 'mando', tono: 'rosa' },
  { clave: 'generando', titulo: 'Se están generando', ayuda: 'Suele tardar menos de un minuto.', estados: ['generando'], dibujo: 'mando', tono: 'cian' },
  { clave: 'revision', titulo: 'En revisión', ayuda: 'Revísalos, pruébalos enteros y apruébalos.', estados: ['en_revision'], dibujo: 'mando', tono: 'azul' },
  { clave: 'aprobados', titulo: 'Aprobados, sin publicar', ayuda: 'Elige las aulas para que los estudiantes puedan jugarlos.', estados: ['aprobado'], dibujo: 'mando', tono: 'violeta' },
  { clave: 'publicados', titulo: 'Publicados', ayuda: 'Abre un juego para ver cómo le va a tu clase.', estados: ['publicado'], dibujo: 'cohete', tono: 'verde' },
];

export function PantallaJuegos({ grupo }: { grupo: string | null }) {
  useTitulo('Mis juegos');
  const [juegos, setJuegos] = useState<JuegoResumen[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setJuegos(await api.listarTodosLosJuegos());
      setError(null);
    } catch (fallo) {
      setError(api.mensajeDeError(fallo));
    }
  }, []);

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

  // Si se llegó pidiendo un grupo, se lleva a la vista una vez, cuando la lista ya está.
  const llevado = useRef<string | null>(null);
  const cargado = juegos !== null;
  useEffect(() => {
    if (!cargado || !grupo || llevado.current === grupo) return;
    llevado.current = grupo;
    const seccion = document.getElementById(`juegos-${grupo}`);
    if (seccion) {
      seccion.scrollIntoView({ block: 'start' });
      seccion.focus({ preventScroll: true });
    } else {
      traerALaVista(document.getElementById('juegos-vacio'));
    }
  }, [cargado, grupo]);

  const visibles = juegos?.filter((juego) => juego.estado !== 'archivado') ?? [];
  const grupos = GRUPOS.map((definicion) => ({
    ...definicion,
    juegos: visibles.filter((juego) => definicion.estados.includes(juego.estado)),
  })).filter((definicion) => definicion.juegos.length > 0);
  const pedido = GRUPOS.find((definicion) => definicion.clave === grupo);
  const pedidoVacio = cargado && pedido !== undefined && !grupos.some((definicion) => definicion.clave === pedido.clave);

  return (
    <>
      <div className="portada">
        <Ficha dibujo="mando" tono="azul" tamano={60} />
        <div>
          <h1>Mis juegos</h1>
          <p className="entrada">Todos los juegos que has creado a partir de tus materiales, según en qué punto están.</p>
        </div>
        <a className="boton boton-principal boton-grande" href={enlaces.biblioteca}>
          <Icono nombre="mas" />
          Crear juego desde un material
        </a>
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
          Cargando tus juegos…
        </p>
      )}

      {juegos && visibles.length === 0 && (
        <section className="vacio">
          <h2>Todavía no tienes juegos</h2>
          <p>Los juegos se crean a partir de un material cuyo contenido ya confirmaste. Abre un material y pulsa "Crear juego".</p>
          <a className="boton boton-principal" href={enlaces.biblioteca}>
            Ir a mis materiales
          </a>
        </section>
      )}

      {pedidoVacio && visibles.length > 0 && pedido && (
        <div id="juegos-vacio">
          <Aviso tono="info" titulo={`No hay juegos en "${pedido.titulo}"`}>
            <p>Estos son los demás juegos que tienes.</p>
          </Aviso>
        </div>
      )}

      {grupos.map((definicion) => (
        <section key={definicion.clave} id={`juegos-${definicion.clave}`} className="juegos-grupo" tabIndex={-1} aria-labelledby={`juegos-${definicion.clave}-titulo`}>
          <div className="juegos-grupo-cabecera">
            <h2 id={`juegos-${definicion.clave}-titulo`}>{definicion.titulo}</h2>
            <span className="juegos-grupo-cuenta">
              <span aria-hidden="true">{definicion.juegos.length}</span>
              <span className="oculto">{plural(definicion.juegos.length, 'juego', 'juegos')}</span>
            </span>
          </div>
          <p className="ayuda">{definicion.ayuda}</p>
          <ul className="juegos-tarjetas">
            {definicion.juegos.map((juego) => (
              <li key={juego.id} className="juego-fila">
                <Ficha dibujo={definicion.dibujo} tono={definicion.tono} tamano={48} />
                <FilaJuego juego={juego} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
