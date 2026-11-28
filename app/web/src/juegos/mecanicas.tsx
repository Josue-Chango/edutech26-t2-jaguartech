// Un formulario propio para los datos de cada una de las 11 mecánicas.
import { useState } from 'react';
import type {
  Contenido,
  DatosArrastrarAZona,
  DatosClasificar,
  DatosConstruir,
  DatosDialogo,
  DatosEmparejar,
  DatosEntradaNumerica,
  DatosEntradaTexto,
  DatosMemoriaPares,
  DatosOrdenar,
  DatosSeleccion,
  DatosSimulacion,
  Desafio,
} from '../../../compartido/juego.ts';
import * as api from '../api.ts';
import { Icono } from '../componentes/Iconos.tsx';
import { clavePalabras } from '../textos.ts';
import { CampoContenido, CampoNumero, CampoTexto, Casilla, Lista, oVacio, Selector } from './campos.tsx';
import type { CrearId } from './ids.ts';

interface Props<D> {
  datos: D;
  onCambio: (datos: D) => void;
  crearId: CrearId;
  disabled: boolean;
}

function resumen(contenido: Contenido, respaldo: string): string {
  const texto = (contenido.texto ?? contenido.latex ?? '').trim();
  if (texto === '') return contenido.imagen ? `${respaldo} (imagen)` : respaldo;
  return texto.length > 40 ? `${texto.slice(0, 40)}…` : texto;
}

function contenidoOpcional(contenido: Contenido): Contenido | undefined {
  return Object.values(contenido).some((parte) => parte !== undefined) ? contenido : undefined;
}

// ------------------------------------------------------------------ emparejar

function Emparejar({ datos, onCambio, crearId, disabled }: Props<DatosEmparejar>) {
  return (
    <>
      <Lista
        titulo="Parejas"
        nombre="pareja"
        elementos={datos.pares}
        min={2}
        max={8}
        disabled={disabled}
        clave={(par) => par.id}
        crear={() => ({ id: crearId(datos.pares, 'par'), izquierda: {}, derecha: {} })}
        onCambio={(pares) => onCambio({ ...datos, pares })}
      >
        {(par, cambiar) => (
          <div className="dos-columnas">
            <CampoContenido etiqueta="Un lado" valor={par.izquierda} disabled={disabled} onCambio={(izquierda) => cambiar({ ...par, izquierda })} />
            <CampoContenido etiqueta="Su pareja" valor={par.derecha} disabled={disabled} onCambio={(derecha) => cambiar({ ...par, derecha })} />
          </div>
        )}
      </Lista>
      <Lista
        titulo="Fichas de más"
        nombre="ficha de más"
        ayuda="Aparecen entre las parejas, pero no se unen con nada."
        elementos={datos.distractores ?? []}
        max={3}
        disabled={disabled}
        crear={(): Contenido => ({})}
        onCambio={(distractores) => onCambio({ ...datos, distractores: distractores.length > 0 ? distractores : undefined })}
      >
        {(ficha, cambiar) => <CampoContenido etiqueta="Qué muestra" valor={ficha} disabled={disabled} onCambio={cambiar} />}
      </Lista>
    </>
  );
}

// ------------------------------------------------------------------ clasificar

function Clasificar({ datos, onCambio, crearId, disabled }: Props<DatosClasificar>) {
  function cambiarCategorias(categorias: DatosClasificar['categorias']) {
    // Los elementos de una categoría que se quita pasan a la primera que queda.
    const vigentes = new Set(categorias.map((categoria) => categoria.id));
    const elementos = datos.elementos.map((elemento) =>
      vigentes.has(elemento.categoria_id) ? elemento : { ...elemento, categoria_id: categorias[0].id },
    );
    onCambio({ ...datos, categorias, elementos });
  }

  return (
    <>
      <Lista
        titulo="Grupos"
        nombre="grupo"
        articulo="un"
        elementos={datos.categorias}
        min={2}
        max={5}
        disabled={disabled}
        clave={(categoria) => categoria.id}
        crear={() => ({ id: crearId(datos.categorias, 'k'), nombre: '' })}
        onCambio={cambiarCategorias}
      >
        {(categoria, cambiar) => (
          <CampoTexto etiqueta="Nombre del grupo" valor={categoria.nombre} max={60} disabled={disabled} onCambio={(nombre) => cambiar({ ...categoria, nombre })} />
        )}
      </Lista>
      <Lista
        titulo="Elementos para clasificar"
        nombre="elemento"
        articulo="un"
        elementos={datos.elementos}
        min={3}
        max={16}
        disabled={disabled}
        clave={(elemento) => elemento.id}
        crear={() => ({ id: crearId(datos.elementos, 'e'), contenido: {}, categoria_id: datos.categorias[0].id })}
        onCambio={(elementos) => onCambio({ ...datos, elementos })}
      >
        {(elemento, cambiar) => (
          <>
            <CampoContenido etiqueta="Qué muestra" valor={elemento.contenido} disabled={disabled} onCambio={(contenido) => cambiar({ ...elemento, contenido })} />
            <Selector
              etiqueta="Grupo correcto"
              valor={elemento.categoria_id}
              disabled={disabled}
              opciones={datos.categorias.map((categoria, indice) => [categoria.id, categoria.nombre.trim() || `Grupo ${indice + 1}`] as const)}
              onCambio={(categoria_id) => cambiar({ ...elemento, categoria_id })}
            />
          </>
        )}
      </Lista>
    </>
  );
}

