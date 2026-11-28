// Dibujos de los modelos de simulación. Cada vista recibe todas las variables ya calculadas con
// calcularModelo (v) y el rango en que se puede mover cada entrada (para fijar la escala), y solo
// dibuja: los deslizadores y las lecturas los pone Simulacion.tsx.

import type { ComponentType, CSSProperties, ReactNode } from 'react';
import { numero } from '../util.ts';

export interface PropsVista {
  /** Entradas y derivadas del modelo. */
  v: Record<string, number>;
  /** Límites entre los que puede moverse una entrada (min = max si está fija). */
  rango(clave: string): { min: number; max: number };
}

const limitar = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const rad = (grados: number) => (grados * Math.PI) / 180;
/** Coordenada corta para el SVG. */
const c = (n: number) => Math.round(n * 100) / 100;
const variable = (nombre: string, valor: string) => ({ [nombre]: valor }) as CSSProperties;

/** Escala con marcas en números redondos que cubre de lo a hi. */
function escala(lo: number, hi: number, maxMarcas = 5) {
  const bruto = Math.max(hi - lo, 1e-9) / maxMarcas;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= bruto - 1e-12) ?? 10 * potencia;
  const a = Math.floor(lo / paso + 1e-9) * paso;
  const b = Math.max(a + paso, Math.ceil(hi / paso - 1e-9) * paso);
  const marcas: number[] = [];
  for (let x = a; x <= b + paso / 2; x += paso) marcas.push(Number(x.toFixed(6)));
  return { lo: a, hi: b, marcas };
}

function Dibujo({ nombre, alto, descripcion, children }: { nombre: string; alto: number; descripcion: string; children: ReactNode }) {
  return (
    <svg className={`jg-sim-dibujo jg-v-${nombre}`} viewBox={`0 0 360 ${alto}`} role="img" aria-label={descripcion}>
      {children}
    </svg>
  );
}

/** Flecha horizontal desde (0,0); largo negativo apunta a la izquierda. */
function Flecha({ largo }: { largo: number }) {
  if (Math.abs(largo) < 3) return null;
  const s = Math.sign(largo);
  return (
    <g className="jg-v-vector">
      <path d={`M0 0H${c(largo - s * 6)}`} />
      <path d={`M${c(largo)} 0l${-s * 8} -5v10z`} className="jg-v-vector-punta" />
    </g>
  );
}

// ------------------------------------------------------------------ balanza_ecuaciones

function Balanza({ v }: PropsVista) {
  const coef = v.coeficiente ?? 1;
  const termino = v.termino ?? 0;
  const dif = v.diferencia ?? 0;
  // Grados que baja el lado izquierdo (negativo: baja el derecho).
  const inclinacion = limitar(dif * 2.5, -15, 15);
  const giro = rad(-inclinacion);
  const izq = { x: 180 - 104 * Math.cos(giro), y: 58 - 104 * Math.sin(giro) };
  const der = { x: 180 + 104 * Math.cos(giro), y: 58 + 104 * Math.sin(giro) };
  const expresion = `${coef === 1 ? '' : `${numero(coef)} × `}x${termino === 0 ? '' : termino > 0 ? ` + ${numero(termino)}` : ` − ${numero(-termino)}`}`;
  const estado = dif === 0 ? 'En equilibrio' : dif > 0 ? 'Pesa más el lado izquierdo' : 'Pesa más el lado derecho';
  const platillo = (p: { x: number; y: number }, arriba: string, abajo: string) => (
    <g className="jg-v-mueve" style={{ transform: `translate(${c(p.x)}px, ${c(p.y)}px)` }}>
      <path d="M0 0L-48 66M0 0L48 66" className="jg-v-linea jg-v-fina" />
      <rect x="-54" y="22" width="108" height="44" rx="8" className="jg-v-caja" />
      <text y="40" textAnchor="middle" className="jg-v-texto">{arriba}</text>
      <text y="58" textAnchor="middle" className="jg-v-texto jg-v-texto-grande">{abajo}</text>
      <path d="M-62 66H62" className="jg-v-linea jg-v-gruesa" />
    </g>
  );
  return (
    <Dibujo nombre="balanza" alto={190} descripcion={`Balanza. Lado izquierdo, ${expresion}: ${numero(v.lado_izquierdo ?? 0)}. Lado derecho: ${numero(v.lado_derecho ?? 0)}. ${estado}.`}>
      <path d="M180 58L160 160H200Z" className="jg-v-masa" />
      <path d="M130 160H230" className="jg-v-linea jg-v-gruesa" />
      <g className="jg-v-mueve" style={{ transform: `rotate(${c(-inclinacion)}deg)`, transformOrigin: '180px 58px' }}>
        <path d="M76 58H284" className="jg-v-linea jg-v-gruesa" />
      </g>
      <circle cx="180" cy="58" r="7" className={dif === 0 ? 'jg-v-acento' : 'jg-v-caja'} />
      {platillo(izq, expresion, `= ${numero(v.lado_izquierdo ?? 0)}`)}
      {platillo(der, 'Lado derecho', numero(v.lado_derecho ?? 0))}
      <text x="180" y="182" textAnchor="middle" className="jg-v-texto">{estado}</text>
    </Dibujo>
  );
}

