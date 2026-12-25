'use strict';
/* The game itself. One rule in two moods:
   baby  – a tap anywhere drops the next piece and it always lands;
   grown-up – the piece swings, timing decides whether the tower stands. */

const $ = id => document.getElementById(id);
const canvas = $('c');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BASE = .13, GRAV = 17;

/* ---------- renderer and camera ---------- */
let renderer, scene, cam, lift, spare;
const view = { x: 0, y: 4, h: 10, asp: .5, bump: 0, bv: 0, turn: 0 }, goal = { x: 0, y: 4, h: 10, k: 3 };
function setup() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(26, .5, 1, 320);
  World.build(scene); FX.build(scene); lift = new Lift(scene); spare = new Lift(scene); Iris.build(scene); Pops.build(scene);
  size(); addEventListener('resize', size);
}
/* start a little softer on phones with few cores or little memory */
let quality = Math.min(window.devicePixelRatio || 1, (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3 ? 1.5 : 2);
function size() { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setPixelRatio(quality); renderer.setSize(w, h, false); view.asp = w / h; cam.aspect = view.asp; cam.updateProjectionMatrix(); FX.scale(h * quality); }
const wide = () => view.asp > 1.05;
/* baby mode sits closer, so faces are as large as the phone allows */
const playH = () => G.mode === 'baby' ? clamp(3.35 / view.asp, 6.9, 8.4) : clamp(3.8 / view.asp, 7.3, 9.2);
function aim() { const h = view.h * (1 - view.bump * .5), d = h / 2 / Math.tan(cam.fov * Math.PI / 360); cam.position.set(view.x + Math.sin(view.turn) * d, view.y + h * .06, Math.cos(view.turn) * d); cam.lookAt(view.x, view.y, 0); }

/* ---------- sparkles ---------- */
const FX = {
  N: 260, i: 0,
  build(sc) {
    const U = 128, c = mk(U * 4, U * 2), g = c.getContext('2d'), at = (n, f) => { g.save(); g.translate((n % 4 + .5) * U, ((n >> 2) + .5) * U); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; f(); g.restore(); };
    at(0, () => { g.beginPath(); g.arc(0, 0, 40, 0, TAU); g.fill(); });
    at(1, () => { g.lineWidth = 14; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 22 : 46; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); });
    at(2, () => { g.beginPath(); g.moveTo(0, 46); g.bezierCurveTo(-74, -8, -40, -58, 0, -22); g.bezierCurveTo(40, -58, 74, -8, 0, 46); g.fill(); });
    at(3, () => { g.beginPath(); g.ellipse(-16, 34, 19, 14, -.3, 0, TAU); g.fill(); g.lineWidth = 9; g.beginPath(); g.moveTo(0, 32); g.lineTo(0, -40); g.quadraticCurveTo(28, -30, 26, -2); g.stroke(); });
    at(4, () => { for (const [x, y, r] of [[-22, 8, 26], [18, 10, 28], [0, -14, 28]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } });
    at(5, () => { g.beginPath(); g.roundRect(-34, -17, 68, 34, 10); g.fill(); });
    at(6, () => { g.lineWidth = 17; g.beginPath(); g.moveTo(-28, -32); g.lineTo(28, -32); g.lineTo(-28, 32); g.lineTo(28, 32); g.stroke(); });
    at(7, () => { g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 52, 0, TAU); g.stroke(); });
    const t = new THREE.CanvasTexture(c); t.flipY = false;
    const geo = this.geo = new THREE.BufferGeometry(), N = this.N; this.p = new Float32Array(N * 3); this.s = new Float32Array(N * 3); this.col = new Float32Array(N * 4); this.q = Array.from({ length: N }, () => ({ life: 0 }));
    geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); geo.setAttribute('srk', new THREE.BufferAttribute(this.s, 3)); geo.setAttribute('col', new THREE.BufferAttribute(this.col, 4));
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: t }, px: { value: 900 } }, transparent: true, depthWrite: false, vertexShader: 'attribute vec3 srk; attribute vec4 col; uniform float px; varying vec4 vC; varying vec2 vS; void main(){ vC = col; vS = srk.yz; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = srk.x * px / -m.z; }', fragmentShader: 'uniform sampler2D map; varying vec4 vC; varying vec2 vS; void main(){ if (vC.a < .01) discard; vec2 p = gl_PointCoord - .5; float c = cos(vS.x), s = sin(vS.x); p = mat2(c, -s, s, c) * p * 1.12; if (max(abs(p.x), abs(p.y)) > .5) discard; vec2 q = (vec2(mod(vS.y, 4.), floor(vS.y / 4. + .01)) + p + .5) * vec2(.25, .5); float a = texture2D(map, q).a * vC.a; if (a < .01) discard; gl_FragColor = vec4(vC.rgb, a); }' });
    this.pts = new THREE.Points(geo, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 50; sc.add(this.pts);
  },
  scale(h) { if (this.mat) this.mat.uniforms.px.value = h / (2 * Math.tan(cam.fov * Math.PI / 360)); },
  put(cell, x, y, z, o = {}) { const q = this.q[this.i = (this.i + 1) % this.N]; const n = parseInt((o.col || '#ffffff').slice(1), 16); Object.assign(q, { cell, x, y, z, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, size: .4, grow: 0, rot: 0, vr: 0, life: 1, max: 1, alpha: 1 }, o); q.max = q.life; q.r = (n >> 16) / 255; q.gg = (n >> 8 & 255) / 255; q.b = (n & 255) / 255; },
  burst(x, y, z, n, cells, o = {}) { const sp = o.sp || 3; for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(.5), v = sp * rnd(.55, 1); this.put(pick(cells), x, y, z, { vx: Math.cos(a) * v, vy: Math.sin(a) * v + (o.up || 0), vz: rnd(-.4, .8), g: o.g === undefined ? 5 : o.g, drag: 1.4, size: (o.size || .36) * rnd(.7, 1.2), col: o.cols ? pick(o.cols) : pick(CANDY), rot: rnd(TAU), vr: rnd(-6, 6), life: rnd(.6, 1) * (o.life || 1) }); } },
  ripple(x, y, z) { this.put(7, x, y, z, { size: .3, grow: 2.9, life: .5, col: '#ffffff' }); this.burst(x, y, z, 6, [0, 1], { sp: 2.2, size: .19, g: 2, life: .7 }); },
  update(dt) {
    for (let i = 0; i < this.N; i++) { const q = this.q[i]; if (q.life <= 0) { this.col[i * 4 + 3] = 0; continue; } q.life -= dt; q.vy -= q.g * dt; const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy *= k; q.vz *= k; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rot += q.vr * dt; q.size += q.grow * dt; const f = clamp(q.life / q.max, 0, 1); this.p[i * 3] = q.x; this.p[i * 3 + 1] = q.y; this.p[i * 3 + 2] = q.z; this.s[i * 3] = Math.max(0, q.size * Math.min(1, (1 - f) * 9)); this.s[i * 3 + 1] = q.rot; this.s[i * 3 + 2] = q.cell; this.col.set([q.r, q.gg, q.b, q.alpha * Math.min(1, f * 2.4)], i * 4); }
    for (const a of ['position', 'srk', 'col']) this.geo.attributes[a].needsUpdate = true;
  }
};

