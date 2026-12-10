// Portada de Wiñay: tres caminos (docente, psicólogo, estudiante) y el formulario de correo y contraseña.
// La sesión viaja en una cookie que pone el servidor: aquí no se guarda nada en el navegador.
import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { UsuarioSesion } from '../../../compartido/api-escuela.ts';
import * as api from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { Ficha, IlustracionCabecera } from '../componentes/Ilustraciones.tsx';
import type { NombreDibujo, TonoFicha } from '../componentes/Ilustraciones.tsx';
import { enlaces, useTitulo } from '../rutas.ts';
import './entrar.css';

type RolConCorreo = 'docente' | 'psicologo';

const CAMINOS: Record<RolConCorreo, { titulo: string; detalle: string; dibujo: NombreDibujo; tono: TonoFicha; encabezado: string }> = {
  docente: {
    titulo: 'Soy docente',
    detalle: 'Materiales, juegos, tareas y seguimiento de tu clase',
    dibujo: 'birrete',
    tono: 'oro',
    encabezado: 'Entrar como docente',
  },
  psicologo: {
    titulo: 'Soy psicólogo o psicóloga',
    detalle: 'Bandeja de bienestar estudiantil del colegio',
    dibujo: 'apoyo',
    tono: 'rosa',
    encabezado: 'Entrar como psicólogo o psicóloga',
  },
};

interface Props {
  /** El servidor todavía no tiene inicio de sesión: se avisa y se deja pasar al panel. */
  sinCuentas: boolean;
  onEntrar: (usuario: UsuarioSesion) => void;
  /** Rol preseleccionado desde la ruta (#/entrar?rol=docente): abre su formulario directamente. */
  rolInicial?: RolConCorreo | null;
}

export function PantallaEntrar({ sinCuentas, onEntrar, rolInicial = null }: Props) {
  useTitulo('Entrar');
  const [rol, setRol] = useState<RolConCorreo | null>(rolInicial);
  const panel = useRef<HTMLElement>(null);
  const primeraVez = useRef(true);

  // Al cambiar de paso, la lectura empieza en el encabezado del paso nuevo.
  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    if (rol === null) panel.current?.querySelector<HTMLElement>('h1')?.focus();
  }, [rol]);

  return (
    <div className="entrar">
      <main className="entrar-interior">
        <header className="entrar-marca">
          <p className="entrar-logo">
            <span className="marca-icono entrar-moneda" aria-hidden="true">
              <Icono nombre="birrete" tamano={34} />
            </span>
            <span className="entrar-nombre">Wiñay</span>
          </p>
          <p className="entrar-lema">Aprender jugando, con los materiales de tu propia clase.</p>
          <div className="entrar-dibujo">
            <IlustracionCabecera />
          </div>
        </header>

        <section className="entrar-panel" ref={panel} aria-labelledby="entrar-titulo">
          {rol === null ? (
            <>
              <h1 id="entrar-titulo" tabIndex={-1}>
                ¿Cómo quieres entrar?
              </h1>
              {sinCuentas && (
                <Aviso tono="info" titulo="Las cuentas todavía no están activas en este servidor">
                  <p>Mientras tanto, el panel del docente se abre sin contraseña.</p>
                  <a className="boton" href={enlaces.inicio}>
                    Abrir el panel del docente
                  </a>
                </Aviso>
              )}
              <ul className="entrar-caminos">
                {(Object.keys(CAMINOS) as RolConCorreo[]).map((clave) => {
                  const camino = CAMINOS[clave];
                  return (
                    <li key={clave}>
                      <button type="button" className={`camino camino-${camino.tono}`} onClick={() => setRol(clave)}>
                        <Ficha dibujo={camino.dibujo} tono={camino.tono} tamano={60} />
                        <span className="camino-cuerpo">
                          <span className="camino-titulo">{camino.titulo}</span>
                          <span className="camino-detalle">{camino.detalle}</span>
                        </span>
                        <Icono nombre="derecha" tamano={24} />
                      </button>
                    </li>
                  );
                })}
                <li>
                  <a className="camino camino-cian" href={enlaces.estudiante}>
                    <Ficha dibujo="estudiante" tono="cian" tamano={60} />
                    <span className="camino-cuerpo">
                      <span className="camino-titulo">Soy estudiante</span>
                      <span className="camino-detalle">Entra con el código de tu curso, tu nombre y tu PIN</span>
                    </span>
                    <Icono nombre="derecha" tamano={24} />
                  </a>
                </li>
              </ul>
              <p className="entrar-nota">
                <Icono nombre="candado" tamano={18} />
                <span>Las cuentas de docentes y psicólogos las crea la administración del colegio.</span>
              </p>
            </>
          ) : (
            <FormularioEntrar key={rol} rol={rol} onVolver={() => setRol(null)} onCambiarRol={setRol} onEntrar={onEntrar} />
          )}
        </section>
      </main>
    </div>
  );
}