// ------------------------------------------------------------------ movimiento en línea recta

/** Una pista con regla: el móvil está donde llega al final y deja una huella por cada intervalo. */
function Pista({ nombre, titulo, tiempo, posicion, velocidad, velocidadMax, lo, hi }: {
  nombre: string; titulo: string; tiempo: number; posicion(t: number): number; velocidad: number; velocidadMax: number; lo: number; hi: number;
}) {
  const e = escala(lo, hi);
  const aX = (d: number) => 34 + (limitar((d - e.lo) / (e.hi - e.lo), 0, 1)) * 292;
  const intervalos = tiempo <= 0 ? 0 : tiempo <= 12 ? Math.floor(tiempo) : 10;
  const huellas = Array.from({ length: intervalos }, (_, i) => posicion(tiempo <= 12 ? i : (i * tiempo) / 10));
  const final = posicion(tiempo);
  return (
    <Dibujo nombre={nombre} alto={150} descripcion={`${titulo}. A los ${numero(tiempo)} segundos el móvil está a ${numero(final)} metros de la salida y va a ${numero(velocidad)} metros por segundo.`}>
      <text x="34" y="20" className="jg-v-texto">Tiempo: {numero(tiempo)} s</text>
      <path d="M20 96H340" className="jg-v-linea jg-v-gruesa" />
      {e.marcas.map((m) => (
        <g key={m}>
          <path d={`M${c(aX(m))} 96v10`} className="jg-v-linea jg-v-fina" />
          <text x={c(aX(m))} y="124" textAnchor="middle" className="jg-v-texto jg-v-texto-suave">{numero(m)}</text>
        </g>
      ))}
      <text x="340" y="142" textAnchor="end" className="jg-v-texto jg-v-texto-suave">metros</text>
      {huellas.map((d, i) => <circle key={i} cx={c(aX(d))} cy="88" r="4" className="jg-v-huella" />)}
      <g className="jg-v-mueve" style={{ transform: `translateX(${c(aX(final))}px)` }}>
        <path d="M-20 86v-12q0-4 4-4h6l5-10h16l7 10h-2q4 0 4 4v12z" className="jg-v-cuerpo" />
        <circle cx="-10" cy="88" r="6" className="jg-v-rueda" />
        <circle cx="12" cy="88" r="6" className="jg-v-rueda" />
        <g transform="translate(0 46)"><Flecha largo={velocidadMax > 0 ? (velocidad / velocidadMax) * 70 : 0} /></g>
      </g>
    </Dibujo>
  );
}

function MovimientoUniforme({ v, rango }: PropsVista) {
  const velocidad = v.velocidad ?? 0;
  return (
    <Pista
      nombre="mru" titulo="Movimiento a velocidad constante" tiempo={Math.max(0, v.tiempo ?? 0)} posicion={(t) => velocidad * t}
      velocidad={velocidad} velocidadMax={Math.max(rango('velocidad').max, 1)}
      lo={0} hi={Math.max(rango('velocidad').max * rango('tiempo').max, 1)}
    />
  );
}

function MovimientoAcelerado({ v, rango }: PropsVista) {
  const v0 = v.velocidad_inicial ?? 0;
  const a = v.aceleracion ?? 0;
  const [rv, ra, rt] = [rango('velocidad_inicial'), rango('aceleracion'), rango('tiempo')];
  // Hasta dónde puede llegar el móvil con cualquier combinación de los controles.
  let lo = 0;
  let hi = 1;
  let velocidadMax = 1;
  for (const x0 of [rv.min, rv.max]) {
    for (const xa of [ra.min, ra.max]) {
      for (let i = 1; i <= 10; i++) {
        const t = (rt.max * i) / 10;
        const d = x0 * t + (xa * t * t) / 2;
        lo = Math.min(lo, d);
        hi = Math.max(hi, d);
        velocidadMax = Math.max(velocidadMax, Math.abs(x0 + xa * t));
      }
    }
  }
  return (
    <Pista
      nombre="mrua" titulo="Movimiento con aceleración constante" tiempo={Math.max(0, v.tiempo ?? 0)} posicion={(t) => v0 * t + (a * t * t) / 2}
      velocidad={v.velocidad_final ?? 0} velocidadMax={velocidadMax} lo={lo} hi={hi}
    />
  );
}