// ------------------------------------------------------------------ ordenar

function Ordenar({ datos, onCambio, crearId, disabled }: Props<DatosOrdenar>) {
  const porId = new Map(datos.elementos.map((elemento) => [elemento.id, elemento]));
  const enOrden = [
    ...datos.orden_correcto.flatMap((id) => porId.get(id) ?? []),
    ...datos.elementos.filter((elemento) => !datos.orden_correcto.includes(elemento.id)),
  ];

  function cambiar(lista: DatosOrdenar['elementos']) {
    // La lista que ve el docente es el orden correcto; el orden interno de los elementos no cambia.
    const nuevos = new Map(lista.map((elemento) => [elemento.id, elemento]));
    const elementos = [
      ...datos.elementos.flatMap((elemento) => nuevos.get(elemento.id) ?? []),
      ...lista.filter((elemento) => !porId.has(elemento.id)),
    ];
    onCambio({ ...datos, elementos, orden_correcto: lista.map((elemento) => elemento.id) });
  }

  return (
    <>
      <Lista
        titulo="Elementos, en el orden correcto"
        nombre="elemento"
        articulo="un"
        ayuda="Colócalos como deben quedar al final. El estudiante los recibe desordenados."
        elementos={enOrden}
        min={3}
        max={10}
        movible
        disabled={disabled}
        clave={(elemento) => elemento.id}
        crear={() => ({ id: crearId(datos.elementos, 'e'), contenido: {} })}
        onCambio={cambiar}
      >
        {(elemento, cambiarUno) => (
          <CampoContenido etiqueta="Qué muestra" valor={elemento.contenido} disabled={disabled} onCambio={(contenido) => cambiarUno({ ...elemento, contenido })} />
        )}
      </Lista>
      <CampoTexto
        etiqueta="Criterio de orden"
        ayuda='Por ejemplo "de menor a mayor" u "orden cronológico". Puede quedar vacío.'
        valor={datos.criterio ?? ''}
        max={80}
        disabled={disabled}
        onCambio={(criterio) => onCambio({ ...datos, criterio: oVacio(criterio) })}
      />
    </>
  );
}

// ------------------------------------------------------------------ arrastrar a zona

function ArrastrarAZona({ datos, onCambio, crearId, disabled }: Props<DatosArrastrarAZona>) {
  const fondo = api.urlDeRecurso(datos.fondo);
  const nombreZona = (indice: number) => {
    const rotulo = datos.zonas[indice].rotulo?.trim();
    return rotulo ? `Lugar ${indice + 1}: ${rotulo}` : `Lugar ${indice + 1}`;
  };

  return (
    <>
      <div className="zonas-ed">
        <p className="lista-ed-titulo">Imagen de fondo y lugares</p>
        {fondo ? (
          <div className="zonas-ed-fondo">
            <img src={api.imagenReducida(fondo, 720)} alt="Imagen de tu material sobre la que se colocan las fichas" loading="lazy" />
            {datos.zonas.map((zona, indice) => (
              <span
                key={zona.id}
                className="zonas-ed-zona"
                style={{
                  left: `${zona.region.x * 100}%`,
                  top: `${zona.region.y * 100}%`,
                  width: `${zona.region.ancho * 100}%`,
                  height: `${zona.region.alto * 100}%`,
                }}
              >
                <span className="region-numero">{indice + 1}</span>
              </span>
            ))}
          </div>
        ) : (
          <p className="ayuda">El fondo es una imagen de la biblioteca de Wiñay.</p>
        )}
        <p className="ayuda">La posición de cada lugar sobre la imagen no se cambia desde aquí; sí su rótulo y qué ficha va en él.</p>
      </div>
      <Lista
        titulo="Lugares"
        nombre="lugar"
        articulo="un"
        fijo
        elementos={datos.zonas}
        disabled={disabled}
        clave={(zona) => zona.id}
        onCambio={(zonas) => onCambio({ ...datos, zonas })}
      >
        {(zona, cambiar) => (
          <CampoTexto
            etiqueta="Rótulo (puede quedar vacío)"
            valor={zona.rotulo ?? ''}
            max={60}
            disabled={disabled}
            onCambio={(rotulo) => cambiar({ ...zona, rotulo: oVacio(rotulo) })}
          />
        )}
      </Lista>
      <Lista
        titulo="Fichas"
        nombre="ficha"
        elementos={datos.fichas}
        min={2}
        max={14}
        disabled={disabled}
        clave={(ficha) => ficha.id}
        crear={() => ({ id: crearId(datos.fichas, 'f'), contenido: {}, zona_id: datos.zonas[0]?.id ?? null })}
        onCambio={(fichas) => onCambio({ ...datos, fichas })}
      >
        {(ficha, cambiar) => (
          <>
            <CampoContenido etiqueta="Qué muestra" valor={ficha.contenido} disabled={disabled} onCambio={(contenido) => cambiar({ ...ficha, contenido })} />
            <Selector
              etiqueta="Dónde va"
              valor={ficha.zona_id ?? ''}
              disabled={disabled}
              opciones={[...datos.zonas.map((zona, indice) => [zona.id, nombreZona(indice)] as const), ['', 'En ningún lugar (ficha de más)'] as const]}
              onCambio={(zona) => cambiar({ ...ficha, zona_id: zona === '' ? null : zona })}
            />
          </>
        )}
      </Lista>
    </>
  );
}

