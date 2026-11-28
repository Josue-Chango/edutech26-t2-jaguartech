// Mundo: la misma lista de juegos del aula, presentada como un mapa. Cada materia es una isla flotante
// y cada juego publicado, una parada de su camino. Las islas bajan en zigzag (una a la izquierda, la siguiente
// a la derecha) unidas por un sendero de piedras; con muchas materias, una fila de atajos lleva a cada isla.
import { Fragment, useId, useState } from 'react';
import type { CSSProperties } from 'react';
import { NOMBRE_MATERIA } from '../../../compartido/api.ts';
import type { Materia } from '../../../compartido/api.ts';
import type { InicioEstudiante } from '../../../compartido/api-estudiante.ts';
import type { JuegoEnAula } from '../../../compartido/api-juegos.ts';
import { listarJuegos } from './api.ts';
import { COLOR_MATERIA, EmblemaMateria } from './ilustraciones.tsx';
import { Cargando, ErrorConReintento, Hoja, Icono, numero, porcentaje, sinMovimiento, textoRepaso, useCarga, useFocoInicial } from './piezas.tsx';
import { enlace, rutaJuego } from './rutas.ts';

type EstadoParada = 'recomendado' | 'jugado' | 'disponible';

function estadoDe(juego: JuegoEnAula): EstadoParada {
  if (juego.recomendado) return 'recomendado';
  return juego.mejor?.completo ? 'jugado' : 'disponible';
}

const NOMBRE_ESTADO: Record<EstadoParada, string> = { recomendado: 'Te conviene', jugado: 'Terminado', disponible: 'Listo para jugar' };

// Medidas del dibujo de una isla (unidades del SVG). El camino sube: la primera parada queda abajo
// y la última, junto al castillo de la materia.
const ANCHO = 340;
const ULTIMA = 262;
const PASO = 118;
const xParada = (i: number) => (i % 2 === 0 ? 108 : 232);
const yParada = (i: number, total: number) => ULTIMA + (total - 1 - i) * PASO;
const altoPasto = (total: number) => yParada(0, total) + 108;
const altoIsla = (total: number) => altoPasto(total) + 86;

