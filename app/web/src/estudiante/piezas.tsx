// Piezas que comparten las pantallas del estudiante: iconos, carga de datos, errores, ventanas y conceptos.
import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { DominioConcepto, JuegoEnAula } from '../../../compartido/api-juegos.ts';
import type { Nivel } from '../../../compartido/api-estudiante.ts';
import { mensajeDeError } from './api.ts';

// ------------------------------------------------------------------ iconos de línea (decorativos: siempre junto a un texto)

const TRAZOS = {
  estrella: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
  reloj: 'M12 4a8 8 0 100 16 8 8 0 000-16zm0 4v4.5l3 1.8',
  visto: 'M5 12.5l4.5 4.5L19 7.5',
  flecha: 'M5 12h14m-6-6l6 6-6 6',
  atras: 'M19 12H5m6-6l-6 6 6 6',
  repetir: 'M5 11a7 7 0 0112.5-4.3L19 8.5M19 4v4.5h-4.5M19 13a7 7 0 01-12.5 4.3L5 15.5M5 20v-4.5h4.5',
  aviso: 'M12 4l9 16H3zm0 6v4.5m0 2.7v.1',
  regalo: 'M4 10h16v10H4zm-1-4h18v4H3zm9 0v14m0-14c-1-3-5-3.5-5-1s3 1.5 5 1zm0 0c1-3 5-3.5 5-1s-3 1.5-5 1z',
  brujula: 'M12 4a8 8 0 100 16 8 8 0 000-16zm3.5 4.5l-2 5-5 2 2-5z',
  casa: 'M4 11.5L12 4l8 7.5M6.5 10v9.5h4V14h3v5.5h4V10',
  mundo: 'M12 3.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17zM3.5 12h17M12 3.5c-5 4.5-5 12.5 0 17m0-17c5 4.5 5 12.5 0 17',
  bolsa: 'M5 8.5h14l-1 11.5H6zM9 8.5V7a3 3 0 016 0v1.5',
  persona: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-7.5 8.5c.5-4 3.5-6 7.5-6s7 2 7.5 6',
  candado: 'M6.5 10.5h11v9h-11zM8.5 10.5V8a3.5 3.5 0 017 0v2.5M12 14v2.5',
  salir: 'M10 4H5v16h5M15 8l4 4-4 4M9 12h10',
  cerrar: 'M6 6l12 12M18 6L6 18',
  jugar: 'M8 5.5v13l11-6.5z',
  espadas: 'M4 4l10 10m-3 3l4-4m1 5l-3-3M20 4L10 14m3 3l-4-4m-1 5l3-3M4 4v3M4 4h3M20 4v3M20 4h-3',
  telefono: 'M6.5 4h3l1.500 4-2 1.500a10 10 0 005.500 5.500l1.500-2 4 1.500v3a2 2 0 01-2 2A14.500 14.500 0 014.500 6a2 2 0 012-2z',
  corazon: 'M12 20s-7.500-4.500-7.500-10A4.200 4.200 0 0112 7.500 4.200 4.200 0 0119.500 10c0 5.500-7.500 10-7.500 10z',
  rayo: 'M13 3L5 13.5h5.5L9.5 21 18 10h-5.5z',
  camara: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 10.5a3 3 0 100 6 3 3 0 000-6z',
  imagen: 'M4 5h16v14H4zM4 16l4.5-4.5 4 4 2.5-2.5 5 5M15.5 9.4v.2',
  lapiz: 'M5 19l1-4L16.5 4.5l3 3L9 18zM14.5 6.5l3 3',
  tarea: 'M9 5H6v15h12V5h-3M9 3.5h6v3H9zM9 13l2.2 2.2L15 11',
  borrar: 'M9 6h11v12H9l-5-6zM12.5 10l4 4m0-4l-4 4',
  enviar: 'M4 12l16-7-6 15-2.5-6zM11.5 14L20 5',
  comentario: 'M5 5h14v10h-8l-4 4v-4H5z',
  lupa: 'M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.5L20 20',
} as const;

export type NombreIcono = keyof typeof TRAZOS;