/* ---------- the family ---------- */
const Fam = {
  people: [
    { id: 'p1', name: '森森', kind: 'baby', suit: 'chick' }, { id: 'p2', name: '媽媽', kind: 'mom', suit: 'bunny' }, { id: 'p3', name: '爸爸', kind: 'dad', suit: 'bear' },
    { id: 'p4', name: '阿嬤', kind: 'gma', suit: 'sheep' }, { id: 'p5', name: '阿公', kind: 'gpa', suit: 'elephant' },
    { id: 'p6', name: '阿姨', kind: 'aunt', suit: 'frog' }, { id: 'p7', name: '舅舅', kind: 'uncle', suit: 'dino' }
  ],
  photos: [], best: {}, saved: true
};
const PITCH = { baby: 1.32, mom: 1.12, dad: .86, gma: 1.02, gpa: .76, aunt: 1.2, uncle: .93, any: 1 };
const kindOf = n => /寶|baby/i.test(n) ? 'baby' : /公|爺/.test(n) ? 'gpa' : /婆|奶|嬤|阿祖/.test(n) ? 'gma' : /爸/.test(n) ? 'dad' : /媽/.test(n) ? 'mom' : /叔|舅|伯|丈/.test(n) ? 'uncle' : /姨|姑|嬸/.test(n) ? 'aunt' : 'any';
const speak = (p, at) => Snd.voice(p.suit, PITCH[p.kind] || 1, at);

const G = { mode: 'home', st: 'home', t: 0, stT: 0, tower: [], queue: [], cur: null, bodies: [], lives: 3, combo: 0, topY: BASE, taps: 0, sway: .035, best: 0 };
const set = s => { G.st = s; G.stT = 0; };
function clear() { for (const p of [...G.tower, ...(G.cur ? [G.cur] : []), ...G.bodies.map(b => b.p)]) scene.remove(p.g); G.tower = []; G.cur = null; G.bodies = []; lift.g.visible = spare.g.visible = false; World.bedG.visible = false; G.bedP = null; G.left = null; G.want = 0; Pops.off(); view.light = undefined; }
const TQ = new THREE.Quaternion(), EU = new THREE.Euler();
const newDoll = p => { const q = new Piece(new Doll(p)); q.person = p; scene.add(q.g); return q; };
const newBlock = pic => { const q = new Piece(new Block(pic, CANDY[(G.bi = (G.bi || 0) + 1) % 6])); scene.add(q.g); return q; };
const shuffled = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
function blockPics(n) { const own = shuffled(Fam.photos).slice(0, n), art = shuffled(Object.keys(BLOCK_ART)); while (own.length < n) own.push(art[own.length % art.length]); return shuffled(own); }

function layout(t) {
  let y = BASE; const n = G.tower.length;
  for (let i = 0; i < n; i++) {
    const p = G.tower[i], k = y / 8, w = calm ? 0 : G.sway, bend = w * Math.pow(k, 1.5) * Math.sin(t * 1.55), lean = w * 1.5 * Math.sqrt(k) / 8 * Math.sin(t * 1.55);
    p.g.position.set(p.off + bend, y, 0); p.g.rotation.set(0, p.yaw, -lean); y += p.height();
    if (p.doll) { p.toy.busy = i < n - 1; if (G.mode !== 'home' || i) p.toy.pose = i < n - 1 ? 'hold' : p.toy.pose; }
  }
  G.topY = y; return y;
}
const topX = () => G.tower.length ? G.tower[G.tower.length - 1].g.position.x : 0;

/* ---------- home ---------- */
function goHome(keep) {
  const was = keep === true && G.mode === 'home' && { pan: G.pan, look: Object.assign({}, look), view: { x: view.x, y: view.y, h: view.h, turn: view.turn } };
  clear(); G.mode = 'home'; set('home'); ui('home'); G.sway = .05;
  const ps = Fam.people.slice().reverse(), extra = shuffled(Fam.photos).slice(0, 2);
  ps.forEach((p, i) => { const d = newDoll(p); G.tower.push(d); if (extra.length && i % 2 === 1 && i < ps.length - 1) { const b = newBlock(extra.pop()); b.off = rnd(-.06, .06); G.tower.push(b); } });
  G.tower[G.tower.length - 1].toy.pose = 'up'; const y = layout(0);
  World.place(y + 1.9); World.setMoon(.02, y + 1.12, -1, 1.16); World.moonSleep(false); G.homeTop = y; G.pan = 0; Object.assign(look, { id: null, on: false, v: 0, turn: 0 }); view.turn = 0;
  Snd.night = .25; Snd.volume(.5); homeCam(0); Object.assign(view, { x: goal.x, y: goal.y, h: goal.h }); G.next = 2.4;
  if (was) { G.pan = was.pan; Object.assign(look, was.look); Object.assign(view, was.view); }   /* new faces, same view */
}
/* The camera strolls up and down the family by itself. A finger on the front page takes over: it looks up and down and
   a little to the sides, glides on when let go, and after a few quiet seconds the stroll goes on from there. */
const look = { id: null, on: false, px: 0, py: 0, t: 0, y: 0, v: 0, turn: 0, rest: 0 };
function homeView() {
  const T = G.homeTop; if (wide()) return { h: 7.4, x: document.body.classList.contains('bare') ? 0 : -7.4 * view.asp * .2, hi: T - .95, lo: 3.2 };
  const bare = document.body.classList.contains('bare'), f = bare ? .07 : clamp($('home').firstElementChild.getBoundingClientRect().bottom / innerHeight, .08, .3) + .02, h = clamp(5.35 / view.asp, 9, 12); /* the moon rises just under the title; without words the family gets the whole screen */
  return { h, x: 0, hi: T + 2.28 - h * (.5 - f), lo: h * (bare ? .4 : .255) + .2 };
}
const stroll = x => x < 5 ? 0 : x < 13 ? smooth(5, 13, x) : x < 17 ? 1 : 1 - smooth(17, 25, x);
function homeCam(dt) {
  const R = homeView(), ease = r => 1 - Math.exp(-dt * r); goal.h = R.h; goal.x = R.x; goal.k = 5;
  if (look.on && look.id === null) {
    look.y += look.v * dt; look.v *= Math.exp(-dt * 2.6); const y = clamp(look.y, R.lo, R.hi); if (y !== look.y) { look.v = 0; look.y += (y - look.y) * ease(9); }
    if (Math.abs(look.v) < .2 && (look.rest -= dt) < 0) { /* pick the stroll up where the finger left it */
      const k = clamp((R.hi - look.y) / (R.hi - R.lo), 0, 1); let a = k < .5 ? 5 : 17, b = a + 8; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (stroll(m) > k === k < .5) b = m; else a = m; } G.pan = a; look.on = false;
    }
  }
  if (look.on) { goal.y = look.y; goal.k = look.id === null ? 10 : 24; } else { G.pan += dt; goal.y = lerp(R.hi, R.lo, stroll(G.pan % 26)); look.turn *= Math.exp(-dt * 1.1); }
  view.turn += (look.turn - view.turn) * ease(14);
}

/* ---------- baby mode ----------
   No words on screen. Three plays babies never tire of, round and round:
   peekaboo (tap: the paws open), stack it up (tap: it drops), and
   knock it down (tap: everything tumbles). Three rounds, each one taller. */
