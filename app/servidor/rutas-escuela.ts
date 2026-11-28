import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Contexto } from './contexto.ts';
import { docenteActual, psicologoActual } from './cuentas.ts';
import { datosInvalidos, exigirUuid } from './errores.ts';
import * as escuela from './escuela.ts';

// Rutas de perfil, cursos, tareas y seguimiento. El contrato está en compartido/api-escuela.ts.
// Quién puede entrar a cada grupo lo decide cuentas.ts antes de llegar aquí.

type Id = { Params: { id: string } };

async function leerFormulario(peticion: FastifyRequest): Promise<{ campos: Record<string, string>; archivos: Buffer[] }> {
  if (!peticion.isMultipart()) throw datosInvalidos('Se esperaba un formulario.');
  const campos: Record<string, string> = {};
  const archivos: Buffer[] = [];
  for await (const parte of peticion.parts()) {
    if (parte.type === 'file') {
      const datos = await parte.toBuffer();
      if (parte.fieldname === 'archivo' && datos.length) archivos.push(datos);
    } else {
      campos[parte.fieldname] = String(parte.value);
    }
  }
  return { campos, archivos };
}

const imagen = (respuesta: FastifyReply, datos: Buffer) => {
  respuesta.header('content-type', 'image/jpeg').header('cache-control', 'private, max-age=3600').header('x-content-type-options', 'nosniff');
  return datos;
};