export function Icono({ nombre, tamano = 24, relleno = false }: { nombre: NombreIcono; tamano?: number; relleno?: boolean }) {
  return (
    <svg
      className="es-icono"
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill={relleno ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}

// ------------------------------------------------------------------ números

const formato = new Intl.NumberFormat('es');

export function numero(valor: number): string {
  return formato.format(Math.round(valor));
}

export function porcentaje(valor: number): string {
  return `${numero(Math.min(100, Math.max(0, valor)))} %`;
}

export function monedas(valor: number): string {
  return valor === 1 ? '1 moneda' : `${numero(valor)} monedas`;
}

/** "a", "a y b", "a, b y c". */
export function enumerar(partes: string[]): string {
  if (partes.length <= 1) return partes[0] ?? '';
  const ultima = partes[partes.length - 1];
  // "y" pasa a "e" delante de un sonido "i": "sumas e igualdades".
  const nexo = /^h?i(?![aeo])/i.test(ultima.trim()) ? 'e' : 'y';
  return `${partes.slice(0, -1).join(', ')} ${nexo} ${ultima}`;
}

/**
 * De qué va un repaso a medida: "3 desafíos sobre fracciones equivalentes y suma de fracciones".
 * `nombres` traduce identificadores de concepto a su nombre, por si el servidor envía identificadores.
 */
export function textoRepaso(refuerzo: NonNullable<JuegoEnAula['refuerzo']>, nombres?: ReadonlyMap<string, string>): string {
  const cuantos = refuerzo.desafios === 1 ? '1 desafío' : `${numero(refuerzo.desafios)} desafíos`;
  const temas = [...new Set((refuerzo.conceptos ?? []).map((concepto) => (nombres?.get(concepto) ?? concepto).trim()).filter(Boolean))];
  if (temas.length === 0) return cuantos;
  if (temas.length > 3) return `${cuantos} sobre ${temas.slice(0, 3).join(', ')} y ${numero(temas.length - 3)} ${temas.length - 3 === 1 ? 'tema más' : 'temas más'}`;
  return `${cuantos} sobre ${enumerar(temas)}`;
}

// ------------------------------------------------------------------ carga de datos

export type Carga<T> = { fase: 'cargando' } | { fase: 'error'; mensaje: string } | { fase: 'listo'; datos: T };

/** Pide datos al montar y cada vez que cambia `clave`. Devuelve el estado y una función para reintentar. */
export function useCarga<T>(cargar: () => Promise<T>, clave: string): [Carga<T>, () => void] {
  const [estado, setEstado] = useState<Carga<T>>({ fase: 'cargando' });
  const [vuelta, setVuelta] = useState(0);
  const funcion = useRef(cargar);
  useEffect(() => {
    funcion.current = cargar;
  });

  useEffect(() => {
    let vigente = true;
    setEstado({ fase: 'cargando' });
    funcion.current().then(
      (datos) => {
        if (vigente) setEstado({ fase: 'listo', datos });
      },
      (error: unknown) => {
        if (vigente) setEstado({ fase: 'error', mensaje: mensajeDeError(error) });
      },
    );
    return () => {
      vigente = false;
    };
  }, [clave, vuelta]);

  return [estado, () => setVuelta((v) => v + 1)];
}

/** Lleva el foco al título al cambiar de pantalla, para teclado y lectores de pantalla. */
export function useFocoInicial<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, []);
  return ref;
}

