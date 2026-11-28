// Tienda: artículos por tipo, con su rareza y su precio en monedas. Sin prisas ni ofertas: se compra con calma.
import { useEffect, useState } from 'react';
import { MAX_ACCESORIOS, NOMBRE_RAREZA } from '../../../compartido/api-estudiante.ts';
import type { ArticuloEnTienda, Avatar as DatosAvatar, InicioEstudiante, Tienda as DatosTienda, TipoArticulo } from '../../../compartido/api-estudiante.ts';
import { comprarArticulo, guardarAvatar, mensajeDeError, obtenerTienda } from './api.ts';
import { Avatar, DibujoArticulo } from './avatar/Avatar.tsx';
import { Cofre, Moneda } from './ilustraciones.tsx';
import { Cargando, ErrorConReintento, Hoja, Icono, monedas, numero, useCarga, useFocoInicial } from './piezas.tsx';
import { enlace } from './rutas.ts';

export const TIPOS: { clave: TipoArticulo; nombre: string }[] = [
  { clave: 'ropa', nombre: 'Ropa' },
  { clave: 'accesorio', nombre: 'Accesorios' },
  { clave: 'mascota', nombre: 'Mascotas' },
];

function tipoDeRuta(ruta: string): TipoArticulo {
  const tipo = new URLSearchParams(ruta.split('?')[1] ?? '').get('tipo');
  return tipo === 'accesorio' || tipo === 'mascota' ? tipo : 'ropa';
}

/** El avatar con ese artículo puesto. null si ya lleva el máximo de accesorios. */
export function conArticuloPuesto(avatar: DatosAvatar, articulo: { id: string; tipo: TipoArticulo }): DatosAvatar | null {
  if (articulo.tipo === 'ropa') return { ...avatar, ropa: articulo.id };
  if (articulo.tipo === 'mascota') return { ...avatar, mascota: articulo.id };
  if (avatar.accesorios.includes(articulo.id)) return avatar;
  if (avatar.accesorios.length >= MAX_ACCESORIOS) return null;
  return { ...avatar, accesorios: [...avatar.accesorios, articulo.id] };
}

function estaPuesto(avatar: DatosAvatar, id: string): boolean {
  return avatar.ropa === id || avatar.mascota === id || avatar.accesorios.includes(id);
}

type Ventana =
  | { paso: 'confirmar'; articulo: ArticuloEnTienda; error: string | null; ocupada: boolean }
  | { paso: 'falta'; articulo: ArticuloEnTienda }
  | { paso: 'comprado'; articulo: ArticuloEnTienda; error: string | null; ocupada: boolean; puesto: boolean };

function Precio({ valor }: { valor: number }) {
  return (
    <span className="es-precio" aria-label={valor === 0 ? 'Gratis' : monedas(valor)}>
      <Moneda tamano={22} />
      <span aria-hidden="true">{valor === 0 ? 'Gratis' : numero(valor)}</span>
    </span>
  );
}

