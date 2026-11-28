// Configurar un juego nuevo: la IA sugiere el tipo de juego; el docente decide y ajusta.
import { useCallback, useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import type { Extraccion, Grado, Materia, MaterialDetalle } from '../../../compartido/api.ts';
import type { ConfiguracionJuego, PlantillaDisponible } from '../../../compartido/api-juegos.ts';
import { ESCENARIOS, NOMBRE_ESCENARIO } from '../../../compartido/juego.ts';
import type { Escenario, PlantillaClave } from '../../../compartido/juego.ts';
import * as api from '../api.ts';
import type { ErrorVisible } from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { SelectorGrado } from '../componentes/CamposMaterial.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { enlaces, ir, useTitulo } from '../rutas.ts';
import { NOMBRE_DIFICULTAD } from '../textos.ts';
import { CampoNumero, CampoTexto, Selector } from './campos.tsx';

interface Datos {
  material: MaterialDetalle;
  extraccion: Extraccion | null;
  plantillas: PlantillaDisponible[];
}

export function PantallaConfigurar({ id }: { id: string }) {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  useTitulo('Crear juego');

  const cargar = useCallback(async () => {
    setErrorCarga(null);
    try {
      const [material, extraccion, plantillas] = await Promise.all([api.obtenerMaterial(id), api.obtenerExtraccion(id), api.listarPlantillas()]);
      setDatos({ material, extraccion, plantillas });
    } catch (error) {
      setErrorCarga(api.mensajeDeError(error));
    }
  }, [id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const volver = (
    <a className="volver" href={enlaces.material(id)}>
      <Icono nombre="volver" />
      Volver al material
    </a>
  );

  if (!datos) {
    return (
      <>
        {volver}
        {errorCarga ? (
          <Aviso titulo="No se pudo preparar la creación del juego">
            <p>{errorCarga}</p>
            <button type="button" className="boton" onClick={() => void cargar()}>
              Volver a intentar
            </button>
          </Aviso>
        ) : (
          <p className="cargando" role="status">
            Preparando las opciones…
          </p>
        )}
      </>
    );
  }

  if (datos.material.estado !== 'contenido_confirmado' || !datos.extraccion) {
    return (
      <>
        {volver}
        <section className="vacio">
          <h1>Todavía no se puede crear un juego</h1>
          <p>Los juegos se generan a partir del contenido que tú confirmas. Revisa y confirma primero lo que se leyó de este material.</p>
          <a className="boton boton-principal" href={enlaces.material(id)}>
            Ir al material
          </a>
        </section>
      </>
    );
  }

  return (
    <>
      {volver}
      <header className="titulo-pantalla">
        <h1>Crear juego</h1>
        <p className="titulo-datos">{datos.material.titulo}</p>
      </header>
      <Formulario material={datos.material} extraccion={datos.extraccion} plantillas={datos.plantillas} />
    </>
  );
}

const ESCENARIO_POR_MATERIA: Partial<Record<Materia, Escenario>> = {
  matematicas: 'taller',
  ciencias_naturales: 'selva',
  fisica: 'espacio',
  quimica: 'laboratorio',
  lengua_literatura: 'biblioteca_antigua',
  estudios_sociales: 'biblioteca_antigua',
  ingles: 'oceano',
};

const DIFICULTADES = NOMBRE_DIFICULTAD.map((nombre, indice) => [indice + 1, nombre] as const);
const OPCIONES_ESCENARIO = ESCENARIOS.map((clave) => [clave, NOMBRE_ESCENARIO[clave]] as const);

/** Límites del contrato (ConfiguracionJuego) y del esquema del juego para las recompensas. */
const LIMITES = {
  duracion_min: [5, 30],
  numero_niveles: [1, 5],
  desafios_por_nivel: [2, 6],
  xp_base: [0, 1000],
  monedas_base: [0, 500],
} as const;

interface PropsFormulario {
  material: MaterialDetalle;
  extraccion: Extraccion;
  plantillas: PlantillaDisponible[];
}

function Formulario({ material, extraccion, plantillas }: PropsFormulario) {
  const idGrupo = useId();
  const objetivos = extraccion.objetivos_aprendizaje;

  // Sugerencias de la IA que existen en el catálogo, en su orden. La primera disponible viene elegida.
  const motivos = new Map<PlantillaClave, string>();
  for (const sugerencia of extraccion.propuesta) {
    const plantilla = plantillas.find((candidata) => candidata.clave === sugerencia.plantilla);
    if (plantilla && !motivos.has(plantilla.clave)) motivos.set(plantilla.clave, sugerencia.motivo);
  }
  // Tres grupos para que la lista se recorra bien en el teléfono: lo sugerido a la vista, el resto de lo
  // disponible plegado y, al final, lo que todavía no se puede elegir.
  const sugeridas = [...motivos.keys()].flatMap((clave) => plantillas.find((plantilla) => plantilla.clave === clave && plantilla.disponible) ?? []);
  const otras = plantillas.filter((plantilla) => plantilla.disponible && !motivos.has(plantilla.clave));
  const proximas = plantillas.filter((plantilla) => !plantilla.disponible);
  const inicial = [...sugeridas, ...otras][0]?.clave ?? null;

  const [plantilla, setPlantilla] = useState<PlantillaClave | null>(inicial);
  const [verOtras, setVerOtras] = useState(false);
  const [dificultad, setDificultad] = useState(2);
  const [duracion, setDuracion] = useState(15);
  const [niveles, setNiveles] = useState(2);
  const [desafios, setDesafios] = useState(3);
  const [objetivoIds, setObjetivoIds] = useState<string[]>(() => objetivos.map((objetivo) => objetivo.id));
  const [escenario, setEscenario] = useState<Escenario>((material.materia && ESCENARIO_POR_MATERIA[material.materia]) || 'laboratorio');
  const [guia, setGuia] = useState('');
  const [xp, setXp] = useState(100);
  const [monedas, setMonedas] = useState(30);
  const [grado, setGrado] = useState<Grado>(extraccion.clasificacion.grado.valor ?? material.grado ?? { etapa: 'EGB', nivel: 5 });
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorVisible | null>(null);

  function fuera(valor: number, [min, max]: readonly [number, number]): boolean {
    return !Number.isInteger(valor) || valor < min || valor > max;
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    const faltas: string[] = [];
    if (!plantilla) faltas.push('Elige un tipo de juego.');
    if (fuera(duracion, LIMITES.duracion_min)) faltas.push('La duración va de 5 a 30 minutos.');
    if (fuera(niveles, LIMITES.numero_niveles)) faltas.push('El juego puede tener de 1 a 5 niveles.');
    if (fuera(desafios, LIMITES.desafios_por_nivel)) faltas.push('Cada nivel puede tener de 2 a 6 desafíos.');
    if (objetivos.length > 0 && objetivoIds.length === 0) faltas.push('Marca al menos un objetivo para trabajar.');
    if (fuera(xp, LIMITES.xp_base)) faltas.push('La experiencia va de 0 a 1000 puntos.');
    if (fuera(monedas, LIMITES.monedas_base)) faltas.push('Las monedas van de 0 a 500.');
    if (faltas.length > 0 || !plantilla) {
      setError({ mensaje: 'Antes de generar el juego, revisa esto:', detalles: faltas });
      return;
    }

    const configuracion: ConfiguracionJuego = {
      plantilla,
      dificultad,
      duracion_min: duracion,
      numero_niveles: niveles,
      desafios_por_nivel: desafios,
      // Vacío significa "todos" en el contrato.
      objetivo_ids: objetivoIds.length === objetivos.length ? [] : objetivos.filter((objetivo) => objetivoIds.includes(objetivo.id)).map((objetivo) => objetivo.id),
      escenario,
      nombre_guia: guia.trim() || null,
      recompensas: { xp_base: xp, monedas_base: monedas },
      grado,
    };

    setEnviando(true);
    setError(null);
    try {
      const juego = await api.crearJuego(material.id, configuracion);
      ir(enlaces.juego(juego.id));
    } catch (fallo) {
      setError(api.errorVisible(fallo));
      setEnviando(false);
    }
  }

  function tarjeta(opcion: PlantillaDisponible) {
    const motivo = motivos.get(opcion.clave);
    const elegida = plantilla === opcion.clave;
    return (
      <label key={opcion.clave} className={`plantilla${elegida ? ' plantilla-elegida' : ''}`}>
        <input
          type="radio"
          name={`${idGrupo}-plantilla`}
          value={opcion.clave}
          checked={elegida}
          disabled={enviando}
          onChange={() => setPlantilla(opcion.clave)}
        />
        <span className="plantilla-cuerpo">
          <span className="plantilla-nombre">
            {opcion.nombre}
            {motivo !== undefined && <span className="etiqueta etiqueta-ia">Sugerido</span>}
          </span>
          <span className="plantilla-como">{opcion.como_ensena}</span>
          {motivo && motivo.trim() !== opcion.como_ensena.trim() && <span className="plantilla-motivo">Por qué se sugiere: {motivo}</span>}
        </span>
      </label>
    );
  }

  // Si el tipo elegido está en el grupo plegable, su nombre se lee en el rótulo aunque el grupo esté cerrado.
  const elegidaEntreOtras = otras.find((opcion) => opcion.clave === plantilla);

  return (
    <form className="formulario" onSubmit={(evento) => void enviar(evento)} noValidate>
      <section className="hoja" aria-labelledby="conf-tipo">
        <h2 id="conf-tipo">Tipo de juego</h2>
        {extraccion.simulada && (
          <Aviso tono="info" titulo="Modo de demostración">
            <p>El contenido de este material es de ejemplo, así que el juego se generará por reglas y sin IA.</p>
          </Aviso>
        )}
        {!inicial && (
          <Aviso tono="atencion" titulo="Ahora mismo no hay ningún tipo de juego disponible">
            <p>Vuelve a intentarlo más tarde.</p>
          </Aviso>
        )}
        <fieldset className="plantillas-grupos">
          <legend className="oculto">Elige el tipo de juego</legend>
          {sugeridas.length > 0 && (
            <>
              <p className="plantillas-rotulo">Sugeridos para este material</p>
              <div className="plantillas">{sugeridas.map(tarjeta)}</div>
            </>
          )}
          {otras.length > 0 &&
            (sugeridas.length === 0 ? (
              <div className="plantillas">{otras.map(tarjeta)}</div>
            ) : (
              <details className="plantillas-mas" open={verOtras} onToggle={(evento) => setVerOtras(evento.currentTarget.open)}>
                <summary>
                  {otras.length === 1 ? 'Ver el otro tipo de juego' : `Ver los otros ${otras.length} tipos de juego`}
                  {elegidaEntreOtras ? ` (elegido: ${elegidaEntreOtras.nombre})` : ''}
                </summary>
                <div className="plantillas">{otras.map(tarjeta)}</div>
              </details>
            ))}
        </fieldset>
        {proximas.length > 0 && (
          <details className="plantillas-mas">
            <summary>Próximamente: {proximas.length === 1 ? '1 tipo más' : `${proximas.length} tipos más`}</summary>
            <p className="ayuda">Todavía no se pueden elegir.</p>
            <ul className="plantillas-proximas">
              {proximas.map((opcion) => (
                <li key={opcion.clave}>
                  <strong>{opcion.nombre}.</strong> {opcion.como_ensena}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="hoja" aria-labelledby="conf-ajustes">
        <h2 id="conf-ajustes">Ajustes</h2>
        <div className="campos-material">
          <Selector etiqueta="Dificultad" valor={dificultad} opciones={DIFICULTADES} disabled={enviando} onCambio={setDificultad} />
          <CampoNumero
            etiqueta="Duración aproximada, en minutos"
            ayuda="De 5 a 30."
            valor={duracion}
            min={5}
            max={30}
            entero
            disabled={enviando}
            onCambio={(valor) => valor !== undefined && setDuracion(valor)}
          />
          <CampoNumero
            etiqueta="Niveles"
            ayuda="De 1 a 5."
            valor={niveles}
            min={1}
            max={5}
            entero
            disabled={enviando}
            onCambio={(valor) => valor !== undefined && setNiveles(valor)}
          />
          <CampoNumero
            etiqueta="Desafíos por nivel"
            ayuda="De 2 a 6."
            valor={desafios}
            min={2}
            max={6}
            entero
            disabled={enviando}
            onCambio={(valor) => valor !== undefined && setDesafios(valor)}
          />
          <SelectorGrado
            valor={grado}
            opcional={false}
            disabled={enviando}
            onCambio={(nuevo) => nuevo && setGrado(nuevo)}
            nota={<p className="ayuda">El lenguaje y la dificultad se adaptan a este grado.</p>}
          />
        </div>
      </section>

      <section className="hoja" aria-labelledby="conf-objetivos">
        <h2 id="conf-objetivos">Objetivos que se trabajan</h2>
        {objetivos.length === 0 ? (
          <p className="ayuda">El contenido confirmado no tiene objetivos escritos: el juego trabajará todo el material.</p>
        ) : (
          <fieldset className="grupo-casillas">
            <legend className="oculto">Objetivos del contenido confirmado</legend>
            <div className="casillas-lista">
              {objetivos.map((objetivo) => (
                <label key={objetivo.id} className="casilla casilla-compacta">
                  <input
                    type="checkbox"
                    checked={objetivoIds.includes(objetivo.id)}
                    disabled={enviando}
                    onChange={(evento) =>
                      setObjetivoIds((previos) => (evento.target.checked ? [...previos, objetivo.id] : previos.filter((otro) => otro !== objetivo.id)))
                    }
                  />
                  <span className="casilla-titulo">{objetivo.descripcion}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </section>

      <section className="hoja" aria-labelledby="conf-ambiente">
        <h2 id="conf-ambiente">Ambientación y recompensas</h2>
        <div className="campos-material">
          <Selector etiqueta="Escenario" valor={escenario} opciones={OPCIONES_ESCENARIO} disabled={enviando} onCambio={setEscenario} />
          <CampoTexto
            etiqueta="Nombre del personaje guía"
            ayuda="Puede quedar vacío."
            valor={guia}
            max={40}
            corrector={false}
            disabled={enviando}
            onCambio={setGuia}
          />
          <CampoNumero
            etiqueta="Experiencia por completarlo"
            ayuda="De 0 a 1000 puntos."
            valor={xp}
            min={0}
            max={1000}
            paso={10}
            entero
            disabled={enviando}
            onCambio={(valor) => valor !== undefined && setXp(valor)}
          />
          <CampoNumero
            etiqueta="Monedas por completarlo"
            ayuda="De 0 a 500."
            valor={monedas}
            min={0}
            max={500}
            paso={5}
            entero
            disabled={enviando}
            onCambio={(valor) => valor !== undefined && setMonedas(valor)}
          />
        </div>
      </section>

      {error && (
        <Aviso detalles={error.detalles} traer>
          <p>{error.mensaje}</p>
        </Aviso>
      )}

      <div className="acciones">
        <button type="submit" className="boton boton-principal boton-grande" disabled={enviando || !inicial}>
          {enviando ? 'Enviando…' : 'Generar el juego'}
        </button>
        <a className="boton" href={enlaces.material(material.id)}>
          Cancelar
        </a>
      </div>
      <p className="ayuda">El juego tarda un poco en generarse. Después lo revisas, lo pruebas y decides si se publica: ningún estudiante lo ve antes.</p>
    </form>
  );
}