function startBaby() { clear(); G.mode = 'baby'; ui('play'); G.round = 0; Iris.r = 9; Iris.to = 1; view.y = Math.min(view.y, 7); beginRound(); }
function beginRound() {
  clear(); const r = G.round, ps = Fam.people.slice().reverse(), top = ps[ps.length - 1], rest = ps.slice(0, -1); let q;
  if (r === 0) { G.deal = shuffled(rest); q = [...G.deal.splice(0, 2), top]; while (q.length < 3) q.unshift(blockPics(1)[0]); }
  else if (r === 1) { const m = G.deal.slice(0, 2); while (m.length < 2 && rest.length) m.push(pick(rest.filter(p => !m.includes(p)).concat(rest))); const b = blockPics(2); q = m.length > 1 ? [m[0], b[0], m[1], b[1], top] : [b[0], b[1], top]; }
  else { const n = ps.length, pics = blockPics(clamp(9 - n, 2, 5)); q = []; ps.forEach((p, i) => { q.push(p); if (i < n - 1) { const k = Math.min(pics.length, Math.ceil(pics.length / (n - 1 - i))); for (let j = 0; j < k; j++) q.push(pics.pop()); } }); if (n === 1) q.unshift(...pics); }
  G.queue = q; const H = q.reduce((s, x) => s + (x.kind ? DOLL_H * (x.kind === 'baby' ? .86 : 1) : BH), BASE);
  World.place(r === 0 ? 26 : r === 1 ? 15.5 : H + 2.6); if (r < 2) World.setMoon(0, 60, -6, 1.4); else World.setMoon(0, H + 1.18, -1.15, 1.42); World.moonSleep(false);
  G.sway = .05; G.side = -1; Object.assign(goal, { x: 0, y: playH() * .5 - 1.5, h: playH(), k: 3 }); if (r) { Object.assign(view, { y: goal.y, h: goal.h }); } set('intro'); Snd.volume(.5);
}
const isBaby = () => G.mode === 'baby';
function nextPiece() {
  if (isBaby()) { const x = G.queue.shift(); if (x === undefined) return G.round < 2 ? ready() : finale(); G.cur = x.kind ? newDoll(x) : newBlock(x); }
  else { if (!G.bag || !G.bag.length) G.bag = shuffled([...Fam.people, ...blockPics(Math.max(3, Math.min(6, Fam.photos.length)))]); let x = G.bag.pop(); if (x.kind && x === G.lastP && G.bag.length) { G.bag.unshift(x); x = G.bag.pop(); } G.lastP = x.kind ? x : null; G.cur = x.kind ? newDoll(x) : newBlock(x); }
  const c = G.cur, last = isBaby() && !G.queue.length; G.side = -G.side; const L = lift.free && lift.g.visible ? [spare, lift] : [lift, spare]; lift = L[0]; spare = L[1];
  lift.start(last); c.x0 = G.side * (view.h * view.asp / 2 + 2.2);
  if (isBaby()) { if (c.doll) { c.toy.pose = 'peek'; c.toy.mood = 'blink'; for (const a of c.toy.arms) a.now.set(a.s * .25, 1.42, .84); } else { c.toy.back = true; c.toy.turn = Math.PI; } }
  else if (c.doll) { c.toy.pose = 'up'; c.toy.act('wave'); c.toy.look = -.05; speak(c.person, .12); }
  set('arrive'); G.ph = G.side < 0 ? Math.PI : 0;
}
const hoverY = () => G.topY + 1.42;
function placeCur(x, y, tilt = 0, z = 0) { const c = G.cur; c.g.position.set(x, y, z); c.g.rotation.set(0, c.yaw, tilt); lift.g.position.set(x, y + c.h * .98, z); }
/* the close-up spot for peekaboo: right in front of the camera */
function near() { const d = view.h / 2 / Math.tan(cam.fov * Math.PI / 360), k = 1.62, z = d * (1 - 1 / k); return { z, y: view.y - G.cur.h * .56 + view.h * .06 * (z / d) }; }
function reveal() {
  const c = G.cur, p = c.g.position; Snd.boo(); c.hit(-4.5); view.bv += calm ? 0 : .5;
  if (c.doll) { c.toy.pose = 'out'; c.toy.mood = 'happy'; speak(c.person, .28); } else c.toy.back = false;
  FX.burst(p.x, p.y + c.h * .6, p.z + .9, 18, [1, 2, 5, 0], { sp: 3.4, size: .26, up: .6, life: 1.1 }); FX.put(7, p.x, p.y + c.h * .6, p.z + .4, { size: .5, grow: 5, life: .5 }); set('reveal');
}
function drop() {
  const c = G.cur; if (!c || G.st !== 'hover') return; lift.release(); Snd.pop(); c.vy = -.6; c.y = c.g.position.y; c.x = c.g.position.x; Snd.fall();
  FX.burst(c.x, c.y + c.h + .5, .3, 7, [5, 0], { sp: 2.4, size: .22 }); if (c.doll) { c.toy.pose = 'out'; c.toy.a = null; c.toy.mood = 'happy'; } set('fall');
}
function land() {
  const c = G.cur, n = G.tower.length;
  if (G.mode === 'adult') { const dx = c.x - topX(); if (Math.abs(dx) > (n ? .8 : 1.05)) return miss(dx); if (n) { const prev = G.tower[n - 1]; if (Math.abs(dx) < .15) { c.off = prev.off; G.combo++; Snd.perfect(G.combo); toast(G.combo > 1 ? '完美 ×' + G.combo : '完美'); FX.burst(c.x, G.topY + .1, .8, 14, [1], { sp: 4, size: .34, cols: ['#ffe07a', '#ffffff', '#ffc93c'] }); if (G.combo > 2) for (const p of G.tower) p.off *= .72; } else { c.off = prev.off + dx; G.combo = 0; } } else c.off = clamp(c.x, -.5, .5) * .4; }
  else c.off = (n ? 1 : 0) * rnd(-.055, .055);
  G.tower.push(c); G.cur = null; c.hit(5.2); for (let i = 0; i < n; i++) { const p = G.tower[n - 1 - i]; p.wait = .035 + i * .045; p.kick = 3.9 * Math.pow(.8, i); }
  view.bv -= calm ? 0 : .55; Snd.land(n); const y = G.topY;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) FX.put(4, c.off + s * .6, y + .05, .55, { vx: s * rnd(1, 2.6), vy: rnd(.1, 1), drag: 3, size: rnd(.28, .5), grow: .4, life: rnd(.4, .7), col: '#ffffff', alpha: .9 });
  FX.burst(c.off, y + .25, .85, 7, [1, 2, 3], { sp: 3.2, up: 1.4, size: .32 });
  if (c.doll) { c.toy.mood = ''; c.toy.pose = 'rest'; c.toy.act('cheer'); c.toy.look = -.22; speak(c.person, .14); }
  if (G.mode === 'adult') { hud(); if (!stable()) { set('teeter'); return; } }
  set('settle');
}
/* the tower is finished and sways, asking to be pushed over */
function ready() { set('ready'); cheerAll(); Snd.cheer(); }
function tumble() {
  const n = G.tower.length, d = Math.random() < .5 ? -1 : 1; Snd.crash(); view.bv -= calm ? 0 : .8;
  G.tower.forEach((p, i) => { const k = i / Math.max(3, n), b = toBody(p, new V3(d * (.6 + k * 3.6) * (i % 2 ? 1 : .55) + rnd(-1.2, 1.2), rnd(1.5, 4.2), rnd(.2, 1.7))); b.w.set(rnd(-3, 3), rnd(-2, 2), -d * rnd(3, 7)); }); G.tower = [];
  FX.burst(0, G.topY * .5, 1, 26, [1, 2, 5, 0], { sp: 5, size: .36, life: 1.4 }); G.touched = G.t; goal.h = playH() * 1.3; goal.y = goal.h * .5 - 1.9; goal.k = 3; set('tumble');
}

