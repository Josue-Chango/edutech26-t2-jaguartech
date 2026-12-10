// Entrada del estudiante en tres pasos: el código de su curso, su nombre en la lista y su PIN de 4 números.
// Solo se recuerda el código del curso para la próxima vez. El PIN nunca se guarda ni se muestra.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { UsuarioSesion } from '../../../compartido/api-escuela.ts';
import { ErrorAula, buscarAula, entrarEstudiante, mensajeDeError } from './api.ts';
import type { AulaParaEntrar } from './api.ts';
import { Chispa, Logo } from './ilustraciones.tsx';
import { Cargando, Icono } from './piezas.tsx';

const CLAVE_CODIGO = 'winay.estudiante.codigo';
const LARGO_CODIGO = 6;
const LARGO_PIN = 4;

function leerCodigo(): string {
  try {
    return limpiarCodigo(localStorage.getItem(CLAVE_CODIGO) ?? '');
  } catch {
    return '';
  }
}

function recordarCodigo(codigo: string | null): void {
  try {
    if (codigo) localStorage.setItem(CLAVE_CODIGO, codigo);
    else localStorage.removeItem(CLAVE_CODIGO);
  } catch {
    // Sin almacenamiento: la próxima vez se vuelve a escribir el código.
  }
}

/** Letras y números, en mayúsculas, hasta 6. */
function limpiarCodigo(texto: string): string {
  return texto.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LARGO_CODIGO);
}

// Cada nombre lleva un medallón con su inicial; el color sale del nombre para que siempre sea el mismo.
const TONOS = ['var(--ek-azul)', 'var(--ek-violeta)', 'var(--ek-rosa)', 'var(--ek-verde-oscuro)', 'var(--ek-naranja)', 'var(--ek-rojo)', 'var(--ek-epico)', 'var(--ek-raro)'];

function tonoDe(nombre: string): string {
  let suma = 0;
  for (const letra of nombre) suma = (suma * 31 + (letra.codePointAt(0) ?? 0)) % 9973;
  return TONOS[suma % TONOS.length];
}

function Medallon({ nombre, grande = false }: { nombre: string; grande?: boolean }) {
  const inicial = [...nombre.trim()][0]?.toLocaleUpperCase('es') ?? '?';
  return (
    <span className={`ek-titulo es-medallon${grande ? ' es-medallon-grande' : ''}`} style={{ '--es-tono': tonoDe(nombre) } as CSSProperties} aria-hidden="true">
      {inicial}
    </span>
  );
}