// ------------------------------------------------------------------ construir

const DOMINIOS: readonly (readonly [DatosConstruir['dominio'], string])[] = [
  ['oracion', 'Una oración'],
  ['palabra', 'Una palabra'],
  ['ecuacion', 'Una ecuación u operación'],
  ['fraccion', 'Una fracción'],
  ['molecula', 'Una molécula'],
  ['figura', 'Una figura'],
  ['circuito', 'Un circuito'],
  ['linea_tiempo', 'Una línea de tiempo'],
  ['procedimiento', 'Un procedimiento por pasos'],
];

interface PropsSolucion {
  solucion: string[];
  piezas: DatosConstruir['piezas'];
  numero: number;
  disabled: boolean;
  onCambio: (solucion: string[]) => void;
}

function Solucion({ solucion, piezas, numero, disabled, onCambio }: PropsSolucion) {
  const [elegida, setElegida] = useState('');
  const nombre = (id: string) => {
    const indice = piezas.findIndex((pieza) => pieza.id === id);
    return indice < 0 ? 'Pieza que ya no existe' : resumen(piezas[indice].contenido, `Pieza ${indice + 1}`);
  };
  const libres = piezas.filter((pieza) => !solucion.includes(pieza.id));

  function mover(desde: number, delta: -1 | 1) {
    const hasta = desde + delta;
    if (hasta < 0 || hasta >= solucion.length) return;
    const copia = [...solucion];
    [copia[desde], copia[hasta]] = [copia[hasta], copia[desde]];
    onCambio(copia);
  }

  return (
    <>
      {solucion.length === 0 && <p className="ayuda">Esta solución todavía no tiene piezas.</p>}
      <ol className="solucion-ed">
        {solucion.map((id, indice) => (
          <li key={id}>
            <span className="solucion-ed-pieza">{nombre(id)}</span>
            <span className="lista-ed-botones">
              <button type="button" className="boton boton-icono" disabled={disabled || indice === 0} aria-label={`Mover antes: ${nombre(id)}`} title="Mover antes" onClick={() => mover(indice, -1)}>
                <Icono nombre="arriba" />
              </button>
              <button
                type="button"
                className="boton boton-icono"
                disabled={disabled || indice === solucion.length - 1}
                aria-label={`Mover después: ${nombre(id)}`}
                title="Mover después"
                onClick={() => mover(indice, 1)}
              >
                <Icono nombre="abajo" />
              </button>
              <button
                type="button"
                className="boton boton-icono boton-icono-peligro"
                disabled={disabled}
                aria-label={`Quitar de la solución: ${nombre(id)}`}
                title="Quitar de la solución"
                onClick={() => onCambio(solucion.filter((otra) => otra !== id))}
              >
                <Icono nombre="papelera" />
              </button>
            </span>
          </li>
        ))}
      </ol>
      {libres.length > 0 && (
        <div className="solucion-ed-anadir">
          <Selector
            etiqueta={`Pieza para añadir a la solución ${numero}`}
            valor={libres.some((pieza) => pieza.id === elegida) ? elegida : ''}
            disabled={disabled}
            opciones={[['', 'Elige una pieza'] as const, ...libres.map((pieza) => [pieza.id, nombre(pieza.id)] as const)]}
            onCambio={setElegida}
          />
          <button
            type="button"
            className="boton"
            disabled={disabled || !libres.some((pieza) => pieza.id === elegida)}
            onClick={() => {
              onCambio([...solucion, elegida]);
              setElegida('');
            }}
          >
            <Icono nombre="mas" />
            Añadir al final
          </button>
        </div>
      )}
    </>
  );
}

