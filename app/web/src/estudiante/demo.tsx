// Página de prueba (web/estudiante-demo.html): monta <Estudiante> sin depender de App.tsx.
//   ?simular          responde /api/aula con datos inventados y usa un motor de juego de mentira (solo en desarrollo;
//                     en el sitio publicado equivale a ?jugable).
//   ?simular&vacio    el aula no tiene juegos publicados.
//   ?simular&fallo    todas las llamadas fallan con un error de la API.
//   ?simular&sinpsicologo  el colegio no tiene a nadie asignado para leer los avisos de ayuda.
//   ?simular&rico     el estudiante empieza con 2 000 monedas (para probar la tienda).
//   ?simular&sube     la partida completa da experiencia de sobra para subir de nivel.
//   ?simular&dentro   empieza con la sesión de un estudiante ya abierta (sin pasar por la entrada).
//   ?simular&otrorol  la sesión abierta es de un docente.
//   ?simular&muchas   el aula tiene juegos de las 17 materias (para ver el Mundo lleno).
//   ?jugable         demostración pública (la que se publica en Netlify): sesión ya abierta y juegos de verdad,
//                    los de juego/ejemplos.ts con el motor real; las respuestas se comprueban aquí mismo.
// La entrada de mentira acepta el código de curso "DEMO01" y el PIN "1234" para cualquier nombre.
// No la importa la aplicación: no entra en la compilación de producción.
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { EstudianteDemo, JuegoEnAula, ProgresoEstudiante, ResultadoPartida } from '../../../compartido/api-juegos.ts';
import { MATERIAS } from '../../../compartido/api.ts';
import type { AyudaEstudiante, Logro, MiSolicitud } from '../../../compartido/api-bienestar.ts';
import type { TareaEstudiante } from '../../../compartido/api-escuela.ts';
import { ARTICULOS, AVATAR_INICIAL, nivelDe } from '../../../compartido/api-estudiante.ts';
import type { Avatar, InicioEstudiante, Mision, Tienda } from '../../../compartido/api-estudiante.ts';
import type { Desafio, Juego, PropsReproductor, ResultadoIntento } from '../../../compartido/juego.ts';
import '../estilos.css';
import { evaluar } from '../../../compartido/evaluar.ts';
import { EJEMPLOS } from '../juego/ejemplos.ts';
import { Estudiante } from './Estudiante.tsx';

const parametros = new URLSearchParams(location.search);
// En el sitio publicado nunca se muestra el motor de mentira: cualquier enlace con ?simular (también los antiguos,
// como ?simular&dentro&muchas) abre los juegos de verdad. El motor de mentira queda solo para desarrollo.
const jugable = parametros.has('jugable') || (import.meta.env.PROD && parametros.has('simular'));
const simular = jugable || parametros.has('simular');

// ------------------------------------------------------------------ servidor de mentira

const estudiantes: EstudianteDemo[] = [
  { id: 'e1', nombre: 'Amaru Quispe', aula: { id: 'a1', nombre: '5.º EGB A' }, xp: 320, monedas: 45 },
  { id: 'e2', nombre: 'Sisa Tanguila', aula: { id: 'a1', nombre: '5.º EGB A' }, xp: 0, monedas: 0 },
  { id: 'e3', nombre: 'María José Andrade-Villavicencio', aula: { id: 'a2', nombre: '8.º EGB B' }, xp: 1280, monedas: 210 },
];