type Paso = 'codigo' | 'lista' | 'pin';

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function Entrar({ aviso, alEntrar }: { aviso?: string | null; alEntrar: (usuario: UsuarioSesion) => void }) {
  const [codigo, setCodigo] = useState(leerCodigo);
  const [paso, setPaso] = useState<Paso>('codigo');
  const [aula, setAula] = useState<AulaParaEntrar | null>(null);
  const [elegido, setElegido] = useState<{ id: string; nombre: string } | null>(null);
  const [pin, setPin] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Con un código recordado se busca el curso nada más abrir. */
  const [abriendo, setAbriendo] = useState(() => leerCodigo().length === LARGO_CODIGO);
  const titulo = useRef<HTMLHeadingElement>(null);
  const campoPin = useRef<HTMLInputElement>(null);
  const campoCodigo = useRef<HTMLInputElement>(null);
  const vigente = useRef(true);

  useEffect(() => {
    vigente.current = true;
    return () => {
      vigente.current = false;
    };
  }, []);

  const buscar = useCallback((valor: string, recordado: boolean) => {
    setOcupado(true);
    setError(null);
    buscarAula(valor).then(
      (encontrada) => {
        if (!vigente.current) return;
        recordarCodigo(valor);
        setAula(encontrada);
        setPaso('lista');
        setOcupado(false);
        setAbriendo(false);
      },
      (fallo: unknown) => {
        if (!vigente.current) return;
        // Un código recordado que ya no sirve se olvida sin regañar: se pide escribirlo otra vez.
        if (recordado && fallo instanceof ErrorAula && fallo.estado === 404) recordarCodigo(null);
        setError(mensajeDeError(fallo));
        setOcupado(false);
        setAbriendo(false);
      },
    );
  }, []);

  // Una sola vez al abrir (también en modo estricto, que monta dos veces).
  const abierto = useRef(false);
  useEffect(() => {
    if (abierto.current) return;
    abierto.current = true;
    const recordado = leerCodigo();
    if (recordado.length === LARGO_CODIGO) buscar(recordado, true);
  }, [buscar]);

  // Al cambiar de paso, el foco va al título (o al PIN si hay teclado físico) para teclado y lectores de pantalla.
  useEffect(() => {
    if (abriendo) return;
    window.scrollTo(0, 0);
    const conTeclado = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches === true;
    if (paso === 'pin' && conTeclado) campoPin.current?.focus({ preventScroll: true });
    else if (paso === 'codigo' && conTeclado) campoCodigo.current?.focus({ preventScroll: true });
    else titulo.current?.focus({ preventScroll: true });
  }, [paso, abriendo]);

  const entrar = useCallback(() => {
    if (!elegido || pin.length !== LARGO_PIN || ocupado) return;
    setOcupado(true);
    setError(null);
    entrarEstudiante(codigo, elegido.id, pin).then(
      (sesion) => {
        if (!vigente.current) return;
        setPin('');
        alEntrar(sesion.usuario);
      },
      (fallo: unknown) => {
        if (!vigente.current) return;
        setPin('');
        setError(mensajeDeError(fallo));
        setOcupado(false);
        campoPin.current?.focus({ preventScroll: true });
      },
    );
  }, [alEntrar, codigo, elegido, ocupado, pin]);

  const teclear = useCallback((digito: string) => {
    setError(null);
    setPin((actual) => (actual.length >= LARGO_PIN ? actual : actual + digito));
  }, []);
  const borrar = useCallback(() => setPin((actual) => actual.slice(0, -1)), []);

  // Teclado físico en el paso del PIN aunque el foco esté en un botón del teclado de pantalla.
  useEffect(() => {
    if (paso !== 'pin') return;
    const alPulsar = (evento: KeyboardEvent) => {
      if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
      if (evento.target instanceof HTMLInputElement) return;
      if (/^[0-9]$/.test(evento.key)) {
        evento.preventDefault();
        teclear(evento.key);
      } else if (evento.key === 'Backspace') {
        evento.preventDefault();
        borrar();
      }
    };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [paso, teclear, borrar]);

  const cambiarDeCurso = () => {
    recordarCodigo(null);
    setAula(null);
    setElegido(null);
    setCodigo('');
    setPin('');
    setError(null);
    setPaso('codigo');
  };

  const elegir = (estudiante: { id: string; nombre: string }) => {
    setElegido(estudiante);
    setPin('');
    setError(null);
    setPaso('pin');
  };

  const volverALista = () => {
    setElegido(null);
    setPin('');
    setError(null);
    setPaso('lista');
  };

  const avisoError = error && (
    <p className="es-aviso es-aviso-error" role="alert">
      <Icono nombre="aviso" tamano={22} />
      <span>{error}</span>
    </p>
  );

  return (
    <main className="es-quien es-entrar" aria-labelledby="es-entrar-titulo">
      <div className="es-quien-marca">
        <Logo />
      </div>

      {aviso && (
        <p className="es-aviso es-aviso-nota" role="status">
          <Icono nombre="candado" tamano={22} />
          <span>{aviso}</span>
        </p>
      )}

      {abriendo && (
        <>
          <h1 id="es-entrar-titulo" className="ek-titulo es-titulo">
            ¡Hola de nuevo!
          </h1>
          <Cargando texto="Buscando tu curso…" />
        </>
      )}

      {!abriendo && paso === 'codigo' && (
        <form
          className="es-entrar-paso"
          autoComplete="off"
          onSubmit={(evento) => {
            evento.preventDefault();
            if (codigo.length === LARGO_CODIGO && !ocupado) buscar(codigo, false);
          }}
        >
          <div className="es-entrar-saludo">
            <Chispa tamano={96} />
          </div>
          <h1 id="es-entrar-titulo" className="ek-titulo es-titulo" tabIndex={-1} ref={titulo}>
            ¡Hola! ¿Cuál es tu curso?
          </h1>
          <p className="es-entrada">
            Escribe el <strong>código de tu curso</strong>. Son 6 letras y números; tu docente te lo da.
          </p>
          <div className="ek-cristal es-entrar-caja">
            <label className="es-entrar-rotulo" htmlFor="es-entrar-codigo">
              Código del curso
            </label>
            <input
              id="es-entrar-codigo"
              ref={campoCodigo}
              className="ek-titulo es-codigo"
              type="text"
              inputMode="text"
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              placeholder="ABC123"
              value={codigo}
              aria-describedby="es-entrar-codigo-ayuda"
              aria-invalid={error ? true : undefined}
              onChange={(evento) => {
                setCodigo(limpiarCodigo(evento.target.value));
                setError(null);
              }}
            />
            <p id="es-entrar-codigo-ayuda" className="es-entrar-cuenta" aria-live="polite">
              {codigo.length === LARGO_CODIGO ? '¡Listo! Ya puedes buscar tu curso.' : `Llevas ${codigo.length} de ${LARGO_CODIGO}`}
            </p>
            {avisoError}
            <button type="submit" className="ek-boton ek-boton-oro es-boton-enorme" disabled={codigo.length !== LARGO_CODIGO || ocupado}>
              <Icono nombre="lupa" tamano={24} />
              {ocupado ? 'Buscando…' : 'Buscar mi curso'}
            </button>
          </div>
        </form>
      )}

      {!abriendo && paso === 'lista' && aula && (
        <div className="es-entrar-paso">
          <h1 id="es-entrar-titulo" className="ek-titulo es-titulo" tabIndex={-1} ref={titulo}>
            ¿Quién eres?
          </h1>
          <p className="es-entrar-curso">
            <span className="es-rotulo es-rotulo-neutro">
              <Icono nombre="casa" tamano={18} />
              {aula.aula.nombre}
            </span>
            <button type="button" className="es-entrar-cambiar" onClick={cambiarDeCurso}>
              No es mi curso
            </button>
          </p>
          {aula.estudiantes.length === 0 ? (
            <p className="ek-cristal es-vacio">Este curso todavía no tiene estudiantes en la lista. Pídele ayuda a tu docente.</p>
          ) : (
            <>
              <p className="es-entrada">Toca tu nombre.</p>
              <ul className="es-nombres">
                {aula.estudiantes.map((estudiante) => (
                  <li key={estudiante.id}>
                    <button type="button" className="ek-cristal es-nombre" onClick={() => elegir(estudiante)}>
                      <Medallon nombre={estudiante.nombre} />
                      <span className="ek-titulo es-nombre-texto">{estudiante.nombre}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="es-nota">¿No ves tu nombre? Avísale a tu docente.</p>
            </>
          )}
        </div>
      )}

      {!abriendo && paso === 'pin' && elegido && (
        <form
          className="es-entrar-paso"
          autoComplete="off"
          noValidate
          onSubmit={(evento) => {
            evento.preventDefault();
            entrar();
          }}
        >
          <button type="button" className="es-enlace es-entrar-volver" onClick={volverALista}>
            <Icono nombre="atras" tamano={20} />
            No soy yo
          </button>
          <div className="es-entrar-saludo">
            <Medallon nombre={elegido.nombre} grande />
          </div>
          <h1 id="es-entrar-titulo" className="ek-titulo es-titulo" tabIndex={-1} ref={titulo}>
            ¡Hola, {elegido.nombre}!
          </h1>
          <p className="es-entrada" id="es-pin-ayuda">
            Escribe tu PIN secreto de 4 números.
          </p>

          <div className={`es-pin-campo${error ? ' es-pin-campo-error' : ''}`}>
            <div className="es-pin-casillas" aria-hidden="true">
              {Array.from({ length: LARGO_PIN }, (_, i) => (
                <span key={i} className={`es-pin-casilla${i < pin.length ? ' es-pin-casilla-llena' : ''}${i === pin.length ? ' es-pin-casilla-turno' : ''}`} />
              ))}
            </div>
            {/* El campo real: nunca contiene los dígitos, solo un punto por cada uno. */}
            <input
              ref={campoPin}
              className="es-pin-entrada"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              aria-label="Tu PIN de 4 números"
              aria-describedby="es-pin-ayuda es-pin-cuenta"
              value={'•'.repeat(pin.length)}
              readOnly={ocupado}
              onChange={(evento) => {
                const escrito = evento.target.value;
                const digitos = escrito.replace(/\D/g, '');
                setError(null);
                if (digitos) setPin((actual) => (actual + digitos).slice(0, LARGO_PIN));
                else setPin((actual) => actual.slice(0, Math.min(actual.length, escrito.length)));
              }}
            />
          </div>
          <p id="es-pin-cuenta" className="es-oculto" aria-live="polite">
            {pin.length === LARGO_PIN ? 'PIN completo. Ya puedes entrar.' : `Llevas ${pin.length} de ${LARGO_PIN} números`}
          </p>

          {avisoError}

          <div className="es-teclado" role="group" aria-label="Teclado de números">
            {TECLAS.map((tecla) => (
              <button key={tecla} type="button" className="ek-titulo es-tecla" onClick={() => teclear(tecla)} disabled={ocupado}>
                {tecla}
              </button>
            ))}
            <span aria-hidden="true" />
            <button type="button" className="ek-titulo es-tecla" onClick={() => teclear('0')} disabled={ocupado}>
              0
            </button>
            <button type="button" className="es-tecla es-tecla-borrar" onClick={borrar} disabled={ocupado || pin.length === 0} aria-label="Borrar el último número">
              <Icono nombre="borrar" tamano={30} />
            </button>
          </div>

          <button type="submit" className="ek-boton ek-boton-oro es-boton-enorme" disabled={pin.length !== LARGO_PIN || ocupado}>
            <Icono nombre="jugar" tamano={24} relleno />
            {ocupado ? 'Entrando…' : 'Entrar'}
          </button>
          <p className="es-nota">¿No recuerdas tu PIN? Tu docente te puede dar uno nuevo.</p>
        </form>
      )}

      <p className="es-pie">
        <a href="#/entrar?rol=docente">Soy docente</a>
      </p>
    </main>
  );
}
