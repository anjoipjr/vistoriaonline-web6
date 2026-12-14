import { readFile, writeFile, mkdir } from 'node:fs/promises';
// Deriva regras do módulo compartilhado; nenhuma posição é mantida em lista duplicada.
const source = await readFile('src/lib/fotos.ts', 'utf8');
const all = [...source.matchAll(/\{ key: "([a-z-]+)"/g)].map(m => m[1]);
const main = [...(source.match(/export const PRINCIPAIS[^=]*= \[([^\]]+)\]/)?.[1] ?? '').matchAll(/"([a-z-]+)"/g)].map(m => m[1]);
const extra = [...(source.match(/export const DESTAQUE[^=]*= \[([^\]]+)\]/)?.[1] ?? '').matchAll(/"([a-z-]+)"/g)].map(m => m[1]);
if (all.length !== 28 || main.length !== 6 || extra.length !== 1) throw new Error('Revise as regras de fotos antes de exportar.');
await mkdir('external-php', { recursive: true });
await writeFile('external-php/positions.json', JSON.stringify({ all, main, extra }, null, 2));
await writeFile('external-php/mysql.sql', await readFile('database/mysql.sql'));