/* ---------- the ending: moon, whole-tower view, bed ---------- */
function finale() { set('moon'); G.flag = 0; }
function cheerAll() { G.tower.forEach((p, i) => { if (p.doll) p.toy.act(p.toy.busy ? 'giggle' : 'cheer'); p.wait = i * .03; p.kick = 2.4; }); }
/* the last push: near the moon everyone drifts off lightly, then lands in bed */
function drift() {
  Snd.crash(); G.tower.forEach((p, i) => { const s = i % 2 ? 1 : -1, b = toBody(p, new V3(s * rnd(2, 5.5), rnd(2, 6), rnd(1, 4))); b.w.set(rnd(-3, 3), rnd(-3, 3), rnd(-4, 4)); }); G.tower = [];
  FX.burst(0, World.T * .55, 3, 40, [1, 2, 5], { sp: 9, size: 1, g: 2, life: 1.8 }); set('drift');
}
function toBed() {
  const y = World.T + 5.2; G.bedY = y; const b = World.bedG; b.visible = true; b.position.set(0, y, 0); World.makeQuilt(shuffled(Fam.photos).map(p => p.art)); World.quilt.position.y = -3.4;
  const slots = [[0, .5, 0, 0], [-1.42, .4, -.02, -.07], [1.42, .4, -.02, .07], [-.8, 1.68, -1.05, -.05], [.8, 1.68, -1.05, .05], [-2.02, 1.62, -1.35, -.1], [2.02, 1.62, -1.35, .1]];
  const all = G.bodies.map(b => b.p); G.bodies = []; for (const p of all) if (!p.doll) scene.remove(p.g);
  const dolls = Fam.people.map(f => all.find(p => p.person === f)).filter(Boolean); G.bedP = dolls;
  dolls.forEach((p, i) => { const s = slots[i % 7]; p.from = p.g.position.clone(); p.q0 = p.g.quaternion.clone(); p.to = new V3(s[0], y + s[1], s[2]); p.tilt = s[3]; p.go = .1 + i * .16; p.in = false; p.toy.busy = false; p.toy.look = 0; p.toy.pose = 'out'; p.toy.mood = 'happy'; p.toy.a = null; });
  G.left = []; G.moonFrom = World.moon.position.clone(); set('flop');
}
const bedH = () => G.bedP.length > 5 ? clamp(5.75 / view.asp, 8.6, 12.5) : clamp(5.15 / view.asp, 8.2, 11.6);

/* ---------- grown-up mode ---------- */
function startAdult() {
  clear(); G.mode = 'adult'; ui('play'); Object.assign(G, { lives: 3, combo: 0, bag: null, lastP: null, sway: .03, side: -1 });
  World.place(36, true); World.setMoon(-1.5, 36, -6, 2.1); World.moonSleep(false); Object.assign(goal, { x: 0, y: playH() * .5 - 1.5, h: playH(), k: 2.8 }); if (view.y > 9) view.y = 9; hud(); toast('對準了再點一下', 2600); set('intro'); Snd.volume(.5); G.best = Math.max(0, ...Object.values(Fam.best));
}
function stable() {
  const o = G.tower.map(p => p.off), n = o.length; let worst = 0, dir = 1;
  for (let k = 0; k < n - 1; k++) { let s = 0; for (let i = k + 1; i < n; i++) s += o[i]; const d = s / (n - 1 - k) - o[k]; if (Math.abs(d) > Math.abs(worst)) { worst = d; dir = Math.sign(d); } }
  G.fallDir = dir || 1; G.sway = .03 + Math.min(.07, n * .003) + Math.max(0, Math.abs(worst) - .3) * .22; return Math.abs(worst) < .7;
}
function toBody(p, v) { const c = p.g.localToWorld(new V3(0, p.h / 2 / p.toy.size, 0)); scene.attach(p.g); const b = { p, c, v, q: p.g.quaternion.clone(), w: new V3(rnd(-2, 2), rnd(-2, 2), rnd(-5, 5)), r: (p.doll ? .75 : .72) * p.toy.size }; G.bodies.push(b); if (p.doll) { p.toy.busy = false; p.toy.pose = 'up'; p.toy.mood = 'happy'; p.toy.a = null; } return b; }
function miss(dx) {
  const c = G.cur; G.cur = null; G.combo = 0; const b = toBody(c, new V3(Math.sign(dx) * 2.3, 2.6, 1.2)); b.w.set(rnd(-2, 2), 0, -Math.sign(dx) * 5); b.lost = true; Snd.miss(); if (c.doll) speak(c.person, .1); G.lives--; hud(); FX.burst(c.x, G.topY + .4, .8, 8, [4], { sp: 2.6, size: .4, cols: ['#ffffff'], g: 1 });
  if (G.lives <= 0) { G.fallDir = -Math.sign(dx); set('teeter'); } else { toast('掉下去了'); set('settle'); }
}
function collapse() {
  const n = G.tower.length; G.score = n; lift.g.visible && lift.release(); if (G.cur) { scene.remove(G.cur.g); G.cur = null; } Snd.crash(); Snd.volume(.12, .3);
  G.tower.forEach((p, i) => { const k = i / Math.max(4, n); toBody(p, new V3(G.fallDir * (.4 + k * 3.4) + rnd(-1.1, 1.1), rnd(0, 2.4), rnd(-.3, 1.3))); }); G.tower = []; goal.h = playH() * 1.28; goal.y = goal.h * .5 - 1.9; goal.k = 2.3; set('fallen');
}
function bodies(dt) {
  const lim = Math.min(4.6, goal.h * view.asp / 2 - .92), far = G.st === 'drift', Q = new THREE.Quaternion();
  for (const b of G.bodies) {
    b.v.y -= (far ? 1.5 : GRAV) * dt; b.c.addScaledVector(b.v, dt); const u = TMP.set(0, 1, 0).applyQuaternion(b.q), stand = Math.abs(u.y), roll = Math.atan2(-u.x, u.y), gy = far ? -99 : groundY(b.c.x, b.c.z) + b.r + stand * Math.max(0, b.p.h / 2 - b.r);
    /* once down, everyone rolls round until their face shows */
    if (!far && b.c.y < gy + .5) b.q.slerp(TQ.setFromEuler(EU.set(.12, b.p.yaw * 2, roll)), 1 - Math.exp(-dt * 4.5));
    if (b.c.y < gy) { b.c.y = gy; if (Math.abs(b.v.y) > 2.2) { if (Math.random() < .5) FX.burst(b.c.x, gy - .3, b.c.z + .5, 4, [4], { sp: 1.6, size: .3, cols: ['#ffffff'], g: .5, life: .6 }); b.p.hit(2.4); } b.v.y = Math.abs(b.v.y) > 1.6 ? -b.v.y * .4 : 0; b.v.x *= .74; b.v.z *= .7; b.w.multiplyScalar(.62); }
    if (!far && Math.abs(b.c.x) > lim && b.c.y < 14) { b.c.x = Math.sign(b.c.x) * lim; b.v.x *= -.45; } if (!far) b.c.z = clamp(b.c.z, -1.6, 2.2);
    if (!far) for (const o of G.bodies) if (o !== b && b.c.y < 5) { const d = TMP.copy(b.c).sub(o.c), L = d.length(), m = b.r + o.r; if (L > .01 && L < m) { d.multiplyScalar((m - L) * .24 / L); b.c.add(d); o.c.sub(d); } }
    const a = b.w.length(); if (a > .02) { Q.setFromAxisAngle(TMP.copy(b.w).divideScalar(a), a * dt); b.q.premultiply(Q); }
    b.p.g.quaternion.copy(b.q); b.p.update(dt, G.t); b.p.g.position.copy(b.c).sub(TMP.set(0, b.p.h / 2, 0).applyQuaternion(b.q)); b.p.g.visible = b.c.y < view.y + view.h && b.c.y > view.y - view.h;
  }
  for (const b of G.bodies.filter(b => b.lost && b.c.y < G.topY - view.h - 4 && G.st !== 'fallen')) { scene.remove(b.p.g); G.bodies.splice(G.bodies.indexOf(b), 1); }
}