const juegos: JuegoEnAula[] = [
  { publicacion_id: 'p1', juego_id: 'j1', titulo: 'El laboratorio de las fracciones', descripcion: 'Ayuda a la doctora Kuri a repartir las mezclas.', plantilla: 'rompecabezas', nombre_plantilla: 'Rompecabezas', materia: 'matematicas', duracion_min: 10, mejor: { precision_pct: 80, completo: true }, recomendado: false, refuerzo: null },
  { publicacion_id: 'p2', juego_id: 'j2', titulo: 'Fracciones equivalentes en la selva', descripcion: null, plantilla: 'memoria', nombre_plantilla: 'Memoria', materia: 'matematicas', duracion_min: 15, mejor: null, recomendado: true, refuerzo: null },
  { publicacion_id: 'p3', juego_id: 'j3', titulo: 'La sala del ciclo del agua', descripcion: 'Encuentra las pistas para salir.', plantilla: 'escape_room', nombre_plantilla: 'Sala de escape', materia: 'ciencias_naturales', duracion_min: 20, mejor: { precision_pct: 45, completo: false }, recomendado: false, refuerzo: { desafios: 4, conceptos: ['Evaporación', 'Condensación'] } },
];

// Demostración pública: el aula tiene los juegos de ejemplo, que se juegan con el motor real.
// Quedan fuera los que necesitan una imagen del servidor y los que son solo de prueba interna.
const jugables = EJEMPLOS.filter(({ nombre, juego }) => !JSON.stringify(juego).includes('material:') && !/genérico|no disponible/i.test(nombre));
if (jugable) {
  juegos.length = 0;
  jugables.forEach(({ nombre, juego }, i) => {
    juegos.push({
      publicacion_id: `ej-${i}`, juego_id: juego.id, titulo: juego.titulo, descripcion: juego.descripcion ?? null,
      plantilla: juego.plantilla.clave, nombre_plantilla: nombre.split(' · ')[0]!, materia: juego.variante.materia,
      duracion_min: juego.configuracion.duracion_min, mejor: null, recomendado: i === 0, refuerzo: null,
    });
  });
}

if (parametros.has('muchas') && !jugable) {
  for (const materia of MATERIAS) {
    if (juegos.some((j) => j.materia === materia)) continue;
    juegos.push({ publicacion_id: `pm-${materia}`, juego_id: `jm-${materia}`, titulo: `Reto de ${materia.replace(/_/g, ' ')}`, descripcion: null, plantilla: 'memoria', nombre_plantilla: 'Memoria', materia, duracion_min: 10, mejor: null, recomendado: false, refuerzo: null });
  }
}

const enDias = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString();

const tareas: TareaEstudiante[] = [
  { id: 't1', titulo: 'Dibuja el ciclo del agua', instrucciones: 'Dibuja en tu cuaderno el ciclo del agua con sus cuatro etapas.\n\nPonle nombre a cada etapa y súbele una foto.', materia: 'ciencias_naturales', docente: 'Prof. Nina Pacari', entrega_hasta: enDias(1), estado: 'pendiente', mi_entrega: null },
  { id: 't2', titulo: 'Cinco fracciones equivalentes', instrucciones: 'Escribe cinco fracciones equivalentes a 1/2 y explica cómo las encontraste.', materia: 'matematicas', docente: 'Prof. Nina Pacari', entrega_hasta: enDias(-2), estado: 'atrasada', mi_entrega: null },
  { id: 't3', titulo: 'Saludos en kichwa', instrucciones: 'Escribe tres saludos en kichwa y qué significan.', materia: 'kichwa', docente: 'Prof. Rumi Cachiguango', entrega_hasta: enDias(4), estado: 'devuelta', mi_entrega: { id: 'en3', estado: 'devuelta', texto: 'Alli puncha: buenos días.', archivos: [], entregada_en: enDias(-1), a_tiempo: true, comentario_docente: 'Vas bien. Te faltan dos saludos más: ¡tú puedes!', nota: null } },
  { id: 't4', titulo: 'Mi línea de tiempo', instrucciones: 'Haz una línea de tiempo con cinco momentos importantes de tu vida.', materia: 'historia', docente: 'Prof. Nina Pacari', entrega_hasta: enDias(-6), estado: 'revisada', mi_entrega: { id: 'en4', estado: 'revisada', texto: 'Nací en 2015. Entré a la escuela en 2020…', archivos: [], entregada_en: enDias(-8), a_tiempo: true, comentario_docente: '¡Excelente trabajo! Muy ordenada y con buenos dibujos.', nota: 9.5 } },
  { id: 't5', titulo: 'Un programa que saluda', instrucciones: 'Cuenta con tus palabras qué hace un programa que saluda.', materia: 'informatica', docente: 'Prof. Rumi Cachiguango', entrega_hasta: null, estado: 'entregada', mi_entrega: { id: 'en5', estado: 'entregada', texto: 'Pide tu nombre y luego escribe hola con tu nombre.', archivos: [], entregada_en: enDias(0), a_tiempo: true, comentario_docente: null, nota: null } },
];

