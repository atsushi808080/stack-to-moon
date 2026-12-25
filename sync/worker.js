/* Keeps one family's pictures in step between their phones.
   Every picture and name arrives already locked; the key is only in the family link, never here.
   Only phones that hold the link can read or write: KEY is the fingerprint of the password they derive from it. */
import { DurableObject } from 'cloudflare:workers';
const KEY = '2a23d5cc56343c7734b58ff0d53b8e1c582818cceae014b33e6fa87e1dfc424f', FROM = 'https://atsushi808080.github.io', PAGE = 300000, MOST = 60, BIG = 700000;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

/* one small notebook, with one line for each thing: a name, a face, a life photo */
export class Family extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.q = (s, ...v) => ctx.storage.sql.exec(s, ...v).toArray(); this.q('CREATE TABLE IF NOT EXISTS item (k TEXT PRIMARY KEY, t INTEGER NOT NULL, s INTEGER NOT NULL, d TEXT NOT NULL)'); }
  swap(n, put) {
    const have = new Set(this.q('SELECT k FROM item').map(r => r.k)); for (const p of put) have.add(p.k); if (put.length && have.size > MOST) return null;
    /* someone else changed this thing since the phone last looked: nothing is overwritten, the phone gets the newer one and tries again */
    const no = []; for (const p of put) {
      const [old] = this.q('SELECT s FROM item WHERE k = ?', p.k); if (old && old.s > n) { no.push(p.k); continue; }
      this.q('INSERT INTO item (k, t, s, d) VALUES (?, ?, (SELECT COALESCE(MAX(s), 0) + 1 FROM item), ?) ON CONFLICT(k) DO UPDATE SET t = excluded.t, s = excluded.s, d = excluded.d', p.k, p.t, p.d);
    }
    /* everything that changed after number n, in small helpings */
    const list = this.q('SELECT s, LENGTH(d) AS size FROM item WHERE s > ? ORDER BY s', n); let sum = 0, last = n, take = 0; for (const r of list) { if (take && sum + r.size > PAGE) break; sum += r.size; last = r.s; take++; }
    return { n: last, no, more: take < list.length, items: take ? this.q('SELECT k, t, s, d FROM item WHERE s > ? AND s <= ? ORDER BY s', n, last) : [] };
  }
}

export default {
  async fetch(req, env) {
    const say = (status, o) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': FROM } });
    if (req.method !== 'POST') return say(405, { error: 'nothing to see here' });
    if (+req.headers.get('content-length') > BIG * 2) return say(413, { error: 'too big' });
    let q; try { q = JSON.parse(await req.text()); } catch (e) { return say(400, { error: 'not readable' }); }
    if (hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(q && q.a)))) !== KEY) return say(403, { error: 'family only' });
    /* n: the last change this phone has seen. put: [{k: which, t: when, d: the locked content}] */
    const put = Array.isArray(q.put) ? q.put.slice(0, 20) : []; if (!put.every(p => p && /^[a-z0-9]{1,24}$/i.test(p.k) && Number.isSafeInteger(p.t) && p.t > 0 && typeof p.d === 'string' && p.d.length <= BIG)) return say(400, { error: 'not readable' });
    const r = await env.FAMILY.get(env.FAMILY.idFromName('family')).swap(Number.isSafeInteger(q.n) && q.n >= 0 ? q.n : 0, put.map(p => ({ k: p.k, t: p.t, d: p.d })));
    return r ? say(200, r) : say(507, { error: 'full' });
  }
};
