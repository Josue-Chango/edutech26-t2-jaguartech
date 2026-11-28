// Pedir ayuda: un aviso a la persona del colegio que acompaña a los estudiantes (psicólogo o psicóloga).
// No es un chat ni responde nadie al instante: quien lo recibe busca al estudiante en el colegio.
// Pantalla tranquila: sin oro, sin celebraciones. Lo que el estudiante escribe no se guarda en el navegador
// y deja de mostrarse en cuanto se envía.
import { useState } from 'react';
import { MOTIVOS_AYUDA, TEXTO_MOTIVO } from '../../../compartido/api-bienestar.ts';
import type { AyudaEstudiante, EstadoSolicitud, MotivoAyuda } from '../../../compartido/api-bienestar.ts';
import type { InicioEstudiante } from '../../../compartido/api-estudiante.ts';
import { mensajeDeError, obtenerAyuda, pedirAyuda } from './api.ts';
import { ManoAmiga } from './ilustraciones.tsx';
import { Cargando, ErrorConReintento, Icono, useCarga, useFocoInicial } from './piezas.tsx';
import { enlace } from './rutas.ts';

const MAX_MENSAJE = 1000;

const TEXTO_ESTADO: Record<EstadoSolicitud, { rotulo: string; detalle: string }> = {
  nueva: { rotulo: 'Recibido', detalle: 'Tu aviso llegó bien. Pronto lo van a leer.' },
  vista: { rotulo: 'Ya lo leyeron', detalle: 'Ya saben que quieres hablar. Te buscarán en el colegio.' },
  en_seguimiento: { rotulo: 'Te están acompañando', detalle: 'Ya están contigo en esto.' },
  cerrada: { rotulo: 'Cerrado', detalle: 'Este aviso ya terminó. Puedes enviar otro cuando quieras.' },
};

const fecha = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' });

function diaDe(iso: string): string {
  const dia = new Date(iso);
  return Number.isNaN(dia.getTime()) ? '' : fecha.format(dia);
}

