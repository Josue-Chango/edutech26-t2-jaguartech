import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PLANTILLAS_DISPONIBLES } from '../compartido/juego.ts';
import type { Motor } from './bd-nube.ts';

// La base de datos es PostgreSQL. En desarrollo corre embebida (PGlite) y ejecuta el mismo
// modelo-datos.sql que usará el servidor PostgreSQL de producción.

export type Fila = Record<string, any>;

export interface Consultas {
  query(sql: string, params?: unknown[]): Promise<Fila[]>;
}

export interface BD extends Consultas {
  transaccion<T>(fn: (tx: Consultas) => Promise<T>): Promise<T>;
  cerrar(): Promise<void>;
}

export const DOCENTE_DEMO = '00000000-0000-4000-8000-000000000001';
export const AULA_DEMO = '00000000-0000-4000-8000-0000000000a1';
const ESTUDIANTES_DEMO = ['Amaru', 'Sisa', 'Killa'];

export interface PlantillaCatalogo {
  clave: string;
  nombre: string;
  motor: string;
  fase: number;
  como_ensena: string;
  mecanicas: string[];
  eventos_al_acertar: string[];
  jugadores: { min: number; max: number };
  modalidades: string[];
  materias_afines: string[];
}

export interface Catalogo {
  plantillas: PlantillaCatalogo[];
}

/** De dónde salen el modelo de datos y las migraciones: de archivos (lo normal) o ya leídos en memoria (funciones en la nube). */
export interface FuenteSql {
  modelo: string;
  /** nombre del archivo -> su contenido */
  migraciones: Record<string, string>;
}

function leerFuente(rutaSql: string, dirMigraciones: string): FuenteSql {
  const nombres = existsSync(dirMigraciones) ? readdirSync(dirMigraciones).filter((f) => f.endsWith('.sql')) : [];
  return { modelo: readFileSync(rutaSql, 'utf8'), migraciones: Object.fromEntries(nombres.map((n) => [n, readFileSync(path.join(dirMigraciones, n), 'utf8')])) };
}

/** La base embebida (PGlite): desarrollo y pruebas. */
async function motorEmbebido(dir: string | null): Promise<Motor> {
  let pg: PGlite;
  if (dir) {
    mkdirSync(dir, { recursive: true });
    pg = new PGlite(path.join(dir, 'bd'));
  } else {
    pg = new PGlite();
  }
  await pg.waitReady;
  return {
    query: async (sql, params = []) => (await pg.query<Fila>(sql, params as any[])).rows,
    async exec(sql) {
      await pg.exec(sql);
    },
    transaccion: (fn) =>
      pg.transaction((tx) =>
        fn({
          query: async (sql, params = []) => (await tx.query<Fila>(sql, params as any[])).rows,
          async exec(sql) {
            await tx.exec(sql);
          },
        }),
      ) as Promise<any>,
    async cerrar() {
      await pg.close();
    },
  };
}