// ------------------------------------------------------------------ caida_libre

function CaidaLibre({ v, rango }: PropsVista) {
  const altura = Math.max(0, v.altura ?? 0);
  const tiempo = v.tiempo ?? 0;
  const e = escala(0, Math.max(rango('altura').max, altura, 1));
  const SUELO = 186;
  const aY = (h: number) => SUELO - (h / e.hi) * 156;
  const caida = SUELO - aY(altura);
  // Posiciones a intervalos iguales de tiempo: cada vez más separadas.
  const estelas = [1, 2, 3].map((k) => aY(altura * (1 - (k / 4) ** 2)));
  return (
    <Dibujo nombre="caida" alto={204} descripcion={`Caída libre desde ${numero(altura)} metros. Tarda ${numero(tiempo)} segundos y llega al suelo a ${numero(v.velocidad_final ?? 0)} metros por segundo.`}>
      <path d={`M64 ${SUELO}V${aY(e.hi) - 6}`} className="jg-v-linea jg-v-fina" />
      {e.marcas.map((m) => (
        <g key={m}>
          <path d={`M58 ${c(aY(m))}h12`} className="jg-v-linea jg-v-fina" />
          <text x="52" y={c(aY(m)) + 4} textAnchor="end" className="jg-v-texto jg-v-texto-suave">{numero(m)}</text>
        </g>
      ))}
      <text x="64" y="14" textAnchor="middle" className="jg-v-texto jg-v-texto-suave">metros</text>
      <rect x="196" y={c(aY(altura))} width="84" height={c(caida)} className="jg-v-masa" />
      <path d={`M188 ${c(aY(altura))}H282`} className="jg-v-linea jg-v-gruesa" />
      <path d={`M60 ${SUELO}H340`} className="jg-v-linea jg-v-gruesa" />
      {caida > 20 && <path d={`M172 ${c(aY(altura))}V${SUELO - 18}`} className="jg-v-guia" />}
      {caida > 40 && estelas.map((y, i) => <circle key={i} cx="172" cy={c(y - 9)} r="9" className="jg-v-huella" />)}
      <circle cx="172" cy={SUELO - 9} r="9" className="jg-v-huella" />
      <circle
        key={`${altura}-${tiempo}`} cx="172" cy={c(aY(altura) - 9)} r="9" className={`jg-v-cuerpo${caida > 0 ? ' jg-v-cae' : ''}`}
        style={{ ...variable('--jg-caida', `${c(caida)}px`), animationDuration: `${c(limitar(tiempo, 0.4, 6) / 0.7)}s` }}
      />
      {altura > 0 && <text x="238" y={c(caida >= 32 ? aY(altura) + 22 : aY(altura) - 10)} textAnchor="middle" className="jg-v-texto">{numero(altura)} m</text>}
    </Dibujo>
  );
}

// ------------------------------------------------------------------ tiro_parabolico