function Emergencia({ ayuda }: { ayuda: AyudaEstudiante | null }) {
  return (
    <aside className="es-urgente" aria-label="Si es urgente">
      <p>
        <strong>Si estás en peligro o es urgente,</strong> díselo ya a un adulto de confianza.
      </p>
      {ayuda && ayuda.emergencias.length > 0 && (
        <ul>
          {ayuda.emergencias.map((contacto) => (
            <li key={`${contacto.nombre}:${contacto.telefono}`}>
              <a className="es-urgente-telefono" href={`tel:${contacto.telefono.replace(/[^\d+*#]/g, '')}`}>
                <Icono nombre="telefono" tamano={22} />
                <span>
                  {contacto.nombre}: <strong>{contacto.telefono}</strong>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

export function Ayuda({ inicio }: { inicio: InicioEstudiante }) {
  const id = inicio.estudiante.id;
  const [carga, recargar] = useCarga(() => obtenerAyuda(id), `ayuda:${id}`);
  /** Lo último que dijo el servidor después de enviar; manda sobre la carga inicial. */
  const [trasEnviar, setTrasEnviar] = useState<AyudaEstudiante | null>(null);
  const [motivo, setMotivo] = useState<MotivoAyuda | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [pronto, setPronto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titulo = useFocoInicial<HTMLHeadingElement>();

  const ayuda = trasEnviar ?? (carga.fase === 'listo' ? carga.datos : null);
  const persona = ayuda?.psicologo?.nombre ?? null;
  const abiertas = ayuda ? ayuda.solicitudes.filter((s) => s.estado !== 'cerrada') : [];
  const cerradas = ayuda ? ayuda.solicitudes.filter((s) => s.estado === 'cerrada') : [];

  const enviar = () => {
    if (!motivo) {
      setError('Elige arriba de qué quieres hablar. Con eso basta.');
      return;
    }
    setEnviando(true);
    setError(null);
    const texto = mensaje.trim();
    pedirAyuda(id, { motivo, pronto, ...(texto ? { mensaje: texto } : {}) }).then(
      (nueva) => {
        // Lo que escribió ya se envió: no se guarda ni se vuelve a mostrar.
        setMensaje('');
        setMotivo(null);
        setPronto(false);
        setEnviando(false);
        setTrasEnviar(nueva);
        window.scrollTo(0, 0);
      },
      (fallo: unknown) => {
        setEnviando(false);
        setError(mensajeDeError(fallo));
      },
    );
  };

  return (
    <div className="es-ayuda">
      <a className="es-enlace es-ayuda-volver" href={enlace('')}>
        <Icono nombre="atras" tamano={18} />
        Volver al inicio
      </a>

      <section className="ek-cristal es-ayuda-intro">
        <ManoAmiga tamano={84} />
        <div>
          <h1 className="ek-titulo es-ayuda-titulo" tabIndex={-1} ref={titulo}>
            ¿Necesitas hablar con alguien?
          </h1>
          <p>A veces ayuda contarlo. Aquí puedes avisar, con calma y a tu ritmo.</p>
        </div>
      </section>

      <Emergencia ayuda={ayuda} />

      {!ayuda && carga.fase === 'cargando' && <Cargando texto="Un momento…" />}
      {!ayuda && carga.fase === 'error' && <ErrorConReintento mensaje={carga.mensaje} alReintentar={recargar} />}

      {ayuda && (
        <>
          {trasEnviar && (
            <p className="es-ayuda-enviado" role="status">
              <Icono nombre="visto" tamano={24} />
              <span>
                <strong>Tu aviso ya llegó.</strong> {persona ? `${persona} te buscará en el colegio para hablar contigo.` : 'Te buscarán en el colegio para hablar contigo.'} Hiciste bien en avisar.
              </span>
            </p>
          )}

          <section className="ek-cristal es-ayuda-como" aria-labelledby="es-ayuda-como-titulo">
            <h2 id="es-ayuda-como-titulo" className="ek-titulo es-subtitulo">
              Cómo funciona
            </h2>
            {persona ? (
              <ul>
                <li>
                  <Icono nombre="persona" tamano={22} />
                  <span>
                    Tu aviso le llega a <strong>{persona}</strong>, del colegio.
                  </span>
                </li>
                <li>
                  <Icono nombre="candado" tamano={22} />
                  <span>Solo esa persona lo lee. Tu docente no lo ve.</span>
                </li>
                <li>
                  <Icono nombre="reloj" tamano={22} />
                  <span>No es un chat: nadie contesta aquí. Te buscarán en el colegio para hablar contigo.</span>
                </li>
              </ul>
            ) : (
              <p>Tu colegio todavía no tiene aquí a una persona para leer los avisos. Mientras tanto, habla con tu docente o con otro adulto de confianza: te van a escuchar.</p>
            )}
          </section>

          {abiertas.length > 0 && (
            <section className="es-seccion" aria-labelledby="es-ayuda-estado-titulo">
              <h2 id="es-ayuda-estado-titulo" className="ek-titulo es-subtitulo">
                Tu aviso
              </h2>
              <ul className="es-avisos">
                {abiertas.map((solicitud) => (
                  <li key={solicitud.id} className={`ek-cristal es-aviso-estado es-aviso-estado-${solicitud.estado}`}>
                    <p className="ek-titulo es-aviso-estado-rotulo">{TEXTO_ESTADO[solicitud.estado]?.rotulo ?? 'Recibido'}</p>
                    <p>{TEXTO_ESTADO[solicitud.estado]?.detalle}</p>
                    <p className="es-aviso-estado-dato">
                      {TEXTO_MOTIVO[solicitud.motivo] ?? 'Quiero hablar con alguien'}
                      {diaDe(solicitud.creada_en) && ` · ${diaDe(solicitud.creada_en)}`}
                    </p>
                  </li>
                ))}
              </ul>
              {!ayuda.puede_pedir && <p className="es-ayuda-nota">Ya tienes un aviso enviado: no hace falta mandar otro. Si es urgente, díselo a un adulto ahora.</p>}
            </section>
          )}

          {ayuda.puede_pedir && persona && (
            <form
              className="ek-cristal es-ayuda-formulario"
              aria-labelledby="es-ayuda-form-titulo"
              autoComplete="off"
              onSubmit={(evento) => {
                evento.preventDefault();
                enviar();
              }}
            >
              <h2 id="es-ayuda-form-titulo" className="ek-titulo es-subtitulo">
                Enviar un aviso
              </h2>
              <fieldset className="es-motivos">
                <legend>¿De qué quieres hablar?</legend>
                {MOTIVOS_AYUDA.map((clave) => (
                  <label key={clave} className={`es-motivo${motivo === clave ? ' es-motivo-elegido' : ''}`}>
                    <input
                      type="radio"
                      name="motivo"
                      value={clave}
                      checked={motivo === clave}
                      onChange={() => {
                        setMotivo(clave);
                        setError(null);
                      }}
                    />
                    <span>{TEXTO_MOTIVO[clave]}</span>
                  </label>
                ))}
              </fieldset>

              <div className="es-campo">
                <label htmlFor="es-ayuda-mensaje">
                  Si quieres, cuenta algo más <span className="es-campo-opcional">(no es obligatorio)</span>
                </label>
                <textarea id="es-ayuda-mensaje" rows={4} maxLength={MAX_MENSAJE} value={mensaje} onChange={(evento) => setMensaje(evento.target.value)} aria-describedby="es-ayuda-cuenta" autoComplete="off" />
                <p id="es-ayuda-cuenta" className="es-campo-cuenta">
                  {mensaje.length} de {MAX_MENSAJE} letras
                </p>
              </div>

              <label className="es-casilla-texto">
                <input type="checkbox" checked={pronto} onChange={(evento) => setPronto(evento.target.checked)} />
                <span>Quiero hablar pronto</span>
              </label>

              {error && (
                <p className="es-aviso es-aviso-nota" role="alert">
                  <Icono nombre="aviso" tamano={22} />
                  <span>{error}</span>
                </p>
              )}

              <button type="submit" className="ek-boton ek-boton-azul es-boton-enorme" disabled={enviando}>
                {enviando ? 'Enviando…' : 'Enviar aviso'}
              </button>
            </form>
          )}

          {cerradas.length > 0 && (
            <section className="es-seccion" aria-labelledby="es-ayuda-antes-titulo">
              <h2 id="es-ayuda-antes-titulo" className="ek-titulo es-subtitulo">
                Avisos anteriores
              </h2>
              <ul className="es-avisos">
                {cerradas.map((solicitud) => (
                  <li key={solicitud.id} className="ek-cristal es-aviso-estado es-aviso-estado-cerrada">
                    <p className="ek-titulo es-aviso-estado-rotulo">{TEXTO_ESTADO.cerrada.rotulo}</p>
                    <p className="es-aviso-estado-dato">
                      {TEXTO_MOTIVO[solicitud.motivo] ?? 'Quiero hablar con alguien'}
                      {diaDe(solicitud.creada_en) && ` · ${diaDe(solicitud.creada_en)}`}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