export function sinMovimiento(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/** Cuenta de 0 (o `desde`) hasta `hasta`. Con movimiento reducido muestra el número final de inmediato. */
export function useConteo(hasta: number, { desde = 0, ms = 900, espera = 0 }: { desde?: number; ms?: number; espera?: number } = {}): number {
  const [valor, setValor] = useState(() => (sinMovimiento() ? hasta : desde));
  useEffect(() => {
    if (sinMovimiento() || hasta === desde) {
      setValor(hasta);
      return;
    }
    let cuadro = 0;
    let inicio = 0;
    const paso = (ahora: number) => {
      if (!inicio) inicio = ahora + espera;
      const t = Math.min(1, Math.max(0, (ahora - inicio) / ms));
      const suave = 1 - (1 - t) ** 3;
      setValor(Math.round(desde + (hasta - desde) * suave));
      if (t < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [hasta, desde, ms, espera]);
  return valor;
}

export function Cargando({ texto }: { texto: string }) {
  return (
    <p className="es-cargando" role="status">
      <span className="es-cargando-punto" aria-hidden="true" />
      {texto}
    </p>
  );
}

export function ErrorConReintento({ mensaje, alReintentar, children }: { mensaje: string; alReintentar: () => void; children?: ReactNode }) {
  return (
    <div className="es-error" role="alert">
      <Icono nombre="aviso" tamano={28} />
      <div className="es-error-cuerpo">
        <p className="es-error-mensaje">{mensaje}</p>
        <div className="es-acciones">
          <button type="button" className="ek-boton ek-boton-claro" onClick={alReintentar}>
            <Icono nombre="repetir" tamano={20} />
            Intentar de nuevo
          </button>
          {children}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ ventana (hoja que sube desde abajo)

/** Ventana modal nativa: atrapa el foco, se cierra con Escape y al tocar fuera. */
export function Hoja({ titulo, alCerrar, children, clase }: { titulo: string; alCerrar: () => void; children: ReactNode; clase?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const tituloId = useId();
  useEffect(() => {
    const dialogo = ref.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
    return () => {
      if (dialogo?.open) dialogo.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`es-hoja${clase ? ` ${clase}` : ''}`}
      aria-labelledby={tituloId}
      onCancel={(evento) => {
        evento.preventDefault();
        alCerrar();
      }}
      onClick={(evento) => {
        if (evento.target === ref.current) alCerrar();
      }}
    >
      <div className="es-hoja-cuerpo">
        <button type="button" className="es-boton-redondo es-hoja-cerrar" onClick={alCerrar} aria-label="Cerrar">
          <Icono nombre="cerrar" tamano={22} />
        </button>
        <h2 id={tituloId} className="ek-titulo es-hoja-titulo">
          {titulo}
        </h2>
        {children}
      </div>
    </dialog>
  );
}

// ------------------------------------------------------------------ acceso a pedir ayuda

/** Siempre a la vista, pero discreto: sin contador ni colores de alarma. */
export function AccesoAyuda() {
  return (
    <a className="es-pedir-ayuda" href="#/estudiante/ayuda">
      <span className="es-pedir-ayuda-icono">
        <Icono nombre="corazon" tamano={24} />
      </span>
      <span>
        <strong className="ek-titulo">Necesito ayuda</strong>
        <br />
        Habla con alguien del colegio
      </span>
      <Icono nombre="flecha" tamano={20} />
    </a>
  );
}

// ------------------------------------------------------------------ nivel

/** Barra de experiencia del nivel. `avance` (0 a 1) permite animarla desde fuera. */
export function BarraNivel({ nivel, avance, xpVisible }: { nivel: Nivel; avance?: number; xpVisible?: number }) {
  const real = nivel.xp_para_subir > 0 ? nivel.xp_en_nivel / nivel.xp_para_subir : 0;
  const fraccion = Math.min(1, Math.max(0, avance ?? real));
  return (
    <div className="es-nivel-barra">
      <div
        className="ek-barra"
        role="progressbar"
        aria-label={`Experiencia del nivel ${nivel.numero}`}
        aria-valuemin={0}
        aria-valuemax={nivel.xp_para_subir}
        aria-valuenow={nivel.xp_en_nivel}
        aria-valuetext={`${numero(nivel.xp_en_nivel)} de ${numero(nivel.xp_para_subir)} XP`}
        style={{ '--ek-avance': fraccion } as CSSProperties}
      >
        <span />
      </div>
      <p className="es-nivel-xp">
        <strong>{numero(xpVisible ?? nivel.xp_en_nivel)}</strong> / {numero(nivel.xp_para_subir)} XP
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ conceptos

export const ESTADO_CONCEPTO: Record<DominioConcepto['estado'], { clase: string; rotulo: string }> = {
  dominado: { clase: 'es-concepto-dominado', rotulo: 'Ya lo dominas' },
  en_progreso: { clase: 'es-concepto-progreso', rotulo: 'Vas avanzando' },
  con_dificultad: { clase: 'es-concepto-practicar', rotulo: 'A practicar un poco más' },
};

export function ListaConceptos({ conceptos }: { conceptos: DominioConcepto[] }) {
  return (
    <ul className="es-conceptos">
      {conceptos.map((concepto) => {
        const estado = ESTADO_CONCEPTO[concepto.estado] ?? ESTADO_CONCEPTO.en_progreso;
        const avance = Math.min(1, Math.max(0, concepto.dominio));
        return (
          <li key={concepto.concepto_id} className={`es-concepto ${estado.clase}`}>
            <span className="es-concepto-nombre">{concepto.nombre}</span>
            <span className="es-concepto-estado">{estado.rotulo}</span>
            <span className="ek-barra es-concepto-barra" aria-hidden="true" style={{ '--ek-avance': Math.max(avance, 0.04) } as CSSProperties}>
              <span />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