function TiroParabolico({ v, rango }: PropsVista) {
  const v0 = Math.max(0, v.velocidad_inicial ?? 0);
  const angulo = v.angulo ?? 0;
  const g = Math.max(v.gravedad ?? 9.8, 1e-6);
  const vMax = Math.max(rango('velocidad_inicial').max, v0, 1);
  const gMin = Math.max(Math.min(rango('gravedad').min, g), 1e-6);
  const ra = rango('angulo');
  const mejorSeno = ra.min <= 45 && ra.max >= 45 ? 1 : Math.max(Math.sin(2 * rad(ra.min)), Math.sin(2 * rad(ra.max)), 0.05);
  const alcanceMax = Math.max((vMax ** 2 * mejorSeno) / gMin, 1);
  const alturaMaxPosible = Math.max((vMax ** 2 * Math.sin(rad(ra.max)) ** 2) / (2 * gMin), 1);
  const e = escala(0, alcanceMax);
  // La misma escala en horizontal y en vertical: el ángulo se ve tal como es.
  const k = Math.min(296 / e.hi, 138 / alturaMaxPosible);
  const X0 = 36;
  const Y0 = 168;
  const vuelo = (2 * v0 * Math.sin(rad(angulo))) / g;
  const punto = (t: number) => ({
    x: X0 + v0 * Math.cos(rad(angulo)) * t * k,
    y: Y0 - (v0 * Math.sin(rad(angulo)) * t - (g * t * t) / 2) * k,
  });
  const camino = Array.from({ length: 33 }, (_, i) => punto((vuelo * i) / 32));
  const alcance = v.alcance ?? 0;
  const alturaMaxima = v.altura_maxima ?? 0;
  const cima = punto(vuelo / 2);
  const llegada = { x: X0 + alcance * k, y: Y0 };
  return (
    <Dibujo nombre="tiro" alto={204} descripcion={`Tiro parabólico con ${numero(angulo)} grados. El proyectil sube hasta ${numero(alturaMaxima)} metros y cae a ${numero(alcance)} metros.`}>
      <path d={`M16 ${Y0}H344`} className="jg-v-linea jg-v-gruesa" />
      {e.marcas.filter((m) => X0 + m * k <= 340).map((m) => (
        <g key={m}>
          <path d={`M${c(X0 + m * k)} ${Y0}v8`} className="jg-v-linea jg-v-fina" />
          <text x={c(X0 + m * k)} y={Y0 + 24} textAnchor="middle" className="jg-v-texto jg-v-texto-suave">{numero(m)}</text>
        </g>
      ))}
      <text x="344" y="14" textAnchor="end" className="jg-v-texto jg-v-texto-suave">distancias en metros</text>
      {vuelo > 0 && v0 > 0 && (
        <>
          <path d={`M${camino.map((p) => `${c(p.x)} ${c(p.y)}`).join('L')}`} className="jg-v-trayecto" />
          {[4, 8, 12, 16, 20, 24, 28].map((i) => <circle key={i} cx={c(camino[i]!.x)} cy={c(camino[i]!.y)} r="3.5" className="jg-v-huella" />)}
          {alturaMaxima * k > 26 && (
            <>
              <path d={`M${c(cima.x)} ${c(cima.y)}V${Y0}`} className="jg-v-guia" />
              <text x={c(cima.x) + 6} y={c((cima.y + Y0) / 2) + 4} className="jg-v-texto">{numero(Math.round(alturaMaxima * 10) / 10)} m</text>
            </>
          )}
          <circle cx={c(llegada.x)} cy={Y0 - 6} r="6" className="jg-v-cuerpo" />
          <path d={`M${c(llegada.x)} ${Y0 - 14}v-22`} className="jg-v-linea jg-v-fina" />
          <text x={c(limitar(llegada.x, 60, 320))} y={Y0 - 42} textAnchor="middle" className="jg-v-texto">{numero(Math.round(alcance * 10) / 10)} m</text>
        </>
      )}
      <path d={`M${X0 + 26} ${Y0}A26 26 0 0 0 ${c(X0 + 26 * Math.cos(rad(angulo)))} ${c(Y0 - 26 * Math.sin(rad(angulo)))}`} className="jg-v-linea jg-v-fina" />
      <path d={`M${X0} ${Y0}L${c(X0 + 30 * Math.cos(rad(angulo)))} ${c(Y0 - 30 * Math.sin(rad(angulo)))}`} className="jg-v-canon" />
      <circle cx={X0} cy={Y0} r="8" className="jg-v-masa" />
    </Dibujo>
  );
}

// ------------------------------------------------------------------ plano_inclinado

