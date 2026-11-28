// Página de prueba del motor: carga <Reproductor> en vista previa con los juegos de ejemplos.ts.
// Con ?servidor=1 simula el modo partida (resultado decidido fuera, con retardo); ?falla=1 hace
// fallar la primera comprobación de cada desafío para ver el aviso de red; ?nivel=2&desafio=d5
// empieza en ese punto (la propiedad `inicio`).

import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { evaluar } from '../../../compartido/evaluar.ts';
import type { PropsReproductor, ResumenDesafio } from '../../../compartido/juego.ts';
import { EJEMPLOS } from './ejemplos.ts';
import { Reproductor } from './Reproductor.tsx';

const consulta = new URLSearchParams(location.search);
const conServidor = consulta.has('servidor');
const conFallo = consulta.has('falla');
const inicio = consulta.has('nivel') ? { nivel: Number(consulta.get('nivel')), desafio_id: consulta.get('desafio') ?? undefined } : undefined;

// Una "página del cuaderno" dibujada aquí mismo, con los rótulos escritos: las zonas deben taparlos.
const PLANTA = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#fdfbf3"/>'
  + '<path d="M0 232h400v68H0z" fill="#d9c3a0"/><path d="M200 232V96" stroke="#3f8f4a" stroke-width="9" fill="none"/>'
  + '<path d="M200 170c-52-34-92-24-104 6 38 20 76 16 104-6zM200 142c40-30 76-26 92 0-30 22-64 22-92 0z" fill="#58b368"/>'
  + '<circle cx="200" cy="74" r="22" fill="#f2b632"/><g fill="#e8603c"><circle cx="200" cy="40" r="15"/><circle cx="232" cy="62" r="15"/><circle cx="222" cy="100" r="15"/><circle cx="178" cy="100" r="15"/><circle cx="168" cy="62" r="15"/></g>'
  + '<path d="M200 232c-20 22-38 30-56 50M200 232c4 24 0 40 6 62M200 232c22 18 40 30 60 44" stroke="#8a5a33" stroke-width="5" fill="none"/>'
  + '<g font-family="Segoe UI, sans-serif" font-size="22" fill="#b3261e"><text x="250" y="46">FLOR</text><text x="44" y="142">HOJA</text><text x="262" y="178">TALLO</text><text x="56" y="272">RAIZ</text></g></svg>',
)}`;

const resolverRecurso: PropsReproductor['resolverRecurso'] = (recurso) => (recurso === 'material:demo-planta' ? PLANTA : null);

function Demo() {
  const [indice, setIndice] = useState(() => Math.max(0, Math.min(EJEMPLOS.length - 1, Number(consulta.get('juego') ?? 0) || 0)));
  const [vuelta, setVuelta] = useState(0);
  const [resumen, setResumen] = useState<{ completo: boolean; desafios: ResumenDesafio[] } | null>(null);
  const { juego } = EJEMPLOS[indice]!;

  const intentos = new Map<string, number>();
  const yaFallo = new Set<string>();
  const alIntentar: PropsReproductor['alIntentar'] = async (desafio, respuesta) => {
    await new Promise((listo) => setTimeout(listo, 700));
    if (conFallo && !yaFallo.has(desafio.id)) {
      yaFallo.add(desafio.id);
      throw new Error('Sin conexión (simulado)');
    }
    const intento = (intentos.get(desafio.id) ?? 0) + 1;
    intentos.set(desafio.id, intento);
    return { ...evaluar(desafio, respuesta), intento, intentos_restantes: Math.max(0, juego.puntuacion.intentos_por_desafio - intento) };
  };

  return (
    <div className="demo-marco">
      <div className="demo-barra">
        <label htmlFor="demo-juego">Juego de ejemplo</label>
        <select
          id="demo-juego" value={indice}
          onChange={(e) => {
            setIndice(Number(e.target.value));
            setResumen(null);
            setVuelta((v) => v + 1);
          }}
        >
          {EJEMPLOS.map((e, i) => <option key={e.juego.id} value={i}>{e.nombre}</option>)}
        </select>
        <button type="button" onClick={() => { setResumen(null); setVuelta((v) => v + 1); }}>Reiniciar</button>
        <span>{conServidor ? 'Modo partida simulado' : 'Vista previa'}{conFallo ? ' · con fallo de red' : ''}</span>
      </div>
      <Reproductor
        key={`${juego.id}-${vuelta}`}
        juego={juego}
        modo={conServidor ? 'partida' : 'vista_previa'}
        resolverRecurso={resolverRecurso}
        alIntentar={conServidor || conFallo ? alIntentar : undefined}
        alTerminar={setResumen}
        inicio={inicio}
        nombreJugador={conServidor ? 'Killa' : undefined}
      />
      {resumen && (
        <pre id="demo-resumen" className="demo-resumen">
          {JSON.stringify(resumen, null, 2)}
        </pre>
      )}
    </div>
  );
}

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Falta el elemento #raiz');
// Al recargar en caliente este módulo se vuelve a ejecutar: se reutiliza la raíz ya creada.
const almacen = window as unknown as { jgRaizDemo?: Root };
almacen.jgRaizDemo ??= createRoot(raiz);
almacen.jgRaizDemo.render(
  <StrictMode>
    <Demo />
  </StrictMode>,
);
