/* Keeps one family's pictures in step between their phones.
   Every picture and name arrives already locked; the key is only in the family link, never here.
   Only phones that hold the link can read or write: KEY is the fingerprint of the password they derive from it. */
const KEY = '2a23d5cc56343c7734b58ff0d53b8e1c582818cceae014b33e6fa87e1dfc424f', FROM = 'https://atsushi808080.github.io', PAGE = 300000, MOST = 60, BIG = 700000;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

export default {
  async fetch(req, env) {
    const say = (status, o) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': FROM } });
    if (req.method !== 'POST') return say(405, { error: 'nothing to see here' });
    if (+req.headers.get('content-length') > BIG * 2) return say(413, { error: 'too big' });
    let q; try { q = JSON.parse(await req.text()); } catch (e) { return say(400, { error: 'not readable' }); }
    if (hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(q && q.a)))) !== KEY) return say(403, { error: 'family only' });

    await env.DB.prepare('CREATE TABLE IF NOT EXISTS item (k TEXT PRIMARY KEY, t INTEGER NOT NULL, s INTEGER NOT NULL, d TEXT NOT NULL)').run();

    /* put: [{k: which, t: when it was changed, d: the locked content}]; the newest change of each thing stays */
    const put = Array.isArray(q.put) ? q.put.slice(0, 20) : [], ok = put.every(p => p && /^[a-z0-9]{1,24}$/i.test(p.k) && Number.isSafeInteger(p.t) && p.t > 0 && typeof p.d === 'string' && p.d.length <= BIG);
    if (!ok) return say(400, { error: 'not readable' });
    if (put.length) {
      const have = (await env.DB.prepare('SELECT k FROM item').all()).results.map(r => r.k), fresh = new Set(put.map(p => p.k).filter(k => !have.includes(k)));
      if (have.length + fresh.size > MOST) return say(507, { error: 'full' });
      const soon = Date.now() + 60000;   /* a phone whose clock runs ahead must not lock the others out */
      await env.DB.batch(put.map(p => env.DB.prepare('INSERT INTO item (k, t, s, d) VALUES (?1, ?2, (SELECT COALESCE(MAX(s), 0) + 1 FROM item), ?3) ON CONFLICT(k) DO UPDATE SET t = excluded.t, s = excluded.s, d = excluded.d WHERE excluded.t >= item.t').bind(p.k, Math.min(p.t, soon), p.d)));
    }

    /* everything that changed after number n, in small helpings */
    const n = Number.isSafeInteger(q.n) ? q.n : 0, list = (await env.DB.prepare('SELECT k, s, LENGTH(d) AS size FROM item WHERE s > ?1 ORDER BY s').bind(n).all()).results;
    let sum = 0, last = n, take = 0; for (const r of list) { if (take && sum + r.size > PAGE) break; sum += r.size; last = r.s; take++; }
    const items = take ? (await env.DB.prepare('SELECT k, t, s, d FROM item WHERE s > ?1 AND s <= ?2 ORDER BY s').bind(n, last).all()).results : [];
    return say(200, { n: last, more: take < list.length, items });
  }
};