function PlanoInclinado({ v }: PropsVista) {
  const angulo = limitar(v.angulo ?? 0, 0, 89);
  const a = v.aceleracion ?? 0;
  const g = Math.max(v.gravedad ?? 9.8, 1e-6);
  const seno = Math.sin(rad(angulo));
  const coseno = Math.cos(rad(angulo));
  const largo = Math.min(280, 136 / Math.max(seno, 0.01));
  const base = { x: 330, y: 172 };
  const cima = { x: base.x - largo * coseno, y: base.y - largo * seno };
  const salida = { x: cima.x + largo * 0.22 * coseno, y: cima.y + largo * 0.22 * seno };
  const recorrido = largo * 0.6;
  const resbala = a > 1e-6;
  return (
    <Dibujo nombre="plano" alto={204} descripcion={`Rampa inclinada ${numero(angulo)} grados. ${resbala ? `El bloque baja con una aceleración de ${numero(a)} metros por segundo al cuadrado` : 'El bloque no resbala'}.`}>
      <path d={`M${c(cima.x)} ${c(cima.y)}L${base.x} ${base.y}H${c(cima.x)}Z`} className="jg-v-masa" />
      {(v.rozamiento ?? 0) > 0 && <path d={`M${c(cima.x)} ${c(cima.y)}L${base.x} ${base.y}`} className="jg-v-rugoso" />}
      <path d={`M16 ${base.y}H346`} className="jg-v-linea jg-v-gruesa" />
      {angulo > 0 && (
        <>
          <path d={`M${base.x - 40} ${base.y}A40 40 0 0 1 ${c(base.x - 40 * coseno)} ${c(base.y - 40 * seno)}`} className="jg-v-linea jg-v-fina" />
          <text x={c(base.x - 56 * Math.cos(rad(angulo / 2)))} y={c(base.y - 56 * Math.sin(rad(angulo / 2))) + 5} textAnchor="end" className="jg-v-texto">{numero(angulo)}°</text>
        </>
      )}
      <g
        key={`${angulo}-${a}`} className={resbala ? 'jg-v-resbala' : undefined}
        style={{
          ...variable('--jg-dx', `${c(recorrido * coseno)}px`), ...variable('--jg-dy', `${c(recorrido * seno)}px`),
          animationDuration: `${c(limitar(3.4 / Math.sqrt(Math.max(a, 0.01)), 0.9, 7))}s`,
        }}
      >
        <g transform={`translate(${c(salida.x)} ${c(salida.y)}) rotate(${c(angulo)})`}>
          <rect x="-19" y="-27" width="38" height="26" rx="4" className="jg-v-cuerpo" />
          <g transform="translate(22 -14)"><Flecha largo={(a / g) * 64} /></g>
        </g>
      </g>
      {!resbala && <text x="24" y="24" className="jg-v-texto">El bloque no resbala</text>}
    </Dibujo>
  );
}

// ------------------------------------------------------------------ energia_mecanica

function EnergiaMecanica({ v, rango }: PropsVista) {
  const altura = Math.max(0, v.altura ?? 0);
  const velocidad = v.velocidad ?? 0;
  const potencial = Math.max(0, v.energia_potencial ?? 0);
  const cinetica = Math.max(0, v.energia_cinetica ?? 0);
  const alturaMax = Math.max(rango('altura').max, altura, 1);
  const velocidadMax = Math.max(rango('velocidad').max, Math.abs(velocidad), 1);
  const masaMax = Math.max(rango('masa').max, v.masa ?? 0);
  const gMax = Math.max(rango('gravedad').max, v.gravedad ?? 0);
  const tope = Math.max(masaMax * gMax * alturaMax + (masaMax * velocidadMax ** 2) / 2, potencial + cinetica, 1);
  const SUELO = 168;
  const yBola = SUELO - 12 - (altura / alturaMax) * 124;
  const alto = (energia: number) => (energia / tope) * 124;
  const barra = (x: number, nombre: string, valor: number, partes: { alto: number; clase: string }[]) => {
    let y = SUELO;
    return (
      <g>
        {partes.map((p, i) => {
          y -= p.alto;
          return <rect key={i} x={x - 22} y={c(y)} width="44" height={c(p.alto)} className={p.clase} />;
        })}
        <text x={x} y={c(y) - 6} textAnchor="middle" className="jg-v-texto">{numero(Math.round(valor))} J</text>
        <text x={x} y={SUELO + 18} textAnchor="middle" className="jg-v-texto jg-v-texto-suave">{nombre}</text>
      </g>
    );
  };
  return (
    <Dibujo nombre="energia" alto={196} descripcion={`Un cuerpo a ${numero(altura)} metros de altura y a ${numero(velocidad)} metros por segundo. Energía potencial: ${numero(potencial)} julios. Energía cinética: ${numero(cinetica)} julios. Total: ${numero(v.energia_total ?? 0)} julios.`}>
      <path d={`M14 ${SUELO}H132`} className="jg-v-linea jg-v-gruesa" />
      <path d={`M30 ${SUELO}V26`} className="jg-v-linea jg-v-fina" />
      <path d={`M24 ${SUELO - 124}h12`} className="jg-v-linea jg-v-fina" />
      <text x="40" y={SUELO - 120} className="jg-v-texto jg-v-texto-suave">{numero(alturaMax)} m</text>
      {altura > 0 && <path d={`M70 ${c(yBola + 12)}V${SUELO}`} className="jg-v-guia" />}
      <g className="jg-v-mueve" style={{ transform: `translate(70px, ${c(yBola)}px)` }}>
        <circle r="12" className="jg-v-cuerpo" />
        <g transform="translate(16 0)"><Flecha largo={(velocidad / velocidadMax) * 44} /></g>
      </g>
      <path d={`M150 ${SUELO}H350`} className="jg-v-linea jg-v-gruesa" />
      {barra(184, 'Potencial', potencial, [{ alto: alto(potencial), clase: 'jg-v-barra-potencial' }])}
      {barra(250, 'Cinética', cinetica, [{ alto: alto(cinetica), clase: 'jg-v-barra-cinetica' }])}
      {barra(316, 'Total', potencial + cinetica, [{ alto: alto(potencial), clase: 'jg-v-barra-potencial' }, { alto: alto(cinetica), clase: 'jg-v-barra-cinetica' }])}
    </Dibujo>
  );
}

