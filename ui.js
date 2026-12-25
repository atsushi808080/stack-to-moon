'use strict';
/* Buttons, the family sheet, the family ranking, and saving on this device. */

/* ---------- saving: IndexedDB in this browser only ---------- */
const Store = {
  db: null,
  open() { return new Promise(ok => { try { const q = indexedDB.open('stack-to-moon', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => { this.db = q.result; ok(true); }; q.onerror = q.onblocked = () => ok(false); } catch (e) { ok(false); } }); },
  get(k) { return new Promise(ok => { if (!this.db) return ok(null); try { const r = this.db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null); } catch (e) { ok(null); } }); },
  set(k, v) { return new Promise(ok => { if (!this.db) return ok(false); try { const t = this.db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => ok(true); t.onerror = t.onabort = () => ok(false); } catch (e) { ok(false); } }); }
};
const toURL = (c, q = .9) => c.toDataURL('image/jpeg', q);
const fromURL = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const c = mk(i.naturalWidth, i.naturalHeight); c.getContext('2d').drawImage(i, 0, 0); ok(c); }; i.onerror = no; i.src = u; });
let saveT = 0;
function save(quiet) {
  clearTimeout(saveT); saveT = setTimeout(async () => {
    const ok = await Store.set('family', { v: 3, people: Fam.people.map(p => ({ id: p.id, name: p.name, kind: p.kind, suit: p.suit, src: p.src, crop: p.crop, url: p.url, stamp: p.stamp })), photos: Fam.photos.map(p => ({ id: p.id, url: p.url, slot: p.slot })), best: Fam.best });
    $('nosave').hidden = ok; if (!quiet && typeof Sync !== 'undefined') Sync.soon();
  }, 200);
}
/* The family is always the same seven people. Someone added in an earlier version stays only while there is a photo of them to lose. */
const OURS = Fam.people.map(p => Object.assign({}, p)), isOurs = p => OURS.some(q => q.id === p.id);
async function load() {
  await Store.open(); const d = await Store.get('family'); if (!d || !d.people || !d.people.length) return;
  for (const p of d.people) if (p.url) try { p.art = await fromURL(p.url); } catch (e) { p.url = p.src = null; }
  for (const q of OURS) if (!d.people.some(p => p.id === q.id)) { const same = d.people.find(p => !isOurs(p) && p.name === q.name); if (same) Object.assign(same, { id: q.id, kind: q.kind }); }   /* an aunt added by hand is the aunt */
  const all = d.people.filter(p => isOurs(p) || p.url); OURS.forEach((q, i) => { if (!all.some(p => p.id === q.id)) all.splice(i, 0, Object.assign({}, q)); });
  if ((d.v || 1) < 2) for (const p of all) p.name = { 爺爺: '阿公', 奶奶: '阿嬤' }[p.name] || p.name;   /* what this family calls them; names typed later are left alone */
  if ((d.v || 1) < 3) for (const p of all) if (p.id === 'p1' && /^小?寶寶$/.test(p.name)) p.name = OURS[0].name;
  Fam.people = all.map(p => Object.assign(p, { suit: SUITS[p.suit] ? p.suit : 'bear' })); Fam.photos = []; for (const q of d.photos || []) try { q.art = await fromURL(q.url); Fam.photos.push(q); } catch (e) { /* skip a damaged picture */ }
  Fam.best = Object.fromEntries(Object.entries(d.best || {}).filter(([id]) => Fam.people.some(p => p.id === id)));
}

