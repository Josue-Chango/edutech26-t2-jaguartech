// Crea un material de ejemplo con tres páginas en un servidor que ya esté en marcha.
// Uso: node pruebas/sembrar-demo.ts [http://localhost:5190]
import sharp from 'sharp';
import { paginaDePrueba } from './ayudas.ts';

const base = process.argv[2] ?? 'http://localhost:5190';

async function pedir(ruta: string, opciones: RequestInit = {}): Promise<any> {
  const r = await fetch(base + ruta, opciones);
  const cuerpo = (await r.json()) as any;
  if (!r.ok) throw new Error(`${ruta}: ${cuerpo.error?.mensaje ?? r.status}`);
  return cuerpo;
}

const material = await pedir('/api/scan/materiales', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ titulo: 'Cuaderno de fracciones', materia: 'matematicas', grado: { etapa: 'EGB', nivel: 5 }, unidad: 'Unidad 3: Fracciones' }),
});

const paginas = [
  await paginaDePrueba({ texto: 'Fracciones equivalentes' }),
  await paginaDePrueba({ texto: 'Suma de fracciones' }),
  // Una página tomada de lado y algo oscura, para probar los ajustes y los avisos.
  await sharp(await paginaDePrueba({ texto: 'Tarea', fondo: '#6d6a60' })).rotate(90).jpeg().toBuffer(),
];
const formulario = new FormData();
formulario.append('origen', 'imagen');
paginas.forEach((p, i) => formulario.append('archivo', new Blob([new Uint8Array(p)], { type: 'image/jpeg' }), `pagina-${i + 1}.jpg`));
const subida = await pedir(`/api/scan/materiales/${material.id}/archivos`, { method: 'POST', body: formulario });

console.log(`Material "${material.titulo}" creado con ${subida.archivos.length} páginas: ${material.id}`);
