import type { FastifyInstance } from 'fastify';
import type { Contexto } from './contexto.ts';
import { docenteActual, psicologoActual } from './cuentas.ts';
import { exigirUuid } from './errores.ts';
import * as bienestar from './bienestar.ts';
import * as estudiante from './estudiante.ts';
import * as partidas from './juegos/partidas.ts';
import * as juegos from './juegos/servicio.ts';

// Rutas de la fase 1. El contrato está en compartido/api-juegos.ts.

type Id = { Params: { id: string } };


export function registrarRutasJuegos(app: FastifyInstance, ctx: Contexto) {
  // ---- docente
  app.get('/api/scan/plantillas', async () => ({ plantillas: await juegos.plantillas(ctx) }));
  app.get('/api/scan/aulas', async () => ({ aulas: await juegos.aulas(ctx, docenteActual()) }));

  app.get<{ Querystring: { material_id?: string } }>('/api/scan/juegos', async (peticion) => ({
    juegos: await juegos.listar(ctx, docenteActual(), peticion.query.material_id ? exigirUuid(peticion.query.material_id, 'El material') : null),
  }));

  app.post('/api/scan/juegos', async (peticion, respuesta) => {
    respuesta.code(202);
    return juegos.crear(ctx, docenteActual(), peticion.body);
  });

  app.get<Id>('/api/scan/juegos/:id', (peticion) => juegos.obtener(ctx, docenteActual(), exigirUuid(peticion.params.id, 'El juego')));
  app.put<Id>('/api/scan/juegos/:id', (peticion) => juegos.guardar(ctx, docenteActual(), exigirUuid(peticion.params.id, 'El juego'), peticion.body));
  app.post<Id>('/api/scan/juegos/:id/probado', (peticion) => juegos.marcarProbado(ctx, docenteActual(), exigirUuid(peticion.params.id, 'El juego')));
  app.post<Id>('/api/scan/juegos/:id/regenerar', async (peticion, respuesta) => {
    respuesta.code(202);
    return juegos.regenerar(ctx, docenteActual(), exigirUuid(peticion.params.id, 'El juego'));
  });
  app.post<Id>('/api/scan/juegos/:id/variantes', async (peticion, respuesta) => {
    respuesta.code(202);
    return juegos.crearVariante(ctx, docenteActual(), exigirUuid(peticion.params.id, 'El juego'), peticion.body);
  });
  app.post<Id>('/api/scan/juegos/:id/aprobar', (peticion) => juegos.aprobar(ctx, docenteActual(), exigirUuid(peticion.params.id, 'El juego'), peticion.body));
  app.delete<Id>('/api/scan/juegos/:id', async (peticion, respuesta) => {
    await juegos.archivar(ctx, docenteActual(), exigirUuid(peticion.params.id, 'El juego'));
    respuesta.code(204);
  });
  app.get<Id>('/api/scan/juegos/:id/resultados', (peticion) => juegos.resultados(ctx, docenteActual(), exigirUuid(peticion.params.id, 'El juego')));

  // ---- estudiante (modo de demostración: sin inicio de sesión)
  app.get('/api/aula/estudiantes', async () => ({ estudiantes: await partidas.estudiantes(ctx) }));
  app.get<Id>('/api/aula/estudiantes/:id/juegos', async (peticion) => ({ juegos: await partidas.juegosDe(ctx, exigirUuid(peticion.params.id, 'El estudiante')) }));
  app.get<Id>('/api/aula/estudiantes/:id/progreso', (peticion) => partidas.progreso(ctx, exigirUuid(peticion.params.id, 'El estudiante')));

  app.get<Id>('/api/aula/estudiantes/:id/inicio', (peticion) => estudiante.inicio(ctx, exigirUuid(peticion.params.id, 'El estudiante')));
  app.get<Id>('/api/aula/estudiantes/:id/tienda', (peticion) => estudiante.tienda(ctx, exigirUuid(peticion.params.id, 'El estudiante')));
  app.post<Id>('/api/aula/estudiantes/:id/tienda/comprar', (peticion) => estudiante.comprar(ctx, exigirUuid(peticion.params.id, 'El estudiante'), peticion.body));
  app.put<Id>('/api/aula/estudiantes/:id/avatar', (peticion) => estudiante.guardarAvatar(ctx, exigirUuid(peticion.params.id, 'El estudiante'), peticion.body));
  app.post<{ Params: { id: string; clave: string } }>('/api/aula/estudiantes/:id/misiones/:clave/reclamar', (peticion) =>
    estudiante.reclamarMision(ctx, exigirUuid(peticion.params.id, 'El estudiante'), peticion.params.clave));
  app.get('/api/scan/resumen', () => estudiante.resumenDocente(ctx, docenteActual()));

  // ---- bienestar: pedir ayuda al psicólogo del colegio, y logros
  app.get<Id>('/api/aula/estudiantes/:id/ayuda', (peticion) => bienestar.ayudaDe(ctx, exigirUuid(peticion.params.id, 'El estudiante')));
  app.post<Id>('/api/aula/estudiantes/:id/ayuda', async (peticion, respuesta) => {
    respuesta.code(201);
    return bienestar.pedirAyuda(ctx, exigirUuid(peticion.params.id, 'El estudiante'), peticion.body);
  });
  app.get<Id>('/api/aula/estudiantes/:id/logros', async (peticion) => ({ logros: await bienestar.logrosDe(ctx, exigirUuid(peticion.params.id, 'El estudiante')) }));
  app.post<Id>('/api/scan/estudiantes/:id/derivar', async (peticion, respuesta) => {
    respuesta.code(201);
    return bienestar.derivar(ctx, docenteActual(), exigirUuid(peticion.params.id, 'El estudiante'), peticion.body);
  });
  app.get('/api/scan/derivaciones', async () => ({ derivaciones: await bienestar.derivaciones(ctx, docenteActual()) }));
  app.get('/api/bienestar/solicitudes', () => bienestar.bandeja(ctx, psicologoActual()));
  app.patch<Id>('/api/bienestar/solicitudes/:id', (peticion) => bienestar.atender(ctx, psicologoActual(), exigirUuid(peticion.params.id, 'La solicitud'), peticion.body));

  app.post('/api/aula/partidas', async (peticion, respuesta) => {
    respuesta.code(201);
    return partidas.iniciar(ctx, peticion.body);
  });
  app.post<Id>('/api/aula/partidas/:id/intentos', (peticion) => partidas.intentar(ctx, exigirUuid(peticion.params.id, 'La partida'), peticion.body));
  app.post<Id>('/api/aula/partidas/:id/terminar', (peticion) => partidas.terminar(ctx, exigirUuid(peticion.params.id, 'La partida'), peticion.body));

  app.get<{ Params: { archivo: string }; Querystring: { publicacion_id?: string } }>('/api/aula/recursos/:archivo', async (peticion, respuesta) => {
    const imagen = await partidas.recurso(ctx, exigirUuid(peticion.params.archivo, 'Esa imagen'), exigirUuid(peticion.query.publicacion_id, 'Esa imagen'));
    respuesta.header('content-type', 'image/jpeg').header('cache-control', 'private, max-age=3600').header('x-content-type-options', 'nosniff');
    return imagen;
  });
}
