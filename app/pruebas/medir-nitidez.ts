// Utilidad de calibración: imprime la medida de nitidez de varias imágenes sintéticas.
// Uso: node pruebas/medir-nitidez.ts [ruta-a-una-foto ...]
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { nitidez } from '../servidor/imagenes.ts';
import { paginaDePrueba } from './ayudas.ts';

const base = await paginaDePrueba();
const casos: [string, Buffer][] = [['página nítida', base]];
for (const s of [1, 2, 3, 4, 6]) casos.push([`desenfoque ${s}`, await sharp(base).blur(s).jpeg().toBuffer()]);
casos.push(['una sola línea nítida', await paginaDePrueba({ lineas: 1, renglones: false })]);
casos.push(['una sola línea borrosa', await sharp(await paginaDePrueba({ lineas: 1, renglones: false })).blur(5).jpeg().toBuffer()]);
casos.push(['página en blanco', await sharp({ create: { width: 1200, height: 1600, channels: 3, background: '#fbfaf5' } }).jpeg().toBuffer()]);
for (const ruta of process.argv.slice(2)) casos.push([ruta, readFileSync(ruta)]);

for (const [nombre, imagen] of casos) console.log(nombre.padEnd(24), (await nitidez(imagen)).toFixed(2));