function Construir({ datos, onCambio, crearId, disabled }: Props<DatosConstruir>) {
  function cambiarPiezas(piezas: DatosConstruir['piezas']) {
    // Una pieza que se quita desaparece también de las soluciones.
    const vigentes = new Set(piezas.map((pieza) => pieza.id));
    onCambio({ ...datos, piezas, soluciones: datos.soluciones.map((solucion) => solucion.filter((id) => vigentes.has(id))) });
  }

  return (
    <>
      <Selector etiqueta="Qué se construye" valor={datos.dominio} opciones={DOMINIOS} disabled={disabled} onCambio={(dominio) => onCambio({ ...datos, dominio })} />
      <Lista
        titulo="Piezas disponibles"
        nombre="pieza"
        ayuda="Incluye también las piezas que sobran: las que no están en ninguna solución sirven de distracción."
        elementos={datos.piezas}
        min={2}
        max={16}
        disabled={disabled}
        clave={(pieza) => pieza.id}
        crear={() => ({ id: crearId(datos.piezas, 'f'), contenido: {} })}
        onCambio={cambiarPiezas}
      >
        {(pieza, cambiar) => (
          <CampoContenido etiqueta="Qué muestra" valor={pieza.contenido} disabled={disabled} onCambio={(contenido) => cambiar({ ...pieza, contenido })} />
        )}
      </Lista>
      <Lista
        titulo="Soluciones correctas"
        nombre="solución"
        ayuda="Cada solución es una forma válida de armar las piezas. Una solución nueva empieza como copia de la primera."
        elementos={datos.soluciones}
        min={1}
        max={6}
        disabled={disabled}
        crear={() => [...(datos.soluciones[0] ?? [])]}
        onCambio={(soluciones) => onCambio({ ...datos, soluciones })}
      >
        {(solucion, cambiar, indice) => <Solucion solucion={solucion} piezas={datos.piezas} numero={indice + 1} disabled={disabled} onCambio={cambiar} />}
      </Lista>
      <Casilla
        etiqueta="El orden de las piezas importa"
        detalle="Si no importa, basta con usar las piezas correctas."
        marcada={datos.importa_el_orden ?? false}
        disabled={disabled}
        onCambio={(importa_el_orden) => onCambio({ ...datos, importa_el_orden })}
      />
    </>
  );
}

// ------------------------------------------------------------------ respuesta numérica

const FORMATOS: readonly (readonly [DatosEntradaNumerica['formato'], string])[] = [
  ['entero', 'Número entero'],
  ['decimal', 'Número decimal'],
  ['fraccion', 'Fracción'],
];

interface Variable {
  nombre: string;
  valor: number;
}

function EntradaNumerica({ datos, onCambio, disabled }: Props<DatosEntradaNumerica>) {
  const respuesta = datos.respuesta;
  // Los nombres de variable se editan aparte para poder escribirlos letra a letra.
  const [variables, setVariables] = useState<Variable[]>(() => Object.entries(datos.variables ?? {}).map(([nombre, valor]) => ({ nombre, valor })));

  function cambiarVariables(lista: Variable[]) {
    setVariables(lista);
    const conNombre = lista.filter((variable) => variable.nombre !== '');
    onCambio({
      ...datos,
      variables: conNombre.length > 0 ? Object.fromEntries(conNombre.map((variable) => [variable.nombre, variable.valor])) : undefined,
    });
  }

  function cambiarFormato(formato: DatosEntradaNumerica['formato']) {
    if (formato === 'fraccion') {
      const numerador = respuesta.numerador ?? 1;
      const denominador = respuesta.denominador || 1;
      onCambio({ ...datos, formato, respuesta: { ...respuesta, numerador, denominador, valor: numerador / denominador } });
    } else {
      onCambio({
        ...datos,
        formato,
        respuesta: {
          valor: formato === 'entero' ? Math.round(respuesta.valor) : respuesta.valor,
          tolerancia: respuesta.tolerancia,
          unidad: respuesta.unidad,
        },
      });
    }
  }

  function cambiarFraccion(numerador: number, denominador: number) {
    onCambio({ ...datos, respuesta: { ...respuesta, numerador, denominador, valor: denominador === 0 ? respuesta.valor : numerador / denominador } });
  }

  return (
    <>
      <CampoContenido
        etiqueta="Enunciado que se muestra"
        valor={datos.enunciado ?? {}}
        disabled={disabled}
        onCambio={(enunciado) => onCambio({ ...datos, enunciado: contenidoOpcional(enunciado) })}
      />
      <fieldset className="lista-ed">
        <legend>Respuesta correcta</legend>
        <Selector etiqueta="Tipo de respuesta" valor={datos.formato} opciones={FORMATOS} disabled={disabled} onCambio={cambiarFormato} />
        {datos.formato === 'fraccion' ? (
          <>
            <div className="dos-columnas">
              <CampoNumero
                etiqueta="Numerador"
                valor={respuesta.numerador}
                entero
                disabled={disabled}
                onCambio={(numerador) => numerador !== undefined && cambiarFraccion(numerador, respuesta.denominador ?? 1)}
              />
              <CampoNumero
                etiqueta="Denominador"
                valor={respuesta.denominador}
                entero
                disabled={disabled}
                onCambio={(denominador) => denominador !== undefined && cambiarFraccion(respuesta.numerador ?? 0, denominador)}
              />
            </div>
            <Casilla
              etiqueta="Aceptar fracciones equivalentes"
              detalle="Por ejemplo, 2/4 cuando la respuesta es 1/2."
              marcada={respuesta.acepta_equivalentes ?? false}
              disabled={disabled}
              onCambio={(acepta_equivalentes) => onCambio({ ...datos, respuesta: { ...respuesta, acepta_equivalentes } })}
            />
          </>
        ) : (
          <div className="dos-columnas">
            <CampoNumero
              etiqueta="Valor"
              valor={respuesta.valor}
              entero={datos.formato === 'entero'}
              disabled={disabled}
              onCambio={(valor) => valor !== undefined && onCambio({ ...datos, respuesta: { ...respuesta, valor } })}
            />
            <CampoNumero
              etiqueta="Margen aceptado (puede quedar vacío)"
              ayuda="Cuánto puede alejarse la respuesta y seguir contando como correcta."
              valor={respuesta.tolerancia}
              min={0}
              opcional
              disabled={disabled}
              onCambio={(tolerancia) => onCambio({ ...datos, respuesta: { ...respuesta, tolerancia } })}
            />
          </div>
        )}
        <CampoTexto
          etiqueta="Unidad (puede quedar vacía)"
          ayuda='Por ejemplo "cm" o "kg".'
          valor={respuesta.unidad ?? ''}
          max={20}
          corrector={false}
          disabled={disabled}
          onCambio={(unidad) => onCambio({ ...datos, respuesta: { ...respuesta, unidad: oVacio(unidad) } })}
        />
      </fieldset>
      <fieldset className="lista-ed">
        <legend>Comprobación del resultado</legend>
        <CampoTexto
          etiqueta="Operación que da la respuesta (puede quedar vacía)"
          ayuda="Wiñay la calcula y avisa si no coincide con la respuesta. Solo números, letras de las variables y los signos + - * / ^ y paréntesis. Por ejemplo: 3*8/4"
          valor={datos.expresion ?? ''}
          max={200}
          formula
          disabled={disabled}
          onCambio={(expresion) => onCambio({ ...datos, expresion: oVacio(expresion.toLowerCase()) })}
        />
        <Lista
          titulo="Variables de la operación"
          nombre="variable"
          ayuda="Solo hacen falta si la operación usa letras."
          elementos={variables}
          max={8}
          disabled={disabled}
          crear={(): Variable => ({ nombre: '', valor: 0 })}
          onCambio={cambiarVariables}
        >
          {(variable, cambiar) => (
            <div className="dos-columnas">
              <CampoTexto
                etiqueta="Letra o nombre"
                valor={variable.nombre}
                max={20}
                formula
                disabled={disabled}
                onCambio={(nombre) => cambiar({ ...variable, nombre: nombre.toLowerCase().replace(/[^a-z0-9_]/g, '').replace(/^[0-9_]+/, '') })}
              />
              <CampoNumero etiqueta="Valor" valor={variable.valor} disabled={disabled} onCambio={(valor) => valor !== undefined && cambiar({ ...variable, valor })} />
            </div>
          )}
        </Lista>
      </fieldset>
    </>
  );
}

