// Editor del juego: datos generales, niveles y desafíos. Trabaja sobre una copia; nada se envía hasta guardar.
import { useId, useMemo, useRef, useState } from 'react';
import type { JuegoDetalle } from '../../../compartido/api-juegos.ts';
import type { Desafio, Juego, MecanicaClave, Nivel } from '../../../compartido/juego.ts';
import { BotonConfirmar } from '../componentes/BotonConfirmar.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { NOMBRE_DIFICULTAD, NOMBRE_MECANICA, plural } from '../textos.ts';
import { CampoTexto, Lista, oVacio, Selector } from './campos.tsx';
import { creadorDeIds } from './ids.ts';
import type { CrearId } from './ids.ts';
import { FormularioMecanica } from './mecanicas.tsx';
import { COMO_ES_MECANICA, MAX_DESAFIOS_POR_NIVEL, MECANICAS_A_MANO, crearDesafio, tieneTextoDeEjemplo } from './nuevoDesafio.ts';
import type { MecanicaAMano } from './nuevoDesafio.ts';

type Fuente = JuegoDetalle['fuente'];

interface Props {
  juego: Juego;
  fuente: Fuente;
  /** Mecánicas que admite el tipo de juego. null si no se pudieron consultar: valen las que el juego ya usa. */
  mecanicas: MecanicaClave[] | null;
  disabled: boolean;
  /** Desafío cuyo formulario está desplegado. */
  abierto: string | null;
  onAbrir: (desafioId: string | null) => void;
  onCambio: (juego: Juego) => void;
  onProbar: (nivel: number, desafioId: string) => void;
}

const DIFICULTADES = NOMBRE_DIFICULTAD.map((nombre, indice) => [indice + 1, nombre] as const);

export function Editor({ juego, fuente, mecanicas, disabled, abierto, onAbrir, onCambio, onProbar }: Props) {
  // Un desafío nuevo no reutiliza el identificador de otro eliminado mientras se edita: los resultados
  // de los estudiantes se guardan por identificador.
  const vistos = useRef(new Set<string>());
  const crearId = useMemo(() => {
    for (const nivel of juego.niveles) for (const desafio of nivel.desafios) vistos.current.add(desafio.id);
    return creadorDeIds(juego, vistos.current);
  }, [juego]);

  // Solo se ofrecen las mecánicas del tipo de juego con las que se puede empezar un desafío en blanco.
  const anadibles = useMemo(() => {
    const admitidas = mecanicas ?? juego.niveles.flatMap((nivel) => nivel.desafios.map((desafio) => desafio.mecanica));
    return MECANICAS_A_MANO.filter((mecanica) => admitidas.includes(mecanica));
  }, [mecanicas, juego]);

  function cambiarNivel(indice: number, nivel: Nivel) {
    onCambio({ ...juego, niveles: juego.niveles.map((previo, otro) => (otro === indice ? nivel : previo)) });
  }

  function cambiarNarrativa(premisa: string, cierre: string) {
    const narrativa = premisa.trim() === '' && cierre.trim() === '' ? undefined : { premisa, cierre: oVacio(cierre) };
    onCambio({ ...juego, narrativa });
  }

  return (
    <>
      <section className="hoja formulario" aria-labelledby="ed-datos-titulo">
        <h2 id="ed-datos-titulo">Presentación del juego</h2>
        <CampoTexto etiqueta="Título" valor={juego.titulo} max={80} disabled={disabled} onCambio={(titulo) => onCambio({ ...juego, titulo })} />
        <CampoTexto
          etiqueta="Descripción"
          ayuda="Lo que lee el estudiante antes de entrar. Puede quedar vacía."
          valor={juego.descripcion ?? ''}
          max={300}
          lineas={2}
          disabled={disabled}
          onCambio={(descripcion) => onCambio({ ...juego, descripcion: oVacio(descripcion) })}
        />
        <CampoTexto
          etiqueta="Cómo empieza la historia"
          valor={juego.narrativa?.premisa ?? ''}
          max={400}
          lineas={3}
          disabled={disabled}
          onCambio={(premisa) => cambiarNarrativa(premisa, juego.narrativa?.cierre ?? '')}
        />
        <CampoTexto
          etiqueta="Cómo termina (puede quedar vacío)"
          valor={juego.narrativa?.cierre ?? ''}
          max={400}
          lineas={3}
          disabled={disabled}
          onCambio={(cierre) => cambiarNarrativa(juego.narrativa?.premisa ?? '', cierre)}
        />
      </section>

      {juego.niveles.map((nivel, indice) => (
        <SeccionNivel
          key={nivel.numero}
          nivel={nivel}
          juego={juego}
          fuente={fuente}
          anadibles={anadibles}
          disabled={disabled}
          abierto={abierto}
          crearId={crearId}
          onAbrir={onAbrir}
          onCambio={(nuevo) => cambiarNivel(indice, nuevo)}
          onProbar={(desafioId) => onProbar(nivel.numero, desafioId)}
        />
      ))}
    </>
  );
}

