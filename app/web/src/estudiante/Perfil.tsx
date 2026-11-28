// Perfil: el avatar en grande, su editor por pestañas y lo que el estudiante va aprendiendo.
import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { COLORES_PELO, MAX_ACCESORIOS, NOMBRE_RAREZA, PEINADOS, PIELES } from '../../../compartido/api-estudiante.ts';
import type { ArticuloEnTienda, Avatar as DatosAvatar, InicioEstudiante, TipoArticulo } from '../../../compartido/api-estudiante.ts';
import { guardarAvatar, mensajeDeError, obtenerLogros, obtenerTienda } from './api.ts';
import { Avatar, COLOR_PELO, COLOR_PIEL, DibujoArticulo, NOMBRE_COLOR_PELO, NOMBRE_PEINADO, NOMBRE_PIEL } from './avatar/Avatar.tsx';
import { EstrellaXp, Insignia } from './ilustraciones.tsx';
import { AccesoAyuda, Cargando, ErrorConReintento, Icono, ListaConceptos, numero, useCarga, useFocoInicial } from './piezas.tsx';
import { enlace } from './rutas.ts';

type Pestana = 'aspecto' | TipoArticulo;

const PESTANAS: { clave: Pestana; nombre: string }[] = [
  { clave: 'aspecto', nombre: 'Aspecto' },
  { clave: 'ropa', nombre: 'Ropa' },
  { clave: 'accesorio', nombre: 'Accesorios' },
  { clave: 'mascota', nombre: 'Mascotas' },
];

function iguales(a: DatosAvatar, b: DatosAvatar): boolean {
  return (
    a.piel === b.piel &&
    a.peinado === b.peinado &&
    a.color_pelo === b.color_pelo &&
    a.ropa === b.ropa &&
    a.mascota === b.mascota &&
    a.accesorios.length === b.accesorios.length &&
    a.accesorios.every((x) => b.accesorios.includes(x))
  );
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="es-grupo">
      <legend className="ek-titulo">{titulo}</legend>
      {children}
    </fieldset>
  );
}