/* ---------- which screen ---------- */
/* the screen stays on while someone plays; phones forget this whenever the page is left */
function stayLit() { if (navigator.wakeLock && ['play', 'end'].includes(document.body.dataset.ui)) navigator.wakeLock.request('screen').then(w => { ui.wake = w; }).catch(() => { }); }
const babyName = () => (Fam.people.find(p => p.kind === 'baby') || OURS[0]).name;
function ui(n) { document.body.dataset.ui = n; $('playName').textContent = babyName() + '玩'; if (n === 'play') { document.body.classList.toggle('adult', G.mode === 'adult'); $('toast').textContent = ''; G.dizzy = G.shown = G.shower = 0; unask(); $('quit').setAttribute('aria-label', isBaby() ? '按住回首頁' : '回首頁'); stayLit(); } else if (n !== 'end' && ui.wake) { ui.wake.release().catch(() => { }); ui.wake = null; } }
function pillIn(el, s) { el.textContent = ''; if (s) { const e = document.createElement('span'); e.textContent = s; el.append(e); } }
let toastT = 0; function toast(s, ms = 900) { pillIn($('toast'), s); clearTimeout(toastT); toastT = setTimeout(() => pillIn($('toast'), ''), ms); }
const BAL = '<svg viewBox="0 0 22 28" fill="currentColor" aria-hidden="true"><path d="M11 1c5 0 9 4 9 9.300 0 5-4 9.700-7.600 10.700l1.300 2.400H8.300L9.600 21C6 20 2 15.300 2 10.300 2 5 6 1 11 1z"/></svg>';
function hud() { $('floors').textContent = G.tower.length; $('lives').innerHTML = [0, 1, 2].map(i => i < G.lives ? BAL : BAL.replace('<svg', '<svg class="off"')).join(''); }
function hold(el, ms, f) {
  let id = 0; const stop = () => { cancelAnimationFrame(id); id = 0; el.style.setProperty('--p', 0); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); Snd.boot(); const t0 = performance.now(), go = () => { const k = (performance.now() - t0) / ms; el.style.setProperty('--p', Math.min(1, k)); if (k >= 1) { stop(); f(); } else id = requestAnimationFrame(go); }; go(); });
  for (const n of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(n, stop);
  el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } }); el.addEventListener('contextmenu', e => e.preventDefault());
}

/* ---------- faces of the family as small pictures ---------- */
const avaCache = new Map();
async function ava(p) { const k = [p.id, p.kind, p.suit, p.stamp || 0].join(); if (!avaCache.has(k)) avaCache.set(k, ask(() => toURL(avatar(p, 208), .92))); return avaCache.get(k); }
const avaImg = p => { const i = new Image(); i.alt = ''; ava(p).then(u => { i.src = u; }); return i; };

/* ---------- grown-up result and ranking ---------- */
function result() {
  const n = G.score; ui('result'); $('got').textContent = '疊了 ' + n + ' 層'; const top = Math.max(0, ...Object.values(Fam.best)); $('ask').textContent = n > top && top ? '破了家裡的紀錄！是誰玩的？' : '這次是誰玩的？點一下記到排行榜';
  const w = $('who'); w.textContent = ''; const before = Object.assign({}, Fam.best);
  for (const p of Fam.people) { const b = document.createElement('button'); b.setAttribute('aria-pressed', 'false'); b.append(avaImg(p), p.name); b.onclick = () => { Fam.best = Object.assign({}, before); Fam.best[p.id] = Math.max(n, before[p.id] || 0); for (const x of w.children) x.setAttribute('aria-pressed', x === b); save(); rank(); speak(p); }; w.append(b); }
  rank();
}
function rank() { const l = $('rank'); l.textContent = ''; Fam.people.filter(p => Fam.best[p.id]).sort((a, b) => Fam.best[b.id] - Fam.best[a.id]).slice(0, 5).forEach(p => { const li = document.createElement('li'), s = document.createElement('span'), b = document.createElement('b'); s.textContent = p.name; b.textContent = Fam.best[p.id] + ' 層'; li.append(avaImg(p), s, b); l.append(li); }); }