interface PropsNivel {
  nivel: Nivel;
  juego: Juego;
  fuente: Fuente;
  anadibles: readonly MecanicaAMano[];
  disabled: boolean;
  abierto: string | null;
  crearId: CrearId;
  onAbrir: (desafioId: string | null) => void;
  onCambio: (nivel: Nivel) => void;
  onProbar: (desafioId: string) => void;
}

function SeccionNivel({ nivel, juego, fuente, anadibles, disabled, abierto, crearId, onAbrir, onCambio, onProbar }: PropsNivel) {
  const idTitulo = `ed-nivel-${nivel.numero}`;

  /** El desafío nuevo va al final del nivel y se abre para completarlo. */
  function anadir(desafio: Desafio) {
    onCambio({ ...nivel, desafios: [...nivel.desafios, desafio] });
    onAbrir(desafio.id);
    requestAnimationFrame(() => document.getElementById(`desafio-${desafio.id}`)?.focus({ preventScroll: true }));
  }

  function mover(desde: number, delta: -1 | 1) {
    const hasta = desde + delta;
    if (hasta < 0 || hasta >= nivel.desafios.length) return;
    const desafios = [...nivel.desafios];
    [desafios[desde], desafios[hasta]] = [desafios[hasta], desafios[desde]];
    onCambio({ ...nivel, desafios });
  }

  return (
    <section className="hoja" aria-labelledby={idTitulo}>
      <div className="hoja-cabecera">
        <h2 id={idTitulo}>Nivel {nivel.numero}</h2>
        <p className="hoja-cuenta">{plural(nivel.desafios.length, 'desafío', 'desafíos')}</p>
      </div>
      <div className="formulario">
        <CampoTexto etiqueta="Título del nivel" valor={nivel.titulo} max={80} disabled={disabled} onCambio={(titulo) => onCambio({ ...nivel, titulo })} />
        <CampoTexto
          etiqueta="Introducción (puede quedar vacía)"
          valor={nivel.introduccion ?? ''}
          max={300}
          lineas={2}
          disabled={disabled}
          onCambio={(introduccion) => onCambio({ ...nivel, introduccion: oVacio(introduccion) })}
        />
      </div>
      <ol className="desafios">
        {nivel.desafios.map((desafio, indice) => (
          <TarjetaDesafio
            key={desafio.id}
            desafio={desafio}
            numero={indice + 1}
            total={nivel.desafios.length}
            nivel={nivel.numero}
            juego={juego}
            fuente={fuente}
            disabled={disabled}
            abierto={abierto === desafio.id}
            crearId={crearId}
            onAbrir={(abrir) => onAbrir(abrir ? desafio.id : null)}
            onCambio={(nuevo) => onCambio({ ...nivel, desafios: nivel.desafios.map((previo) => (previo.id === desafio.id ? nuevo : previo)) })}
            onMover={(delta) => mover(indice, delta)}
            onEliminar={() => onCambio({ ...nivel, desafios: nivel.desafios.filter((previo) => previo.id !== desafio.id) })}
            onProbar={() => onProbar(desafio.id)}
          />
        ))}
      </ol>
      <AnadirDesafio nivel={nivel} juego={juego} fuente={fuente} anadibles={anadibles} disabled={disabled} crearId={crearId} onAnadir={anadir} />
    </section>
  );
}