export function Tienda({ inicio, ruta, alActualizar }: { inicio: InicioEstudiante; ruta: string; alActualizar: (cambio: Partial<InicioEstudiante>) => void }) {
  const id = inicio.estudiante.id;
  const [carga, recargar] = useCarga(() => obtenerTienda(id), `tienda:${id}`);
  const [tienda, setTienda] = useState<DatosTienda | null>(null);
  const [tipo, setTipo] = useState<TipoArticulo>(() => tipoDeRuta(ruta));
  const [ventana, setVentana] = useState<Ventana | null>(null);
  const [aviso, setAviso] = useState<{ tipo: 'bien' | 'error'; texto: string } | null>(null);
  const [poniendo, setPoniendo] = useState<string | null>(null);
  const titulo = useFocoInicial<HTMLHeadingElement>();

  useEffect(() => {
    if (carga.fase === 'listo') setTienda(carga.datos);
  }, [carga]);
  // Las monedas de la cabecera siguen a lo que dice la tienda.
  useEffect(() => {
    if (tienda && tienda.monedas !== inicio.monedas) alActualizar({ monedas: tienda.monedas });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tienda?.monedas]);

  const saldo = tienda?.monedas ?? inicio.monedas;
  const avatar = inicio.avatar;

  const comprar = (articulo: ArticuloEnTienda) => {
    setVentana({ paso: 'confirmar', articulo, error: null, ocupada: true });
    comprarArticulo(id, articulo.id).then(
      (nueva) => {
        setTienda(nueva);
        setVentana({ paso: 'comprado', articulo, error: null, ocupada: false, puesto: false });
      },
      (error: unknown) => setVentana({ paso: 'confirmar', articulo, error: mensajeDeError(error), ocupada: false }),
    );
  };

  /** Guarda el avatar con el artículo puesto. Devuelve un mensaje de error, o null si salió bien. */
  const ponerse = async (articulo: ArticuloEnTienda): Promise<string | null> => {
    const nuevo = conArticuloPuesto(avatar, articulo);
    if (!nuevo) return `Ya llevas ${numero(MAX_ACCESORIOS)} accesorios. Quita uno en tu perfil y vuelve a intentarlo.`;
    try {
      const guardado = await guardarAvatar(id, nuevo);
      alActualizar({ avatar: guardado });
      return null;
    } catch (error) {
      return mensajeDeError(error);
    }
  };

  const ponerseDesdeLista = (articulo: ArticuloEnTienda) => {
    setPoniendo(articulo.id);
    setAviso(null);
    void ponerse(articulo).then((error) => {
      setPoniendo(null);
      setAviso(error ? { tipo: 'error', texto: error } : { tipo: 'bien', texto: `¡Listo! Ya llevas: ${articulo.nombre}.` });
    });
  };

  const ponerseDesdeVentana = (articulo: ArticuloEnTienda) => {
    setVentana({ paso: 'comprado', articulo, error: null, ocupada: true, puesto: false });
    void ponerse(articulo).then((error) => setVentana({ paso: 'comprado', articulo, error, ocupada: false, puesto: !error }));
  };

  const lista = (tienda?.articulos ?? []).filter((a) => a.tipo === tipo);

  return (
    <div className="es-tienda">
      <h1 className="es-oculto" tabIndex={-1} ref={titulo}>
        Tienda
      </h1>

      <div className="es-fichas" role="group" aria-label="Tipo de artículo">
        {TIPOS.map((t) => (
          <button key={t.clave} type="button" className={`es-ficha${t.clave === tipo ? ' es-ficha-activa' : ''}`} aria-pressed={t.clave === tipo} onClick={() => setTipo(t.clave)}>
            {t.nombre}
          </button>
        ))}
      </div>

      <div aria-live="polite" role={aviso?.tipo === 'error' ? 'alert' : 'status'} className={aviso ? `es-aviso es-aviso-${aviso.tipo === 'error' ? 'error' : 'premio'}` : 'es-aviso-vacio'}>
        {aviso && (
          <>
            <Icono nombre={aviso.tipo === 'error' ? 'aviso' : 'visto'} tamano={22} />
            <span>{aviso.texto}</span>
          </>
        )}
      </div>

      {!tienda && carga.fase === 'cargando' && <Cargando texto="Abriendo la tienda…" />}
      {!tienda && carga.fase === 'error' && <ErrorConReintento mensaje={carga.mensaje} alReintentar={recargar} />}

      {tienda && (
        <ul className="es-articulos">
          {lista.map((articulo) => {
            const puesto = estaPuesto(avatar, articulo.id);
            const falta = articulo.precio !== null ? Math.max(0, articulo.precio - saldo) : 0;
            return (
              <li key={articulo.id} className={`es-articulo es-rareza-${articulo.rareza}`}>
                <div className="es-articulo-marco">
                  <DibujoArticulo id={articulo.id} tamano={104} />
                  {articulo.tiene && (
                    <span className={`es-sello${puesto ? ' es-sello-puesto' : ''}`}>
                      <Icono nombre="visto" tamano={16} />
                      {puesto ? 'Puesto' : 'Lo tienes'}
                    </span>
                  )}
                </div>
                <h2 className="ek-titulo es-articulo-nombre">{articulo.nombre}</h2>
                <p className="es-rareza">
                  <span className="es-rareza-gema" aria-hidden="true" />
                  {NOMBRE_RAREZA[articulo.rareza]}
                </p>
                {articulo.tiene ? (
                  puesto ? (
                    <p className="es-articulo-estado">Lo llevas puesto</p>
                  ) : (
                    <button type="button" className="ek-boton ek-boton-azul es-articulo-boton" onClick={() => ponerseDesdeLista(articulo)} disabled={poniendo !== null} aria-label={`Ponerme: ${articulo.nombre}`}>
                      {poniendo === articulo.id ? 'Un momento…' : 'Ponérmelo'}
                    </button>
                  )
                ) : articulo.precio === null ? (
                  <p className="es-articulo-estado es-articulo-ganar">
                    <Icono nombre="regalo" tamano={18} />
                    Se gana jugando
                  </p>
                ) : (
                  <>
                    <Precio valor={articulo.precio} />
                    {falta > 0 ? (
                      <>
                        <p className="es-falta">Te faltan {numero(falta)}</p>
                        <button type="button" className="ek-boton ek-boton-claro es-articulo-boton" onClick={() => setVentana({ paso: 'falta', articulo })} aria-label={`Ver: ${articulo.nombre}. Te faltan ${monedas(falta)}`}>
                          Ver
                        </button>
                      </>
                    ) : (
                      <button type="button" className="ek-boton ek-boton-oro es-articulo-boton" onClick={() => setVentana({ paso: 'confirmar', articulo, error: null, ocupada: false })} aria-label={`Comprar: ${articulo.nombre}, ${monedas(articulo.precio)}`}>
                        Comprar
                      </button>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <a className="es-ganar" href={enlace('/mundo')}>
        <Cofre tamano={52} abierto />
        <span>
          <strong className="ek-titulo">¿Quieres más monedas?</strong>
          <br />
          Se ganan jugando y cumpliendo misiones.
        </span>
        <Icono nombre="flecha" />
      </a>

      {ventana?.paso === 'confirmar' && (
        <Hoja titulo={`¿Comprar: ${ventana.articulo.nombre}?`} alCerrar={() => setVentana(null)} clase={`es-rareza-${ventana.articulo.rareza}`}>
          <div className="es-hoja-vitrina">
            <DibujoArticulo id={ventana.articulo.id} tamano={132} />
          </div>
          {ventana.articulo.precio !== null && (
            <p className="es-hoja-texto">
              Cuesta <strong>{monedas(ventana.articulo.precio)}</strong>. Tienes {numero(saldo)} y te quedarán <strong>{numero(Math.max(0, saldo - ventana.articulo.precio))}</strong>.
            </p>
          )}
          {ventana.error && (
            <p className="es-aviso es-aviso-error" role="alert">
              <Icono nombre="aviso" tamano={22} />
              <span>{ventana.error}</span>
            </p>
          )}
          <div className="es-hoja-acciones">
            <button type="button" className="ek-boton ek-boton-oro es-boton-enorme" onClick={() => comprar(ventana.articulo)} disabled={ventana.ocupada}>
              {ventana.ocupada ? 'Comprando…' : ventana.error ? 'Intentar de nuevo' : 'Sí, comprar'}
            </button>
            <button type="button" className="ek-boton ek-boton-claro" onClick={() => setVentana(null)}>
              Ahora no
            </button>
          </div>
        </Hoja>
      )}

      {ventana?.paso === 'falta' && (
        <Hoja titulo={ventana.articulo.nombre} alCerrar={() => setVentana(null)} clase={`es-rareza-${ventana.articulo.rareza}`}>
          <div className="es-hoja-vitrina">
            <DibujoArticulo id={ventana.articulo.id} tamano={132} />
          </div>
          <p className="es-hoja-texto">
            Cuesta <strong>{monedas(ventana.articulo.precio ?? 0)}</strong> y tienes {numero(saldo)}. Te faltan <strong>{monedas(Math.max(0, (ventana.articulo.precio ?? 0) - saldo))}</strong>.
          </p>
          <p className="es-hoja-texto es-hoja-menor">Las monedas se ganan jugando y cumpliendo misiones. ¡No hay prisa!</p>
          <div className="es-hoja-acciones">
            <a className="ek-boton ek-boton-oro es-boton-enorme" href={enlace('/mundo')}>
              <Icono nombre="jugar" tamano={22} relleno />
              Ir a jugar
            </a>
            <button type="button" className="ek-boton ek-boton-claro" onClick={() => setVentana(null)}>
              Seguir mirando
            </button>
          </div>
        </Hoja>
      )}

      {ventana?.paso === 'comprado' && (
        <Hoja titulo={ventana.puesto ? '¡Te queda genial!' : '¡Ya es tuyo!'} alCerrar={() => setVentana(null)} clase={`es-rareza-${ventana.articulo.rareza}`}>
          <div className="es-hoja-vitrina es-hoja-vitrina-fiesta">
            {ventana.puesto ? <Avatar avatar={avatar} tamano={150} /> : <DibujoArticulo id={ventana.articulo.id} tamano={132} />}
          </div>
          <p className="es-hoja-texto" role="status">
            {ventana.puesto ? `Ya llevas: ${ventana.articulo.nombre}.` : `Compraste: ${ventana.articulo.nombre}. ¿Quieres ponértelo ya?`}
          </p>
          {ventana.error && (
            <p className="es-aviso es-aviso-error" role="alert">
              <Icono nombre="aviso" tamano={22} />
              <span>{ventana.error}</span>
            </p>
          )}
          <div className="es-hoja-acciones">
            {ventana.puesto ? (
              <>
                <button type="button" className="ek-boton ek-boton-oro es-boton-enorme" onClick={() => setVentana(null)}>
                  ¡Genial!
                </button>
                <a className="ek-boton ek-boton-claro" href={enlace('/perfil')}>
                  Ver mi avatar
                </a>
              </>
            ) : (
              <>
                <button type="button" className="ek-boton ek-boton-oro es-boton-enorme" onClick={() => ponerseDesdeVentana(ventana.articulo)} disabled={ventana.ocupada}>
                  {ventana.ocupada ? 'Un momento…' : 'Ponérmelo'}
                </button>
                <button type="button" className="ek-boton ek-boton-claro" onClick={() => setVentana(null)}>
                  Ahora no
                </button>
              </>
            )}
          </div>
        </Hoja>
      )}
    </div>
  );
}