// ------------------------------------------------------------------ respuesta escrita

function EntradaTexto({ datos, onCambio, disabled }: Props<DatosEntradaTexto>) {
  return (
    <>
      <CampoContenido
        etiqueta="Enunciado que se muestra"
        valor={datos.enunciado ?? {}}
        disabled={disabled}
        onCambio={(enunciado) => onCambio({ ...datos, enunciado: contenidoOpcional(enunciado) })}
      />
      <Lista
        titulo="Respuestas que se aceptan"
        nombre="respuesta"
        ayuda="Escribe todas las formas correctas de responder."
        elementos={datos.respuestas_aceptadas}
        min={1}
        max={12}
        disabled={disabled}
        crear={() => ''}
        onCambio={(respuestas_aceptadas) => onCambio({ ...datos, respuestas_aceptadas })}
      >
        {(respuesta, cambiar) => <CampoTexto etiqueta="Respuesta" valor={respuesta} max={80} disabled={disabled} onCambio={cambiar} />}
      </Lista>
      <Casilla
        etiqueta="Distinguir mayúsculas de minúsculas"
        marcada={datos.distingue_mayusculas ?? false}
        disabled={disabled}
        onCambio={(distingue_mayusculas) => onCambio({ ...datos, distingue_mayusculas })}
      />
      <Casilla
        etiqueta="Exigir las tildes"
        marcada={datos.distingue_tildes ?? false}
        disabled={disabled}
        onCambio={(distingue_tildes) => onCambio({ ...datos, distingue_tildes })}
      />
    </>
  );
}

// ------------------------------------------------------------------ selección