// ------------------------------------------------------------------ añadir un desafío a mano

interface PropsAnadir {
  nivel: Nivel;
  juego: Juego;
  fuente: Fuente;
  anadibles: readonly MecanicaAMano[];
  disabled: boolean;
  crearId: CrearId;
  onAnadir: (desafio: Desafio) => void;
}

/** El docente elige el tipo de desafío y de qué parte de su material sale; el resto lo completa después. */
function AnadirDesafio({ nivel, juego, fuente, anadibles, disabled, crearId, onAnadir }: PropsAnadir) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [mecanica, setMecanica] = useState<MecanicaAMano | null>(null);
  const [objetivo, setObjetivo] = useState<string | null>(null);
  const [bloques, setBloques] = useState<string[]>([]);
  const [falta, setFalta] = useState(false);
  const fragmentos = useRef<HTMLDivElement>(null);

  // Sin tipos que ofrecer no hay nada que añadir (por ejemplo, un juego solo de simulaciones).
  if (anadibles.length === 0) return null;

  const lleno = nivel.desafios.length >= MAX_DESAFIOS_POR_NIVEL;
  const sinMaterial = fuente.bloques.length === 0;
  const elegida = mecanica !== null && anadibles.includes(mecanica) ? mecanica : anadibles[0];
  const objetivos = nivel.objetivo_ids.map((objetivoId) => {
    const descripcion = [...juego.objetivos, ...fuente.objetivos].find((candidato) => candidato.id === objetivoId)?.descripcion;
    return [objetivoId, descripcion ?? 'Objetivo del nivel'] as const;
  });
  const objetivoElegido = objetivo !== null && nivel.objetivo_ids.includes(objetivo) ? objetivo : (nivel.objetivo_ids[0] ?? nivel.desafios[0]?.objetivo_id);
  const sinElegir = bloques.length === 0;

  // El servidor no deja aprobar un juego en el que más de 1 de cada 4 desafíos es de elegir una opción.
  const todos = juego.niveles.flatMap((otro) => otro.desafios);
  const demasiadaSeleccion = elegida === 'seleccion' && (todos.filter((desafio) => desafio.mecanica === 'seleccion').length + 1) * 4 > todos.length + 1;

  function cerrar() {
    setAbierto(false);
    setBloques([]);
    setFalta(false);
  }

  function anadir() {
    if (sinElegir || objetivoElegido === undefined) {
      setFalta(true);
      fragmentos.current?.querySelector('input')?.focus();
      return;
    }
    // Los fragmentos se guardan en el orden del material, no en el que se marcaron.
    const enOrden = fuente.bloques.filter((bloque) => bloques.includes(bloque.id)).map((bloque) => bloque.id);
    onAnadir(crearDesafio({ mecanica: elegida, objetivoId: objetivoElegido, bloques: enOrden, nivel, juego, fuente, crearId }));
    cerrar();
  }

  return (
    <div className="anadir-desafio">
      <div className="acciones">
        <button
          type="button"
          className="boton"
          disabled={disabled || lleno || sinMaterial}
          aria-expanded={abierto}
          aria-controls={`${id}-panel`}
          onClick={() => (abierto ? cerrar() : setAbierto(true))}
        >
          <Icono nombre="mas" />
          Añadir desafío<span className="oculto"> al nivel {nivel.numero}</span>
        </button>
        {lleno && <span className="ayuda">Un nivel admite como máximo {MAX_DESAFIOS_POR_NIVEL} desafíos.</span>}
        {!lleno && sinMaterial && <span className="ayuda">Tu material no tiene fragmentos legibles de los que pueda salir un desafío nuevo.</span>}
      </div>

      {abierto && !lleno && !sinMaterial && (
        <section id={`${id}-panel`} className="anadir-desafio-panel formulario" aria-labelledby={`${id}-titulo`}>
          <h3 id={`${id}-titulo`}>Nuevo desafío para el nivel {nivel.numero}</h3>

          <div className="campo-con-ayuda">
            <Selector
              etiqueta="Tipo de desafío"
              valor={elegida}
              opciones={anadibles.map((clave) => [clave, NOMBRE_MECANICA[clave]] as const)}
              disabled={disabled}
              onCambio={setMecanica}
            />
            <p className="ayuda">{COMO_ES_MECANICA[elegida]}</p>
            {demasiadaSeleccion && (
              <p className="ayuda anadir-desafio-ojo">
                Con este habría demasiados desafíos de elegir una opción (más de 1 de cada 4) y el juego no se podría aprobar. Mejor elige otro tipo.
              </p>
            )}
          </div>

          {objetivos.length > 1 && objetivoElegido !== undefined && (
            <Selector etiqueta="Objetivo que trabaja" valor={objetivoElegido} opciones={objetivos} disabled={disabled} onCambio={setObjetivo} />
          )}

          <fieldset className="grupo-casillas" aria-describedby={`${id}-fragmentos-ayuda`}>
            <legend>De qué parte de tu material sale</legend>
            <p id={`${id}-fragmentos-ayuda`} className="ayuda">
              Marca al menos un fragmento: todo desafío tiene que apoyarse en lo que dice tu material.
            </p>
            <div ref={fragmentos} className="casillas-lista">
              {fuente.bloques.map((bloque) => (
                <label key={bloque.id} className="casilla casilla-compacta">
                  <input
                    type="checkbox"
                    checked={bloques.includes(bloque.id)}
                    disabled={disabled}
                    onChange={(evento) => setBloques((previos) => (evento.target.checked ? [...previos, bloque.id] : previos.filter((otro) => otro !== bloque.id)))}
                  />
                  <span>
                    <span className="casilla-detalle">Página {bloque.pagina}</span>
                    <span className="casilla-titulo fragmento-texto">{bloque.texto.trim() || 'Fragmento sin texto (una imagen o una figura)'}</span>
                  </span>
                </label>
              ))}
            </div>
            {falta && sinElegir ? (
              <p className="campo-error" role="alert">
                Marca al menos un fragmento de tu material para poder añadir el desafío.
              </p>
            ) : (
              <p className="ayuda" role="status">
                {sinElegir ? 'Todavía no has marcado ninguno.' : `${plural(bloques.length, 'fragmento marcado', 'fragmentos marcados')}.`}
              </p>
            )}
          </fieldset>

          <div className="acciones">
            <button type="button" className="boton boton-principal" disabled={disabled} onClick={anadir}>
              <Icono nombre="mas" />
              Añadir al nivel {nivel.numero}
            </button>
            <button type="button" className="boton" onClick={cerrar}>
              Cancelar
            </button>
          </div>
          <p className="ayuda">El desafío se añade al final del nivel con textos de ejemplo. Cámbialos por los tuyos antes de guardar.</p>
        </section>
      )}
    </div>
  );
}