// ------------------------------------------------------------------ circuito_simple

function CircuitoSimple({ v, rango }: PropsVista) {
  const corriente = Math.max(0, v.corriente ?? 0);
  const corrienteMax = Math.max(rango('voltaje').max / Math.max(rango('resistencia').min, 1e-6), corriente, 1e-6);
  const brillo = Math.sqrt(limitar(corriente / corrienteMax, 0, 1));
  return (
    <Dibujo nombre="circuito" alto={200} descripcion={`Circuito con una pila de ${numero(v.voltaje ?? 0)} voltios y una resistencia de ${numero(v.resistencia ?? 0)} ohmios. Pasa una corriente de ${numero(corriente)} amperios${corriente > 0 ? ' y la bombilla se enciende' : ''}.`}>
      <circle cx="296" cy="100" r={c(20 + 24 * brillo)} className="jg-v-brillo" style={{ opacity: c(brillo * 0.85) }} />
      <path d="M70 88V40H140M220 40H296V82M296 118V160H70V112" className="jg-v-linea" />
      {corriente > 0 && (
        <path
          d="M70 88V40H296V160H70V112" className="jg-v-corriente"
          style={{ animationDuration: `${c(limitar(0.5 / brillo ** 2, 0.25, 5))}s` }}
        />
      )}
      <rect x="40" y="88" width="60" height="24" className="jg-v-tapa" />
      <path d="M50 88H90M60 112H80" className="jg-v-linea jg-v-gruesa" />
      <text x="36" y="96" textAnchor="end" className="jg-v-texto">+</text>
      <text x="36" y="118" textAnchor="end" className="jg-v-texto">−</text>
      <text x="100" y="105" className="jg-v-texto">{numero(v.voltaje ?? 0)} V</text>
      <rect x="136" y="28" width="88" height="24" className="jg-v-tapa" />
      <path d="M140 40l7-10 13 20 13-20 13 20 13-20 13 20 8-10" className="jg-v-linea" />
      <text x="180" y="20" textAnchor="middle" className="jg-v-texto">{numero(v.resistencia ?? 0)} Ω</text>
      <circle cx="296" cy="100" r="18" className={corriente > 0 ? 'jg-v-acento' : 'jg-v-caja'} />
      <path d="M286 106l6-12 4 10 4-10 6 12" className="jg-v-linea jg-v-fina" />
      <circle cx="180" cy="160" r="17" className="jg-v-caja" />
      <text x="180" y="165" textAnchor="middle" className="jg-v-texto">A</text>
      <text x="180" y="195" textAnchor="middle" className="jg-v-texto">{numero(Math.round(corriente * 100) / 100)} A</text>
    </Dibujo>
  );
}

// ------------------------------------------------------------------ mezcla_ph

const colorPh = (ph: number) => `hsl(${Math.round((limitar(ph, 0, 14) / 14) * 270)} 72% 52%)`;