function Seleccion({ datos, onCambio, crearId, disabled }: Props<DatosSeleccion>) {
  return (
    <>
      <CampoContenido
        etiqueta="Enunciado que se muestra"
        valor={datos.enunciado ?? {}}
        disabled={disabled}
        onCambio={(enunciado) => onCambio({ ...datos, enunciado: contenidoOpcional(enunciado) })}
      />
      <Lista
        titulo="Opciones"
        nombre="opción"
        ayuda="Al menos una debe ser correcta."
        elementos={datos.opciones}
        min={2}
        max={5}
        disabled={disabled}
        clave={(opcion) => opcion.id}
        crear={(): DatosSeleccion['opciones'][number] => ({ id: crearId(datos.opciones, 'o'), contenido: {}, correcta: false })}
        onCambio={(opciones) => onCambio({ ...datos, opciones })}
      >
        {(opcion, cambiar) => (
          <>
            <CampoContenido etiqueta="Qué muestra" valor={opcion.contenido} disabled={disabled} onCambio={(contenido) => cambiar({ ...opcion, contenido })} />
            <Casilla etiqueta="Es correcta" marcada={opcion.correcta} disabled={disabled} onCambio={(correcta) => cambiar({ ...opcion, correcta })} />
            <CampoTexto
              etiqueta="Qué decirle a quien la elige (puede quedar vacío)"
              valor={opcion.retroalimentacion ?? ''}
              max={240}
              lineas={2}
              disabled={disabled}
              onCambio={(texto) => cambiar({ ...opcion, retroalimentacion: oVacio(texto) })}
            />
          </>
        )}
      </Lista>
    </>
  );
}

// ------------------------------------------------------------------ memoria

function MemoriaPares({ datos, onCambio, crearId, disabled }: Props<DatosMemoriaPares>) {
  return (
    <Lista
      titulo="Parejas de cartas"
      nombre="pareja"
      elementos={datos.pares}
      min={3}
      max={12}
      disabled={disabled}
      clave={(par) => par.id}
      crear={() => ({ id: crearId(datos.pares, 'par'), a: {}, b: {} })}
      onCambio={(pares) => onCambio({ ...datos, pares })}
    >
      {(par, cambiar) => (
        <div className="dos-columnas">
          <CampoContenido etiqueta="Una carta" valor={par.a} disabled={disabled} onCambio={(a) => cambiar({ ...par, a })} />
          <CampoContenido etiqueta="Su pareja" valor={par.b} disabled={disabled} onCambio={(b) => cambiar({ ...par, b })} />
        </div>
      )}
    </Lista>
  );
}

// ------------------------------------------------------------------ simulación

const NOMBRE_MODELO: Record<string, string> = {
  fracciones_area: 'Fracciones como partes de una figura',
  recta_numerica: 'Recta numérica',
};

type Operador = DatosSimulacion['meta']['condiciones'][number]['operador'];

const OPERADORES: readonly (readonly [Operador, string])[] = [
  ['igual', 'es igual a'],
  ['mayor', 'es mayor que'],
  ['mayor_igual', 'es mayor o igual que'],
  ['menor', 'es menor que'],
  ['menor_igual', 'es menor o igual que'],
  ['entre', 'está entre'],
];

