import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as EventoPuntero } from 'react';
import type { DatosSimulacion } from '../../../../compartido/juego.ts';
import { MODELO_POR_CLAVE, calcularModelo } from '../../../../compartido/modelos.ts';
import type { PropsMecanica } from '../tipos.ts';
import { numero } from '../util.ts';
import { VISTAS } from './VistasModelo.tsx';

type Parametro = DatosSimulacion['parametros'][number];
type Valores = Record<string, number>;

/** Un modelo se puede jugar si está en el registro compartido (compartido/modelos.ts). */
export const modeloDisponible = (modelo: string) => MODELO_POR_CLAVE.has(modelo);

const ESTADOS_AGUA = ['sólido', 'líquido', 'gas'];

/** Cómo se lee un valor: con su unidad y, si es un estado del agua, con su nombre. */
function lectura(modelo: string, clave: string, valor: number, unidad?: string): string {
  if (modelo === 'estados_materia' && clave === 'estado') return `${ESTADOS_AGUA[valor] ?? '?'} (${numero(valor)})`;
  // Dos decimales bastan para leer; la comprobación usa siempre el valor exacto.
  return `${numero(Math.round(valor * 100) / 100)}${unidad ? `${unidad === '°' ? '' : ' '}${unidad}` : ''}`;
}

/**
 * Modelo que se manipula hasta cumplir una meta. Sirve para cualquier modelo del registro: dibuja su
 * vista (si la tiene), muestra las variables de la meta y los datos fijos, y pone un deslizador por
 * cada parámetro controlable. Entrega solo los valores de los parámetros controlables.
 */