function MezclaPh({ v, rango }: PropsVista) {
  const acido = Math.max(0, v.volumen_acido ?? 0);
  const baseVol = Math.max(0, v.volumen_base ?? 0);
  const ph = v.ph ?? 7;
  const acidoMax = Math.max(rango('volumen_acido').max, acido, 1);
  const baseMax = Math.max(rango('volumen_base').max, baseVol, 1);
  const total = acido + baseVol;
  const nivel = (total / (acidoMax + baseMax)) * 100;
  const caracter = Math.abs(ph - 7) < 0.005 ? 'neutro' : ph < 7 ? 'ácido' : 'básico';
  const xPh = 44 + (limitar(ph, 0, 14) / 14) * 272;
  const tubo = (x: number, nombre: string, volumen: number, maximo: number, clase: string) => (
    <g>
      <rect x={x - 11} y={c(128 - (volumen / maximo) * 84)} width="22" height={c((volumen / maximo) * 84)} className={clase} />
      <path d={`M${x - 11} 40V120a11 11 0 0 0 22 0V40`} className="jg-v-linea" />
      <text x={x} y="30" textAnchor="middle" className="jg-v-texto">{nombre}</text>
      <text x={x} y="148" textAnchor="middle" className="jg-v-texto jg-v-texto-suave">{numero(volumen)} mL</text>
    </g>
  );
  return (
    <Dibujo nombre="ph" alto={206} descripcion={`Mezcla de ${numero(acido)} mililitros de ácido y ${numero(baseVol)} mililitros de base. El pH es ${numero(Math.round(ph * 100) / 100)}: ${caracter}.`}>
      {tubo(56, 'Ácido', acido, acidoMax, 'jg-v-liquido-acido')}
      {tubo(304, 'Base', baseVol, baseMax, 'jg-v-liquido-base')}
      {total > 0 && <rect x="126" y={c(140 - nivel)} width="108" height={c(nivel)} className="jg-v-liquido" style={{ fill: colorPh(ph) }} />}
      <path d="M118 40h8V132a8 8 0 0 0 8 8h92a8 8 0 0 0 8-8V40h8" className="jg-v-linea" />
      <text x="180" y="20" textAnchor="middle" className="jg-v-texto jg-v-texto-grande">pH {numero(Math.round(ph * 100) / 100)} · {caracter}</text>
      {Array.from({ length: 14 }, (_, i) => <rect key={i} x={c(44 + (i * 272) / 14)} y="166" width={c(272 / 14 + 0.5)} height="12" style={{ fill: colorPh(i + 0.5) }} />)}
      <rect x="44" y="166" width="272" height="12" className="jg-v-linea jg-v-fina" />
      <path d={`M${c(xPh)} 164l-7-10h14z`} className="jg-v-marcador" />
      <text x="44" y="198" textAnchor="middle" className="jg-v-texto jg-v-texto-suave">0</text>
      <text x="180" y="198" textAnchor="middle" className="jg-v-texto jg-v-texto-suave">7</text>
      <text x="316" y="198" textAnchor="middle" className="jg-v-texto jg-v-texto-suave">14</text>
    </Dibujo>
  );
}

// ------------------------------------------------------------------ estados_materia

const PARTICULAS = Array.from({ length: 12 }, (_, i) => {
  const azar = (semilla: number) => {
    const x = Math.sin((i + 1) * semilla) * 10000;
    return x - Math.floor(x);
  };
  return {
    solido: { x: 187 + (i % 4) * 22, y: 158 - Math.floor(i / 4) * 22 },
    liquido: { x: 150 + ((i * 5) % 12) * 12.6 + azar(12.9) * 6, y: 132 + azar(78.2) * 30 },
    gas: { x: 156 + (i % 4) * 40 + azar(37.7) * 16, y: 54 + Math.floor(i / 4) * 42 + azar(91.3) * 20 },
  };
});
const NOMBRE_ESTADO = ['Sólido: hielo', 'Líquido: agua', 'Gas: vapor de agua'] as const;
const CLAVE_ESTADO = ['solido', 'liquido', 'gas'] as const;