function Simulacion({ datos, onCambio, disabled }: Props<DatosSimulacion>) {
  const meta = datos.meta;
  // Lo que se puede medir: los parámetros del modelo y lo que ya usan las condiciones.
  const medibles = new Map<string, string>();
  for (const parametro of datos.parametros) medibles.set(parametro.clave, parametro.etiqueta.trim() || clavePalabras(parametro.clave));
  for (const condicion of meta.condiciones) if (!medibles.has(condicion.variable)) medibles.set(condicion.variable, clavePalabras(condicion.variable));
  const opcionesMedibles = [...medibles.entries()].map(([clave, texto]) => [clave, texto] as const);

  return (
    <>
      <p className="ed-dato">
        <span className="ed-dato-rotulo">Modelo</span>
        {NOMBRE_MODELO[datos.modelo] ?? clavePalabras(datos.modelo)}
      </p>
      <Lista
        titulo="Parámetros del modelo"
        nombre="parámetro"
        articulo="un"
        fijo
        ayuda="Los parámetros los fija el modelo: puedes cambiar sus valores, pero no añadir ni quitar."
        elementos={datos.parametros}
        disabled={disabled}
        clave={(parametro) => parametro.clave}
        onCambio={(parametros) => onCambio({ ...datos, parametros })}
      >
        {(parametro, cambiar) => (
          <>
            <CampoTexto etiqueta="Nombre que ve el estudiante" valor={parametro.etiqueta} max={60} disabled={disabled} onCambio={(etiqueta) => cambiar({ ...parametro, etiqueta })} />
            <div className="cuatro-columnas">
              <CampoNumero etiqueta="Valor inicial" valor={parametro.inicial} disabled={disabled} onCambio={(inicial) => inicial !== undefined && cambiar({ ...parametro, inicial })} />
              <CampoNumero etiqueta="Mínimo" valor={parametro.min} opcional disabled={disabled} onCambio={(min) => cambiar({ ...parametro, min })} />
              <CampoNumero etiqueta="Máximo" valor={parametro.max} opcional disabled={disabled} onCambio={(max) => cambiar({ ...parametro, max })} />
              <CampoNumero etiqueta="Salto" valor={parametro.paso} opcional min={0} disabled={disabled} onCambio={(paso) => cambiar({ ...parametro, paso })} />
            </div>
            <CampoTexto
              etiqueta="Unidad (puede quedar vacía)"
              valor={parametro.unidad ?? ''}
              max={20}
              corrector={false}
              disabled={disabled}
              onCambio={(unidad) => cambiar({ ...parametro, unidad: oVacio(unidad) })}
            />
            <Casilla etiqueta="El estudiante puede moverlo" marcada={parametro.controlable} disabled={disabled} onCambio={(controlable) => cambiar({ ...parametro, controlable })} />
          </>
        )}
      </Lista>
      <fieldset className="lista-ed">
        <legend>Meta</legend>
        <CampoTexto
          etiqueta="Qué debe lograr el estudiante, en palabras"
          valor={meta.descripcion ?? ''}
          max={200}
          lineas={2}
          disabled={disabled}
          onCambio={(descripcion) => onCambio({ ...datos, meta: { ...meta, descripcion: oVacio(descripcion) } })}
        />
        <Lista
          titulo="Condiciones para darla por lograda"
          nombre="condición"
          elementos={meta.condiciones}
          min={1}
          max={4}
          disabled={disabled}
          crear={(): DatosSimulacion['meta']['condiciones'][number] => ({
            variable: meta.condiciones[0]?.variable ?? datos.parametros[0].clave,
            operador: 'igual',
            valor: 0,
          })}
          onCambio={(condiciones) => onCambio({ ...datos, meta: { ...meta, condiciones } })}
        >
          {(condicion, cambiar) => (
            <>
              <div className="dos-columnas">
                <Selector etiqueta="Qué se mide" valor={condicion.variable} opciones={opcionesMedibles} disabled={disabled} onCambio={(variable) => cambiar({ ...condicion, variable })} />
                <Selector
                  etiqueta="Condición"
                  valor={condicion.operador}
                  opciones={OPERADORES}
                  disabled={disabled}
                  onCambio={(operador) => cambiar({ ...condicion, operador, valor_max: operador === 'entre' ? (condicion.valor_max ?? condicion.valor) : undefined })}
                />
              </div>
              <div className="dos-columnas">
                <CampoNumero
                  etiqueta={condicion.operador === 'entre' ? 'Desde' : 'Valor'}
                  valor={condicion.valor}
                  disabled={disabled}
                  onCambio={(valor) => valor !== undefined && cambiar({ ...condicion, valor })}
                />
                {condicion.operador === 'entre' && (
                  <CampoNumero
                    etiqueta="Hasta"
                    valor={condicion.valor_max}
                    disabled={disabled}
                    onCambio={(valor_max) => valor_max !== undefined && cambiar({ ...condicion, valor_max })}
                  />
                )}
                <CampoNumero
                  etiqueta="Margen aceptado (puede quedar vacío)"
                  valor={condicion.tolerancia}
                  min={0}
                  opcional
                  disabled={disabled}
                  onCambio={(tolerancia) => cambiar({ ...condicion, tolerancia })}
                />
              </div>
            </>
          )}
        </Lista>
      </fieldset>
    </>
  );
}

// ------------------------------------------------------------------ diálogo

type Nodo = DatosDialogo['nodos'][number];
type OpcionDialogo = NonNullable<Nodo['opciones']>[number];

const HABLANTES: readonly (readonly [Nodo['hablante'], string])[] = [
  ['guia', 'El guía'],
  ['aliado', 'Un aliado'],
  ['rival', 'El rival'],
  ['narrador', 'El narrador'],
];

const VALORACIONES: readonly (readonly [OpcionDialogo['valoracion'], string])[] = [
  ['correcta', 'Correcta'],
  ['aceptable', 'Aceptable'],
  ['incorrecta', 'Incorrecta'],
];