/* ---------- every frame ---------- */
function update(dt) {
  G.t += dt; G.stT += dt; const t = G.t, s = G.stT, c = G.cur;
  for (const p of G.tower) { if (p.wait > 0) { p.wait -= dt; if (p.wait <= 0) p.hit(p.kick); } p.update(dt, t); }
  if (G.st !== 'flop' && G.st !== 'sleep') layout(t); if (c) c.update(dt, t);
  switch (G.st) {
    case 'home': homeCam(dt); if ((G.next -= dt) < 0) { G.next = rnd(1.6, 3.4); const v = G.tower.filter(p => p.doll && Math.abs(p.g.position.y + 1 - view.y) < view.h * .42); if (v.length) { const p = pick(v); p.toy.act(p.toy.busy ? pick(['giggle', 'giggle', 'spin']) : pick(['peek', 'giggle', 'spin'])); p.hit(1.6); } if (Math.random() < .3) World.moonV += 2.4; } break;
    case 'intro': if (s > (isBaby() ? (G.round ? .45 : .9) : .8)) nextPiece(); break;
    case 'arrive': {
      const d = isBaby() ? .8 : .55, k = clamp(s / d, 0, 1), e = 1 + 2.1 * Math.pow(k - 1, 3) + 1.1 * Math.pow(k - 1, 2);
      if (isBaby()) { const f = near(); placeCur(lerp(c.x0, 0, e), f.y + Math.sin(k * Math.PI) * .5, (1 - k) * G.side * -.3, f.z); if (k >= 1) { set('peek'); if (G.want) { G.want = 0; reveal(); } } }
      else { placeCur(lerp(c.x0, swingX(0), e), hoverY() + (1 - e) * 1.3, (1 - k) * G.side * -.22); if (k >= 1) set('hover'); } break; }
    case 'peek': { const f = near(); placeCur(Math.sin(s * 2.2) * .12, f.y + Math.abs(Math.sin(s * 2.2)) * .1, Math.sin(s * 2.2) * .06, f.z); if ((c.beg = (c.beg || 1.1) - dt) < 0) { c.beg = 1.5; c.hit(3); FX.burst(0, f.y + c.h * .6, f.z + .7, 5, [1], { sp: 2.2, size: .16, g: 1 }); } if (s > 6) reveal(); break; }
    case 'reveal': { const f = near(), k = smooth(.95, 1.5, s), y = hoverY(); placeCur(0, lerp(f.y + Math.abs(Math.sin(Math.min(s, .9) * 7)) * .16, y, k), Math.sin(s * 9) * .05 * (1 - k), lerp(f.z, 0, k)); if (s > 1.5) { set('hover'); if (G.want) { G.want = 0; drop(); } } break; }
    case 'hover': if (isBaby()) { const f = Math.min(1, s); placeCur(Math.sin(s * 1.7) * .2 * f, hoverY() + Math.sin(s * 2.6) * .07 * f, Math.sin(s * 1.7 + .5) * .05 * f); if (c.doll) c.toy.pose = 'up'; if (s > 3.5 && !c.called) { c.called = 1; c.hit(3); if (c.doll) speak(c.person); } if (s > 7) drop(); } else placeCur(swingX(s), hoverY() + Math.sin(s * 3) * .05, Math.cos(s * swingW()) * .07); break;
    case 'fall': c.vy -= GRAV * dt; c.y += c.vy * dt; if (isBaby()) c.x *= Math.exp(-dt * 9); c.s = Math.max(c.s, -.13); c.g.position.set(c.x, Math.max(c.y, G.topY), 0); c.g.rotation.z *= Math.exp(-dt * 9); if (c.y <= G.topY) land(); break;
    case 'settle': if (s > (isBaby() ? .62 : .3)) nextPiece(); break;
    case 'ready': G.sway = lerp(G.sway, G.topY < 7 ? .5 : .26, 1 - Math.exp(-dt * 1.5)); if ((G.beg = (G.beg || .8) - dt) < 0) { G.beg = 1.3; cheerAll(); } if (s > 7) tumble(); break;
    case 'tumble': if (s > .9 && !G.shower) { G.shower = 1; Pops.go(9, view.h * view.asp / 2, view.y - view.h / 2); Snd.giggle(1.2); } if (s > 3.4 && G.t - G.touched > 1.5 || s > 10) { Iris.to = 0; set('wipe'); G.shower = 0; } break;
    case 'wipe': if (Iris.r <= 0) { G.round++; beginRound(); Iris.to = 1; } break;
    case 'drift': if (s > 1.15) toBed(); break;
    case 'teeter': { G.sway = .05; const k = Math.min(1, s / .75); G.tower.forEach((p, i) => { p.off += G.fallDir * dt * k * k * i * .3; }); if (s > .75) collapse(); break; }
    case 'fallen': if (s > 1.5 && !G.dizzy) { G.dizzy = 1; } if (G.dizzy && Math.random() < dt * 5) { const b = pick(G.bodies); if (b && b.p.doll) FX.put(1, b.c.x + rnd(-.5, .5), b.c.y + .9, b.c.z + .6, { size: .3, vy: .5, life: .9, col: '#ffe07a', vr: 4 }); } if (s > 3 && !G.shown) { G.shown = 1; result(); if (!wide()) goal.y -= goal.h * .36; else goal.x = goal.h * view.asp * .2; } break;
    case 'moon': finaleStep(dt, s); break;
    case 'flop': flopStep(dt, s); break;
    case 'sleep': sleepStep(dt, s); break;
  }
  if (G.bodies.length) bodies(dt); if (G.mode !== 'home' && view.turn) view.turn = Math.abs(view.turn) < .002 ? 0 : view.turn * Math.exp(-dt * 7);
  if (G.st === 'ready') { goal.h = Math.max(playH(), G.topY + 3.1); goal.y = goal.h * .5 - 1.5; goal.k = 3; }
  else if (G.mode !== 'home' && !['moon', 'flop', 'sleep', 'fallen', 'tumble', 'wipe', 'drift'].includes(G.st)) { goal.h = playH(); goal.y = Math.max(goal.h * .5 - 1.5, G.topY + Math.max(5.05, goal.h - 3.3) - goal.h * .5); }
  const k = 1 - Math.exp(-dt * goal.k); view.x += (goal.x - view.x) * k; view.y += (goal.y - view.y) * k; view.h += (goal.h - view.h) * k; view.bv += (-view.bump * 190 - view.bv * 15) * dt; view.bump += view.bv * dt;
  for (const p of G.tower) { const y = p.g.position.y; p.g.visible = y < view.y + view.h * .62 + 1 && y > view.y - view.h * .62 - 2.4; }
  lift.update(dt, t); spare.update(dt, t); Pops.update(dt, t, view.y + view.h * .6); World.update(dt, t, view); FX.update(dt); Iris.update(dt, view.asp);
  /* the bright song plays until the moon; the lullaby starts as the camera pulls back, and stays to the end */
  if (G.mode !== 'home') Snd.night = ['drift', 'flop', 'sleep'].includes(G.st) || G.st === 'moon' && G.stT > 2 ? 1 : isBaby() && G.round > 1 ? .4 : 0; Snd.tick();
}
const swingW = () => 1.75 + Math.min(1.5, G.tower.length * .055);
const swingX = s => Math.sin(G.ph + s * swingW()) * Math.min(1.5, playH() * view.asp / 2 - .66) * (G.tower.length ? 1 : .8) + (G.tower.length ? G.tower[G.tower.length - 1].off * .4 : 0);