function EstadosMateria({ v, rango }: PropsVista) {
  const temperatura = v.temperatura ?? 0;
  const estado = limitar(Math.round(v.estado ?? 1), 0, 2);
  const forma = CLAVE_ESTADO[estado]!;
  const r = rango('temperatura');
  const [min, max] = r.max > r.min ? [Math.min(r.min, 0), Math.max(r.max, 100)] : [-30, 130];
  const aY = (t: number) => 156 - ((limitar(t, min, max) - min) / (max - min)) * 124;
  return (
    <Dibujo nombre="estados" alto={196} descripcion={`Agua a ${numero(temperatura)} grados. ${NOMBRE_ESTADO[estado]}.`}>
      <rect x="46" y="26" width="16" height="136" rx="8" className="jg-v-caja" />
      <rect x="50" y={c(aY(temperatura))} width="8" height={c(164 - aY(temperatura))} className="jg-v-mercurio jg-v-crece" />
      <circle cx="54" cy="170" r="13" className="jg-v-mercurio" />
      {[0, 100].map((t) => (
        <g key={t}>
          <path d={`M62 ${c(aY(t))}h10`} className="jg-v-linea jg-v-fina" />
          <text x="76" y={c(aY(t)) + 4} className="jg-v-texto jg-v-texto-suave">{t} °C</text>
        </g>
      ))}
      <text x="222" y="22" textAnchor="middle" className="jg-v-texto jg-v-texto-grande">{NOMBRE_ESTADO[estado]}</text>
      <rect x="140" y="118" width="164" height="56" className="jg-v-agua" style={{ opacity: estado === 1 ? 1 : 0 }} />
      <rect x="173" y="100" width="94" height="72" rx="6" className="jg-v-hielo" style={{ opacity: estado === 0 ? 1 : 0 }} />
      <path d="M136 36h4V166a8 8 0 0 0 8 8h148a8 8 0 0 0 8-8V36h4" className="jg-v-linea" />
      {PARTICULAS.map((p, i) => (
        <g key={i} className="jg-v-particula" style={{ transform: `translate(${c(p[forma].x)}px, ${c(p[forma].y)}px)` }}>
          <circle
            r="7" className={`jg-v-molecula jg-v-vibra-${forma}`}
            style={{ animationDelay: `${-(i * 0.37) % 2}s`, animationDuration: `${c(limitar(1.6 - (temperatura - min) / (max - min), 0.5, 1.6))}s` }}
          />
        </g>
      ))}
    </Dibujo>
  );
}

// ------------------------------------------------------------------ cadena_trofica

function CadenaTrofica({ v, rango }: PropsVista) {
  const productores = Math.max(0, v.productores ?? 0);
  const maximo = Math.max(rango('productores').max, productores, 1);
  // El ancho crece con la raíz de la cantidad: si no, los eslabones de arriba no se verían.
  const ancho = (cantidad: number) => (cantidad > 0 ? Math.max(6, 190 * Math.sqrt(cantidad / maximo)) : 0);
  const niveles = [
    { y: 14, uno: 'Consumidores', dos: 'secundarios', valor: v.consumidores_secundarios ?? 0, clase: 'jg-v-nivel-3' },
    { y: 70, uno: 'Consumidores', dos: 'primarios', valor: v.consumidores_primarios ?? 0, clase: 'jg-v-nivel-2' },
    { y: 126, uno: 'Productores', dos: '', valor: productores, clase: 'jg-v-nivel-1' },
  ];
  const cuenta = (n: number) => numero(Math.round(n * 10) / 10);
  return (
    <Dibujo nombre="cadena" alto={190} descripcion={`Pirámide trófica. Productores: ${cuenta(productores)}. Consumidores primarios: ${cuenta(niveles[1]!.valor)}. Consumidores secundarios: ${cuenta(niveles[0]!.valor)}.`}>
      <path d="M8 178H206" className="jg-v-linea jg-v-gruesa" />
      {niveles.map((n) => (
        <g key={n.y}>
          <rect x="12" y={n.y} width="190" height="50" rx="6" className="jg-v-hueco" />
          <rect x={c(107 - ancho(n.valor) / 2)} y={n.y} width={c(ancho(n.valor))} height="50" rx="5" className={`${n.clase} jg-v-ensancha`} />
          <text x="214" y={n.y + 16} className="jg-v-texto jg-v-texto-suave">{n.uno}</text>
          {n.dos && <text x="214" y={n.y + 30} className="jg-v-texto jg-v-texto-suave">{n.dos}</text>}
          <text x="214" y={n.y + (n.dos ? 47 : 36)} className="jg-v-texto jg-v-texto-grande">{cuenta(n.valor)}</text>
        </g>
      ))}
    </Dibujo>
  );
}

/** Vista de cada modelo. Un modelo del registro sin vista se juega igual, solo con deslizadores y lecturas. */
export const VISTAS: Record<string, ComponentType<PropsVista> | undefined> = {
  balanza_ecuaciones: Balanza,
  movimiento_rectilineo_uniforme: MovimientoUniforme,
  movimiento_acelerado: MovimientoAcelerado,
  caida_libre: CaidaLibre,
  tiro_parabolico: TiroParabolico,
  plano_inclinado: PlanoInclinado,
  energia_mecanica: EnergiaMecanica,
  circuito_simple: CircuitoSimple,
  mezcla_ph: MezclaPh,
  estados_materia: EstadosMateria,
  cadena_trofica: CadenaTrofica,
};
