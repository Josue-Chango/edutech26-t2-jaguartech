import type { Fila } from './bd.ts';

// PostgreSQL de verdad (el de Netlify u otro servidor), por el controlador "pg" o uno compatible.
// Devuelve y recibe los datos igual que la base embebida, para que el resto del servidor no note la diferencia.

/** Lo mínimo que hace falta de un "Pool" de pg o de @neondatabase/serverless. */
export interface Grupo {
  query(consulta: unknown, valores?: unknown[]): Promise<any>;
  connect(): Promise<Cliente>;
  end?(): Promise<void>;
}
interface Cliente {
  query(consulta: unknown, valores?: unknown[]): Promise<any>;
  release(): void;
}

export interface Motor {
  query(sql: string, params?: unknown[]): Promise<Fila[]>;
  /** Varias sentencias seguidas, sin parámetros. */
  exec(sql: string): Promise<void>;
  transaccion<T>(fn: (tx: Pick<Motor, 'query' | 'exec'>) => Promise<T>): Promise<T>;
  cerrar(): Promise<void>;
}

// Igual que la base embebida: los enteros largos llegan como número y los intervalos como texto.
const tipos = {
  getTypeParser(oid: number): (valor: string) => unknown {
    if (oid === 20) return (v) => Number(v); // int8
    if (oid === 1186) return (v) => v; // interval
    return porDefecto(oid);
  },
};
let porDefecto: (oid: number) => (valor: string) => unknown = () => (v) => v;

/**
 * Una lista de JavaScript puede ir a una columna de lista (text[]) o a una jsonb, y el controlador no sabe a cuál.
 * Se le pregunta a PostgreSQL de qué tipo es cada parámetro (una vez por consulta) y las que van a json se envían como texto JSON.
 */
const tiposDeParametros = new Map<string, string[]>();
let contador = 0;

async function prepararParametros(ejecutar: Cliente | Grupo, sql: string, params: unknown[]): Promise<unknown[]> {
  if (!params.some(Array.isArray)) return params;
  let conocidos = tiposDeParametros.get(sql);
  if (!conocidos) {
    const nombre = `winay_p${process.pid}_${++contador}`;
    const respuesta = await ejecutar.query(
      `prepare ${nombre} as ${sql}; select parameter_types::text[] as tipos from pg_prepared_statements where name = '${nombre}'; deallocate ${nombre};`,
    );
    const filas = (Array.isArray(respuesta) ? respuesta : [respuesta]).flatMap((r: any) => r.rows ?? []);
    conocidos = (filas.find((f: any) => Array.isArray(f.tipos))?.tipos as string[] | undefined) ?? [];
    tiposDeParametros.set(sql, conocidos);
  }
  return params.map((p, i) => (Array.isArray(p) && /^jsonb?$/.test(conocidos![i] ?? '') ? JSON.stringify(p) : p));
}

export function motorNube(grupo: Grupo, parserPorDefecto: (oid: number) => (valor: string) => unknown): Motor {
  porDefecto = parserPorDefecto;
  const consultar = async (ejecutar: Cliente | Grupo, sql: string, params: unknown[] = []): Promise<Fila[]> => {
    const valores = await prepararParametros(ejecutar, sql, params);
    return (await ejecutar.query({ text: sql, values: valores, types: tipos })).rows as Fila[];
  };
  return {
    query: (sql, params) => consultar(grupo, sql, params),
    async exec(sql) {
      await grupo.query(sql);
    },
    async transaccion(fn) {
      const cliente = await grupo.connect();
      try {
        await cliente.query('begin');
        const resultado = await fn({
          query: (sql, params) => consultar(cliente, sql, params),
          async exec(sql) {
            await cliente.query(sql);
          },
        });
        await cliente.query('commit');
        return resultado;
      } catch (error) {
        await cliente.query('rollback').catch(() => undefined);
        throw error;
      } finally {
        cliente.release();
      }
    },
    async cerrar() {
      await grupo.end?.();
    },
  };
}
