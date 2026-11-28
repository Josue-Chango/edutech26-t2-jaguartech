// Tareas: la lista de lo que pidió su docente y, al abrir una, las instrucciones y su entrega
// (texto y hasta 5 fotos). Si el docente la devolvió, se puede corregir; si ya la revisó, solo se lee.
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { NOMBRE_MATERIA } from '../../../compartido/api.ts';
import { LIMITES_ENTREGA } from '../../../compartido/api-escuela.ts';
import type { EstadoTareaEstudiante, TareaEstudiante } from '../../../compartido/api-escuela.ts';
import { entregarTarea, listarTareas, mensajeDeError, urlArchivoEntrega } from './api.ts';
import { Chispa, COLOR_MATERIA, Cuaderno, EmblemaMateria } from './ilustraciones.tsx';
import { Cargando, ErrorConReintento, Hoja, Icono, numero, useCarga, useFocoInicial } from './piezas.tsx';
import type { NombreIcono } from './piezas.tsx';
import { enlace, rutaTarea } from './rutas.ts';

// ------------------------------------------------------------------ estados y fechas

const ESTADO: Record<EstadoTareaEstudiante, { rotulo: string; icono: NombreIcono; orden: number }> = {
  devuelta: { rotulo: 'Para corregir', icono: 'lapiz', orden: 0 },
  atrasada: { rotulo: 'Atrasada', icono: 'reloj', orden: 1 },
  pendiente: { rotulo: 'Por hacer', icono: 'tarea', orden: 2 },
  entregada: { rotulo: 'Entregada', icono: 'visto', orden: 3 },
  revisada: { rotulo: 'Revisada', icono: 'estrella', orden: 4 },
};

function infoEstado(estado: EstadoTareaEstudiante) {
  return ESTADO[estado] ?? ESTADO.pendiente;
}

/** Le toca hacer algo: entregarla o corregirla. */
export function estaPorHacer(tarea: TareaEstudiante): boolean {
  return tarea.estado === 'pendiente' || tarea.estado === 'atrasada' || tarea.estado === 'devuelta';
}

const DIA_MS = 86_400_000;
const inicioDelDia = (fecha: Date) => new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()).getTime();
const formatoHora = new Intl.DateTimeFormat('es', { hour: 'numeric', minute: '2-digit' });
const formatoDiaSemana = new Intl.DateTimeFormat('es', { weekday: 'long' });
const formatoDia = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' });
const formatoNota = new Intl.NumberFormat('es', { maximumFractionDigits: 1 });