/* ---------- family sheet ---------- */
const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
async function busy(s) { $('busy').hidden = !s; $('busyT').textContent = s || ''; if (s) await frame(); }
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function filePick(label, cls, id, f, many) { const l = el('label', cls, label), i = el('input'); i.type = 'file'; i.accept = 'image/*'; i.id = id; i.multiple = !!many; i.onchange = () => { const a = [...i.files]; i.value = ''; if (a.length) f(many ? a : a[0]); }; l.append(i); return l; }
function drawPeople() {
  const u = $('people'); u.textContent = '';
  Fam.people.forEach((p, i) => {
    const s = SUITS[p.suit], li = el('li'); li.style.setProperty('--c', s.card);
    const av = el('button', 'ava'); av.setAttribute('aria-label', p.name + (p.src ? '，調整照片' : '')); av.append(avaImg(p)); av.onclick = () => { Snd.boot(); if (p.src) adjust(p); else { speak(p); } };
    const box = el('div'), nm = el('input'); nm.type = 'text'; nm.value = p.name; nm.maxLength = 6; nm.id = 'name-' + p.id; nm.setAttribute('aria-label', '稱呼'); nm.onchange = () => { p.name = nm.value.trim() || '家人'; nm.value = p.name; const k = isOurs(p) ? p.kind : kindOf(p.name); if (k !== p.kind) { p.kind = k; drawPeople(); } save(); };
    const c = el('div', 'chips'); c.append(filePick(p.url ? '換照片' : '放照片', p.url ? 'chip' : 'chip main', 'file-' + p.id, f => onePhoto(p, f)));
    const dress = el('button', 'chip', s.name + '裝'); dress.setAttribute('aria-label', '換動物裝，現在是' + s.name); dress.onclick = () => { p.suit = SUIT_IDS[(SUIT_IDS.indexOf(p.suit) + 1) % SUIT_IDS.length]; Snd.boot(); speak(p); save(); drawPeople(); }; c.append(dress);
    if (i) { const up = el('button', 'chip', '往上'); up.onclick = () => { Fam.people.splice(i, 1); Fam.people.splice(i - 1, 0, p); save(); drawPeople(); }; c.append(up); }
    if (!isOurs(p)) { const x = el('button', 'chip', '移除'); x.onclick = () => { Fam.people.splice(i, 1); delete Fam.best[p.id]; save(); drawPeople(); }; c.append(x); }
    box.append(nm, c); li.append(av, box); u.append(li);
  });
}
/* the three small pictures that explain what happens to a photo */
function drawHow() {
  if ($('how1').src) return; const S = 300, spots = [['gpa', 92, 108, 47], ['gma', 208, 112, 47], ['baby', 150, 196, 39]];
  const snap = rings => { const c = mk(S, S), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); g.beginPath(); g.roundRect(16, 16, S - 32, S - 32, 22); g.clip(); g.fillStyle = '#a9dcf3'; g.fillRect(0, 0, S, S); g.fillStyle = '#a5d98c'; g.fillRect(0, 205, S, 95);
    for (const [k, x, y, r] of spots) { g.fillStyle = { gpa: '#5d86c4', gma: '#d9728f', baby: '#ffc93c' }[k]; g.beginPath(); g.ellipse(x, y + r * 2.05, r * 1.25, r * 1.3, 0, 0, TAU); g.fill(); g.fillStyle = TOON[k].hair; g.beginPath(); g.arc(x, y - (k === 'gpa' ? 0 : 5), r * (k === 'gma' ? 1.16 : 1.04), 0, TAU); g.fill(); g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip(); g.drawImage(toonFace(k, 'happy'), x - r, y - r, r * 2, r * 2); g.restore(); if (rings) { g.strokeStyle = '#ff5f4d'; g.lineWidth = 9; g.setLineDash([17, 10]); g.beginPath(); g.arc(x, y, r + 12, 0, TAU); g.stroke(); g.setLineDash([]); } } return c.toDataURL('image/png'); };
  $('how1').src = snap(false); $('how2').src = snap(true); ask(() => toURL(avatar({ id: 'how', name: '', kind: 'gma', suit: 'sheep' }, 300, 'happy'), .92)).then(u => { $('how3').src = u; });
}
function drawPics() {
  const g = $('pics'); g.textContent = ''; Fam.photos.forEach((q, i) => { const d = el('div'), m = new Image(), x = el('button'), b = el('i', '', '×'); d.style.setProperty('--k', CANDY[i % 6]); m.src = q.url; m.alt = '生活照 ' + (i + 1); x.setAttribute('aria-label', '移除這張生活照'); x.append(b); x.onclick = () => { Fam.photos.splice(i, 1); save(); drawPics(); }; d.append(m, x); g.append(d); });
  if (Fam.photos.length < 12) g.append(filePick(Fam.photos.length ? '再加幾張' : '選生活照', '', 'life', lifePhotos, true));
}
/* the face finder is a big file, so it loads only when photos are wanted */
let finder = null;
const loadFinder = () => finder || (finder = new Promise(ok => { const s = document.createElement('script'); s.src = 'facefinder.js'; s.onload = ok; s.onerror = () => { finder = null; ok(); }; document.head.append(s); }));
const fail = async s => { await busy(s); setTimeout(() => busy(''), 2200); };