function Arbol({ x, y, escala = 1 }: { x: number; y: number; escala?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${escala})`}>
      <ellipse cx="0" cy="20" rx="16" ry="4" fill="rgba(10,40,30,0.3)" />
      <rect x="-3.5" y="2" width="7" height="18" rx="3" fill="#8a5a33" />
      <circle cx="-9" cy="-2" r="12" fill="#1fa860" />
      <circle cx="9" cy="-2" r="12" fill="#1fa860" />
      <circle cx="0" cy="-13" r="14" fill="#3bd47f" />
      <path d="M-8 -18 a10 10 0 0 1 10 -6" fill="none" stroke="#b6f5cf" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

/** El castillo de la materia, al final del camino. Base en (170, 172). */
function Castillo({ color }: { color: string }) {
  const torre = (x: number) => (
    <g transform={`translate(${x} 0)`}>
      <rect x="-13" y="112" width="26" height="60" fill="#f4f0ff" />
      <rect x="4" y="112" width="9" height="60" fill="rgba(60,40,140,0.16)" />
      <path d="M-17 114 L0 82 L17 114 Z" fill={color} stroke="rgba(10,12,60,0.3)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M-9 108 L0 90" stroke="rgba(255,255,255,0.6)" strokeWidth="3" strokeLinecap="round" />
      <rect x="-4" y="126" width="8" height="12" rx="4" fill="var(--ek-oro)" />
    </g>
  );
  return (
    <g>
      <ellipse cx="170" cy="172" rx="62" ry="9" fill="rgba(10,40,30,0.28)" />
      <rect x="140" y="128" width="60" height="44" fill="#e9e3ff" />
      <path d="M140 128 v-10 h10 v6 h8 v-6 h10 v6 h4 v-6 h10 v6 h8 v-6 h10 v10 Z" fill="#f4f0ff" />
      <path d="M160 172 v-18 a10 10 0 0 1 20 0 v18 Z" fill="#4a1fb0" />
      <path d="M170 146 v26" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
      {torre(132)}
      {torre(208)}
      <rect x="168.5" y="84" width="3" height="36" fill="#8a5a33" />
      <path d="M171 86 H192 L186 93 L192 100 H171 Z" fill="var(--ek-oro)" stroke="var(--ek-oro-oscuro)" strokeWidth="1.5" strokeLinejoin="round" />
    </g>
  );
}

function DibujoIsla({ paradas, color }: { paradas: number; color: string }) {
  const uid = `is${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const pasto = altoPasto(paradas);
  const alto = altoIsla(paradas);
  // El camino: desde el borde de abajo, por cada parada, hasta la puerta del castillo.
  const puntos: [number, number][] = [[170, pasto - 16]];
  for (let i = 0; i < paradas; i++) puntos.push([xParada(i), yParada(i, paradas)]);
  puntos.push([170, 172]);
  let camino = `M${puntos[0][0]} ${puntos[0][1]}`;
  for (let i = 1; i < puntos.length; i++) {
    const [x0, y0] = puntos[i - 1];
    const [x1, y1] = puntos[i];
    const medio = (y0 + y1) / 2;
    camino += ` C${x0} ${medio} ${x1} ${medio} ${x1} ${y1}`;
  }
  const laguna = paradas % 2 === 1 ? 250 : 92;
  return (
    <svg className="es-isla-dibujo" viewBox={`0 0 ${ANCHO} ${alto}`} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${uid}-pasto`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8ef5ae" />
          <stop offset="1" stopColor="#2fc474" />
        </linearGradient>
        <linearGradient id={`${uid}-roca`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a63d8" />
          <stop offset="1" stopColor="#3a1f8a" />
        </linearGradient>
      </defs>
      {/* roca flotante */}
      <path d={`M26 ${pasto - 40} H314 L286 ${pasto + 30} L236 ${pasto + 44} L204 ${pasto + 80} L160 ${pasto + 54} L122 ${pasto + 70} L84 ${pasto + 36} L46 ${pasto + 26} Z`} fill={`url(#${uid}-roca)`} />
      <path d={`M84 ${pasto + 36} L112 ${pasto} L122 ${pasto + 70} Z M204 ${pasto + 80} L196 ${pasto + 4} L236 ${pasto + 44} Z`} fill="rgba(255,255,255,0.14)" />
      <path d={`M160 ${pasto + 54} L150 ${pasto} L196 ${pasto + 4} Z`} fill="rgba(10,12,60,0.22)" />
      {/* cascada */}
      <path d={`M272 ${pasto - 6} q8 30 0 64`} fill="none" stroke="var(--ek-cian)" strokeWidth="13" strokeLinecap="round" opacity="0.9" />
      <path d={`M269 ${pasto - 2} q6 26 0 52`} fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      {/* canto de tierra y pasto */}
      <rect x="12" y="86" width={ANCHO - 24} height={pasto - 74} rx="64" fill="#a8672f" />
      <rect x="12" y="86" width={ANCHO - 24} height={pasto - 74} rx="64" fill="rgba(10,12,60,0.18)" />
      <rect x="12" y="68" width={ANCHO - 24} height={pasto - 74} rx="64" fill={`url(#${uid}-pasto)`} />
      <path d={`M64 84 Q${ANCHO / 2} 66 ${ANCHO - 64} 84`} fill="none" stroke="#d9ffe6" strokeWidth="5" strokeLinecap="round" opacity="0.7" />
      {/* laguna */}
      <ellipse cx={laguna} cy={pasto - 56} rx="34" ry="15" fill="#1fa8d8" />
      <ellipse cx={laguna} cy={pasto - 58} rx="30" ry="12" fill="var(--ek-cian)" />
      <path d={`M${laguna - 18} ${pasto - 61} q10 -5 22 -2`} fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
      {/* camino */}
      <path d={camino} fill="none" stroke="#c9963f" strokeWidth="26" strokeLinecap="round" />
      <path d={camino} fill="none" stroke="#ffe9b0" strokeWidth="20" strokeLinecap="round" />
      <path d={camino} fill="none" stroke="#e0b566" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 13" />
      <Castillo color={color} />
      {/* adornos: árboles al lado contrario de cada parada y flores */}
      <Arbol x={58} y={150} escala={0.9} />
      <Arbol x={284} y={156} escala={1.05} />
      {Array.from({ length: paradas }, (_, i) => {
        const y = yParada(i, paradas);
        const derecha = i % 2 === 0;
        return (
          <g key={i}>
            <Arbol x={derecha ? 284 : 54} y={y - 8} escala={derecha ? 1.15 : 1} />
            <Arbol x={derecha ? 246 : 92} y={y + 20} escala={0.7} />
            <circle cx={derecha ? 36 : 304} cy={y + 34} r="4.5" fill="var(--ek-rosa)" />
            <circle cx={derecha ? 36 : 304} cy={y + 34} r="1.8" fill="#ffffff" />
            <circle cx={derecha ? 196 : 144} cy={y + 62} r="4.5" fill="#ffffff" />
            <circle cx={derecha ? 196 : 144} cy={y + 62} r="1.8" fill="var(--ek-oro)" />
          </g>
        );
      })}
    </svg>
  );
}

function Parada({ juego, indice, total, alAbrir }: { juego: JuegoEnAula; indice: number; total: number; alAbrir: () => void }) {
  const estado = estadoDe(juego);
  return (
    <li className="es-parada-sitio" style={{ left: `${(xParada(indice) / ANCHO) * 100}%`, top: `${(yParada(indice, total) / altoIsla(total)) * 100}%` }}>
      <button type="button" className={`es-parada es-parada-${estado}`} onClick={alAbrir} aria-haspopup="dialog">
        <span className="es-parada-ficha">
          <Icono nombre={estado === 'jugado' ? 'visto' : estado === 'recomendado' ? 'estrella' : 'jugar'} tamano={30} relleno={estado !== 'jugado'} />
        </span>
        <span className="es-parada-rotulo">
          <span className="es-parada-titulo">{juego.titulo}</span>
          <span className="es-oculto">. {NOMBRE_ESTADO[estado]}</span>
        </span>
      </button>
    </li>
  );
}

type Lado = 'izq' | 'der';
const ladoDe = (indice: number): Lado => (indice % 2 === 0 ? 'izq' : 'der');
const idIsla = (materia: Materia) => `es-isla-${materia}`;
// Centro de una isla dentro del ancho del mundo (unidades del dibujo del puente): las islas ocupan el 80 %.
const CENTRO: Record<Lado, number> = { izq: 136, der: 204 };

/** El sendero de piedras flotantes que baja de una isla a la siguiente. */
function Puente({ hacia }: { hacia: Lado }) {
  const x0 = CENTRO[hacia === 'izq' ? 'der' : 'izq'];
  const x1 = CENTRO[hacia];
  const camino = `M${x0} 6 C${x0} 52 ${x1} 44 ${x1} 90`;
  return (
    <div className={`es-puente es-puente-${hacia}`} aria-hidden="true">
      <svg viewBox="0 0 340 96" focusable="false">
        <path d={camino} fill="none" stroke="#c9963f" strokeWidth="15" strokeLinecap="round" strokeDasharray="1 23" transform="translate(0 4)" />
        <path d={camino} fill="none" stroke="#ffe9b0" strokeWidth="15" strokeLinecap="round" strokeDasharray="1 23" />
      </svg>
      <Nube clase="es-nube-puente" />
    </div>
  );
}

function Isla({ materia, juegos, lado, alAbrir }: { materia: Materia; juegos: JuegoEnAula[]; lado: Lado; alAbrir: (juego: JuegoEnAula) => void }) {
  const tituloId = `${idIsla(materia)}-titulo`;
  const color = COLOR_MATERIA[materia] ?? COLOR_MATERIA.otra;
  const terminados = juegos.filter((j) => j.mejor?.completo).length;
  return (
    <section id={idIsla(materia)} className={`es-isla es-isla-${lado}`} aria-labelledby={tituloId} style={{ '--es-materia': color.cara, '--es-materia-canto': color.canto } as CSSProperties}>
      <DibujoIsla paradas={juegos.length} color={color.cara} />
      <div className="es-isla-rotulo">
        <EmblemaMateria materia={materia} tamano={30} />
        <div>
          <h2 id={tituloId} className="ek-titulo es-isla-nombre" tabIndex={-1}>
            {NOMBRE_MATERIA[materia] ?? materia}
          </h2>
          <p className="es-isla-cuenta">
            {numero(terminados)} de {numero(juegos.length)} {juegos.length === 1 ? 'terminado' : 'terminados'}
          </p>
        </div>
      </div>
      <ol className="es-paradas">
        {juegos.map((juego, i) => (
          <Parada key={juego.publicacion_id} juego={juego} indice={i} total={juegos.length} alAbrir={() => alAbrir(juego)} />
        ))}
      </ol>
    </section>
  );
}

function Nube({ clase }: { clase: string }) {
  return (
    <svg className={`es-nube ${clase}`} width="120" height="56" viewBox="0 0 120 56" aria-hidden="true" focusable="false">
      <path d="M22 50 a16 16 0 0 1 2 -32 a22 22 0 0 1 42 -6 a18 18 0 0 1 30 12 a13 13 0 0 1 2 26 Z" fill="#ffffff" opacity="0.92" />
      <path d="M22 50 H98 a13 13 0 0 0 10 -8 Q80 48 22 44 Z" fill="var(--ek-azul-claro)" opacity="0.35" />
    </svg>
  );
}

function HojaJuego({ juego, nombres, alCerrar }: { juego: JuegoEnAula; nombres: ReadonlyMap<string, string>; alCerrar: () => void }) {
  const estado = estadoDe(juego);
  const refuerzo = juego.refuerzo && juego.refuerzo.desafios > 0 ? juego.refuerzo : null;
  const color = COLOR_MATERIA[juego.materia] ?? COLOR_MATERIA.otra;
  return (
    <Hoja titulo={juego.titulo} alCerrar={alCerrar}>
      <p className="es-hoja-rotulos">
        <span className="es-rotulo" style={{ '--es-materia': color.cara } as CSSProperties}>
          <EmblemaMateria materia={juego.materia} tamano={20} />
          {NOMBRE_MATERIA[juego.materia] ?? juego.materia}
        </span>
        <span className="es-rotulo es-rotulo-neutro">{juego.nombre_plantilla}</span>
        <span className="es-rotulo es-rotulo-neutro">
          <Icono nombre="reloj" tamano={16} />
          {numero(juego.duracion_min)} min
        </span>
      </p>
      {juego.descripcion && <p className="es-hoja-texto">{juego.descripcion}</p>}
      {estado === 'recomendado' && (
        <p className="es-hoja-nota es-hoja-nota-oro">
          <Icono nombre="estrella" tamano={20} relleno />
          Te conviene jugarlo ahora: te ayuda con lo que más te cuesta.
        </p>
      )}
      {juego.mejor && (
        <p className="es-hoja-nota">
          <Icono nombre={juego.mejor.completo ? 'visto' : 'brujula'} tamano={20} />
          <span>
            Tu mejor resultado: <strong>{porcentaje(juego.mejor.precision_pct)}</strong>
            {juego.mejor.completo ? '. ¡Lo terminaste!' : '. Aún puedes terminarlo.'}
          </span>
        </p>
      )}
      <div className="es-hoja-acciones">
        <a className="ek-boton ek-boton-oro es-boton-enorme" href={enlace(rutaJuego(juego.publicacion_id))}>
          <Icono nombre="jugar" tamano={24} relleno />
          {juego.mejor ? 'Jugar otra vez' : 'Jugar'}
        </a>
        {refuerzo && (
          <>
            <a className="ek-boton ek-boton-azul" href={enlace(rutaJuego(juego.publicacion_id, true))}>
              <Icono nombre="brujula" tamano={22} />
              Repasar lo que me cuesta
            </a>
            <p className="es-hoja-texto es-hoja-menor">Un repaso hecho para ti: {textoRepaso(refuerzo, nombres)}.</p>
          </>
        )}
      </div>
    </Hoja>
  );
}

export function Mundo({ inicio }: { inicio: InicioEstudiante }) {
  const [carga, recargar] = useCarga(() => listarJuegos(inicio.estudiante.id), `juegos:${inicio.estudiante.id}`);
  const [abierto, setAbierto] = useState<JuegoEnAula | null>(null);
  const titulo = useFocoInicial<HTMLHeadingElement>();

  // Una isla por materia, en el orden en que llegan los juegos.
  const islas = new Map<Materia, JuegoEnAula[]>();
  if (carga.fase === 'listo') {
    for (const juego of carga.datos) {
      const lista = islas.get(juego.materia);
      if (lista) lista.push(juego);
      else islas.set(juego.materia, [juego]);
    }
  }
  const nombres = new Map(inicio.conceptos.map((c) => [c.concepto_id, c.nombre] as const));
  const lista = [...islas];

  const irAIsla = (materia: Materia) => {
    document.getElementById(idIsla(materia))?.scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth', block: 'start' });
    document.getElementById(`${idIsla(materia)}-titulo`)?.focus({ preventScroll: true });
  };

  return (
    <div className="es-mundo">
      <h1 className="es-oculto" tabIndex={-1} ref={titulo}>
        Mundo
      </h1>
      <p className="es-entrada es-mundo-entrada">Cada isla es una materia. Baja por el sendero y toca una parada para jugar.</p>

      {carga.fase === 'cargando' && <Cargando texto="Dibujando tu mundo…" />}
      {carga.fase === 'error' && <ErrorConReintento mensaje={carga.mensaje} alReintentar={recargar} />}
      {carga.fase === 'listo' && islas.size === 0 && (
        <div className="ek-cristal es-vacio">
          <p className="ek-titulo es-vacio-titulo">Tu mundo aún está vacío</p>
          <p>Cuando tu docente publique un juego, aquí aparecerá su isla.</p>
          <button type="button" className="ek-boton ek-boton-claro" onClick={recargar}>
            <Icono nombre="repetir" tamano={20} />
            Mirar otra vez
          </button>
        </div>
      )}
      {islas.size > 0 && (
        <>
          <ul className="es-leyenda" aria-label="Qué significa cada parada">
            <li>
              <span className="es-leyenda-punto es-parada-recomendado" />
              Te conviene
            </li>
            <li>
              <span className="es-leyenda-punto es-parada-disponible" />
              Para jugar
            </li>
            <li>
              <span className="es-leyenda-punto es-parada-jugado" />
              Terminado
            </li>
          </ul>
          {lista.length >= 3 && (
            <nav className="es-atajos" aria-label="Ir a una isla">
              <ul>
                {lista.map(([materia]) => {
                  const color = COLOR_MATERIA[materia] ?? COLOR_MATERIA.otra;
                  return (
                    <li key={materia}>
                      <button type="button" className="es-atajo" onClick={() => irAIsla(materia)} style={{ '--es-materia': color.cara, '--es-materia-canto': color.canto } as CSSProperties}>
                        <EmblemaMateria materia={materia} tamano={24} />
                        {NOMBRE_MATERIA[materia] ?? materia}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
          <div className="es-islas">
            <Nube clase="es-nube-a" />
            {lista.map(([materia, juegos], i) => (
              <Fragment key={materia}>
                {i > 0 && <Puente hacia={ladoDe(i)} />}
                <Isla materia={materia} juegos={juegos} lado={ladoDe(i)} alAbrir={setAbierto} />
              </Fragment>
            ))}
          </div>
          <p className="es-nota">Aparecerán más islas cuando tu docente publique juegos de otras materias.</p>
        </>
      )}

      {abierto && <HojaJuego juego={abierto} nombres={nombres} alCerrar={() => setAbierto(null)} />}
    </div>
  );
}