export function Simulacion({ desafio, bloqueado, alCambiar }: PropsMecanica<'simulacion'>) {
  const { modelo, parametros, meta } = desafio.datos;
  const registro = MODELO_POR_CLAVE.get(modelo);
  const disponible = !!registro;
  const [valores, setValores] = useState<Valores>(() => Object.fromEntries(parametros.map((p) => {
    // Igual que al evaluar: el valor inicial nunca queda fuera de los límites del desafío.
    let v = p.inicial;
    if (p.min !== undefined) v = Math.max(v, p.min);
    if (p.max !== undefined) v = Math.min(v, p.max);
    return [p.clave, v];
  })));

  useEffect(() => {
    if (!disponible) return alCambiar(null);
    const controlables: Valores = {};
    for (const p of parametros) if (p.controlable) controlables[p.clave] = valores[p.clave] ?? p.inicial;
    alCambiar({ valores: controlables });
  }, [valores, parametros, disponible, alCambiar]);

  if (!registro) {
    return (
      <div className="jg-sim">
        <p className="jg-aviso-neutro">Esta simulación todavía no está disponible en esta versión del juego. Puedes seguir con el siguiente desafío.</p>
      </div>
    );
  }

  const variable = (clave: string) => registro.entradas.find((e) => e.clave === clave) ?? registro.derivadas.find((e) => e.clave === clave);
  const param = (clave: string) => parametros.find((p) => p.clave === clave);
  /** Límites del deslizador: los del desafío y, si faltan, los del registro. */
  function limites(p: Parametro) {
    const r = variable(p.clave);
    const paso = p.paso && p.paso > 0 ? p.paso : r?.paso && r.paso > 0 ? r.paso : 1;
    const min = p.min ?? r?.min ?? 0;
    const max = Math.max(min, p.max ?? r?.max ?? Math.max(10, p.inicial));
    return { min, max, paso };
  }
  function cambiar(clave: string, valor: number) {
    const p = param(clave);
    if (!p || !p.controlable || bloqueado) return;
    const { min, max, paso } = limites(p);
    const ajustado = Math.max(min, Math.min(max, min + Math.round((valor - min) / paso) * paso));
    setValores((v) => ({ ...v, [clave]: Number(ajustado.toFixed(6)) }));
  }

  const estado = calcularModelo(modelo, valores);
  const unidadDe = (clave: string) => param(clave)?.unidad ?? variable(clave)?.unidad;
  const rango = (clave: string) => {
    const p = param(clave);
    if (p?.controlable) return limites(p);
    const fijo = estado[clave] ?? 0;
    return { min: fijo, max: fijo };
  };

  // Lecturas: lo que la meta menciona, los datos fijos del desafío y los que el modelo da por defecto.
  const lecturas: { clave: string; nombre: string }[] = [];
  const anotar = (clave: string, nombre: string) => {
    if (estado[clave] === undefined || param(clave)?.controlable || lecturas.some((l) => l.clave === clave)) return;
    // El registro explica el código del estado en el nombre; aquí ya se lee con palabras.
    lecturas.push({ clave, nombre: modelo === 'estados_materia' && clave === 'estado' ? 'Estado' : nombre });
  };
  for (const c of meta.condiciones) anotar(c.variable, param(c.variable)?.etiqueta ?? variable(c.variable)?.nombre ?? c.variable);
  for (const p of parametros) anotar(p.clave, p.etiqueta);
  for (const e of registro.entradas) anotar(e.clave, e.nombre);

  const Vista = VISTAS[modelo];

  return (
    <div className="jg-sim">
      {meta.descripcion && <p className="jg-sim-meta"><strong>Meta:</strong> {meta.descripcion}</p>}
      {modelo === 'fracciones_area' && (
        <FraccionesArea valores={valores} editable={!bloqueado && !!param('partes_sombreadas')?.controlable} alCambiar={(n) => cambiar('partes_sombreadas', n)} />
      )}
      {modelo === 'recta_numerica' && (
        <RectaNumerica valores={valores} parametro={param('posicion')} editable={!bloqueado && !!param('posicion')?.controlable} alCambiar={(n) => cambiar('posicion', n)} />
      )}
      {Vista && <Vista v={estado} rango={rango} />}
      {lecturas.length > 0 && (
        <dl className="jg-sim-lecturas" aria-live="polite">
          {lecturas.map((l) => (
            <div key={l.clave} className="jg-sim-lectura">
              <dt>{l.nombre}</dt>
              <dd>{lectura(modelo, l.clave, estado[l.clave]!, unidadDe(l.clave))}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="jg-sim-controles">
        {parametros.filter((p) => p.controlable).map((p) => {
          const valor = valores[p.clave] ?? p.inicial;
          const { min, max, paso } = limites(p);
          const texto = lectura(modelo, p.clave, valor, unidadDe(p.clave));
          return (
            <div key={p.clave} className="jg-sim-control">
              <label htmlFor={`jg-${desafio.id}-${p.clave}`}>{p.etiqueta}: <strong>{texto}</strong></label>
              <div className="jg-sim-deslizador">
                <button type="button" className="jg-boton-icono" aria-label={`Menos: ${p.etiqueta}`} disabled={bloqueado || valor <= min} onClick={() => cambiar(p.clave, valor - paso)}>
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12h14" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" /></svg>
                </button>
                <input
                  id={`jg-${desafio.id}-${p.clave}`} type="range" min={min} max={max} step={paso} value={valor} disabled={bloqueado}
                  aria-valuetext={texto}
                  onChange={(e) => cambiar(p.clave, Number(e.target.value))}
                />
                <button type="button" className="jg-boton-icono" aria-label={`Más: ${p.etiqueta}`} disabled={bloqueado || valor >= max} onClick={() => cambiar(p.clave, valor + paso)}>
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12h14M12 5v14" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" /></svg>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ fracciones_area

function FraccionesArea({ valores, editable, alCambiar }: { valores: Valores; editable: boolean; alCambiar(partes: number): void }) {
  const [forma, setForma] = useState<'barra' | 'circulo'>('barra');
  const denominador = Math.max(1, Math.round(valores.denominador ?? 1));
  const partes = Math.max(0, Math.round(valores.partes_sombreadas ?? 0));
  const celdas = Math.min(denominador, 48);
  // Tocar una parte sombrea hasta ella; tocar la última sombreada la vacía.
  const tocar = (i: number) => { if (editable) alCambiar(partes === i + 1 ? i : i + 1); };

  return (
    <div className="jg-fracciones">
      <div className="jg-conmutador" role="group" aria-label="Forma del dibujo">
        <button type="button" aria-pressed={forma === 'barra'} onClick={() => setForma('barra')}>Barra</button>
        <button type="button" aria-pressed={forma === 'circulo'} onClick={() => setForma('circulo')}>Círculo</button>
      </div>
      <div className="jg-fracciones-dibujo">
        {forma === 'barra' ? (
          <div className="jg-barra-partes" role="group" aria-label={`Barra de ${denominador} partes, ${partes} sombreadas`}>
            {Array.from({ length: celdas }, (_, i) => (
              <button
                key={i} type="button" className={`jg-parte${i < partes ? ' jg-parte-llena' : ''}`}
                aria-label={`Parte ${i + 1}`} aria-pressed={i < partes} disabled={!editable} onClick={() => tocar(i)}
              />
            ))}
          </div>
        ) : (
          <svg className="jg-circulo-partes" viewBox="-52 -52 104 104" role="img" aria-label={`Círculo de ${denominador} partes, ${partes} sombreadas`}>
            {celdas === 1 ? (
              <circle r="50" className={`jg-sector${partes >= 1 ? ' jg-sector-lleno' : ''}`} onClick={() => tocar(0)} />
            ) : Array.from({ length: celdas }, (_, i) => {
              const a0 = (i / celdas) * 2 * Math.PI - Math.PI / 2;
              const a1 = ((i + 1) / celdas) * 2 * Math.PI - Math.PI / 2;
              const grande = a1 - a0 > Math.PI ? 1 : 0;
              const d = `M0 0L${50 * Math.cos(a0)} ${50 * Math.sin(a0)}A50 50 0 ${grande} 1 ${50 * Math.cos(a1)} ${50 * Math.sin(a1)}Z`;
              return <path key={i} d={d} className={`jg-sector${i < partes ? ' jg-sector-lleno' : ''}`} onClick={() => tocar(i)} />;
            })}
          </svg>
        )}
        <p className="jg-fracciones-lectura" aria-live="polite">
          <span className="jg-latex"><span className="jg-frac"><span className="jg-frac-n">{partes}</span><span className="jg-oculto"> sobre </span><span className="jg-frac-d">{denominador}</span></span></span>
        </p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ recta_numerica

function RectaNumerica({ valores, parametro, editable, alCambiar }: { valores: Valores; parametro?: Parametro; editable: boolean; alCambiar(posicion: number): void }) {
  const svg = useRef<SVGSVGElement>(null);
  const arrastrando = useRef(false);
  const inicio = valores.inicio ?? parametro?.min ?? 0;
  const finCrudo = valores.fin ?? parametro?.max ?? inicio + 10;
  const fin = finCrudo > inicio ? finCrudo : inicio + 1;
  const posicion = Math.max(inicio, Math.min(fin, valores.posicion ?? inicio));
  const paso = parametro?.paso && parametro.paso > 0 ? parametro.paso : 1;

  const X0 = 24;
  const X1 = 336;
  const aX = (v: number) => X0 + ((v - inicio) / (fin - inicio)) * (X1 - X0);

  // Marcas: una por paso si caben; si no, diez tramos iguales.
  const tramos = (fin - inicio) / paso;
  const saltoMarca = tramos <= 24 ? paso : (fin - inicio) / 10;
  const marcas: number[] = [];
  for (let v = inicio; v <= fin + 1e-9; v += saltoMarca) marcas.push(Number(v.toFixed(6)));
  const cadaCuantas = Math.ceil(marcas.length / 11);

  function desdePuntero(e: EventoPuntero<SVGSVGElement>) {
    const caja = svg.current?.getBoundingClientRect();
    if (!caja || caja.width === 0) return;
    const x = ((e.clientX - caja.left) / caja.width) * 360;
    alCambiar(inicio + ((Math.max(X0, Math.min(X1, x)) - X0) / (X1 - X0)) * (fin - inicio));
  }

  return (
    <div className="jg-recta">
      <svg
        ref={svg} className={`jg-recta-dibujo${editable ? ' jg-recta-viva' : ''}`} viewBox="0 0 360 96" role="img"
        aria-label={`Recta numérica de ${numero(inicio)} a ${numero(fin)}. El punto está en ${numero(posicion)}.`}
        onPointerDown={(e) => {
          if (!editable) return;
          arrastrando.current = true;
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
          desdePuntero(e);
        }}
        onPointerMove={(e) => { if (arrastrando.current && editable) desdePuntero(e); }}
        onPointerUp={() => { arrastrando.current = false; }}
        onPointerCancel={() => { arrastrando.current = false; }}
      >
        <path d={`M${X0 - 14} 52H${X1 + 14}`} className="jg-recta-linea" />
        <path d={`M${X0 - 14} 52l8-6v12zM${X1 + 14} 52l-8-6v12z`} className="jg-recta-punta" />
        {marcas.map((v, i) => (
          <g key={v}>
            <path d={`M${aX(v)} 44v16`} className="jg-recta-marca" />
            {(i % cadaCuantas === 0 || i === marcas.length - 1) && <text x={aX(v)} y="82" textAnchor="middle" className="jg-recta-numero">{numero(v)}</text>}
          </g>
        ))}
        <g className="jg-recta-punto" style={{ transform: `translateX(${aX(posicion)}px)` }}>
          <path d="M0 40l-9-14a11 11 0 1 1 18 0z" />
          <circle cy="52" r="6" />
        </g>
      </svg>
      <p className="jg-fracciones-lectura" aria-live="polite">{numero(posicion)}</p>
    </div>
  );
}