interface PropsFormulario {
  rol: RolConCorreo;
  onVolver: () => void;
  /** La cuenta era del otro rol: se ofrece ir a su formulario. */
  onCambiarRol: (rol: RolConCorreo) => void;
  onEntrar: (usuario: UsuarioSesion) => void;
}

function FormularioEntrar({ rol, onVolver, onCambiarRol, onEntrar }: PropsFormulario) {
  const id = useId();
  const camino = CAMINOS[rol];
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [falta, setFalta] = useState<string | null>(null);
  const [verClave, setVerClave] = useState(false);
  /** El formulario correcto, cuando la cuenta resultó ser del otro rol. */
  const [otroRol, setOtroRol] = useState<RolConCorreo | null>(null);
  const campoCorreo = useRef<HTMLInputElement>(null);
  const campoClave = useRef<HTMLInputElement>(null);

  useEffect(() => {
    campoCorreo.current?.focus();
  }, []);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    setError(null);
    setOtroRol(null);
    if (!correo.trim()) {
      setFalta('Escribe tu correo.');
      campoCorreo.current?.focus();
      return;
    }
    if (!clave) {
      setFalta('Escribe tu contraseña.');
      campoClave.current?.focus();
      return;
    }
    setFalta(null);
    setEnviando(true);
    try {
      onEntrar(await api.entrar(correo.trim(), clave, rol));
    } catch (fallo) {
      if (fallo instanceof api.FalloApi && fallo.codigo === 'rol_distinto') setOtroRol(rol === 'docente' ? 'psicologo' : 'docente');
      // 401 y 429 traen el mensaje del servidor, que no dice si falló el correo o la contraseña.
      setError(api.mensajeDeError(fallo));
      setClave('');
      setEnviando(false);
      campoClave.current?.focus();
    }
  }

  return (
    <form className="entrar-formulario" onSubmit={(evento) => void enviar(evento)} noValidate>
      <button type="button" className="volver" disabled={enviando} onClick={onVolver}>
        <Icono nombre="volver" />
        Elegir otro camino
      </button>
      <div className="entrar-rol">
        <Ficha dibujo={camino.dibujo} tono={camino.tono} tamano={56} />
        <h1 id="entrar-titulo">{camino.encabezado}</h1>
      </div>

      <div className="campo">
        <label htmlFor={`${id}-correo`}>Correo</label>
        <div className="con-icono">
          <Icono nombre="correo" />
          <input
            ref={campoCorreo}
            id={`${id}-correo`}
            type="email"
            name="correo"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={correo}
            readOnly={enviando}
            onChange={(evento) => setCorreo(evento.target.value)}
          />
        </div>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-clave`}>Contraseña</label>
        <div className="con-icono">
          <Icono nombre="candado" />
          <input
            ref={campoClave}
            id={`${id}-clave`}
            type={verClave ? 'text' : 'password'}
            name="clave"
            autoComplete="current-password"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={clave}
            readOnly={enviando}
            onChange={(evento) => setClave(evento.target.value)}
          />
          <button
            type="button"
            className={`ver-clave${verClave ? ' ver-clave-activa' : ''}`}
            aria-pressed={verClave}
            aria-label="Mostrar la contraseña"
            title={verClave ? 'Ocultar la contraseña' : 'Mostrar la contraseña'}
            onClick={() => setVerClave((ahora) => !ahora)}
          >
            <Icono nombre="ojo" tamano={22} />
          </button>
        </div>
      </div>

      {falta && (
        <p className="campo-error" role="alert">
          {falta}
        </p>
      )}
      {error && (
        <Aviso titulo="No se pudo entrar">
          <p>{error}</p>
          {otroRol && (
            <button type="button" className="boton" onClick={() => onCambiarRol(otroRol)}>
              Ir a «{CAMINOS[otroRol].titulo}»
            </button>
          )}
        </Aviso>
      )}

      <button type="submit" className="ek-boton entrar-enviar" disabled={enviando}>
        {enviando ? 'Entrando…' : 'Entrar'}
      </button>
      <p className="ayuda">Si olvidaste tu contraseña, pídele a la administración del colegio que la restablezca.</p>
    </form>
  );
}