const conceptos: ProgresoEstudiante['conceptos'] = [
  { concepto_id: 'c1', nombre: 'Fracciones propias', dominio: 0.9, estado: 'dominado' },
  { concepto_id: 'c2', nombre: 'Fracciones equivalentes', dominio: 0.35, estado: 'con_dificultad' },
  { concepto_id: 'c3', nombre: 'Suma de fracciones con igual denominador', dominio: 0.6, estado: 'en_progreso' },
];

const juegoFalso = {
  version_esquema: '1.0',
  id: 'j1',
  titulo: 'El laboratorio de las fracciones',
  niveles: [{ numero: 1, titulo: 'Nivel 1', objetivo_ids: [], desafios: [{ id: 'd1', mecanica: 'entrada_numerica' }], criterio_superacion: { aciertos_min_pct: 60 } }],
} as unknown as Juego;

function instalarServidorFalso(): void {
  const original = window.fetch.bind(window);
  let partidas = 0;
  let intentos = 0;
  // Demostración pública: la partida en curso, con sus intentos y aciertos por desafío.
  let enJuego: { juego: Juego; intentos: Map<string, number>; acertados: Set<string> } | null = null;

  // Estado del estudiante de mentira (el mismo para todos): monedas, experiencia, avatar, lo que tiene y sus misiones.
  let monedas = parametros.has('rico') ? 2000 : 45;
  let xp = 320;
  let avatar: Avatar = { ...AVATAR_INICIAL };
  const suyo = new Set<string>(['sudadera_negra', 'gafas_alquimista']);
  const misiones: Mision[] = [
    { clave: 'jugar_un_juego', titulo: 'Termina un juego', progreso: 1, meta: 1, monedas: 20, xp: 10, estado: 'cumplida' },
    { clave: 'acertar_desafios', titulo: 'Acierta 5 desafíos', progreso: 3, meta: 5, monedas: 25, xp: 15, estado: 'en_curso' },
    { clave: 'sin_pistas', titulo: 'Acierta 3 desafíos a la primera y sin pistas', progreso: 3, meta: 3, monedas: 30, xp: 20, estado: 'reclamada' },
    { clave: 'hacer_un_repaso', titulo: 'Haz un repaso de lo que te cuesta', progreso: 0, meta: 1, monedas: 30, xp: 20, estado: 'en_curso' },
  ];
  const solicitudes: MiSolicitud[] = [];
  const ayuda = (): AyudaEstudiante => ({
    psicologo: parametros.has('sinpsicologo') ? null : { nombre: 'Lcda. Inti Guamán' },
    emergencias: [{ nombre: 'Emergencias (ECU 911)', telefono: '911' }],
    solicitudes,
    puede_pedir: !solicitudes.some((x) => x.estado !== 'cerrada'),
  });
  const logros = (): Logro[] => [
    { clave: 'primera_partida', titulo: 'Primer paso', descripcion: 'Termina tu primer juego.', conseguido: true },
    { clave: 'juego_perfecto', titulo: 'Sin un fallo', descripcion: 'Termina un juego acertando todos los desafíos.', conseguido: false },
    { clave: 'cinco_partidas', titulo: 'Con constancia', descripcion: 'Termina cinco juegos.', conseguido: true },
    { clave: 'racha_3', titulo: 'Tres días seguidos', descripcion: 'Juega tres días seguidos.', conseguido: true },
    { clave: 'primer_concepto', titulo: 'Tema dominado', descripcion: 'Domina tu primer tema.', conseguido: true },
    { clave: 'repaso', titulo: 'No me rindo', descripcion: 'Haz un repaso de lo que te cuesta.', conseguido: true },
    { clave: 'nivel_3', titulo: 'Nivel 3', descripcion: 'Llega al nivel 3.', conseguido: true },
    { clave: 'coleccionista', titulo: 'Coleccionista', descripcion: 'Consigue tres artículos en la tienda.', conseguido: suyo.size >= 4 },
  ];
  const inicioDe = (estudiante: EstudianteDemo): InicioEstudiante => {
    const nuevo = estudiante.id === 'e2';
    return {
      estudiante: { id: estudiante.id, nombre: estudiante.nombre, aula: estudiante.aula },
      nivel: nivelDe(nuevo ? 0 : xp),
      monedas: nuevo ? 0 : monedas,
      avatar,
      misiones,
      materias: parametros.has('vacio')
        ? []
        : jugable
          ? [...new Set(juegos.map((j) => j.materia))].map((materia) => ({ materia, juegos: juegos.filter((j) => j.materia === materia).length, jugados: 0, progreso_pct: 0 }))
          : [
            { materia: 'matematicas', juegos: 2, jugados: 1, progreso_pct: 62 },
            { materia: 'ciencias_naturales', juegos: 1, jugados: 1, progreso_pct: 45 },
          ],
      progreso_pct: nuevo ? null : 58,
      conceptos: nuevo ? [] : conceptos,
      racha_dias: nuevo ? 0 : 3,
    };
  };
  const tienda = (): Tienda => {
    const puestos = new Set([avatar.ropa, ...avatar.accesorios, ...(avatar.mascota ? [avatar.mascota] : [])]);
    return { monedas, articulos: ARTICULOS.map((a) => ({ ...a, tiene: suyo.has(a.id), puesto: puestos.has(a.id) })) };
  };

  // La sesión de mentira: quién entró, si alguien.
  let dentro: EstudianteDemo | null = parametros.has('dentro') || jugable ? estudiantes[0] : null;
  let otroRol = parametros.has('otrorol');
  const sesionDe = (e: EstudianteDemo) => ({ usuario: { id: e.id, nombre: e.nombre, rol: 'estudiante', aula: e.aula } });
  const sinSesion = { error: { codigo: 'sin_sesion', mensaje: 'Entra con tu cuenta para continuar.' } };

  const responder = (estado: number, cuerpo: unknown) =>
    new Response(JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json' } });

  window.fetch = async (entrada, opciones) => {
    const url = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
    const ruta = new URL(url, location.origin).pathname;
    if (ruta.startsWith('/api/sesion')) {
      console.info('[demo]', opciones?.method ?? 'GET', ruta);
      await new Promise((listo) => setTimeout(listo, 250));
      if (ruta === '/api/sesion') {
        if (otroRol) return responder(200, { usuario: { id: 'd1', nombre: 'Nina Pacari', rol: 'docente' } });
        return dentro ? responder(200, sesionDe(dentro)) : responder(401, sinSesion);
      }
      if (ruta === '/api/sesion/salir') {
        dentro = null;
        otroRol = false;
        // En la demostración pública no hay a dónde volver a entrar: salir lleva a la portada.
        if (jugable) setTimeout(() => location.assign('demo.html'), 60);
        return new Response(null, { status: 204 });
      }
      if (ruta.startsWith('/api/sesion/aula/')) {
        if (ruta.endsWith('/DEMO01')) return responder(200, { aula: { nombre: '5.º EGB A' }, estudiantes: estudiantes.map((e) => ({ id: e.id, nombre: e.nombre })) });
        return responder(404, { error: { codigo: 'no_encontrado', mensaje: 'No encontramos un curso con ese código. Revisa que esté bien escrito.' } });
      }
      if (ruta === '/api/sesion/entrar-estudiante') {
        const datos = JSON.parse(String(opciones?.body ?? '{}')) as { estudiante_id?: string; pin?: string };
        const quien = estudiantes.find((e) => e.id === datos.estudiante_id);
        if (!quien || datos.pin !== '1234') return responder(401, { error: { codigo: 'credenciales_invalidas', mensaje: 'Ese PIN no es el tuyo. Inténtalo otra vez.' } });
        dentro = quien;
        return responder(200, sesionDe(quien));
      }
      return responder(404, { error: { codigo: 'no_encontrado', mensaje: 'Ruta de prueba desconocida.' } });
    }
    if (ruta.startsWith('/api/avisos')) {
      // La campana, con dos avisos de ejemplo como los que reparte la automatización.
      if (opciones?.method === 'POST') return new Response(null, { status: 204 });
      const hace = (horas: number) => new Date(Date.now() - horas * 3_600_000).toISOString();
      return responder(200, {
        sin_leer: 1,
        avisos: [
          { id: 'a1', tipo: 'tarea.por_vencer', titulo: 'Una tarea vence pronto', texto: 'Te falta entregar "Dibuja el ciclo del agua". Vence en menos de un día.', enlace: '/estudiante/tareas', importante: false, leido: false, creado_en: hace(1) },
          { id: 'a2', tipo: 'scan.juego_disponible', titulo: 'Hay un juego nuevo', texto: 'Tu docente publicó un juego para tu curso.', enlace: '/estudiante', importante: false, leido: true, creado_en: hace(26) },
        ],
      });
    }
    if (!ruta.startsWith('/api/aula')) return original(entrada, opciones);

    console.info('[demo]', opciones?.method ?? 'GET', ruta, opciones?.body ?? '');
    await new Promise((listo) => setTimeout(listo, 250));
    if (parametros.has('fallo')) {
      return responder(503, { error: { codigo: 'no_disponible', mensaje: 'El aula está descansando un momento. Prueba otra vez.' } });
    }

    const cuerpo = typeof opciones?.body === 'string' ? (JSON.parse(opciones.body) as Record<string, unknown>) : {};
    const resto = ruta.slice('/api/aula'.length);

    if (!dentro) return responder(401, sinSesion);
    if (/^\/estudiantes\/[^/]+\/juegos$/.test(resto)) return responder(200, { juegos: parametros.has('vacio') ? [] : juegos });
    if (/^\/estudiantes\/[^/]+\/progreso$/.test(resto)) {
      const estudiante = estudiantes.find((e) => resto.includes(`/${e.id}/`)) ?? estudiantes[0];
      const nuevo = estudiante.id === 'e2';
      const progreso: ProgresoEstudiante = { estudiante, conceptos: nuevo ? [] : conceptos, partidas_jugadas: nuevo ? 0 : 7 };
      return responder(200, progreso);
    }
    const deEstudiante = /^\/estudiantes\/([^/]+)\/(.+)$/.exec(resto);
    if (deEstudiante) {
      const estudiante = estudiantes.find((e) => e.id === deEstudiante[1]) ?? estudiantes[0];
      const accion = deEstudiante[2];
      if (accion === 'inicio') return responder(200, inicioDe(estudiante));
      if (accion === 'tareas') return responder(200, { tareas });
      const entrega = /^tareas\/([^/]+)\/entrega$/.exec(accion);
      if (entrega) {
        const tarea = tareas.find((t) => t.id === entrega[1]);
        if (!tarea) return responder(404, { error: { codigo: 'no_encontrado', mensaje: 'Esa tarea ya no existe.' } });
        if (tarea.estado === 'revisada') return responder(409, { error: { codigo: 'estado_no_permite', mensaje: 'Tu docente ya revisó esta tarea: no se puede cambiar.' } });
        const formulario = opciones?.body instanceof FormData ? opciones.body : new FormData();
        const texto = formulario.get('texto');
        const fotos = formulario.getAll('archivo');
        tarea.estado = 'entregada';
        tarea.mi_entrega = { id: `en-${tarea.id}`, estado: 'entregada', texto: typeof texto === 'string' && texto ? texto : null, archivos: fotos.map((_, i) => ({ id: `${tarea.id}-f${i + 1}`, url: '' })), entregada_en: new Date().toISOString(), a_tiempo: true, comentario_docente: null, nota: null };
        return responder(200, tarea);
      }
      if (accion === 'tienda') return responder(200, tienda());
      if (accion === 'logros') return responder(200, { logros: logros() });
      if (accion === 'ayuda' && opciones?.method !== 'POST') return responder(200, ayuda());
      if (accion === 'ayuda') {
        if (!ayuda().puede_pedir) {
          return responder(409, { error: { codigo: 'estado_no_permite', mensaje: 'Ya tienes un aviso enviado. No hace falta mandar otro.' } });
        }
        // Como el servidor real: lo que escribió no vuelve en la respuesta.
        solicitudes.unshift({ id: `s${solicitudes.length + 1}`, motivo: cuerpo.motivo as MiSolicitud['motivo'], estado: 'nueva', creada_en: new Date().toISOString() });
        return responder(201, ayuda());
      }
      if (accion === 'tienda/comprar') {
        const articulo = ARTICULOS.find((a) => a.id === cuerpo.articulo_id);
        if (!articulo || articulo.precio === null || suyo.has(articulo.id)) {
          return responder(409, { error: { codigo: 'estado_no_permite', mensaje: 'Ese artículo no se puede comprar.' } });
        }
        if (articulo.precio > monedas) {
          return responder(409, { error: { codigo: 'saldo_insuficiente', mensaje: `Te faltan ${articulo.precio - monedas} monedas para comprarlo.` } });
        }
        monedas -= articulo.precio;
        suyo.add(articulo.id);
        return responder(200, tienda());
      }
      if (accion === 'avatar') {
        avatar = cuerpo as unknown as Avatar;
        return responder(200, avatar);
      }
      const reclamo = /^misiones\/([^/]+)\/reclamar$/.exec(accion);
      if (reclamo) {
        const mision = misiones.find((m) => m.clave === reclamo[1]);
        if (!mision || mision.estado !== 'cumplida') {
          return responder(409, { error: { codigo: 'estado_no_permite', mensaje: 'Esa misión todavía no tiene premio para recoger.' } });
        }
        mision.estado = 'reclamada';
        monedas += mision.monedas;
        xp += mision.xp;
        return responder(200, inicioDe(estudiante));
      }
    }
    if (resto === '/partidas') {
      if (cuerpo.publicacion_id === 'no-existe') {
        return responder(404, { error: { codigo: 'no_encontrado', mensaje: 'Ese juego ya no está publicado en tu aula.' } });
      }
      const refuerzo = cuerpo.refuerzo === true;
      if (refuerzo && cuerpo.publicacion_id !== 'p3') {
        return responder(409, { error: { codigo: 'estado_no_permite', mensaje: 'En este juego no tienes nada que repasar. ¡Vas muy bien!' } });
      }
      if (jugable) {
        const elegido = jugables[Number(String(cuerpo.publicacion_id).replace('ej-', ''))];
        if (!elegido) return responder(404, { error: { codigo: 'no_encontrado', mensaje: 'Ese juego ya no está publicado en tu aula.' } });
        partidas += 1;
        enJuego = { juego: elegido.juego, intentos: new Map(), acertados: new Set() };
        return responder(201, { partida_id: `partida-${partidas}`, juego: elegido.juego, refuerzo: false });
      }
      partidas += 1;
      intentos = 0;
      return responder(201, { partida_id: `partida-${partidas}`, juego: juegoFalso, refuerzo });
    }
    if (jugable && enJuego && /^\/partidas\/[^/]+\/intentos$/.test(resto)) {
      // Igual que el servidor: la misma función decide si la respuesta es correcta.
      const desafio = enJuego.juego.niveles.flatMap((n) => n.desafios).find((d) => d.id === cuerpo.desafio_id);
      if (!desafio) return responder(404, { error: { codigo: 'no_encontrado', mensaje: 'Ese desafío no es de este juego.' } });
      const intento = (enJuego.intentos.get(desafio.id) ?? 0) + 1;
      enJuego.intentos.set(desafio.id, intento);
      const veredicto = evaluar(desafio, cuerpo.respuesta as never);
      if (veredicto.correcto) enJuego.acertados.add(desafio.id);
      const resultado: ResultadoIntento = { ...veredicto, intento, intentos_restantes: Math.max(0, enJuego.juego.puntuacion.intentos_por_desafio - intento) };
      return responder(200, resultado);
    }
    if (jugable && enJuego && /^\/partidas\/[^/]+\/terminar$/.test(resto)) {
      const completo = cuerpo.completo === true;
      const total = enJuego.juego.niveles.reduce((n, nivel) => n + nivel.desafios.length, 0);
      const aciertos = enJuego.acertados.size;
      const antes = nivelDe(xp).numero;
      const premio = enJuego.juego.configuracion.recompensas;
      const xpGanado = Math.round((premio.xp_base * aciertos) / Math.max(1, total));
      const monedasGanadas = completo ? Math.round((premio.monedas_base * aciertos) / Math.max(1, total)) : 0;
      xp += xpGanado;
      monedas += monedasGanadas;
      const nivel = nivelDe(xp);
      const resultado: ResultadoPartida = {
        completo, aciertos, desafios: total, precision_pct: total ? Math.round((1000 * aciertos) / total) / 10 : 0, puntaje: aciertos * 100,
        xp_ganado: xpGanado, monedas_ganadas: monedasGanadas, accesorios: [], xp_total: xp, monedas_total: monedas, nivel,
        subida: nivel.numero > antes ? { nivel_antes: antes, nivel_despues: nivel.numero } : null,
        conceptos: [], recomendaciones: [],
      };
      const jugado = juegos.find((j) => j.juego_id === enJuego!.juego.id);
      if (jugado) jugado.mejor = { precision_pct: resultado.precision_pct, completo };
      enJuego = null;
      return responder(200, resultado);
    }
    if (/^\/partidas\/[^/]+\/intentos$/.test(resto)) {
      const texto = (cuerpo.respuesta as { texto?: string } | undefined)?.texto;
      if (texto === 'error') {
        return responder(409, { error: { codigo: 'partida_terminada', mensaje: 'Esta partida ya terminó.' } });
      }
      intentos += 1;
      const resultado: ResultadoIntento = { correcto: texto === '6', confusion: null, retroalimentacion: texto === '6' ? null : 'Casi. Mira otra vez el denominador.', intento: intentos, intentos_restantes: Math.max(0, 3 - intentos) };
      return responder(200, resultado);
    }
    if (/^\/partidas\/[^/]+\/terminar$/.test(resto)) {
      const completo = cuerpo.completo === true;
      const antes = nivelDe(xp).numero;
      const xpGanado = completo ? (parametros.has('sube') ? 260 : 60) : 10;
      xp += xpGanado;
      monedas += completo ? 12 : 2;
      if (completo) suyo.add('gafas_alquimista');
      const nivel = nivelDe(xp);
      const resultado: ResultadoPartida = {
        completo,
        aciertos: completo ? 7 : 2,
        desafios: 8,
        precision_pct: completo ? 87.5 : 25,
        puntaje: completo ? 870 : 200,
        xp_ganado: xpGanado,
        monedas_ganadas: completo ? 12 : 2,
        accesorios: completo ? ['biblioteca:accesorios/gafas_alquimista'] : [],
        xp_total: xp,
        monedas_total: monedas,
        nivel,
        subida: nivel.numero > antes ? { nivel_antes: antes, nivel_despues: nivel.numero } : null,
        conceptos,
        recomendaciones: [
          { motivo: 'reforzar_dificultad', concepto: 'Fracciones equivalentes', publicacion_id: 'p2' },
          { motivo: 'siguiente_concepto', concepto: 'Suma de fracciones con distinto denominador', publicacion_id: null },
        ],
      };
      return responder(200, resultado);
    }
    return responder(404, { error: { codigo: 'no_encontrado', mensaje: 'Ruta de prueba desconocida.' } });
  };
}

/** Motor de mentira: solo sirve para ejercitar alIntentar, resolverRecurso y alTerminar. */
function MotorFalso({ juego, modo, nombreJugador, resolverRecurso, alIntentar, alTerminar }: PropsReproductor) {
  const [registro, setRegistro] = useState<string[]>([]);
  const anotar = (linea: string) => setRegistro((lineas) => [...lineas, linea]);
  const desafio = juego.niveles[0].desafios[0] as Desafio;

  const intentar = (texto: string) => {
    alIntentar?.(desafio, { texto }, { pistas_usadas: 1, tiempo_ms: 4200 }).then(
      (resultado) => anotar(`intento "${texto}": ${JSON.stringify(resultado)}`),
      (error: unknown) => anotar(`intento "${texto}" rechazado: ${error instanceof Error ? error.message : String(error)}`),
    );
  };

  return (
    <div style={{ padding: 16, display: 'grid', gap: 12, alignContent: 'start' }}>
      <h1>Motor de prueba: {juego.titulo}</h1>
      <p>
        modo={modo} · jugador={nombreJugador} · material:abc 1 → {String(resolverRecurso('material:abc 1'))} · biblioteca:x →{' '}
        {String(resolverRecurso('biblioteca:x'))}
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button type="button" onClick={() => intentar('6')}>Intento correcto</button>
        <button type="button" onClick={() => intentar('5')}>Intento incorrecto</button>
        <button type="button" onClick={() => intentar('error')}>Intento con error de la API</button>
        <button type="button" onClick={() => alTerminar({ completo: true, desafios: [] })}>Terminar completo</button>
        <button type="button" onClick={() => alTerminar({ completo: false, desafios: [] })}>Salir sin terminar</button>
      </div>
      <ol id="registro">
        {registro.map((linea, i) => (
          <li key={i}>{linea}</li>
        ))}
      </ol>
    </div>
  );
}

function leerRuta(): string | null {
  const hash = location.hash;
  if (hash === '#/estudiante' || hash.startsWith('#/estudiante/')) return hash.slice('#/estudiante'.length);
  return null;
}

function Demo() {
  const [ruta, setRuta] = useState(leerRuta);
  useEffect(() => {
    const alCambiar = () => setRuta(leerRuta());
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  if (ruta === null) {
    return (
      <p style={{ padding: 24 }}>
        Aquí iría la vista del docente. <a href="#/estudiante">Ir a la vista del estudiante</a>
      </p>
    );
  }
  return <Estudiante ruta={ruta} motor={simular && !jugable ? MotorFalso : undefined} />;
}

if (simular) instalarServidorFalso();
if (jugable) document.title = 'Wiñay · demostración';
if (!location.hash) location.hash = '#/estudiante';

const raiz = document.getElementById('raiz');
if (raiz) {
  createRoot(raiz).render(
    <StrictMode>
      <Demo />
    </StrictMode>,
  );
}
