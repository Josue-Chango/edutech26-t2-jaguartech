// Genera las claves de las primeras cuentas del sitio publicado, las deja escritas en CUENTAS-NETLIFY.md
// (que no se sube al repositorio) y escribe sus huellas en un archivo para la variable WINAY_CUENTAS_INICIALES.
// Uso: node netlify/crear-cuentas.ts <archivo-de-huellas>
import { randomInt } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { huellaDeClave } from '../servidor/cuentas.ts';

const destino = new URL('../CUENTAS-NETLIFY.md', import.meta.url);
if (existsSync(destino)) {
  console.error('CUENTAS-NETLIFY.md ya existe: bórralo si quieres generar claves nuevas.');
  process.exit(1);
}
const LETRAS = 'abcdefghjkmnpqrstuvwxyz';
const palabra = (n: number) => Array.from({ length: n }, () => LETRAS[randomInt(LETRAS.length)]).join('');
const clave = () => `${palabra(4)}-${palabra(4)}-${randomInt(1000, 10000)}`;
const pin = String(randomInt(0, 10000)).padStart(4, '0');
const docente = clave();
const psicologa = clave();

writeFileSync(destino, [
  '# Cuentas del sitio publicado (https://winay-demo.netlify.app)',
  '',
  'Guarda este archivo: las claves no se pueden recuperar, solo cambiar. No se sube al repositorio.',
  '',
  '| Quién | Cómo entra | Usuario | Clave |',
  '| --- | --- | --- | --- |',
  `| Docente | "Soy docente" | docente@winay.demo | ${docente} |`,
  `| Psicóloga | "Soy psicólogo o psicóloga" | psicologia@winay.demo | ${psicologa} |`,
  `| Estudiante (Amaru) | "Soy estudiante", código del curso DEMO5A | elegir "Amaru" | PIN ${pin} |`,
  '',
].join('\n'));
writeFileSync(process.argv[2]!, JSON.stringify([
  { rol: 'docente', correo: 'docente@winay.demo', huella: await huellaDeClave(docente) },
  { rol: 'psicologo', correo: 'psicologia@winay.demo', huella: await huellaDeClave(psicologa) },
  { rol: 'estudiante', nombre: 'Amaru', huella: await huellaDeClave(pin) },
]));
console.log('claves escritas en CUENTAS-NETLIFY.md');
