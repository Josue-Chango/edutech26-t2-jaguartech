// Inicio: el avatar, el nivel, las misiones del día, las materias, el progreso y el juego que conviene ahora.
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { NOMBRE_MATERIA } from '../../../compartido/api.ts';
import type { InicioEstudiante, Mision } from '../../../compartido/api-estudiante.ts';
import type { JuegoEnAula } from '../../../compartido/api-juegos.ts';
import { listarJuegos, listarTareas, mensajeDeError, reclamarMision } from './api.ts';
import { Avatar } from './avatar/Avatar.tsx';
import { Chispa, Cofre, COLOR_MATERIA, Cuaderno, EmblemaMateria, EstrellaXp, Llama, Moneda } from './ilustraciones.tsx';
import { AccesoAyuda, BarraNivel, Cargando, ErrorConReintento, Icono, monedas, numero, porcentaje, useCarga, useFocoInicial } from './piezas.tsx';
import { enlace, rutaJuego, rutaTarea } from './rutas.ts';
import { estaPorHacer } from './Tareas.tsx';

/** El juego que le conviene ahora: el recomendado; si no, el primero sin jugar; si no, el primero. */
export function juegoQueConviene(juegos: JuegoEnAula[]): { juego: JuegoEnAula; motivo: string } | null {
  const recomendado = juegos.find((j) => j.recomendado);
  if (recomendado) return { juego: recomendado, motivo: 'Te conviene ahora' };
  const nuevo = juegos.find((j) => !j.mejor);
  if (nuevo) return { juego: nuevo, motivo: 'Nuevo para ti' };
  const sinTerminar = juegos.find((j) => j.mejor && !j.mejor.completo);
  if (sinTerminar) return { juego: sinTerminar, motivo: 'Te falta terminarlo' };
  return juegos[0] ? { juego: juegos[0], motivo: 'Sigue jugando' } : null;
}

function mensajeProgreso(pct: number | null): string {
  if (pct === null) return 'Juega tu primer juego y aquí verás cuánto avanzas.';
  if (pct >= 80) return '¡Vas muy bien!';
  if (pct >= 50) return '¡Buen ritmo, sigue así!';
  if (pct >= 20) return 'Vas avanzando. ¡Cada juego suma!';
  return 'Estás empezando. ¡Cada juego suma!';
}

function TarjetaMision({ mision, ocupada, recienRecogida, alReclamar }: { mision: Mision; ocupada: boolean; recienRecogida: boolean; alReclamar: () => void }) {
  const avance = mision.meta > 0 ? Math.min(1, mision.progreso / mision.meta) : 0;
  return (
    <li className={`ek-cristal es-mision es-mision-${mision.estado}`}>
      <span className="es-mision-cofre">
        <Cofre tamano={46} abierto={mision.estado === 'reclamada'} />
        {recienRecogida && (
          <span className="es-lluvia" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <span key={i} style={{ '--es-i': i } as CSSProperties}>
                <Moneda tamano={18} />
              </span>
            ))}
          </span>
        )}
      </span>
      <div className="es-mision-cuerpo">
        <p className="es-mision-titulo">{mision.titulo}</p>
        <div className="es-mision-avance">
          <span className="ek-barra" aria-hidden="true" style={{ '--ek-avance': avance } as CSSProperties}>
            <span />
          </span>
          <span className="es-mision-cuenta">
            <span className="es-oculto">Llevas </span>
            {numero(Math.min(mision.progreso, mision.meta))} de {numero(mision.meta)}
          </span>
        </div>
        <p className="es-mision-premio">
          <span className="es-oculto">Premio: </span>
          <span className="es-premio">
            <Moneda tamano={18} />
            {numero(mision.monedas)}
            <span className="es-oculto"> monedas</span>
          </span>
          <span className="es-premio">
            <EstrellaXp tamano={18} />
            {numero(mision.xp)} XP
          </span>
        </p>
      </div>
      {mision.estado === 'cumplida' && (
        <button type="button" className="ek-boton ek-boton-verde es-mision-boton" onClick={alReclamar} disabled={ocupada}>
          {ocupada ? 'Un momento…' : 'Recoger'}
        </button>
      )}
      {mision.estado === 'reclamada' && (
        <p className="es-mision-hecha">
          <Icono nombre="visto" tamano={20} />
          Recogido
        </p>
      )}
    </li>
  );
}

