// Love counter for rodolfocaldeira.com/quotes.
//
//   GET  /                 -> { counts: { "<quote id>": 12, ... } }
//   POST /?k=<id>&d=1      -> love a quote      -> { count }
//   POST /?k=<id>&d=-1     -> take it back      -> { count }
//
// Storage is one D1 database (see schema.sql). One love per visitor per quote is enforced here too:
// each love stores only a salted hash of (salt + IP + quote id), never the IP itself, and the hash
// differs per quote, so one visitor's loves can't be linked across quotes.

const ORIGINS = ['https://rodolfocaldeira.com'];
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const ID = /^[a-z0-9][a-z0-9_-]{0,63}$/i;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = ORIGINS.includes(origin) || LOCAL.test(origin);
    const cors = {
      'Access-Control-Allow-Origin': allowed ? origin : ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin',
    };
    const json = (body, status = 200, extra = {}) =>
      new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra } });

    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });

    const url = new URL(request.url);

    if (request.method === 'GET') {
      const { results } = await env.DB.prepare('SELECT id, n FROM loves WHERE n > 0').all();
      const counts = {};
      for (const r of results) counts[r.id] = r.n;
      return json({ counts }, 200, { 'Cache-Control': 'public, max-age=15' });
    }

    if (request.method !== 'POST') return json({ error: 'method' }, 405);
    if (!allowed) return json({ error: 'forbidden' }, 403);

    const id = url.searchParams.get('k') || '';
    if (!ID.test(id)) return json({ error: 'bad id' }, 400);
    const add = url.searchParams.get('d') !== '-1';

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const voter = await sha256(`${env.SALT || 'quotes'}|${ip}|${id}`);

    if (add) {
      const ins = await env.DB.prepare('INSERT OR IGNORE INTO votes (h) VALUES (?1)').bind(voter).run();
      if (ins.meta.changes > 0) {
        await env.DB.prepare('INSERT INTO loves (id, n) VALUES (?1, 1) ON CONFLICT(id) DO UPDATE SET n = n + 1').bind(id).run();
      }
    } else {
      const del = await env.DB.prepare('DELETE FROM votes WHERE h = ?1').bind(voter).run();
      if (del.meta.changes > 0) {
        await env.DB.prepare('UPDATE loves SET n = MAX(n - 1, 0) WHERE id = ?1').bind(id).run();
      }
    }
    const row = await env.DB.prepare('SELECT n FROM loves WHERE id = ?1').bind(id).first();
    return json({ count: row ? row.n : 0 });
  },
};

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
