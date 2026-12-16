// Une secciones/*.md en orden y genera entrega-grupo-3.md
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const orden = [
  '0-portada.md',
  '1-diagnostico.md',
  '2-incidentes.md',
  '3-propuesta.md',
  '3.1-decisiones-implicitas.md',
  '3.2-atam.md',
  '3.3-deuda.md',
  '3.4-plan-de-pago.md',
  '4-adr.md',
  '5-c4.md',
  '6-riesgos.md',
  '7-fuentes.md',
];

const existentes = new Set(readdirSync('secciones'));
const faltan = orden.filter((f) => !existentes.has(f));
if (faltan.length) {
  console.error('Faltan archivos:', faltan.join(', '));
  process.exit(1);
}

const titulo = '# Proyecto final · ComidaYa · Reto 2: «Nadie sabe por qué está hecho así» · Decisiones y deuda técnica\n';
const partes = orden.map((f) => readFileSync(`secciones/${f}`, 'utf8').trim());
const separado = partes.map((p, i) => {
  const f = orden[i];
  // separador --- antes de cada sección principal (no antes de 3.x)
  return /^\d-/.test(f) && i > 0 ? `---\n\n${p}` : p;
});
writeFileSync('entrega-grupo-3.md', `${titulo}\n${separado.join('\n\n')}\n`);
console.log('Listo: entrega-grupo-3.md');