async function setFace(p, c, f) {
  const R = f.s * 2.4, src = Photo.crop(c, f.x, f.y, R, 660); p.src = toURL(src, .88); p.crop = { x: .5, y: .5 + .02 * f.s / R, s: f.s * 1.08 / R }; await bake(p, src);
}
async function bake(p, src) { const n = src.width; p.art = paint(Photo.crop(src, p.crop.x * n, p.crop.y * n, p.crop.s * n, 420), true); p.url = toURL(p.art, .92); p.stamp = Date.now(); }
async function onePhoto(p, file) {
  await busy('正在畫' + p.name);
  try { await loadFinder(); const c = await Photo.read(file), f = Photo.faces(c)[0]; await setFace(p, c, f || { x: c.width / 2, y: c.height * .45, s: Math.min(c.width, c.height) * .5 }); save(); drawPeople(); await busy(''); if (!f) adjust(p, '沒找到臉，自己拖進圓圈裡'); }
  catch (e) { await fail('這張照片打不開，換一張試試'); }
}
async function lifePhotos(files) {
  const list = files.slice(0, 12 - Fam.photos.length); let bad = 0; await busy('正在打開照片'); await loadFinder();
  for (let i = 0; i < list.length; i++) { await busy('正在畫第 ' + (i + 1) + ' 張，共 ' + list.length + ' 張'); try { const c = await Photo.read(list[i]), a = paint(Photo.blockCrop(c), false); Fam.photos.push({ id: 'l' + Date.now() + i, art: a, url: toURL(a, .88) }); } catch (e) { bad++; } }
  save(); drawPics(); if (bad) await fail('有 ' + bad + ' 張照片打不開'); else await busy('');
}
async function groupPhoto(file) {
  await busy('正在找照片裡的家人'); let c, fs;
  try { await loadFinder(); c = await Photo.read(file); fs = Photo.faces(c).slice(0, 7); } catch (e) { return fail('這張照片打不開，換一張試試'); }
  await busy(''); if (!fs.length) return fail('沒找到清楚的臉，換一張正面一點的');
  const small = fs.reduce((a, b) => b.s < a.s ? b : a), baby = Fam.people.find(p => p.kind === 'baby'); fs.sort((a, b) => a.x - b.x);
  const rest = Fam.people.filter(p => p !== baby), who = fs.map(f => (fs.length > 1 && baby && f === small ? baby : rest.shift()) || null).map(p => p ? p.id : '');
  $('asT').textContent = '找到 ' + fs.length + ' 張臉'; const box = $('faces'); box.textContent = '';
  fs.forEach((f, i) => { const l = el('label'), m = new Image(), s = el('select'); m.src = toURL(Photo.crop(c, f.x, f.y, f.s * 1.5, 160)); m.alt = '第 ' + (i + 1) + ' 張臉'; s.id = 'who-' + i; for (const [v, t] of [...Fam.people.map(p => [p.id, p.name]), ['', '不放這張']]) { const o = el('option', '', t); o.value = v; s.append(o); } s.value = who[i]; s.onchange = () => { const old = who[i], j = s.value ? who.indexOf(s.value) : -1; who[i] = s.value; if (j >= 0 && j !== i) { who[j] = old; $('who-' + j).value = old; } }; l.append(m, s); box.append(l); });
  $('assign').hidden = false;
  $('asNo').onclick = () => { $('assign').hidden = true; };
  $('asOk').onclick = async () => { $('assign').hidden = true; for (let i = 0; i < fs.length; i++) { const p = Fam.people.find(q => q.id === who[i]); if (!p) continue; await busy('正在畫' + p.name); await setFace(p, c, fs[i]); } save(); drawPeople(); await busy(''); };
}

/* drag and zoom a face into the hood */
async function adjust(p, title) {
  const src = await fromURL(p.src), n = src.width, cv = $('cut'), g = cv.getContext('2d'), z = $('zoom'), s = Object.assign({}, p.crop), lo = .18, hi = 1.1, pts = new Map(); let pin = 0;
  $('adT').textContent = title || '把臉放進圓圈裡'; $('adjust').hidden = false; z.value = Math.round((1 - (s.s - lo) / (hi - lo)) * 100);
  const show = () => { s.x = clamp(s.x, .02, .98); s.y = clamp(s.y, .02, .98); s.s = clamp(s.s, lo, hi); g.fillStyle = '#e9d6c4'; g.fillRect(0, 0, 420, 420); const k = 420 / (s.s * n); g.imageSmoothingQuality = 'high'; g.drawImage(src, 210 - s.x * n * k, 210 - s.y * n * k, n * k, n * k); }; show();
  z.oninput = () => { s.s = hi - (hi - lo) * z.value / 100; show(); };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); pin = 0; };
  cv.onpointermove = e => { const o = pts.get(e.pointerId); if (!o) return; const w = cv.clientWidth; if (pts.size === 1) { s.x -= (e.clientX - o[0]) / w * s.s; s.y -= (e.clientY - o[1]) / w * s.s; } pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pin) { s.s *= pin / d; z.value = Math.round((1 - (s.s - lo) / (hi - lo)) * 100); } pin = d; } show(); };
  cv.onpointerup = cv.onpointercancel = e => { pts.delete(e.pointerId); pin = 0; };
  $('adOk').onclick = async () => { $('adjust').hidden = true; await busy('正在畫' + p.name); p.crop = s; await bake(p, src); save(); drawPeople(); await busy(''); };
}