/** Acceso a las tareas, con cuántas le quedan por hacer. Si la cuenta falla, la tarjeta sigue llevando a la pantalla. */
function TarjetaTareas({ estudianteId }: { estudianteId: string }) {
  const [carga] = useCarga(() => listarTareas(estudianteId), `tareas:${estudianteId}`);
  const porHacer = carga.fase === 'listo' ? carga.datos.filter(estaPorHacer) : [];
  const porCorregir = porHacer.filter((t) => t.estado === 'devuelta').length;
  let detalle = 'Mira lo que te pidió tu docente';
  if (carga.fase === 'cargando') detalle = 'Buscando tus tareas…';
  else if (carga.fase === 'listo') {
    if (carga.datos.length === 0) detalle = 'Todavía no tienes tareas';
    else if (porHacer.length === 0) detalle = '¡Estás al día!';
    else {
      detalle = porHacer.length === 1 ? 'Tienes 1 por hacer' : `Tienes ${numero(porHacer.length)} por hacer`;
      if (porCorregir > 0) detalle += porCorregir === 1 ? ' · 1 para corregir' : ` · ${numero(porCorregir)} para corregir`;
    }
  }
  return (
    <a className={`es-acceso-tareas${porHacer.length > 0 ? ' es-acceso-tareas-pendientes' : ''}`} href={enlace(rutaTarea())}>
      <Cuaderno tamano={56} />
      <span className="es-acceso-tareas-texto">
        <strong className="ek-titulo">Tareas</strong>
        <span aria-live="polite">{detalle}</span>
      </span>
      {porHacer.length > 0 && (
        <span className="ek-titulo es-acceso-tareas-cuenta" aria-hidden="true">
          {numero(porHacer.length)}
        </span>
      )}
      <span className="es-acceso-tareas-flecha">
        <Icono nombre="flecha" tamano={20} />
      </span>
    </a>
  );
}