interface PropsTarjeta {
  desafio: Desafio;
  numero: number;
  total: number;
  nivel: number;
  juego: Juego;
  fuente: Fuente;
  disabled: boolean;
  abierto: boolean;
  crearId: CrearId;
  onAbrir: (abrir: boolean) => void;
  onCambio: (desafio: Desafio) => void;
  onMover: (delta: -1 | 1) => void;
  onEliminar: () => void;
  onProbar: () => void;
}

function TarjetaDesafio({ desafio, numero, total, nivel, juego, fuente, disabled, abierto, crearId, onAbrir, onCambio, onMover, onEliminar, onProbar }: PropsTarjeta) {
  const estado = desafio.validacion?.estado;
  const conObservaciones = estado === 'con_observaciones';
  const invalido = estado === 'invalido';
  const observaciones = desafio.validacion?.observaciones ?? [];
  /** Añadido a mano y todavía con los textos de ejemplo. */
  const porCompletar = tieneTextoDeEjemplo(desafio);
  const nombre = `desafío ${numero} del nivel ${nivel}`;
  const idPanel = `desafio-${desafio.id}-panel`;

  return (
    <li
      id={`desafio-${desafio.id}`}
      tabIndex={-1}
      className={`desafio${conObservaciones ? ' desafio-observado' : ''}${invalido ? ' desafio-invalido' : ''}${abierto ? ' desafio-abierto' : ''}`}
    >
      <div className="desafio-cabecera">
        <h3 className="desafio-titulo">
          <span className="desafio-numero">Desafío {numero}</span>
          <span className="desafio-mecanica">{NOMBRE_MECANICA[desafio.mecanica]}</span>
        </h3>
        {conObservaciones && <span className="etiqueta etiqueta-dudoso">Con observaciones</span>}
        {invalido && <span className="etiqueta etiqueta-ilegible">No válido</span>}
        {estado === 'corregido_por_docente' && <span className="etiqueta etiqueta-corregido">Revisado por ti</span>}
        {porCompletar && <span className="etiqueta etiqueta-dudoso">Nuevo: cambia los textos de ejemplo</span>}
      </div>
      <p className="desafio-instruccion">{desafio.instruccion.trim() || 'Sin instrucción todavía.'}</p>

      {(conObservaciones || invalido) && (
        <div className="desafio-observaciones">
          <p className="aviso-titulo">
            {invalido
              ? 'La comprobación automática encontró un error. Corrígelo o elimina el desafío.'
              : 'La comprobación automática tiene dudas. Míralo antes de aprobar el juego.'}
          </p>
          {observaciones.length > 0 && (
            <ul className="aviso-lista">
              {observaciones.map((observacion, indice) => (
                <li key={indice}>{observacion}</li>
              ))}
            </ul>
          )}
          {conObservaciones && (
            <div className="acciones">
              <button
                type="button"
                className="boton"
                disabled={disabled}
                onClick={() => onCambio({ ...desafio, validacion: { estado: 'corregido_por_docente' } })}
              >
                <Icono nombre="hecho" />
                Lo revisé y está bien
              </button>
              <span className="ayuda">Cuenta al guardar los cambios.</span>
            </div>
          )}
        </div>
      )}

      <div className="acciones desafio-acciones">
        <button type="button" className={`boton${abierto ? '' : ' boton-principal'}`} aria-expanded={abierto} aria-controls={idPanel} onClick={() => onAbrir(!abierto)}>
          <Icono nombre="lapiz" />
          {abierto ? 'Cerrar la edición' : 'Editar'}
        </button>
        <button type="button" className="boton" onClick={onProbar}>
          Probar este desafío
        </button>
        <button type="button" className="boton boton-icono" disabled={disabled || numero === 1} aria-label={`Subir el ${nombre}`} title="Subir" onClick={() => onMover(-1)}>
          <Icono nombre="arriba" />
        </button>
        <button type="button" className="boton boton-icono" disabled={disabled || numero === total} aria-label={`Bajar el ${nombre}`} title="Bajar" onClick={() => onMover(1)}>
          <Icono nombre="abajo" />
        </button>
        {total > 1 ? (
          <BotonConfirmar
            texto="Eliminar"
            icono="papelera"
            pregunta={`¿Eliminar el ${nombre}?`}
            textoConfirmar="Sí, eliminar"
            clase="boton boton-discreto-peligro"
            disabled={disabled}
            onConfirmar={onEliminar}
          />
        ) : (
          <span className="ayuda">Un nivel necesita al menos un desafío: este no se puede eliminar.</span>
        )}
      </div>

      {abierto && (
        <div id={idPanel} className="desafio-panel formulario">
          <FormularioDesafio desafio={desafio} juego={juego} fuente={fuente} disabled={disabled} crearId={crearId} onCambio={onCambio} />
        </div>
      )}
    </li>
  );
}

