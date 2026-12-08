// Gives every quote in quotes.json a permanent "id", so its love count stays attached to it
// even if you later reword the text or reorder the file. Safe to run again: existing ids are kept.
//
//   node tools/add-ids.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../quotes.json', import.meta.url));
const raw = JSON.parse(readFileSync(file, 'utf8'));
const list = Array.isArray(raw) ? raw : raw.quotes;

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
const used = new Set(list.filter((q) => typeof q === 'object' && q.id).map((q) => String(q.id)));

let added = 0;
const out = list.map((q, i) => {
  const o = typeof q === 'string' ? { text: q } : q;
  if (o.id) return o;
  const text = String(o.text || o.quote || '');
  let id = slug((o.author ? o.author + ' ' : '') + text.split(/\s+/).slice(0, 6).join(' ')) || `quote-${i + 1}`;
  while (used.has(id)) id += `-${i + 1}`;
  used.add(id);
  added++;
  return { id, ...o };
});

writeFileSync(file, JSON.stringify(Array.isArray(raw) ? out : { ...raw, quotes: out }, null, 2) + '\n');
console.log(`${added} id${added === 1 ? '' : 's'} added, ${out.length} quotes total.`);
