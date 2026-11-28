import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Dónde se guardan las imágenes. En producción será un almacenamiento privado compatible con S3. */
export interface Almacen {
  guardar(clave: string, datos: Buffer): Promise<void>;
  leer(clave: string): Promise<Buffer>;
  /** Borra una clave o todo lo que cuelga de ella. */
  borrar(clave: string): Promise<void>;
}

// Las claves las genera el servidor a partir de identificadores (uuid); aun así se comprueba que no salgan de la carpeta.
const CLAVE_SEGURA = /^[a-z0-9][a-z0-9._/-]*$/;

export function almacenLocal(dir: string): Almacen {
  const ruta = (clave: string) => {
    if (!CLAVE_SEGURA.test(clave) || clave.includes('..')) throw new Error('Clave de almacenamiento no válida');
    return path.join(dir, ...clave.split('/'));
  };
  return {
    async guardar(clave, datos) {
      const destino = ruta(clave);
      await mkdir(path.dirname(destino), { recursive: true });
      await writeFile(destino, datos);
    },
    leer: (clave) => readFile(ruta(clave)),
    borrar: (clave) => rm(ruta(clave), { recursive: true, force: true }),
  };
}

export function almacenEnMemoria(): Almacen {
  const datos = new Map<string, Buffer>();
  return {
    async guardar(clave, contenido) {
      datos.set(clave, contenido);
    },
    async leer(clave) {
      const contenido = datos.get(clave);
      if (!contenido) throw new Error(`No existe ${clave}`);
      return contenido;
    },
    async borrar(clave) {
      for (const k of [...datos.keys()]) if (k === clave || k.startsWith(clave + '/')) datos.delete(k);
    },
  };
}