/** Las insignias: en color las conseguidas; las demás, atenuadas y con cómo lograrlas. */
function Logros({ estudianteId }: { estudianteId: string }) {
  const [carga, recargar] = useCarga(() => obtenerLogros(estudianteId), `logros:${estudianteId}`);
  const conseguidos = carga.fase === 'listo' ? carga.datos.filter((l) => l.conseguido).length : 0;
  return (
    <section className="es-seccion" aria-labelledby="es-logros-titulo">
      <div className="es-seccion-cabeza">
        <h2 id="es-logros-titulo" className="ek-titulo es-subtitulo">
          Mis logros
        </h2>
        {carga.fase === 'listo' && carga.datos.length > 0 && (
          <p className="es-logros-cuenta">
            {numero(conseguidos)} de {numero(carga.datos.length)}
          </p>
        )}
      </div>
      {carga.fase === 'cargando' && <Cargando texto="Buscando tus logros…" />}
      {carga.fase === 'error' && <ErrorConReintento mensaje={carga.mensaje} alReintentar={recargar} />}
      {carga.fase === 'listo' && carga.datos.length === 0 && <p className="ek-cristal es-vacio">Todavía no hay logros para conseguir.</p>}
      {carga.fase === 'listo' && carga.datos.length > 0 && (
        <ul className="es-logros" tabIndex={0} aria-label="Lista de logros. Desliza para ver todos.">
          {[...carga.datos].sort((a, b) => Number(b.conseguido) - Number(a.conseguido)).map((logro) => (
            <li key={logro.clave} className={`es-logro${logro.conseguido ? ' es-logro-conseguido' : ''}`}>
              <Insignia clave={logro.clave} conseguida={logro.conseguido} tamano={76} />
              <p className="ek-titulo es-logro-titulo">{logro.titulo}</p>
              <p className="es-logro-estado">{logro.conseguido ? '¡Conseguido!' : 'Por conseguir'}</p>
              <p className="es-logro-descripcion">{logro.descripcion}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Casilla de un artículo: si es suyo se puede poner; si no, lleva candado y va a la tienda. */
function CasillaArticulo({ articulo, elegido, alElegir }: { articulo: ArticuloEnTienda; elegido: boolean; alElegir: () => void }) {
  const dibujo = <DibujoArticulo id={articulo.id} tamano={72} />;
  if (!articulo.tiene) {
    return (
      <a className={`es-casilla es-casilla-cerrada es-rareza-${articulo.rareza}`} href={enlace(`/tienda?tipo=${articulo.tipo}`)} aria-label={`${articulo.nombre}: todavía no lo tienes. Ver en la tienda`}>
        {dibujo}
        <span className="es-casilla-candado">
          <Icono nombre="candado" tamano={18} />
        </span>
        <span className="es-casilla-nombre">{articulo.nombre}</span>
      </a>
    );
  }
  return (
    <button type="button" className={`es-casilla es-rareza-${articulo.rareza}${elegido ? ' es-casilla-elegida' : ''}`} aria-pressed={elegido} onClick={alElegir} title={NOMBRE_RAREZA[articulo.rareza]}>
      {dibujo}
      {elegido && (
        <span className="es-casilla-visto">
          <Icono nombre="visto" tamano={16} />
        </span>
      )}
      <span className="es-casilla-nombre">{articulo.nombre}</span>
    </button>
  );
}

export function Perfil({ inicio, alActualizar, alCambiarJugador }: { inicio: InicioEstudiante; alActualizar: (cambio: Partial<InicioEstudiante>) => void; alCambiarJugador: () => void }) {
  const id = inicio.estudiante.id;
  const [tienda, recargarTienda] = useCarga(() => obtenerTienda(id), `tienda:${id}`);
  const [borrador, setBorrador] = useState<DatosAvatar>(inicio.avatar);
  const [pestana, setPestana] = useState<Pestana>('aspecto');
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'bien' | 'error' | 'nota'; texto: string } | null>(null);
  const titulo = useFocoInicial<HTMLHeadingElement>();

  const hayCambios = !iguales(borrador, inicio.avatar);
  const cambiar = (cambio: Partial<DatosAvatar>) => {
    setAviso(null);
    setBorrador((actual) => ({ ...actual, ...cambio }));
  };

  const alternarAccesorio = (articuloId: string) => {
    if (borrador.accesorios.includes(articuloId)) {
      cambiar({ accesorios: borrador.accesorios.filter((x) => x !== articuloId) });
    } else if (borrador.accesorios.length >= MAX_ACCESORIOS) {
      setAviso({ tipo: 'nota', texto: `Puedes llevar hasta ${numero(MAX_ACCESORIOS)} accesorios. Quita uno para poner otro.` });
    } else {
      cambiar({ accesorios: [...borrador.accesorios, articuloId] });
    }
  };

  const guardar = () => {
    setGuardando(true);
    setAviso(null);
    guardarAvatar(id, borrador).then(
      (guardado) => {
        alActualizar({ avatar: guardado });
        setBorrador(guardado);
        setGuardando(false);
        setAviso({ tipo: 'bien', texto: '¡Guardado! Así se ve tu avatar ahora.' });
      },
      (error: unknown) => {
        setGuardando(false);
        setAviso({ tipo: 'error', texto: mensajeDeError(error) });
      },
    );
  };

  const articulos = tienda.fase === 'listo' ? tienda.datos.articulos : [];
  const deTipo = (tipo: TipoArticulo) => articulos.filter((a) => a.tipo === tipo);

  return (
    <div className="es-perfil">
      <h1 className="es-oculto" tabIndex={-1} ref={titulo}>
        Mi avatar
      </h1>

      <div className="es-escenario">
        <span className="es-escenario-luz" aria-hidden="true" />
        <span className="es-pedestal es-pedestal-grande" aria-hidden="true" />
        <Avatar avatar={borrador} tamano={230} titulo={`El avatar de ${inicio.estudiante.nombre}`} />
        <p className="ek-contador es-escenario-nivel">
          <EstrellaXp tamano={24} />
          {inicio.estudiante.nombre} · Nivel {numero(inicio.nivel.numero)}
        </p>
      </div>

      <div className="es-fichas es-fichas-4" role="group" aria-label="Qué quieres cambiar">
        {PESTANAS.map((p) => (
          <button key={p.clave} type="button" className={`es-ficha${p.clave === pestana ? ' es-ficha-activa' : ''}`} aria-pressed={p.clave === pestana} onClick={() => setPestana(p.clave)}>
            {p.nombre}
          </button>
        ))}
      </div>

      <div className="ek-cristal es-editor">
        {pestana === 'aspecto' && (
          <>
            <Grupo titulo="Piel">
              <div className="es-muestras">
                {PIELES.map((piel) => (
                  <button key={piel} type="button" className={`es-muestra${borrador.piel === piel ? ' es-muestra-elegida' : ''}`} aria-pressed={borrador.piel === piel} aria-label={`Piel ${NOMBRE_PIEL[piel].toLocaleLowerCase('es')}`} title={NOMBRE_PIEL[piel]} onClick={() => cambiar({ piel })}>
                    <span style={{ '--es-muestra': COLOR_PIEL[piel][0] } as CSSProperties} />
                  </button>
                ))}
              </div>
            </Grupo>
            <Grupo titulo="Peinado">
              <div className="es-casillas es-casillas-3">
                {PEINADOS.map((peinado) => (
                  <button key={peinado} type="button" className={`es-casilla${borrador.peinado === peinado ? ' es-casilla-elegida' : ''}`} aria-pressed={borrador.peinado === peinado} onClick={() => cambiar({ peinado })}>
                    <Avatar avatar={{ ...borrador, peinado, accesorios: [], mascota: null }} tamano={68} encuadre="busto" />
                    <span className="es-casilla-nombre">{NOMBRE_PEINADO[peinado]}</span>
                  </button>
                ))}
              </div>
            </Grupo>
            <Grupo titulo="Color de pelo">
              <div className="es-muestras">
                {COLORES_PELO.map((color) => (
                  <button key={color} type="button" className={`es-muestra${borrador.color_pelo === color ? ' es-muestra-elegida' : ''}`} aria-pressed={borrador.color_pelo === color} aria-label={`Pelo ${NOMBRE_COLOR_PELO[color].toLocaleLowerCase('es')}`} title={NOMBRE_COLOR_PELO[color]} onClick={() => cambiar({ color_pelo: color })}>
                    <span style={{ '--es-muestra': COLOR_PELO[color][0] } as CSSProperties} />
                  </button>
                ))}
              </div>
            </Grupo>
          </>
        )}

        {pestana !== 'aspecto' && tienda.fase === 'cargando' && <Cargando texto="Buscando tus cosas…" />}
        {pestana !== 'aspecto' && tienda.fase === 'error' && <ErrorConReintento mensaje={tienda.mensaje} alReintentar={recargarTienda} />}

        {pestana === 'ropa' && tienda.fase === 'listo' && (
          <Grupo titulo="Ropa">
            <div className="es-casillas es-casillas-3">
              {deTipo('ropa').map((a) => (
                <CasillaArticulo key={a.id} articulo={a} elegido={borrador.ropa === a.id} alElegir={() => cambiar({ ropa: a.id })} />
              ))}
            </div>
          </Grupo>
        )}
        {pestana === 'accesorio' && tienda.fase === 'listo' && (
          <Grupo titulo={`Accesorios (${numero(borrador.accesorios.length)} de ${numero(MAX_ACCESORIOS)})`}>
            <div className="es-casillas es-casillas-3">
              {deTipo('accesorio').map((a) => (
                <CasillaArticulo key={a.id} articulo={a} elegido={borrador.accesorios.includes(a.id)} alElegir={() => alternarAccesorio(a.id)} />
              ))}
            </div>
          </Grupo>
        )}
        {pestana === 'mascota' && tienda.fase === 'listo' && (
          <Grupo titulo="Mascota">
            <div className="es-casillas es-casillas-3">
              <button type="button" className={`es-casilla${borrador.mascota === null ? ' es-casilla-elegida' : ''}`} aria-pressed={borrador.mascota === null} onClick={() => cambiar({ mascota: null })}>
                <span className="es-casilla-nada">
                  <Icono nombre="cerrar" tamano={30} />
                </span>
                <span className="es-casilla-nombre">Sin mascota</span>
              </button>
              {deTipo('mascota').map((a) => (
                <CasillaArticulo key={a.id} articulo={a} elegido={borrador.mascota === a.id} alElegir={() => cambiar({ mascota: a.id })} />
              ))}
            </div>
          </Grupo>
        )}
        {pestana !== 'aspecto' && tienda.fase === 'listo' && (
          <p className="es-editor-nota">
            <Icono nombre="candado" tamano={18} />
            Lo que tiene candado se consigue en la <a href={enlace(`/tienda?tipo=${pestana}`)}>tienda</a>.
          </p>
        )}
      </div>

      <div className="es-guardar">
        <div aria-live="polite" role={aviso?.tipo === 'error' ? 'alert' : 'status'} className={aviso ? `es-aviso es-aviso-${aviso.tipo === 'error' ? 'error' : aviso.tipo === 'bien' ? 'premio' : 'nota'}` : 'es-aviso-vacio'}>
          {aviso && (
            <>
              <Icono nombre={aviso.tipo === 'bien' ? 'visto' : 'aviso'} tamano={22} />
              <span>{aviso.texto}</span>
            </>
          )}
        </div>
        <div className="es-guardar-botones">
          <button type="button" className="ek-boton ek-boton-oro es-boton-enorme" onClick={guardar} disabled={!hayCambios || guardando}>
            {guardando ? 'Guardando…' : hayCambios ? 'Guardar cambios' : 'Sin cambios por guardar'}
          </button>
          {hayCambios && !guardando && (
            <button type="button" className="ek-boton ek-boton-claro" onClick={() => { setBorrador(inicio.avatar); setAviso(null); }}>
              Deshacer
            </button>
          )}
        </div>
      </div>

      <Logros estudianteId={id} />

      <section className="es-seccion" aria-labelledby="es-aprende-titulo">
        <h2 id="es-aprende-titulo" className="ek-titulo es-subtitulo">
          Lo que vas aprendiendo
        </h2>
        {inicio.conceptos.length === 0 ? (
          <p className="ek-cristal es-vacio">Cuando juegues, aquí verás todo lo que vas aprendiendo.</p>
        ) : (
          <ListaConceptos conceptos={inicio.conceptos} />
        )}
      </section>

      <AccesoAyuda />

      <div className="es-perfil-pie">
        <button type="button" className="ek-boton ek-boton-claro" onClick={alCambiarJugador}>
          <Icono nombre="salir" tamano={20} />
          Salir de mi cuenta
        </button>
        <a className="es-enlace" href="#/">
          Ir a la vista del docente
        </a>
      </div>
    </div>
  );
}
