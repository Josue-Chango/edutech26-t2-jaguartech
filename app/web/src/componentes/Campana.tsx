// La campana de avisos. La usan las tres zonas (docente, psicólogo y estudiante): cada cuenta ve los suyos.
// Parte de los avisos los crea el servidor al momento; los recordatorios, las alertas de ayuda y el resumen
// semanal los reparte la automatización (n8n). Ver compartido/api-avisos.ts.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { Aviso, Avisos } from '../../../compartido/api-avisos.ts';
import './campana.css';

const CADA_MS = 20_000;

async function pedirAvisos(): Promise<Avisos | null> {
  try {
    const r = await fetch('/api/avisos');
    return r.ok ? ((await r.json()) as Avisos) : null;
  } catch {
    return null;
  }
}

function hace(fecha: string): string {
  const minutos = Math.max(0, Math.round((Date.now() - new Date(fecha).getTime()) / 60_000));
  if (minutos < 1) return 'ahora';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.round(horas / 24);
  return dias === 1 ? 'ayer' : `hace ${dias} días`;
}

export function Campana() {
  const [datos, setDatos] = useState<Avisos | null>(null);
  const [abierta, setAbierta] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const idPanel = useId();

  const cargar = useCallback(async () => {
    const nuevos = await pedirAvisos();
    if (nuevos) setDatos(nuevos);
  }, []);

  useEffect(() => {
    void cargar();
    const reloj = window.setInterval(() => {
      if (!document.hidden) void cargar();
    }, CADA_MS);
    return () => window.clearInterval(reloj);
  }, [cargar]);

  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAbierta(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierta(false);
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierta]);

  async function alternar() {
    const abrir = !abierta;
    setAbierta(abrir);
    if (abrir && datos?.sin_leer) {
      // Se marcan como leídos en el servidor, pero en esta apertura siguen viéndose destacados.
      setDatos({ ...datos, sin_leer: 0 });
      try {
        await fetch('/api/avisos/leidos', { method: 'POST' });
      } catch {
        // Si falla, volverán a aparecer como nuevos en la siguiente carga.
      }
    }
  }

  const sinLeer = datos?.sin_leer ?? 0;
  const avisos: Aviso[] = datos?.avisos ?? [];

  return (
    <div className="campana" ref={raiz}>
      <button
        type="button"
        className="campana-boton"
        aria-expanded={abierta}
        aria-controls={idPanel}
        aria-label={sinLeer ? `Avisos: ${sinLeer} sin leer` : 'Avisos'}
        title="Avisos"
        onClick={() => void alternar()}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9Z" />
          <path d="M10 20a2.2 2.2 0 0 0 4 0" />
        </svg>
        {sinLeer > 0 && <span className="campana-cuenta" aria-hidden="true">{sinLeer > 9 ? '9+' : sinLeer}</span>}
      </button>

      {abierta && (
        <div className="campana-panel" id={idPanel} role="region" aria-label="Avisos">
          <p className="campana-titulo">Avisos</p>
          {avisos.length === 0 ? (
            <p className="campana-vacio">No tienes avisos por ahora.</p>
          ) : (
            <ul className="campana-lista">
              {avisos.map((a) => {
                const cuerpo = (
                  <>
                    <span className="campana-aviso-titulo">{a.titulo}</span>
                    {a.texto && <span className="campana-aviso-texto">{a.texto}</span>}
                    <span className="campana-aviso-hora">{hace(a.creado_en)}</span>
                  </>
                );
                const clase = `campana-aviso${a.leido ? '' : ' campana-aviso-nuevo'}${a.importante ? ' campana-aviso-importante' : ''}`;
                return (
                  <li key={a.id}>
                    {a.enlace ? (
                      <a className={clase} href={`#${a.enlace}`} onClick={() => setAbierta(false)}>{cuerpo}</a>
                    ) : (
                      <div className={clase}>{cuerpo}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