/** De palabras a la clave interna de una confusión y de vuelta, para que el docente escriba con normalidad. */
function aClave(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+/, '')
    .slice(0, 60);
}

interface PropsFormulario {
  desafio: Desafio;
  juego: Juego;
  fuente: Fuente;
  disabled: boolean;
  crearId: CrearId;
  onCambio: (desafio: Desafio) => void;
}

function FormularioDesafio({ desafio, juego, fuente, disabled, crearId, onCambio }: PropsFormulario) {
  const objetivo = [...juego.objetivos, ...fuente.objetivos].find((candidato) => candidato.id === desafio.objetivo_id);
  const conceptos = desafio.concepto_ids.flatMap((id) => fuente.conceptos.find((concepto) => concepto.id === id)?.nombre ?? []);

  return (
    <>
      <CampoTexto
        etiqueta="Instrucción"
        ayuda="Lo que lee el estudiante para saber qué hacer."
        valor={desafio.instruccion}
        max={240}
        lineas={2}
        disabled={disabled}
        onCambio={(instruccion) => onCambio({ ...desafio, instruccion })}
      />

      <FormularioMecanica desafio={desafio} onCambio={onCambio} crearId={crearId} disabled={disabled} />

      <CampoTexto
        etiqueta="Explicación"
        ayuda="Por qué la respuesta es correcta. Se muestra al terminar el desafío, acierte o no."
        valor={desafio.explicacion}
        max={400}
        lineas={3}
        disabled={disabled}
        onCambio={(explicacion) => onCambio({ ...desafio, explicacion })}
      />

      <Lista
        titulo="Pistas"
        nombre="pista"
        ayuda="Se ofrecen en este orden cuando el estudiante se atasca."
        elementos={desafio.pistas ?? []}
        max={3}
        movible
        disabled={disabled}
        crear={() => ''}
        onCambio={(pistas) => onCambio({ ...desafio, pistas: pistas.length > 0 ? pistas : undefined })}
      >
        {(pista, cambiar) => <CampoTexto etiqueta="Pista" valor={pista} max={200} lineas={2} disabled={disabled} onCambio={cambiar} />}
      </Lista>

      <Selector etiqueta="Dificultad" valor={desafio.dificultad} opciones={DIFICULTADES} disabled={disabled} onCambio={(dificultad) => onCambio({ ...desafio, dificultad })} />

      <Lista
        titulo="Errores frecuentes"
        nombre="error frecuente"
        articulo="un"
        ayuda="Respuestas equivocadas típicas. Cuando un estudiante responde así, recibe la ayuda que escribas y tú verás la confusión en los resultados."
        elementos={desafio.errores_comunes ?? []}
        max={5}
        disabled={disabled}
        crear={() => ({ respuesta: '', confusion: '', retroalimentacion: '' })}
        onCambio={(errores) => onCambio({ ...desafio, errores_comunes: errores.length > 0 ? errores : undefined })}
      >
        {(error, cambiar) => (
          <>
            <div className="dos-columnas">
              <CampoTexto etiqueta="Respuesta equivocada" valor={error.respuesta} max={120} disabled={disabled} onCambio={(respuesta) => cambiar({ ...error, respuesta })} />
              <CampoTexto
                etiqueta="Qué confunde"
                ayuda='En pocas palabras, sin signos: "suma los denominadores".'
                valor={error.confusion.replace(/_/g, ' ')}
                max={60}
                disabled={disabled}
                onCambio={(texto) => cambiar({ ...error, confusion: aClave(texto) })}
              />
            </div>
            <CampoTexto
              etiqueta="Qué decirle al estudiante"
              valor={error.retroalimentacion}
              max={240}
              lineas={2}
              disabled={disabled}
              onCambio={(retroalimentacion) => cambiar({ ...error, retroalimentacion })}
            />
          </>
        )}
      </Lista>

      <section className="origen" aria-label="De dónde sale este desafío">
        <h4 className="origen-titulo">De dónde sale (solo lectura)</h4>
        {objetivo && (
          <p className="ed-dato">
            <span className="ed-dato-rotulo">Objetivo</span>
            {objetivo.descripcion}
          </p>
        )}
        {conceptos.length > 0 && (
          <p className="ed-dato">
            <span className="ed-dato-rotulo">{conceptos.length === 1 ? 'Concepto' : 'Conceptos'}</span>
            {conceptos.join(', ')}
          </p>
        )}
        <ul className="origen-bloques">
          {desafio.fuente_bloques.map((id) => {
            const bloque = fuente.bloques.find((candidato) => candidato.id === id);
            return (
              <li key={id}>
                {bloque ? (
                  <>
                    <span className="ed-dato-rotulo">Página {bloque.pagina} de tu material</span>
                    <span className="origen-texto">{bloque.texto}</span>
                  </>
                ) : (
                  <span className="ayuda">Un fragmento del material que ya no está disponible.</span>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