export function registrarRutasEscuela(app: FastifyInstance, ctx: Contexto) {
  const docente = () => ({ id: docenteActual(), rol: 'docente' as const });
  const psicologo = () => ({ id: psicologoActual(), rol: 'psicologo' as const });

  // ---- perfil del docente
  app.get('/api/scan/perfil', () => escuela.perfil(ctx, docenteActual()));
  app.put('/api/scan/perfil', (peticion) => escuela.guardarPerfil(ctx, docenteActual(), peticion.body));
  app.put('/api/scan/perfil/foto', async (peticion) => {
    const { archivos } = await leerFormulario(peticion);
    if (!archivos[0]) throw datosInvalidos('No llegó ninguna imagen.');
    return escuela.guardarFoto(ctx, docenteActual(), archivos[0]);
  });
  app.delete('/api/scan/perfil/foto', () => escuela.guardarFoto(ctx, docenteActual(), undefined));
  app.get('/api/scan/perfil/foto', async (_peticion, respuesta) => imagen(respuesta, await escuela.leerFoto(ctx, docenteActual())));

  // ---- cursos
  app.get('/api/scan/cursos', async () => ({ aulas: await escuela.cursos(ctx, docenteActual()) }));
  app.post('/api/scan/cursos', async (peticion, respuesta) => {
    respuesta.code(201);
    return escuela.crearCurso(ctx, docenteActual(), peticion.body);
  });
  app.patch<Id>('/api/scan/cursos/:id', (peticion) => escuela.cambiarCurso(ctx, docenteActual(), exigirUuid(peticion.params.id, 'El curso'), peticion.body));
  app.post<Id>('/api/scan/cursos/:id/estudiantes', async (peticion, respuesta) => {
    respuesta.code(201);
    return escuela.agregarEstudiante(ctx, docenteActual(), exigirUuid(peticion.params.id, 'El curso'), peticion.body);
  });
  app.post<Id>('/api/scan/estudiantes/:id/pin', (peticion) => escuela.renovarPin(ctx, docenteActual(), exigirUuid(peticion.params.id, 'El estudiante')));
  app.delete<{ Params: { id: string; estudiante: string } }>('/api/scan/cursos/:id/estudiantes/:estudiante', async (peticion, respuesta) => {
    await escuela.sacarEstudiante(ctx, docenteActual(), exigirUuid(peticion.params.id, 'El curso'), exigirUuid(peticion.params.estudiante, 'El estudiante'));
    respuesta.code(204);
  });

  // ---- tareas (docente)
  app.get<{ Querystring: { aula_id?: string } }>('/api/scan/tareas', async (peticion) => ({
    tareas: await escuela.tareas(ctx, docenteActual(), peticion.query.aula_id ? exigirUuid(peticion.query.aula_id, 'El curso') : null),
  }));
  app.post('/api/scan/tareas', async (peticion, respuesta) => {
    respuesta.code(201);
    return escuela.crearTarea(ctx, docenteActual(), peticion.body);
  });
  app.get<Id>('/api/scan/tareas/:id', (peticion) => escuela.tareaDetalle(ctx, docenteActual(), exigirUuid(peticion.params.id, 'La tarea')));
  app.patch<Id>('/api/scan/tareas/:id', (peticion) => escuela.cambiarTarea(ctx, docenteActual(), exigirUuid(peticion.params.id, 'La tarea'), peticion.body));
  app.delete<Id>('/api/scan/tareas/:id', async (peticion, respuesta) => {
    await escuela.archivarTarea(ctx, docenteActual(), exigirUuid(peticion.params.id, 'La tarea'));
    respuesta.code(204);
  });
  app.patch<Id>('/api/scan/entregas/:id', (peticion) => escuela.revisarEntrega(ctx, docenteActual(), exigirUuid(peticion.params.id, 'La entrega'), peticion.body));
  app.get<Id>('/api/scan/entregas/archivos/:id', async (peticion, respuesta) =>
    imagen(respuesta, await escuela.archivoParaDocente(ctx, docenteActual(), exigirUuid(peticion.params.id, 'Esa imagen'))));

  // ---- tareas (estudiante)
  app.get<Id>('/api/aula/estudiantes/:id/tareas', async (peticion) => ({ tareas: await escuela.tareasDeEstudiante(ctx, exigirUuid(peticion.params.id, 'El estudiante')) }));
  app.put<{ Params: { id: string; tarea: string } }>('/api/aula/estudiantes/:id/tareas/:tarea/entrega', async (peticion) => {
    const estudiante = exigirUuid(peticion.params.id, 'El estudiante');
    const tarea = exigirUuid(peticion.params.tarea, 'La tarea');
    const { campos, archivos } = await leerFormulario(peticion);
    return escuela.entregar(ctx, estudiante, tarea, campos.texto, archivos);
  });
  app.get<{ Params: { id: string; archivo: string } }>('/api/aula/estudiantes/:id/entregas/archivos/:archivo', async (peticion, respuesta) =>
    imagen(respuesta, await escuela.archivoParaEstudiante(ctx, exigirUuid(peticion.params.id, 'El estudiante'), exigirUuid(peticion.params.archivo, 'Esa imagen'))));

  // ---- seguimiento (docente)
  app.get('/api/scan/estudiantes', async () => ({ estudiantes: await escuela.estudiantesDe(ctx, docente()) }));
  app.get<Id>('/api/scan/estudiantes/:id/seguimiento', (peticion) => escuela.seguimiento(ctx, docente(), exigirUuid(peticion.params.id, 'El estudiante')));
  app.post<Id>('/api/scan/estudiantes/:id/notas', async (peticion, respuesta) => {
    respuesta.code(201);
    return escuela.anotar(ctx, docente(), exigirUuid(peticion.params.id, 'El estudiante'), peticion.body);
  });
  app.delete<Id>('/api/scan/notas/:id', async (peticion, respuesta) => {
    await escuela.borrarNota(ctx, docente(), exigirUuid(peticion.params.id, 'La nota'));
    respuesta.code(204);
  });

  // ---- seguimiento (psicólogo)
  app.get('/api/bienestar/estudiantes', async () => ({ estudiantes: await escuela.estudiantesDe(ctx, psicologo()) }));
  app.get<Id>('/api/bienestar/estudiantes/:id/seguimiento', (peticion) => escuela.seguimiento(ctx, psicologo(), exigirUuid(peticion.params.id, 'El estudiante')));
  app.post<Id>('/api/bienestar/estudiantes/:id/notas', async (peticion, respuesta) => {
    respuesta.code(201);
    return escuela.anotar(ctx, psicologo(), exigirUuid(peticion.params.id, 'El estudiante'), peticion.body);
  });
  app.delete<Id>('/api/bienestar/notas/:id', async (peticion, respuesta) => {
    await escuela.borrarNota(ctx, psicologo(), exigirUuid(peticion.params.id, 'La nota'));
    respuesta.code(204);
  });
}