function finaleStep(dt, s) {
  const T = World.T, step = (n, at, f) => { if (G.flag < n && s > at) { G.flag = n; f(); } };
  step(1, .25, () => { const b = G.tower[G.tower.length - 1]; if (b.doll) { b.toy.pose = 'up'; b.toy.act('cheer'); } World.moonV += 5; Snd.cheer(); Snd.volume(.22, .4); for (let i = 0; i < 34; i++) FX.put(pick([1, 1, 2, 5]), rnd(-2.2, 2.2), G.topY + rnd(-1, 3), rnd(.3, 1.4), { vx: rnd(-1, 1), vy: rnd(1.5, 4.5), g: 3.6, drag: .6, size: rnd(.24, .46), life: rnd(1.4, 2.4), col: pick(['#ffe07a', '#ffffff', '#ff9db8', '#9fd8ff']), vr: rnd(-5, 5) }); });
  step(2, 1.5, () => { cheerAll(); });
  step(3, 2.3, () => { goal.h = Math.max((T + 3.4), 9); goal.y = T * .5 - .15; goal.k = 1.5; });
  step(4, 4.4, () => { cheerAll(); Snd.giggle(1.2); }); step(5, 6.4, cheerAll); if (s > 4.4) G.sway = lerp(G.sway, .16, 1 - Math.exp(-dt * 1.5)); if (s > 9) drift();
  if (G.st !== 'moon') return; if (s < 2.3) { goal.y = G.topY - .1; goal.h = playH(); goal.k = 2.4; } view.light = s > 2.3 ? lerp(view.light === undefined ? .9 : view.light, .34, 1 - Math.exp(-dt * 1.6)) : undefined;
}
function flopStep(dt, s) {
  const y = G.bedY; goal.h = bedH(); goal.y = y + 1.75 - goal.h * .075; goal.k = 2.1; view.light = lerp(view.light, .92, 1 - Math.exp(-dt * 2)); let all = true;
  const mk2 = smooth(.1, 1.9, s), m = G.moonFrom; World.setMoon(0, lerp(m.y, y + goal.h * .42, mk2), lerp(m.z, -5.2, mk2), lerp(1.42, 2.25, mk2)); for (const p of G.left) p.g.visible = p.g.position.y > view.y - view.h && p.g.position.y < view.y + view.h;
  for (const p of G.bedP) {
    const k = clamp((s - p.go) / 1.25, 0, 1), e = k * k * (3 - 2 * k); p.g.position.lerpVectors(p.from, p.to, e); p.g.position.y += Math.sin(k * Math.PI) * 2.2; p.g.position.z += Math.sin(k * Math.PI) * 2; p.g.quaternion.slerpQuaternions(p.q0, TQ.setFromEuler(new THREE.Euler(0, 0, p.tilt)), Math.min(1, e * 1.4)); p.g.visible = true;
    if (k >= 1 && !p.in) { p.in = true; p.hit(4.5); Snd.land(6 - G.bedP.indexOf(p), true); FX.burst(p.to.x, p.to.y + .5, 1, 6, [4], { sp: 1.8, size: .5, cols: ['#ffffff'], g: -.4 }); p.toy.pose = 'sleep'; p.toy.mood = ''; p.toy.fold = 1; } if (k < 1) all = false; p.update(dt, G.t);
  }
  World.quilt.position.y = lerp(-3.4, 0, smooth(2, 3.1, s));
  if (all && s > 3.3) { set('sleep'); G.flag = 0; G.z = .6; }
}
function sleepStep(dt, s) {
  goal.h = bedH(); goal.y = G.bedY + 1.75 - goal.h * .075; goal.k = 2; view.light = .95;
  const step = (n, at, f) => { if (G.flag < n && s > at) { G.flag = n; f(); } };
  step(1, .3, () => { Snd.yawn(1.25); Snd.volume(.5, 2); }); step(2, 1.1, () => { Snd.yawn(.85); }); step(3, 1.9, () => World.moonSleep(true)); step(4, 3, () => ui('end')); step(5, 40, () => Snd.volume(0, 9));
  G.bedP.forEach((p, i) => { p.toy.pose = 'sleep'; p.toy.mood = s > .8 + i * .28 ? 'sleep' : ''; p.g.position.copy(p.to); p.g.position.y += Math.sin(G.t * 1.5 + i) * .025; p.g.rotation.set(s > .8 + i * .28 ? .08 : 0, 0, p.tilt + Math.sin(G.t * 1.1 + i) * .012); p.update(dt, G.t); }); World.quilt.position.y = Math.sin(G.t * 1.5) * .02;
  if (s > 2.4 && (G.z -= dt) < 0) { G.z = rnd(.7, 1.3); const p = pick(G.bedP); FX.put(6, p.to.x + .4, p.to.y + 1.9, 1, { vx: .22, vy: .62, size: .26, grow: .14, life: 2.4, col: '#ffffff', rot: -.15, vr: .1 }); }
}