function leerFecha(iso: string | null): Date | null {
  if (!iso) return null;
  const fecha = new Date(iso);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

/** La fecha límite en palabras: "para mañana", "para el viernes", "venció hace 2 días". null si no tiene. */
export function plazoEnPalabras(entregaHasta: string | null, ahora = new Date()): { texto: string; vencido: boolean } | null {
  const fecha = leerFecha(entregaHasta);
  if (!fecha) return null;
  const dias = Math.round((inicioDelDia(fecha) - inicioDelDia(ahora)) / DIA_MS);
  if (fecha.getTime() >= ahora.getTime()) {
    if (dias <= 0) return { texto: `para hoy a las ${formatoHora.format(fecha)}`, vencido: false };
    if (dias === 1) return { texto: 'para mañana', vencido: false };
    if (dias === 2) return { texto: 'para pasado mañana', vencido: false };
    if (dias <= 6) return { texto: `para el ${formatoDiaSemana.format(fecha)}`, vencido: false };
    return { texto: `para el ${formatoDia.format(fecha)}`, vencido: false };
  }
  if (dias >= 0) return { texto: `venció hoy a las ${formatoHora.format(fecha)}`, vencido: true };
  if (dias === -1) return { texto: 'venció ayer', vencido: true };
  return { texto: `venció hace ${numero(-dias)} días`, vencido: true };
}

function diaEnPalabras(iso: string, ahora = new Date()): string {
  const fecha = leerFecha(iso);
  if (!fecha) return '';
  const dias = Math.round((inicioDelDia(fecha) - inicioDelDia(ahora)) / DIA_MS);
  if (dias === 0) return 'hoy';
  if (dias === -1) return 'ayer';
  return `el ${formatoDia.format(fecha)}`;
}

/** La línea de tiempo de una tarea según su estado. */
function lineaDeTiempo(tarea: TareaEstudiante): { texto: string; tono: 'normal' | 'atencion' | 'bien' } {
  const plazo = plazoEnPalabras(tarea.entrega_hasta);
  if ((tarea.estado === 'entregada' || tarea.estado === 'revisada') && tarea.mi_entrega) {
    const dia = diaEnPalabras(tarea.mi_entrega.entregada_en);
    return { texto: `La entregaste ${dia || 'ya'}${tarea.mi_entrega.a_tiempo ? ', a tiempo' : ''}`, tono: 'bien' };
  }
  if (!plazo) return { texto: 'Sin fecha límite', tono: 'normal' };
  const frase = plazo.texto.charAt(0).toLocaleUpperCase('es') + plazo.texto.slice(1);
  if (plazo.vencido) return { texto: `${frase}. ¡Aún puedes entregarla!`, tono: 'atencion' };
  return { texto: frase, tono: 'normal' };
}

function textoNota(nota: number): string {
  return `${formatoNota.format(nota)} / 10`;
}

function estiloMateria(tarea: TareaEstudiante): CSSProperties {
  const color = COLOR_MATERIA[tarea.materia] ?? COLOR_MATERIA.otra;
  return { '--es-materia': color.cara, '--es-materia-canto': color.canto } as CSSProperties;
}

function Chapa({ estado }: { estado: EstadoTareaEstudiante }) {
  const info = infoEstado(estado);
  return (
    <span className={`es-chapa es-chapa-${estado}`}>
      <Icono nombre={info.icono} tamano={16} relleno={estado === 'revisada'} />
      {info.rotulo}
    </span>
  );
}

// ------------------------------------------------------------------ lista

function TarjetaTarea({ tarea }: { tarea: TareaEstudiante }) {
  const tiempo = lineaDeTiempo(tarea);
  const nota = tarea.estado === 'revisada' ? (tarea.mi_entrega?.nota ?? null) : null;
  const comentario = tarea.estado === 'revisada' || tarea.estado === 'devuelta' ? tarea.mi_entrega?.comentario_docente : null;
  return (
    <li>
      <a className={`ek-cristal es-tarea es-tarea-${tarea.estado}`} href={enlace(rutaTarea(tarea.id))} style={estiloMateria(tarea)}>
        <span className="es-tarea-emblema">
          <EmblemaMateria materia={tarea.materia} tamano={34} />
        </span>
        <span className="es-tarea-cuerpo">
          <span className="ek-titulo es-tarea-titulo">{tarea.titulo}</span>
          <span className="es-tarea-datos">
            {NOMBRE_MATERIA[tarea.materia] ?? tarea.materia} · {tarea.docente}
          </span>
          <span className={`es-tarea-plazo es-tarea-plazo-${tiempo.tono}`}>
            <Icono nombre="reloj" tamano={16} />
            {tiempo.texto}
          </span>
          {comentario && (
            <span className="es-tarea-comentario">
              <Icono nombre="comentario" tamano={16} />
              <span>{comentario}</span>
            </span>
          )}
          <span className="es-tarea-pie">
            <Chapa estado={tarea.estado} />
            {nota !== null && (
              <span className="ek-titulo es-tarea-nota">
                <span className="es-oculto">Nota: </span>
                {textoNota(nota)}
              </span>
            )}
          </span>
        </span>
        <span className="es-tarea-flecha">
          <Icono nombre="flecha" tamano={20} />
        </span>
      </a>
    </li>
  );
}

function ListaTareas({ tareas, alRecargar }: { tareas: TareaEstudiante[]; alRecargar: () => void }) {
  const titulo = useFocoInicial<HTMLHeadingElement>();
  const ordenadas = [...tareas].sort((a, b) => {
    const porEstado = infoEstado(a.estado).orden - infoEstado(b.estado).orden;
    if (porEstado !== 0) return porEstado;
    const fa = leerFecha(a.entrega_hasta)?.getTime() ?? Number.POSITIVE_INFINITY;
    const fb = leerFecha(b.entrega_hasta)?.getTime() ?? Number.POSITIVE_INFINITY;
    // Por hacer: primero la que vence antes. Hechas: primero la más reciente.
    return estaPorHacer(a) ? fa - fb : fb - fa;
  });
  const porHacer = ordenadas.filter(estaPorHacer);
  const hechas = ordenadas.filter((t) => !estaPorHacer(t));

  return (
    <div className="es-tareas">
      <a className="es-enlace es-ayuda-volver" href={enlace('')}>
        <Icono nombre="atras" tamano={20} />
        Volver al inicio
      </a>

      <section className="ek-cristal es-tareas-intro">
        <Cuaderno tamano={72} />
        <div>
          <h1 className="ek-titulo es-tareas-titulo" tabIndex={-1} ref={titulo}>
            Mis tareas
          </h1>
          <p>{tareas.length === 0 ? 'Aquí aparecerá lo que te pida tu docente.' : porHacer.length === 0 ? '¡Estás al día! No tienes nada pendiente.' : porHacer.length === 1 ? 'Tienes 1 tarea por hacer.' : `Tienes ${numero(porHacer.length)} tareas por hacer.`}</p>
        </div>
      </section>

      {tareas.length === 0 && (
        <div className="ek-cristal es-vacio">
          <p className="ek-titulo es-vacio-titulo">Todavía no tienes tareas</p>
          <p>Cuando tu docente te envíe una, la verás aquí.</p>
          <button type="button" className="ek-boton ek-boton-claro" onClick={alRecargar}>
            <Icono nombre="repetir" tamano={20} />
            Mirar otra vez
          </button>
        </div>
      )}

      {porHacer.length > 0 && (
        <section className="es-seccion" aria-labelledby="es-tareas-hacer">
          <div className="es-seccion-cabeza">
            <h2 id="es-tareas-hacer" className="ek-titulo es-subtitulo">
              Por hacer
            </h2>
            <p className="es-insignia es-insignia-oro">{numero(porHacer.length)}</p>
          </div>
          <ul className="es-lista-tareas">
            {porHacer.map((tarea) => (
              <TarjetaTarea key={tarea.id} tarea={tarea} />
            ))}
          </ul>
        </section>
      )}

      {hechas.length > 0 && (
        <section className="es-seccion" aria-labelledby="es-tareas-hechas">
          <h2 id="es-tareas-hechas" className="ek-titulo es-subtitulo">
            Ya entregadas
          </h2>
          <ul className="es-lista-tareas">
            {hechas.map((tarea) => (
              <TarjetaTarea key={tarea.id} tarea={tarea} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ fotos

interface Foto {
  clave: string;
  archivo: File;
  /** URL local para la vista previa (se libera al quitar la foto). */
  vista: string;
}

const LADO_MAXIMO = 1800;
const PESO_SIN_TOCAR = 1_500_000;
let cuentaFotos = 0;

function comoFoto(archivo: File): Foto {
  cuentaFotos += 1;
  return { clave: `foto-${cuentaFotos}`, archivo, vista: URL.createObjectURL(archivo) };
}

/**
 * El servidor solo recibe JPG o PNG. Las fotos de cámara suelen pesar mucho: las grandes (o de otro formato)
 * se reducen a un JPG de 1800 px de lado como máximo. Si el navegador no puede leer la imagen, se rechaza.
 */
async function prepararFoto(archivo: File): Promise<File> {
  const admitido = archivo.type === 'image/jpeg' || archivo.type === 'image/png';
  if (admitido && archivo.size <= PESO_SIN_TOCAR) return archivo;
  try {
    const mapa = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
    const escala = Math.min(1, LADO_MAXIMO / Math.max(mapa.width, mapa.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.max(1, Math.round(mapa.width * escala));
    lienzo.height = Math.max(1, Math.round(mapa.height * escala));
    const pincel = lienzo.getContext('2d');
    if (!pincel) throw new Error('sin lienzo');
    pincel.fillStyle = '#ffffff';
    pincel.fillRect(0, 0, lienzo.width, lienzo.height);
    pincel.drawImage(mapa, 0, 0, lienzo.width, lienzo.height);
    mapa.close();
    const blob = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, 'image/jpeg', 0.86));
    if (!blob) throw new Error('sin imagen');
    const nombre = `${(archivo.name || 'foto').replace(/\.[^.]*$/, '') || 'foto'}.jpg`;
    return new File([blob], nombre, { type: 'image/jpeg' });
  } catch {
    if (admitido) return archivo;
    throw new Error('formato');
  }
}

// ------------------------------------------------------------------ entregar

function FormularioEntrega({ estudianteId, tarea, alEntregar, alCancelar }: { estudianteId: string; tarea: TareaEstudiante; alEntregar: (tarea: TareaEstudiante) => void; alCancelar?: () => void }) {
  const anterior = tarea.mi_entrega;
  const [texto, setTexto] = useState(anterior?.texto ?? '');
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [trayendo, setTrayendo] = useState((anterior?.archivos.length ?? 0) > 0);
  const [preparando, setPreparando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'error' | 'nota'; texto: string } | null>(null);
  const camara = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const todas = useRef<Foto[]>([]);
  todas.current = fotos;
  const max = LIMITES_ENTREGA.max_archivos;

  // Al corregir, las fotos de la entrega anterior se traen para que no haya que volver a tomarlas:
  // la nueva entrega reemplaza a la anterior entera.
  useEffect(() => {
    const archivos = anterior?.archivos ?? [];
    if (archivos.length === 0) return;
    let vigente = true;
    Promise.all(
      archivos.map(async (archivo, i) => {
        const respuesta = await fetch(urlArchivoEntrega(estudianteId, archivo), { credentials: 'same-origin' });
        if (!respuesta.ok) throw new Error('sin foto');
        const blob = await respuesta.blob();
        const tipo = blob.type === 'image/png' ? 'image/png' : 'image/jpeg';
        return new File([blob], `foto-${i + 1}.${tipo === 'image/png' ? 'png' : 'jpg'}`, { type: tipo });
      }),
    ).then(
      (traidas) => {
        if (!vigente) return;
        setFotos((actuales) => [...traidas.map(comoFoto), ...actuales].slice(0, max));
        setTrayendo(false);
      },
      () => {
        if (!vigente) return;
        setTrayendo(false);
        setAviso({ tipo: 'nota', texto: 'No pudimos traer las fotos de tu entrega anterior. Si las necesitas, súbelas otra vez.' });
      },
    );
    return () => {
      vigente = false;
    };
    // Solo al abrir el formulario.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Al cerrar el formulario se liberan las vistas previas.
  useEffect(
    () => () => {
      for (const foto of todas.current) URL.revokeObjectURL(foto.vista);
    },
    [],
  );

  const anadir = async (lista: FileList | null) => {
    const elegidas = lista ? [...lista] : [];
    if (elegidas.length === 0) return;
    const libres = max - todas.current.length;
    setAviso(null);
    if (libres <= 0) {
      setAviso({ tipo: 'nota', texto: `Ya tienes ${numero(max)} fotos, que es el máximo. Quita una para poner otra.` });
      return;
    }
    setPreparando(true);
    const listas: File[] = [];
    let rechazadas = 0;
    for (const archivo of elegidas.slice(0, libres)) {
      try {
        listas.push(await prepararFoto(archivo));
      } catch {
        rechazadas += 1;
      }
    }
    setFotos((actuales) => [...actuales, ...listas.map(comoFoto)].slice(0, max));
    setPreparando(false);
    if (rechazadas > 0) setAviso({ tipo: 'nota', texto: rechazadas === 1 ? 'Una de las fotos no se pudo leer. Prueba con una foto JPG o PNG.' : 'Algunas fotos no se pudieron leer. Prueba con fotos JPG o PNG.' });
    else if (elegidas.length > libres) setAviso({ tipo: 'nota', texto: `Solo caben ${numero(max)} fotos: se añadieron las primeras ${numero(libres)}.` });
  };

  const quitar = (foto: Foto) => {
    URL.revokeObjectURL(foto.vista);
    setFotos((actuales) => actuales.filter((f) => f.clave !== foto.clave));
    setAviso(null);
  };

  const hayAlgo = texto.trim().length > 0 || fotos.length > 0;
  const ocupado = enviando || preparando || trayendo;

  const enviar = () => {
    if (ocupado) return;
    if (!hayAlgo) {
      setAviso({ tipo: 'nota', texto: 'Escribe tu respuesta o añade al menos una foto para poder entregar.' });
      return;
    }
    setEnviando(true);
    setAviso(null);
    entregarTarea(estudianteId, tarea.id, texto.trim(), fotos.map((f) => f.archivo)).then(
      (nueva) => {
        setEnviando(false);
        alEntregar(nueva);
      },
      (error: unknown) => {
        setEnviando(false);
        setAviso({ tipo: 'error', texto: mensajeDeError(error) });
      },
    );
  };

  return (
    <form
      className="ek-cristal es-entrega-formulario"
      aria-labelledby="es-entrega-titulo"
      autoComplete="off"
      onSubmit={(evento) => {
        evento.preventDefault();
        enviar();
      }}
    >
      <h2 id="es-entrega-titulo" className="ek-titulo es-subtitulo">
        {anterior ? 'Corregir mi entrega' : 'Mi entrega'}
      </h2>

      <div className="es-campo">
        <label htmlFor="es-entrega-texto">
          Tu respuesta <span className="es-campo-opcional">(si quieres, escribe aquí)</span>
        </label>
        <textarea id="es-entrega-texto" rows={5} maxLength={LIMITES_ENTREGA.max_texto} value={texto} onChange={(evento) => setTexto(evento.target.value)} aria-describedby="es-entrega-cuenta" autoComplete="off" />
        <p id="es-entrega-cuenta" className="es-campo-cuenta">
          {numero(texto.length)} de {numero(LIMITES_ENTREGA.max_texto)} letras
        </p>
      </div>

      <fieldset className="es-fotos">
        <legend>
          Fotos de tu trabajo{' '}
          <span className="es-campo-opcional">
            ({numero(fotos.length)} de {numero(max)})
          </span>
        </legend>
        {trayendo && <Cargando texto="Trayendo tus fotos de antes…" />}
        {fotos.length > 0 && (
          <ul className="es-fotos-lista">
            {fotos.map((foto, i) => (
              <li key={foto.clave} className="es-foto">
                <img src={foto.vista} alt={`Foto ${i + 1} de tu trabajo`} />
                <button type="button" className="es-foto-quitar" onClick={() => quitar(foto)} aria-label={`Quitar la foto ${i + 1}`} disabled={enviando}>
                  <Icono nombre="cerrar" tamano={20} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="es-fotos-botones">
          <button type="button" className="ek-boton ek-boton-azul" onClick={() => camara.current?.click()} disabled={ocupado || fotos.length >= max}>
            <Icono nombre="camara" tamano={22} />
            Tomar foto
          </button>
          <button type="button" className="ek-boton ek-boton-claro" onClick={() => galeria.current?.click()} disabled={ocupado || fotos.length >= max}>
            <Icono nombre="imagen" tamano={22} />
            Elegir de la galería
          </button>
        </div>
        {/* Los campos de archivo de verdad: los abren los dos botones de arriba. */}
        <input
          ref={camara}
          className="es-oculto"
          type="file"
          accept="image/*"
          capture="environment"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(evento) => {
            const lista = evento.target.files;
            void anadir(lista).finally(() => {
              if (camara.current) camara.current.value = '';
            });
          }}
        />
        <input
          ref={galeria}
          className="es-oculto"
          type="file"
          accept="image/jpeg,image/png"
          multiple
          tabIndex={-1}
          aria-hidden="true"
          onChange={(evento) => {
            const lista = evento.target.files;
            void anadir(lista).finally(() => {
              if (galeria.current) galeria.current.value = '';
            });
          }}
        />
        {preparando && <Cargando texto="Preparando tus fotos…" />}
      </fieldset>

      <div aria-live="polite" role={aviso?.tipo === 'error' ? 'alert' : 'status'} className={aviso ? `es-aviso es-aviso-${aviso.tipo}` : 'es-aviso-vacio'}>
        {aviso && (
          <>
            <Icono nombre="aviso" tamano={22} />
            <span>{aviso.texto}</span>
          </>
        )}
      </div>

      <div className="es-entrega-botones">
        <button type="submit" className="ek-boton ek-boton-oro es-boton-enorme" disabled={ocupado}>
          <Icono nombre="enviar" tamano={24} />
          {enviando ? 'Entregando…' : anterior ? 'Volver a entregar' : 'Entregar tarea'}
        </button>
        {alCancelar && (
          <button type="button" className="ek-boton ek-boton-claro" onClick={alCancelar} disabled={enviando}>
            Dejarla como estaba
          </button>
        )}
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ una tarea

function EntregaHecha({ estudianteId, tarea }: { estudianteId: string; tarea: TareaEstudiante }) {
  const entrega = tarea.mi_entrega;
  const [ampliada, setAmpliada] = useState<number | null>(null);
  if (!entrega) return null;
  const dia = diaEnPalabras(entrega.entregada_en);
  return (
    <section className="ek-cristal es-entrega-hecha" aria-labelledby="es-entrega-hecha-titulo">
      <h2 id="es-entrega-hecha-titulo" className="ek-titulo es-subtitulo">
        Lo que entregaste
      </h2>
      {dia && (
        <p className="es-entrega-fecha">
          <Icono nombre="visto" tamano={18} />
          Entregada {dia}
          {entrega.a_tiempo ? ', a tiempo' : ''}
        </p>
      )}
      {entrega.texto && <p className="es-texto-largo es-entrega-texto">{entrega.texto}</p>}
      {entrega.archivos.length > 0 && (
        <ul className="es-fotos-lista">
          {entrega.archivos.map((archivo, i) => (
            <li key={archivo.id} className="es-foto">
              <button type="button" className="es-foto-ver" onClick={() => setAmpliada(i)} aria-haspopup="dialog" aria-label={`Ver en grande la foto ${i + 1}`}>
                <img src={urlArchivoEntrega(estudianteId, archivo)} alt={`Foto ${i + 1} de tu entrega`} loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!entrega.texto && entrega.archivos.length === 0 && <p className="es-entrega-fecha">Esta entrega no tiene texto ni fotos.</p>}
      {ampliada !== null && entrega.archivos[ampliada] && (
        <Hoja titulo={`Foto ${ampliada + 1} de ${entrega.archivos.length}`} alCerrar={() => setAmpliada(null)} clase="es-hoja-foto">
          <img className="es-foto-grande" src={urlArchivoEntrega(estudianteId, entrega.archivos[ampliada])} alt={`Foto ${ampliada + 1} de tu entrega`} />
        </Hoja>
      )}
    </section>
  );
}

function DetalleTarea({ estudianteId, tarea, alEntregar }: { estudianteId: string; tarea: TareaEstudiante; alEntregar: (tarea: TareaEstudiante) => void }) {
  const titulo = useFocoInicial<HTMLHeadingElement>();
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [fiesta, setFiesta] = useState(false);
  const tiempo = lineaDeTiempo(tarea);
  const entrega = tarea.mi_entrega;
  const mostrarFormulario = tarea.estado !== 'revisada' && (!entrega || corrigiendo);

  return (
    <div className="es-tareas" style={estiloMateria(tarea)}>
      <a className="es-enlace es-ayuda-volver" href={enlace(rutaTarea())}>
        <Icono nombre="atras" tamano={20} />
        Volver a mis tareas
      </a>

      <section className="ek-cristal es-tarea-cabeza">
        <span className="es-tarea-emblema es-tarea-emblema-grande">
          <EmblemaMateria materia={tarea.materia} tamano={44} />
        </span>
        <div className="es-tarea-cabeza-texto">
          <h1 className="ek-titulo es-tarea-cabeza-titulo" tabIndex={-1} ref={titulo}>
            {tarea.titulo}
          </h1>
          <p className="es-hoja-rotulos">
            <span className="es-rotulo">{NOMBRE_MATERIA[tarea.materia] ?? tarea.materia}</span>
            <span className="es-rotulo es-rotulo-neutro">
              <Icono nombre="persona" tamano={16} />
              {tarea.docente}
            </span>
          </p>
          <p className={`es-tarea-plazo es-tarea-plazo-${tiempo.tono}`}>
            <Icono nombre="reloj" tamano={18} />
            {tiempo.texto}
          </p>
          <p>
            <span className="es-oculto">Estado: </span>
            <Chapa estado={tarea.estado} />
          </p>
        </div>
      </section>

      {tarea.estado === 'devuelta' && (
        <p className="es-aviso es-aviso-nota" role="status">
          <Icono nombre="lapiz" tamano={22} />
          <span>Tu docente te pide mejorarla un poco. Lee su comentario, corrígela y vuelve a entregar. ¡Tú puedes!</span>
        </p>
      )}

      {entrega && (entrega.comentario_docente || entrega.nota !== null) && (
        <section className="es-revision" aria-labelledby="es-revision-titulo">
          <h2 id="es-revision-titulo" className="ek-titulo es-subtitulo">
            Lo que dijo tu docente
          </h2>
          {entrega.nota !== null && (
            <p className="ek-titulo es-revision-nota">
              <Icono nombre="estrella" tamano={28} relleno />
              <span className="es-oculto">Tu nota: </span>
              {textoNota(entrega.nota)}
            </p>
          )}
          {entrega.comentario_docente && <p className="es-texto-largo">{entrega.comentario_docente}</p>}
        </section>
      )}

      <section className="ek-cristal es-instrucciones" aria-labelledby="es-instrucciones-titulo">
        <h2 id="es-instrucciones-titulo" className="ek-titulo es-subtitulo">
          Qué hay que hacer
        </h2>
        <p className="es-texto-largo">{tarea.instrucciones}</p>
      </section>

      {entrega && !mostrarFormulario && (
        <>
          <EntregaHecha estudianteId={estudianteId} tarea={tarea} />
          {tarea.estado === 'revisada' ? (
            <p className="es-nota">Tu docente ya la revisó, así que no se puede cambiar.</p>
          ) : (
            <button type="button" className={`ek-boton ${tarea.estado === 'devuelta' ? 'ek-boton-oro es-boton-enorme' : 'ek-boton-claro'}`} onClick={() => setCorrigiendo(true)}>
              <Icono nombre="lapiz" tamano={22} />
              {tarea.estado === 'devuelta' ? 'Corregir y volver a entregar' : 'Cambiar mi entrega'}
            </button>
          )}
        </>
      )}

      {mostrarFormulario && (
        <FormularioEntrega
          estudianteId={estudianteId}
          tarea={tarea}
          alCancelar={entrega ? () => setCorrigiendo(false) : undefined}
          alEntregar={(nueva) => {
            setCorrigiendo(false);
            setFiesta(true);
            alEntregar(nueva);
          }}
        />
      )}

      {fiesta && (
        <Hoja titulo="¡Tarea entregada!" alCerrar={() => setFiesta(false)} clase="es-hoja-fiesta">
          <div className="es-fiesta" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <span key={i} className="es-fiesta-estrella" style={{ '--es-i': i } as CSSProperties} />
            ))}
            <Chispa tamano={120} />
          </div>
          <p className="es-hoja-texto es-fiesta-texto">
            ¡Buen trabajo! <strong>{tarea.docente}</strong> ya puede ver tu entrega.
          </p>
          <div className="es-hoja-acciones">
            <a className="ek-boton ek-boton-oro es-boton-enorme" href={enlace(rutaTarea())}>
              Ver mis tareas
            </a>
            <button type="button" className="ek-boton ek-boton-claro" onClick={() => setFiesta(false)}>
              Ver lo que entregué
            </button>
          </div>
        </Hoja>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ pantalla

export function Tareas({ estudianteId, tareaId }: { estudianteId: string; tareaId: string | null }) {
  const [carga, recargar] = useCarga(() => listarTareas(estudianteId), `tareas:${estudianteId}`);
  /** Lo último que se sabe: la lista del servidor con las entregas que se van haciendo. */
  const [tareas, setTareas] = useState<TareaEstudiante[] | null>(null);

  useEffect(() => {
    if (carga.fase === 'listo') setTareas(carga.datos);
  }, [carga]);

  if (!tareas) {
    return (
      <div className="es-tareas">
        <a className="es-enlace es-ayuda-volver" href={enlace('')}>
          <Icono nombre="atras" tamano={20} />
          Volver al inicio
        </a>
        <h1 className="es-oculto">Mis tareas</h1>
        {carga.fase === 'error' ? <ErrorConReintento mensaje={carga.mensaje} alReintentar={recargar} /> : <Cargando texto="Buscando tus tareas…" />}
      </div>
    );
  }

  if (tareaId === null) return <ListaTareas key="lista" tareas={tareas} alRecargar={recargar} />;

  const tarea = tareas.find((t) => t.id === tareaId);
  if (!tarea) {
    return (
      <div className="es-tareas">
        <div className="ek-cristal es-vacio">
          <h1 className="ek-titulo es-vacio-titulo">No encontramos esa tarea</h1>
          <p>Puede que tu docente la haya quitado.</p>
          <a className="ek-boton ek-boton-claro" href={enlace(rutaTarea())}>
            <Icono nombre="atras" tamano={20} />
            Ver mis tareas
          </a>
        </div>
      </div>
    );
  }

  return (
    <DetalleTarea
      key={tarea.id}
      estudianteId={estudianteId}
      tarea={tarea}
      alEntregar={(nueva) => setTareas((actuales) => (actuales ? actuales.map((t) => (t.id === nueva.id ? nueva : t)) : actuales))}
    />
  );
}