export async function abrirBD(opciones: {
  dir: string | null; rutaSql: string; dirMigraciones: string; catalogo: Catalogo;
  /** Si se pasa, se usa este PostgreSQL en lugar de la base embebida. */
  motor?: Motor;
  /** Si se pasa, el SQL sale de aquí y no de los archivos. */
  fuente?: FuenteSql;
}): Promise<BD> {
  const pg = opciones.motor ?? (await motorEmbebido(opciones.dir));
  const fuente = opciones.fuente ?? leerFuente(opciones.rutaSql, opciones.dirMigraciones);

  // Bases creadas con el nombre anterior del proyecto: se renombran sus esquemas en el sitio, sin perder datos.
  const ANTES = 'edu' + 'ka';
  const vieja = await pg.query(`select to_regnamespace('${ANTES}_scan')::text as esquema`);
  if (vieja[0]?.esquema) {
    await pg.transaccion(async (tx) => {
      await tx.exec(`alter schema ${ANTES}_core rename to winay_core; alter schema ${ANTES}_scan rename to winay_scan;`);
      // El texto de las funciones nombra los esquemas: se vuelven a crear con el nombre nuevo.
      const funciones = await tx.query(
        `select pg_get_functiondef(p.oid) as definicion from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname in ('winay_core', 'winay_scan') and p.prosrc like '%${ANTES}_%'`,
      );
      for (const f of funciones) await tx.exec(String(f.definicion).replaceAll(`${ANTES}_`, 'winay_'));
      await tx.query(`update winay_core.cuentas set correo = replace(correo, '@${ANTES}.demo', '@winay.demo') where correo like '%@${ANTES}.demo'`);
    });
  }

  const existe = await pg.query("select to_regnamespace('winay_scan')::text as esquema");
  if (!existe[0]?.esquema) {
    await pg.transaccion((tx) => tx.exec(fuente.modelo));
  }

  // Migraciones: cada archivo .sql de la carpeta se aplica una vez, en orden alfabético.
  await pg.exec('create table if not exists winay_core.migraciones (nombre text primary key, aplicada_en timestamptz not null default now())');
  const aplicadas = new Set((await pg.query('select nombre from winay_core.migraciones')).map((f) => f.nombre as string));
  const pendientes = Object.keys(fuente.migraciones).filter((f) => !aplicadas.has(f)).sort();
  for (const nombre of pendientes) {
    await pg.transaccion(async (tx) => {
      await tx.exec(fuente.migraciones[nombre]!);
      await tx.query('insert into winay_core.migraciones (nombre) values ($1)', [nombre]);
    });
  }

  const bd: BD = {
    query: (sql, params = []) => pg.query(sql, params),
    transaccion: (fn) => pg.transaccion((tx) => fn({ query: tx.query })),
    cerrar: () => pg.cerrar(),
  };

  // Mientras Wiñay TEACHER no exista, hay un único docente de demostración.
  await bd.query(
    "insert into winay_core.usuarios (id, rol, nombre) values ($1, 'docente', 'Docente de demostración') on conflict (id) do nothing",
    [DOCENTE_DEMO],
  );

  // Aula y estudiantes de demostración, para poder publicar y jugar sin Wiñay TEACHER ni STUDENT.
  await bd.query(
    "insert into winay_core.aulas (id, docente_id, nombre, grado_etapa, grado_nivel, codigo) values ($1, $2, '5.º A (demostración)', 'EGB', 5, 'DEMO5A') on conflict (id) do nothing",
    [AULA_DEMO, DOCENTE_DEMO],
  );
  for (const [i, nombre] of ESTUDIANTES_DEMO.entries()) {
    const id = `00000000-0000-4000-8000-0000000000e${i + 1}`;
    await bd.query("insert into winay_core.usuarios (id, rol, nombre) values ($1, 'estudiante', $2) on conflict (id) do nothing", [id, nombre]);
    await bd.query('insert into winay_core.aula_estudiantes (aula_id, estudiante_id) values ($1, $2) on conflict do nothing', [AULA_DEMO, id]);
  }

  // Mientras no haya cuentas, una única psicóloga de demostración recibe las solicitudes de ayuda.
  await bd.query(
    "insert into winay_core.usuarios (id, rol, nombre) values ('00000000-0000-4000-8000-0000000000d1', 'psicologo', 'Psicóloga de demostración (DECE)') on conflict (id) do nothing",
  );

  // El catálogo de plantillas se copia a la base; solo están activas las ya programadas.
  for (const p of opciones.catalogo.plantillas) {
    await bd.query(
      `insert into winay_scan.plantillas (clave, nombre, motor, mecanicas, eventos, jugadores_min, jugadores_max, activa)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       on conflict (clave) do update set nombre = excluded.nombre, motor = excluded.motor, mecanicas = excluded.mecanicas,
         eventos = excluded.eventos, jugadores_min = excluded.jugadores_min, jugadores_max = excluded.jugadores_max, activa = excluded.activa`,
      [p.clave, p.nombre, p.motor, p.mecanicas, p.eventos_al_acertar, p.jugadores.min, p.jugadores.max, (PLANTILLAS_DISPONIBLES as string[]).includes(p.clave)],
    );
  }
  return bd;
}