/* ---------- poster ---------- */
let shotBlob = null, saver = null;
async function showPoster() {
  await busy('正在拍全家福'); try { if (document.fonts) await Promise.race([document.fonts.load('900 100px GoRound', '疊到月亮上' + Fam.people.map(p => p.name).join('')), new Promise(r => setTimeout(r, 1500))]); } catch (e) { /* system font is fine */ }
  const c = await ask(poster); shotBlob = await new Promise(r => c.toBlob(r, 'image/jpeg', .93)); $('shot').src = URL.createObjectURL(shotBlob); $('shotSave').hidden = !saver; $('shotTip').textContent = '長按圖片可以存起來，也可以直接截圖'; $('photo').hidden = false; await busy('');
}
$('shotSave').onclick = async () => { try { await saver.save({ filename: '疊到月亮上.jpg', data: shotBlob }); $('shotTip').textContent = '存好了'; } catch (e) { if (e && e.code !== 'declined') $('shotTip').textContent = '這裡存不了，請長按圖片或截圖'; } };
$('shotNo').onclick = () => { $('photo').hidden = true; };

/* ---------- wiring ---------- */
$('playBaby').onclick = () => { Snd.boot(); full(); startBaby(); };
$('bare').onclick = () => { Snd.boot(); const on = document.body.classList.toggle('bare'); $('bare').setAttribute('aria-label', on ? '把字和按鈕叫回來' : '只看畫面，把字和按鈕收起來'); };
$('playAdult').onclick = () => { Snd.boot(); startAdult(); };
$('openFam').onclick = () => { Snd.boot(); loadFinder(); drawHow(); drawPeople(); drawPics(); ui('sheet'); $('fam').scrollTop = 0; };
$('famDone').onclick = () => goHome();
$('retry').onclick = () => startAdult(); $('resHome').onclick = () => goHome();
$('seePoster').onclick = $('famPoster').onclick = showPoster;
$('group').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) groupPhoto(f); };
$('mix').onclick = () => { Snd.boot(); const s = shuffled(SUIT_IDS); Fam.people.forEach((p, i) => { p.suit = s[i % s.length]; }); Snd.giggle(1.1); save(); drawPeople(); };
hold($('quit'), 800, goHome); hold($('again'), 900, startBaby); hold($('endHome'), 700, goHome);
/* The way home. While a baby plays, a tap unfolds the words "hold to go home" and only holding leaves, so small hands
   cannot end the game by accident. A grown-up's game has a plain button. */
let askT = 0; function unask() { clearTimeout(askT); $('quit').classList.remove('ask'); }
$('quit').addEventListener('pointerdown', () => { if (isBaby()) { unask(); $('quit').classList.add('ask'); } });
for (const n of ['pointerup', 'pointercancel']) $('quit').addEventListener(n, () => { clearTimeout(askT); askT = setTimeout(unask, 2600); });
$('quit').addEventListener('click', () => { if (G.mode === 'adult') goHome(); });
document.documentElement.classList.toggle('apple', APPLE);
function full() { const d = document.documentElement; try { if (matchMedia('(pointer: coarse)').matches && d.requestFullscreen && !document.fullscreenElement) d.requestFullscreen({ navigationUI: 'hide' }).catch(() => { }); } catch (e) { /* not offered here */ } }

const booted = (async () => {
  try { setup(); } catch (e) { $('wait').textContent = '這個瀏覽器顯示不了 3D 畫面，請改用 Chrome 或 Safari'; return; }
  await load(); if (window.TEST) return; goHome(); update(.016); draw(); document.body.classList.add('on'); run(true); setTimeout(() => Snd.warm(), 500);
})();