function Dialogo({ datos, onCambio, crearId, disabled }: Props<DatosDialogo>) {
  const nombreNodo = (nodo: Nodo, indice: number) => {
    const texto = nodo.texto.trim();
    return `Parte ${indice + 1}${texto ? `: ${texto.length > 36 ? `${texto.slice(0, 36)}…` : texto}` : ''}`;
  };
  const opcionesNodo = datos.nodos.map((nodo, indice) => [nodo.id, nombreNodo(nodo, indice)] as const);

  function cambiarNodos(nodos: Nodo[]) {
    // Lo que apuntaba a una parte que se quitó deja de apuntar a ella.
    const vigentes = new Set(nodos.map((nodo) => nodo.id));
    const limpios = nodos.map((nodo) =>
      nodo.opciones?.some((opcion) => opcion.siguiente !== null && !vigentes.has(opcion.siguiente))
        ? { ...nodo, opciones: nodo.opciones.map((opcion) => (opcion.siguiente !== null && !vigentes.has(opcion.siguiente) ? { ...opcion, siguiente: null } : opcion)) }
        : nodo,
    );
    onCambio({ inicio: vigentes.has(datos.inicio) ? datos.inicio : limpios[0].id, nodos: limpios });
  }

  return (
    <>
      <Selector etiqueta="El diálogo empieza en" valor={datos.inicio} opciones={opcionesNodo} disabled={disabled} onCambio={(inicio) => onCambio({ ...datos, inicio })} />
      <Lista
        titulo="Partes del diálogo"
        nombre="parte"
        ayuda="Una parte sin respuestas continúa con la siguiente de la lista; si es la última, el diálogo termina."
        elementos={datos.nodos}
        min={2}
        max={20}
        movible
        disabled={disabled}
        clave={(nodo) => nodo.id}
        crear={(): Nodo => ({ id: crearId(datos.nodos, 'n'), hablante: 'guia', texto: '' })}
        onCambio={cambiarNodos}
      >
        {(nodo, cambiar) => (
          <>
            <Selector etiqueta="Quién habla" valor={nodo.hablante} opciones={HABLANTES} disabled={disabled} onCambio={(hablante) => cambiar({ ...nodo, hablante })} />
            <CampoTexto etiqueta="Qué dice" valor={nodo.texto} max={300} lineas={3} disabled={disabled} onCambio={(texto) => cambiar({ ...nodo, texto })} />
            <Lista
              titulo="Respuestas que puede elegir el estudiante"
              nombre="respuesta"
              elementos={nodo.opciones ?? []}
              max={4}
              disabled={disabled}
              clave={(opcion) => opcion.id}
              crear={(): OpcionDialogo => ({
                id: crearId(datos.nodos.flatMap((otro) => otro.opciones ?? []), 'o'),
                texto: '',
                valoracion: 'correcta',
                siguiente: null,
              })}
              onCambio={(opciones) => cambiar({ ...nodo, opciones: opciones.length > 0 ? opciones : undefined })}
            >
              {(opcion, cambiarOpcion) => (
                <>
                  <CampoTexto etiqueta="Texto de la respuesta" valor={opcion.texto} max={200} lineas={2} disabled={disabled} onCambio={(texto) => cambiarOpcion({ ...opcion, texto })} />
                  <div className="dos-columnas">
                    <Selector
                      etiqueta="Cómo se valora"
                      valor={opcion.valoracion}
                      opciones={VALORACIONES}
                      disabled={disabled}
                      onCambio={(valoracion) => cambiarOpcion({ ...opcion, valoracion })}
                    />
                    <Selector
                      etiqueta="Después de elegirla"
                      valor={opcion.siguiente ?? ''}
                      opciones={[...opcionesNodo, ['', 'Termina el diálogo'] as const]}
                      disabled={disabled}
                      onCambio={(siguiente) => cambiarOpcion({ ...opcion, siguiente: siguiente === '' ? null : siguiente })}
                    />
                  </div>
                  <CampoTexto
                    etiqueta="Qué decirle a quien la elige (puede quedar vacío)"
                    valor={opcion.retroalimentacion ?? ''}
                    max={240}
                    lineas={2}
                    disabled={disabled}
                    onCambio={(texto) => cambiarOpcion({ ...opcion, retroalimentacion: oVacio(texto) })}
                  />
                </>
              )}
            </Lista>
          </>
        )}
      </Lista>
    </>
  );
}

// ------------------------------------------------------------------ selector por mecánica

interface PropsFormulario {
  desafio: Desafio;
  onCambio: (desafio: Desafio) => void;
  crearId: CrearId;
  disabled: boolean;
}

export function FormularioMecanica({ desafio, onCambio, crearId, disabled }: PropsFormulario) {
  const comunes = { crearId, disabled };
  switch (desafio.mecanica) {
    case 'emparejar':
      return <Emparejar datos={desafio.datos} onCambio={(datos) => onCambio({ ...desafio, datos })} {...comunes} />;
    case 'clasificar':
      return <Clasificar datos={desafio.datos} onCambio={(datos) => onCambio({ ...desafio, datos })} {...comunes} />;
    case 'ordenar':
      return <Ordenar datos={desafio.datos} onCambio={(datos) => onCambio({ ...desafio, datos })} {...comunes} />;
    case 'arrastrar_a_zona':
      return <ArrastrarAZona datos={desafio.datos} onCambio={(datos) => onCambio({ ...desafio, datos })} {...comunes} />;
    case 'construir':
      return <Construir datos={desafio.datos} onCambio={(datos) => onCambio({ ...desafio, datos })} {...comunes} />;
    case 'entrada_numerica':
      return <EntradaNumerica datos={desafio.datos} onCambio={(datos) => onCambio({ ...desafio, datos })} {...comunes} />;
    case 'entrada_texto':
      return <EntradaTexto datos={desafio.datos} onCambio={(datos) => onCambio({ ...desafio, datos })} {...comunes} />;
    case 'seleccion':
      return <Seleccion datos={desafio.datos} onCambio={(datos) => onCambio({ ...desafio, datos })} {...comunes} />;
    case 'memoria_pares':
      return <MemoriaPares datos={desafio.datos} onCambio={(datos) => onCambio({ ...desafio, datos })} {...comunes} />;
    case 'simulacion':
      return <Simulacion datos={desafio.datos} onCambio={(datos) => onCambio({ ...desafio, datos })} {...comunes} />;
    case 'dialogo':
      return <Dialogo datos={desafio.datos} onCambio={(datos) => onCambio({ ...desafio, datos })} {...comunes} />;
  }
}
