'use strict';
/* The same family on every phone that holds the family link: whoever changes a picture, a name or a suit, the others get it.
   Everything is locked on this phone before it leaves. The key is the part of the link after #, which browsers never
   send anywhere, so the service that passes things on cannot read them, and nobody without the link can change them.
   Original photos stay on the phone they came from; only the painted pictures travel. */
const Sync = {
  AT: 'https://stack-to-moon.atsushi8080.workers.dev/', MARK: /#sen-([\w-]{22})(?![\w-])/, SLOTS: 12,
  S: null, lock: null, door: '', busy: false, again: false, ok: null, bad: false, soonT: 0,

  get on() { return !!this.S && !this.bad; },
  link() { return location.origin + location.pathname + '?openExternalBrowser=1#sen-' + this.S.key; },

  /* ---------- the key ---------- */
  b64(a) { let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  un64(s) { s = atob(s.replace(/-/g, '+').replace(/_/g, '/')); const a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return a; },
  async unlock() {
    const C = crypto.subtle, base = await C.importKey('raw', this.un64(this.S.key), 'HKDF', false, ['deriveBits', 'deriveKey']), how = s => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: new TextEncoder().encode(s) });
    this.lock = await C.deriveKey(how('lock'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); this.door = this.b64(new Uint8Array(await C.deriveBits(how('door'), base, 256)));
  },
  async close(k, o) { const T = new TextEncoder(), iv = crypto.getRandomValues(new Uint8Array(12)), d = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: T.encode(k) }, this.lock, T.encode(JSON.stringify(o)))), a = new Uint8Array(12 + d.length); a.set(iv); a.set(d, 12); return this.b64(a); },
  async open(k, d) { const a = this.un64(d); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.subarray(0, 12), additionalData: new TextEncoder().encode(k) }, this.lock, a.subarray(12)))); },

  /* ---------- what this phone holds, in small pieces: p1 name and suit, f1 face, l0 to l11 life photos ---------- */
  mine() {
    const o = { order: Fam.people.filter(isOurs).map(p => p.id), best: Object.fromEntries(Object.entries(Fam.best).sort()) }, L = Fam.photos;
    for (const p of Fam.people) if (isOurs(p)) { o[p.id] = { name: p.name, suit: p.suit }; o['f' + p.id.slice(1)] = { url: p.url || '', stamp: p.url ? p.stamp || 0 : 0 }; }
    for (const q of L) if (q.slot === undefined) for (let i = 0; i < this.SLOTS; i++) if (!L.some(x => x.slot === i)) { q.slot = i; break; }
    for (let i = 0; i < this.SLOTS; i++) { const q = L.find(x => x.slot === i); o['l' + i] = q ? { id: q.id, url: q.url } : {}; }
    return o;
  },
  untouched(k, v) { const q = OURS.find(p => p.id === 'p' + k.slice(1)); return this.sum(v) === this.sum(k === 'order' ? OURS.map(p => p.id) : k[0] === 'p' ? { name: q.name, suit: q.suit } : k[0] === 'f' ? { url: '', stamp: 0 } : {}); },
  sum(o) { const s = JSON.stringify(o); let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length; },

  /* ---------- to and fro ---------- */
  async ask(o) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
    try { const r = await fetch(this.AT, { method: 'POST', body: JSON.stringify(Object.assign({ a: this.door }, o)), signal: stop.signal }); if (r.status === 403) this.bad = true; if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); }
  },
  async take(items, first) {
    let news = false; const was = this.S.was;
    for (const i of items) {
      let o; try { o = await this.open(i.k, i.d); } catch (e) { continue; } const s = this.sum(o), now = this.mine(), k = i.k; if (s === was[k] || !(k in now)) continue;
      const unsent = !first && this.sum(now[k]) !== was[k];
      if (unsent && k[0] !== 'l' && k !== 'best') continue;   /* changed here a moment ago: ours goes out next */
      was[k] = s; if (this.sum(now[k]) === s) continue;
      const n = +k.slice(1), here = k[0] === 'l' && Fam.photos.find(x => x.slot === n); if (here && !o.id && (first || unsent)) continue; news = true;   /* emptied elsewhere, but ours is new */
      if (k === 'order') { const at = p => { const n = o.indexOf(p.id); return n < 0 ? 99 : n; }; Fam.people.sort((a, b) => at(a) - at(b)); }
      else if (k === 'best') { for (const id in o) Fam.best[id] = Math.max(Fam.best[id] || 0, +o[id] || 0); }
      else if (k[0] === 'p') { const p = Fam.people.find(x => x.id === k); p.name = String(o.name).slice(0, 6) || p.name; if (SUITS[o.suit]) p.suit = o.suit; }
      else if (k[0] === 'f') { const p = Fam.people.find(x => x.id === 'p' + k.slice(1)); let art = null; if (o.url) try { art = await fromURL(o.url); } catch (e) { continue; } p.art = art; p.url = o.url || null; p.stamp = o.stamp; p.src = p.crop = null; }
      else {
        if (here) if (first || unsent) delete here.slot; else Fam.photos.splice(Fam.photos.indexOf(here), 1);   /* two new pictures in one place: ours moves over */
        if (o.url) try { Fam.photos.push({ id: o.id, url: o.url, slot: n, art: await fromURL(o.url) }); } catch (e) { /* a damaged picture */ } }
    }
    return news;
  },
  async run() {
    if (!this.on || !this.door) return; if (this.busy) { this.again = true; return; } this.busy = true; let news = false; const S = this.S;
    try {
      const first = !S.met; if (first) for (const q of Fam.photos) delete q.slot;
      for (let more = true; more;) { const r = await this.ask({ n: S.n }); if (await this.take(r.items, first)) news = true; S.n = r.n; more = r.more; }
      S.met = true; if (first && Fam.photos.length > this.SLOTS) { Fam.photos.sort((a, b) => (a.slot === undefined) - (b.slot === undefined)); Fam.photos.length = this.SLOTS; }
      for (let left = true, tries = 0; left && tries < 6; tries++) for (const k of (left = false, Object.keys(this.mine()))) {
        const v = this.mine()[k], s = this.sum(v); if (S.was[k] === s) continue; if (S.was[k] === undefined && this.untouched(k, v)) { S.was[k] = s; continue; }
        const r = await this.ask({ n: S.n, put: [{ k, t: Date.now(), d: await this.close(k, v) }] }); if (r.no.includes(k)) left = true; else S.was[k] = s;   /* refused: someone was quicker, so look at theirs and go round again */
        if (await this.take(r.items, false)) news = true; S.n = r.n;
      }
      this.ok = true;
    } catch (e) { this.ok = false; }
    if (S === this.S) await Store.set('sync', S); this.busy = false; if (news) { save(true); this.show(); } this.tell(); if (this.again) { this.again = false; this.run(); }
  },
  soon() { clearTimeout(this.soonT); this.soonT = setTimeout(() => this.run(), 700); },

  /* ---------- on the screen ---------- */
  show() {
    const at = document.body.dataset.ui; if (at === 'home') return goHome(true); if (at !== 'sheet') return;
    if (/INPUT|SELECT/.test((document.activeElement || {}).tagName) && document.activeElement.type !== 'file' || ['assign', 'adjust', 'photo', 'busy'].some(i => !$(i).hidden)) return void setTimeout(() => this.show(), 1200); drawPeople(); drawPics();
  },
  tell() {
    const on = this.on; $('syncOn').hidden = !on; $('syncOff').hidden = on; $('syncT').textContent = this.ok === false ? '現在連不上，等連上會自己補' : '全家同步中';
    if (this.bad) $('syncM').textContent = '這個家人連結不能用了，請家人再傳一次給你。';
    if (on) { $('keepNote').textContent = '只會找臉的位置，不會辨認是誰。原本的照片不會離開手機，只有重畫過的會加密，同步給有家人連結的人。'; for (const e of document.querySelectorAll('[data-sync]')) e.textContent = e.dataset.sync; }
  },
  async join(text) {
    const key = (String(text).match(this.MARK) || [])[1]; if (!key) return false; if (!this.S || this.S.key !== key) this.S = { key, n: 0, was: {}, met: false }; this.bad = false; this.ok = null;
    await this.unlock(); await Store.set('sync', this.S); await this.run(); this.carry(); return this.on;
  },
  /* A home-screen copy on an iPhone has a memory of its own, so there the address it is made from has to hold the key.
     Everywhere else the key is taken out of the address bar. */
  carry() {
    const app = navigator.standalone === true; if (APPLE && this.on && !app) { history.replaceState(null, '', location.pathname + '#sen-' + this.S.key); const m = document.querySelector('link[rel=manifest]'); if (m) m.remove(); }
    else if (this.MARK.test(location.hash) && !app) history.replaceState(null, '', location.pathname);
  },
  async start() {
    const kept = await Store.get('sync'), found = this.MARK.test(location.hash); if (kept && kept.key) this.S = kept;
    if (found) await this.join(location.hash); else if (this.S) { await this.unlock(); this.tell(); await this.run(); this.carry(); }
    this.tell(); const look = () => { if (!document.hidden && ['home', 'sheet'].includes(document.body.dataset.ui)) this.run(); };
    setInterval(look, 20000); document.addEventListener('visibilitychange', look); addEventListener('online', look); $('openFam').addEventListener('click', look);
    addEventListener('hashchange', () => { if (this.MARK.test(location.hash) && location.hash !== '#sen-' + (this.S || {}).key) this.join(location.hash); });
    $('syncPaste').onclick = async () => { let t = ''; try { t = await navigator.clipboard.readText(); } catch (e) { /* typed or pasted by hand instead */ } if (!await this.join(t)) { $('syncM').textContent = this.bad ? $('syncM').textContent : '沒有拿到家人連結。長按下面的格子，選「貼上」。'; $('syncIn').hidden = false; $('syncIn').focus(); } };
    $('syncIn').oninput = async () => { if (await this.join($('syncIn').value)) { $('syncIn').value = ''; $('syncIn').blur(); } };
  }
};