export function Inicio({ inicio, alActualizar }: { inicio: InicioEstudiante; alActualizar: (inicio: InicioEstudiante) => void }) {
  const { estudiante, nivel } = inicio;
  const titulo = useFocoInicial<HTMLHeadingElement>();
  const [juegos, recargarJuegos] = useCarga(() => listarJuegos(estudiante.id), `juegos:${estudiante.id}`);
  const [reclamando, setReclamando] = useState<Mision['clave'] | null>(null);
  const [recogida, setRecogida] = useState<Mision['clave'] | null>(null);
  const [aviso, setAviso] = useState<{ tipo: 'premio' | 'error'; texto: string } | null>(null);

  const reclamar = (mision: Mision) => {
    if (reclamando) return;
    setReclamando(mision.clave);
    setAviso(null);
    reclamarMision(estudiante.id, mision.clave).then(
      (nuevo) => {
        const subio = nuevo.nivel.numero > nivel.numero ? ` ¡Y subiste al nivel ${numero(nuevo.nivel.numero)}!` : '';
        setRecogida(mision.clave);
        setAviso({ tipo: 'premio', texto: `¡Premio recogido! Ganaste ${monedas(mision.monedas)} y ${numero(mision.xp)} XP.${subio}` });
        alActualizar(nuevo);
        setReclamando(null);
      },
      (error: unknown) => {
        setAviso({ tipo: 'error', texto: mensajeDeError(error) });
        setReclamando(null);
      },
    );
  };

  const conviene = juegos.fase === 'listo' ? juegoQueConviene(juegos.datos) : null;
  const porRecoger = inicio.misiones.filter((m) => m.estado === 'cumplida').length;

  return (
    <>
      <section className="es-heroe" aria-labelledby="es-heroe-nombre">
        <a className="es-heroe-avatar" href={enlace('/perfil')} aria-label="Cambiar mi avatar">
          <span className="es-pedestal" aria-hidden="true" />
          <Avatar avatar={inicio.avatar} tamano={164} />
        </a>
        <div className="ek-cristal es-heroe-ficha">
          <h1 id="es-heroe-nombre" className="ek-titulo es-heroe-nombre" tabIndex={-1} ref={titulo}>
            {estudiante.nombre}
          </h1>
          <p className="ek-titulo es-heroe-nivel">
            <EstrellaXp tamano={24} />
            Nivel {numero(nivel.numero)}
          </p>
          <BarraNivel nivel={nivel} />
          <p className={`es-racha${inicio.racha_dias > 0 ? '' : ' es-racha-apagada'}`}>
            <Llama tamano={22} apagada={inicio.racha_dias === 0} />
            {inicio.racha_dias === 0 ? 'Juega hoy y enciende tu racha' : inicio.racha_dias === 1 ? '1 día de racha' : `${numero(inicio.racha_dias)} días de racha`}
          </p>
        </div>
      </section>

      <section className="es-jugar-ahora" aria-labelledby="es-ahora-titulo">
        <h2 id="es-ahora-titulo" className="es-oculto">
          Tu próximo juego
        </h2>
        {juegos.fase === 'cargando' && <Cargando texto="Buscando tu próximo juego…" />}
        {juegos.fase === 'error' && <ErrorConReintento mensaje={juegos.mensaje} alReintentar={recargarJuegos} />}
        {juegos.fase === 'listo' && !conviene && (
          <div className="ek-cristal es-vacio">
            <p className="ek-titulo es-vacio-titulo">Tu docente aún no ha publicado juegos</p>
            <p>Vuelve más tarde: cuando publique uno, aparecerá aquí.</p>
            <button type="button" className="ek-boton ek-boton-claro" onClick={recargarJuegos}>
              <Icono nombre="repetir" tamano={20} />
              Mirar otra vez
            </button>
          </div>
        )}
        {conviene && (
          <div className="es-ahora" style={{ '--es-materia': COLOR_MATERIA[conviene.juego.materia]?.cara, '--es-materia-canto': COLOR_MATERIA[conviene.juego.materia]?.canto } as CSSProperties}>
            <span className="es-ahora-emblema">
              <EmblemaMateria materia={conviene.juego.materia} tamano={44} />
            </span>
            <div className="es-ahora-texto">
              <p className="es-ahora-motivo">
                <Icono nombre="estrella" tamano={16} relleno />
                {conviene.motivo}
              </p>
              <p className="ek-titulo es-ahora-titulo">{conviene.juego.titulo}</p>
              <p className="es-ahora-datos">
                {NOMBRE_MATERIA[conviene.juego.materia] ?? conviene.juego.materia} · {numero(conviene.juego.duracion_min)} min
              </p>
            </div>
            <a className="ek-boton ek-boton-oro es-boton-enorme" href={enlace(rutaJuego(conviene.juego.publicacion_id))}>
              <Icono nombre="jugar" tamano={24} relleno />
              {conviene.juego.mejor ? 'Seguir jugando' : 'Jugar'}
            </a>
          </div>
        )}
      </section>

      <TarjetaTareas estudianteId={estudiante.id} />

      <section className="es-seccion" aria-labelledby="es-misiones-titulo">
        <div className="es-seccion-cabeza">
          <h2 id="es-misiones-titulo" className="ek-titulo es-subtitulo">
            Misiones de hoy
          </h2>
          {porRecoger > 0 && <p className="es-insignia">{porRecoger === 1 ? '1 premio listo' : `${numero(porRecoger)} premios listos`}</p>}
        </div>
        <div aria-live="polite" className={aviso ? `es-aviso es-aviso-pegado es-aviso-${aviso.tipo}` : 'es-aviso-vacio'} role={aviso?.tipo === 'error' ? 'alert' : 'status'}>
          {aviso && (
            <>
              {aviso.tipo === 'premio' ? <Moneda tamano={24} /> : <Icono nombre="aviso" tamano={22} />}
              <span>{aviso.texto}</span>
            </>
          )}
        </div>
        {inicio.misiones.length === 0 ? (
          <p className="ek-cristal es-vacio">Hoy no hay misiones. ¡Vuelve mañana!</p>
        ) : (
          <ul className="es-misiones">
            {inicio.misiones.map((mision) => (
              <TarjetaMision key={mision.clave} mision={mision} ocupada={reclamando === mision.clave} recienRecogida={recogida === mision.clave} alReclamar={() => reclamar(mision)} />
            ))}
          </ul>
        )}
      </section>

      <section className="es-seccion" aria-labelledby="es-materias-titulo">
        <div className="es-seccion-cabeza">
          <h2 id="es-materias-titulo" className="ek-titulo es-subtitulo">
            Mis materias
          </h2>
          <a className="es-enlace" href={enlace('/mundo')}>
            Ver el mundo
            <Icono nombre="flecha" tamano={18} />
          </a>
        </div>
        {inicio.materias.length === 0 ? (
          <p className="ek-cristal es-vacio">Cuando tu docente publique juegos, aquí verás tus materias.</p>
        ) : (
          <ul className="es-materias">
            {inicio.materias.map((fila) => (
              <li key={fila.materia}>
                <a
                  className="es-materia"
                  href={enlace('/mundo')}
                  style={{ '--es-materia': COLOR_MATERIA[fila.materia]?.cara, '--es-materia-canto': COLOR_MATERIA[fila.materia]?.canto } as CSSProperties}
                >
                  <EmblemaMateria materia={fila.materia} tamano={46} />
                  <span className="ek-titulo es-materia-nombre">{NOMBRE_MATERIA[fila.materia] ?? fila.materia}</span>
                  <span className="ek-barra es-materia-barra" aria-hidden="true" style={{ '--ek-avance': Math.min(1, Math.max(0, fila.progreso_pct / 100)) } as CSSProperties}>
                    <span />
                  </span>
                  <span className="es-materia-datos">
                    {porcentaje(fila.progreso_pct)} · {numero(fila.jugados)} de {numero(fila.juegos)} {fila.juegos === 1 ? 'juego' : 'juegos'}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ek-cristal es-progreso" aria-labelledby="es-progreso-titulo">
        <div className="es-progreso-texto">
          <h2 id="es-progreso-titulo" className="ek-titulo es-subtitulo">
            Tu progreso
          </h2>
          {inicio.progreso_pct !== null && (
            <p className="ek-titulo es-progreso-cifra">
              <span className="es-progreso-flecha">
                <Icono nombre="rayo" tamano={30} relleno />
              </span>
              {porcentaje(inicio.progreso_pct)}
            </p>
          )}
          <p className="es-progreso-mensaje">{mensajeProgreso(inicio.progreso_pct)}</p>
          {inicio.progreso_pct !== null && (
            <span className="ek-barra" aria-hidden="true" style={{ '--ek-avance': Math.min(1, Math.max(0, inicio.progreso_pct / 100)) } as CSSProperties}>
              <span />
            </span>
          )}
        </div>
        <Chispa tamano={88} />
      </section>

      <section className="ek-cristal es-batallas" aria-labelledby="es-batallas-titulo">
        <span className="es-batallas-icono">
          <Icono nombre="espadas" tamano={30} />
        </span>
        <div>
          <h2 id="es-batallas-titulo" className="ek-titulo es-batallas-titulo">
            Batallas
          </h2>
          <p>Retos entre compañeros. Todavía no están listas.</p>
        </div>
        <p className="es-pronto">Próximamente</p>
      </section>

      <AccesoAyuda />
    </>
  );
}