/* ---------- touch ---------- */
const ray = new THREE.Raycaster(), PLANE = new THREE.Plane(new V3(0, 0, 1), -.8);
function react(p) {
  const q = p.g.position, k = p.toy.size;
  if (!p.doll) { p.hit(2.8); p.toy.act(); Snd.tap(G.taps); FX.burst(q.x, q.y + .7, .9, 6, [1, 0], { sp: 2.4 }); return; }
  const d = p.toy, e = PITCH[p.person.kind] || 1; p.hit(2.8);
  d.onPeek = () => { FX.burst(q.x, q.y + 1.5 * k, 1, 12, [1, 2, 5], { sp: 3.6 }); Snd.boo(); };
  d.onKiss = () => { for (let i = 0; i < 4; i++) FX.put(2, q.x + rnd(-.2, .2), q.y + 1.3 * k, 1, { vx: rnd(-.7, .7), vy: rnd(1, 1.9), vz: 1.2, size: .24, grow: .24, life: rnd(1, 1.5), col: pick(['#ff7b9c', '#ff9db8']) }); };
  /* a sneeze makes everyone above hop */
  d.onSneeze = () => { p.hit(6); for (let i = 0; i < 9; i++) FX.put(4, q.x, q.y + 1.3 * k, 1, { vx: rnd(-2.2, 2.2), vy: rnd(-.6, .9), vz: 2, drag: 2.5, size: .3, grow: .9, life: .7, col: '#ffffff', alpha: .9 }); const i = G.tower.indexOf(p); if (i >= 0) G.tower.slice(i + 1).forEach((o, j) => { o.wait = .02 + j * .04; o.kick = -6.5; }); view.bv -= calm ? 0 : .5; };
  const n = d.busy ? pick(['sneeze', 'giggle', 'kiss', 'sneeze']) : pick(['peek', 'sneeze', 'kiss', 'giggle', 'spin']); if (d.a && d.a.n === 'sneeze' && d.a.t < .62) return; d.act(n); if (n === 'sneeze') Snd.sneeze(e); else if (n === 'giggle') Snd.giggle(e); else if (n === 'kiss') Snd.kiss(); else speak(p.person);
  FX.burst(q.x, q.y + 1.5, .9, 4, [2, 3], { sp: 1.8, up: 1.6, g: 1 });
}
/* any balloon close to the finger pops */
function popAt(w) {
  let n = 0; const go = (m, r) => { const q = m.getWorldPosition(TMP); if (Math.hypot(q.x - w.x, q.y - w.y) < r) { m.visible = false; n++; Snd.pop(); FX.burst(q.x, q.y, q.z + .3, 12, [0, 5, 1], { sp: 3.6, size: .28 }); FX.put(7, q.x, q.y, q.z, { size: .5, grow: 4, life: .35 }); } };
  for (const b of Pops.a) if (b.m.visible) go(b.m, .62 * b.s + .25); for (const l of [lift, spare]) if (l.free && l.g.visible) for (const b of l.b) if (b.m.visible) go(b.m, .75); return n;
}
function touch(ev) {
  Snd.boot(); const r = canvas.getBoundingClientRect(), v = new THREE.Vector2((ev.clientX - r.left) / r.width * 2 - 1, 1 - (ev.clientY - r.top) / r.height * 2), w = new V3(); aim(); cam.updateMatrixWorld(); ray.setFromCamera(v, cam); if (!ray.ray.intersectPlane(PLANE, w)) return;
  G.taps++; G.touched = G.t; FX.ripple(w.x, w.y, w.z); Snd.tap(G.taps);
  if (G.st === 'sleep') { const p = G.bedP.slice().sort((a, b) => a.to.distanceTo(w) - b.to.distanceTo(w))[0]; if (p) { p.hit(1.3); FX.put(2, p.to.x, p.to.y + 2, 1.2, { vy: .7, size: .3, life: 1.5, col: '#ffb3c8' }); } return; }
  const popped = popAt(w); let best = null, bd = 1e9; for (const p of [...G.tower, ...(G.cur ? [G.cur] : []), ...G.bodies.map(b => b.p)]) { if (!p.g.visible) continue; const q = p.g.position, d = Math.hypot(w.x - q.x, (w.y - q.y - p.h * .5) * .92); if (d < bd) { bd = d; best = p; } }
  const close = best && bd < 1.2;
  if (G.mode === 'adult') { if (G.st === 'hover') drop(); else if (G.st === 'fallen' && close) react(best); return; }
  if (isBaby()) switch (G.st) { /* every touch, anywhere, moves the play along */
    case 'arrive': G.want = 1; return;
    case 'peek': reveal(); return;
    case 'reveal': if (G.stT > .35) { G.want = 1; G.cur.hit(3); } return;
    case 'hover': if (close && best !== G.cur && bd < .8) react(best); drop(); return;
    case 'ready': if (G.stT > .45) tumble(); return;
    case 'tumble': case 'wipe': { const b = G.bodies.slice().sort((a, b) => a.c.distanceTo(w) - b.c.distanceTo(w))[0]; if (!popped && b && b.c.distanceTo(w) < 2) { b.v.set(rnd(-2.2, 2.2), rnd(6, 8.5), rnd(-.5, .8)); b.w.set(rnd(-4, 4), rnd(-3, 3), rnd(-7, 7)); b.p.hit(4); Snd.giggle(b.p.doll ? PITCH[b.p.person.kind] : 1); FX.burst(b.c.x, b.c.y, 1.2, 9, [1, 2], { sp: 3 }); } return; }
    case 'moon': if (G.stT > 4) { drift(); return; } break;
    case 'drift': case 'flop': return;
  }
  if (popped) return; if (close) return react(best);
  const mo = World.moon.position; if (Math.hypot(w.x - mo.x, w.y - mo.y) < World.moonR * 1.15) { World.moonV += 4; Snd.giggle(.8); FX.burst(mo.x, mo.y, 1, 8, [1], { sp: 3.4, cols: ['#ffe07a', '#fff'] }); return; }
  for (const o of World.things) if (o.g.visible) { const q = o.g.position.clone().project(cam), d = Math.hypot((q.x - v.x) * view.asp, q.y - v.y); if (d < (o.sun ? .16 : o.cloud ? .15 : .11)) { if (o.cloud) { o.bump = 1; for (let i = 0; i < 8; i++) FX.put(0, w.x + rnd(-.7, .7), w.y - .2, w.z, { vy: -1.5, g: 5, size: .13, life: .8, col: '#8fd6ff' }); } else FX.burst(w.x, w.y, w.z, 8, [1, 2], { sp: 3 }); return; } }
  if (World.gard.visible && w.y < .7) { const g = ray.ray, k = (-.25 - g.origin.y) / g.direction.y; World.grow(g.origin.x + g.direction.x * k, k > 0 ? g.origin.z + g.direction.z * k : 1); }
}
/* a whole palm lands as several touches at once: answer the first, ignore the rest */
let lastTouch = 0;
canvas.addEventListener('pointerdown', e => { e.preventDefault(); if (document.body.dataset.ui === 'sheet' || e.timeStamp - lastTouch < 70) return; lastTouch = e.timeStamp; touch(e); });
/* the front page follows a finger that slides; a plain tap leaves the stroll alone */
canvas.addEventListener('pointerdown', e => { if (G.mode !== 'home' || look.id !== null) return; Object.assign(look, { id: e.pointerId, px: e.clientX, py: e.clientY, t: e.timeStamp, v: 0 }); if (look.on) look.y = view.y; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* already lifted */ } });
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== look.id || G.mode !== 'home') return; const dx = e.clientX - look.px, dy = (e.clientY - look.py) * view.h / innerHeight, dt = Math.max(.004, (e.timeStamp - look.t) / 1000);
  if (!look.on) { if (Math.hypot(dx, e.clientY - look.py) < 9) return; look.on = true; look.y = view.y; look.turn = view.turn; }
  else { const R = homeView(), y = look.y + dy; look.y += y > R.hi || y < R.lo ? dy * .3 : dy; look.v = lerp(look.v, dy / dt, .4); look.turn = clamp(look.turn - dx * .0021, -.4, .4); }
  look.px = e.clientX; look.py = e.clientY; look.t = e.timeStamp;
});
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { if (e.pointerId !== look.id) return; look.id = null; look.rest = 4; look.v = e.timeStamp - look.t > 90 ? 0 : clamp(look.v, -26, 26); });
for (const n of ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu']) canvas.addEventListener(n, e => e.preventDefault(), { passive: false });

/* ---------- pictures of the 3D world: avatars and the poster ---------- */
const jobs = []; let mini = null;
function shoot(sc, cm, w, h) { renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.render(sc, cm); const c = mk(w, h); c.getContext('2d').drawImage(canvas, 0, 0); return c; }
function avatar(p, W = 200, mood = '') {
  if (!mini) { const s = new THREE.Scene(), d = new THREE.DirectionalLight('#fff3dc', .72); d.position.set(-2, 4, 6); s.add(new THREE.HemisphereLight('#ffffff', '#f0d8d0', .68), d); const c = new THREE.PerspectiveCamera(20, 1, 1, 40); c.position.set(0, 1.5, 6.3); c.lookAt(0, 1.46, 0); mini = { s, c }; }
  const d = new Doll(p); d.pose = 'rest'; d.mood = mood; d.blink = 9; d.update(.4, 0); mini.s.add(d.g); mini.s.background = new THREE.Color(SUITS[p.suit].card); const c = shoot(mini.s, mini.c, W, W); mini.s.remove(d.g); return c;
}
const ask = f => new Promise(ok => jobs.push(() => ok(f())));
/* The whole family from the lawn to the moon, as a tall picture to keep. */
function poster() {
  const W = 1080, H = 1920, keep = G.mode, on = [...G.tower, ...(G.bedP || []), ...(G.left || []), ...G.bodies.map(b => b.p)].map(p => [p, p.g.visible]), old = { T: World.T, top: World.top, bed: World.bedG.visible, m: World.moon.position.clone(), r: World.moonR, v: Object.assign({}, view), light: view.light, lift: lift.g.visible, sp: spare.g.visible, fx: FX.pts.visible, face: World.moonFace.material };
  on.forEach(([p]) => { p.g.visible = false; }); World.bedG.visible = lift.g.visible = spare.g.visible = FX.pts.visible = false;
  const ps = Fam.people.slice().reverse(), pics = shuffled(Fam.photos).slice(0, Math.max(0, 9 - ps.length)), mine = []; ps.forEach((p, i) => { mine.push(newDoll(p)); const k = Math.ceil(pics.length / Math.max(1, ps.length - 1 - i)); if (i < ps.length - 1) for (let j = 0; j < k; j++) mine.push(newBlock(pics.pop())); });
  let y = BASE; mine.forEach((p, i) => { const last = i === mine.length - 1; if (p.doll) { p.toy.busy = !last; p.toy.pose = last ? 'up' : 'hold'; p.toy.mood = p.toy.set.photo ? 'open' : i % 2 ? 'open' : 'happy'; p.toy.ears.forEach(e => { e.x = last ? 0 : 1; }); } for (let n = 0; n < 24; n++) p.update(.04, 1); p.g.position.set(i ? Math.sin(i * 2.3) * .05 : 0, y, 0); p.g.rotation.set(0, p.yaw, 0); y += p.h; });
  World.place(y + 2.3); World.setMoon(0, y + 1.12, -1.1, 1.3); World.moonSleep(false); view.asp = W / H; view.h = (y + 2.5) / .8; view.y = view.h * .5 - view.h * .075; view.x = 0; view.light = .3; view.bump = view.turn = 0; World.update(.001, 3, view);
  Object.assign(World.sun.shadow.camera, { top: 16, bottom: -16, far: 60 }); World.sun.shadow.camera.updateProjectionMatrix(); World.sun.position.set(-6, view.y + 18, 18); cam.aspect = W / H; cam.updateProjectionMatrix(); aim(); const shot = shoot(scene, cam, W, H), c = mk(W, H), g = c.getContext('2d'); g.drawImage(shot, 0, 0);
  const F = 'GoRound,"PingFang TC","Noto Sans TC",sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.font = '900 118px ' + F; g.lineWidth = 30; g.strokeStyle = '#4b2d4d'; const word = [...'疊到月亮上'], put = f => word.forEach((ch, i) => { g.save(); g.translate(W / 2 + (i - 2) * 121, 162 + [5, -4, 5, -6, 2][i]); g.rotate([-6, 4, -3, 5, -4][i] * Math.PI / 180); f(ch, i); g.restore(); }); put(ch => g.strokeText(ch, 0, 40)); put((ch, i) => { g.fillStyle = i === 2 || i === 3 ? '#ffe07a' : '#fff4e0'; g.fillText(ch, 0, 40); });
  const d = new Date(), names = Fam.people.map(p => p.name).join('、'); let fs = 38; g.font = '800 38px ' + F; g.lineWidth = 12; g.strokeStyle = 'rgba(58,98,48,.75)'; const foot = names + '　' + d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate(); while (g.measureText(foot).width > W - 90 && fs > 20) g.font = '800 ' + (fs -= 2) + 'px ' + F; g.strokeText(foot, W / 2, H - 52); g.fillStyle = '#fffaf0'; g.fillText(foot, W / 2, H - 52);
  mine.forEach(p => scene.remove(p.g)); on.forEach(([p, v]) => { p.g.visible = v; }); World.place(old.T, old.top); World.setMoon(old.m.x, old.m.y, old.m.z, old.r); World.moonFace.material = old.face; World.bedG.visible = old.bed; lift.g.visible = old.lift; spare.g.visible = old.sp; FX.pts.visible = old.fx; Object.assign(view, old.v); view.light = old.light; G.mode = keep; Object.assign(World.sun.shadow.camera, { top: 8, bottom: -8, far: 34 }); World.sun.shadow.camera.updateProjectionMatrix(); return c;
}
function draw() { if (jobs.length) { while (jobs.length) { try { jobs.shift()(); } catch (e) { console.error(e); } } size(); World.update(0, G.t, view); } aim(); renderer.render(scene, cam); }

/* ---------- loop ----------
   120 Hz phones are held to 60 to save battery. Slow phones get a softer
   picture step by step, then no shadows; a phone that is simply capped at
   30 frames (battery saver) gets its full picture back. */
let last = 0, slow = .016, seen = 0, running = false, before = 0, settled = false;
function loop(ms) {
  if (!running) return; requestAnimationFrame(loop); const raw = (ms - last) / 1000; if (raw < .0095) return; last = ms;
  if (document.body.dataset.ui === 'sheet') { if (jobs.length) draw(); return; }
  update(Math.min(raw, .05)); draw(); if (raw < .3 && !settled) pace(raw);
}
function pace(raw) {
  if (++seen < 30) return; slow = lerp(slow, raw, .05); if (seen < 90) return; seen = 0;
  if (slow < .026) { settled = quality < 2 && before > 0; return; }
  if (before && Math.abs(slow - 1 / 30) < .0016 && Math.abs(before - 1 / 30) < .0016) { quality = Math.min(window.devicePixelRatio || 1, 2); settled = true; size(); return; }
  before = slow; if (quality > 1.01) { quality = Math.max(1, quality - .35); size(); } else { World.sun.castShadow = false; settled = true; }
}
function run(on) { if (on && !running) { running = true; last = performance.now(); requestAnimationFrame(loop); } else if (!on) running = false; }
/* another app, a locked screen or the back button: everything stops, and picks up again on the way back */
function away(off) { Snd.sleep(off); run(!off); if (!off) stayLit(); }
document.addEventListener('visibilitychange', () => away(document.hidden)); addEventListener('pageshow', e => { if (e.persisted) away(false); });
