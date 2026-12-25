'use strict';
/* The toys: plush dolls in animal suits with a family member's face in the
   hood, wooden picture blocks, and the balloons that carry them. */

THREE.ColorManagement.legacyMode = false;
const V3 = THREE.Vector3;
const CANDY = ['#ff7b66', '#ffc93c', '#58b9e6', '#7cc65c', '#f07ba6', '#9d84e6'];

/* ---------- materials ---------- */
const RIM = { value: new THREE.Color('#ffffff') }, AMB = { value: .05 }; /* AMB keeps toy colours rich at night */
function rimmed(m, k = 1) {
  m.onBeforeCompile = s => {
    s.uniforms.uRim = RIM; s.uniforms.uAmb = AMB;
    s.fragmentShader = 'uniform vec3 uRim; uniform float uAmb;\n' + s.fragmentShader.replace('#include <envmap_fragment>', '#include <envmap_fragment>\n float rimK = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6); outgoingLight += rimK * uRim * (diffuseColor.rgb * .75 + .25) * ' + k.toFixed(2) + ' + diffuseColor.rgb * uAmb;');
  };
  return m;
}
const MAT = {
  plush: rimmed(new THREE.MeshLambertMaterial({ vertexColors: true })),
  gloss: rimmed(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: '#8a8a8a' }), .7),
  far: new THREE.MeshLambertMaterial({ vertexColors: true }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  line: new THREE.MeshBasicMaterial({ color: '#fff7ea' })
};
function texture(c) { const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; }
const picture = (map, o) => new THREE.MeshLambertMaterial(Object.assign({ map, color: '#d2d2d2', emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .33 }, o));

/* ---------- geometry helpers ---------- */
const SPH = new THREE.SphereGeometry(1, 30, 20), SPL = new THREE.SphereGeometry(1, 16, 11), SPT = new THREE.SphereGeometry(1, 8, 6);
const CONE = new THREE.ConeGeometry(1, 1, 16, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 28, 1);
const UP = new V3(0, 1, 0), DOWN = new V3(0, -1, 0), ONE = [1, 1, 1];

/* Collects coloured parts and welds them into one mesh. */
class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.v = 0; }
  add(geo, color, o = {}) {
    const s = o.s === undefined ? ONE : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s, q = new THREE.Quaternion();
    if (o.dir) q.setFromUnitVectors(UP, new V3(...o.dir).normalize()); else if (o.r) q.setFromEuler(new THREE.Euler(...o.r));
    const m = new THREE.Matrix4().compose(new V3(...(o.at || [0, 0, 0])), q, new V3(...s)), nm = new THREE.Matrix3().getNormalMatrix(m);
    const P = geo.attributes.position, N = geo.attributes.normal, a = new V3(), col = new THREE.Color(color || '#fff'), sh = o.shade === undefined ? .2 : o.shade;
    for (let k = 0; k < P.count; k++) {
      a.fromBufferAttribute(P, k); if (o.paint) col.set(o.paint(a));
      a.applyMatrix4(m); this.p.push(a.x, a.y, a.z);
      a.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); this.n.push(a.x, a.y, a.z);
      const f = 1 - sh * (.5 - .5 * a.y); this.c.push(col.r * f, col.g * lerp(1, f, .96), col.b * lerp(1, f, .8));
    }
    const ix = geo.index; if (ix) for (let k = 0; k < ix.count; k++) this.i.push(ix.getX(k) + this.v); else for (let k = 0; k < P.count; k++) this.i.push(k + this.v);
    this.v += P.count; return this;
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); return g;
  }
}
const mesh = (g, m, cast = true, rec = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = rec; return o; };

/* A disc wrapped onto an ellipsoid, with a flat picture's UVs. */
function patch(ax, ay, la0, sx, sy, sz, k = 1, rings = 12, seg = 44) {
  const p = [], n = [], u = [], ix = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
    const r = i / rings, f = j / seg * TAU, a = r * Math.cos(f), b = r * Math.sin(f), lo = a * ax, la = b * ay + la0;
    const dx = Math.sin(lo) * Math.cos(la), dy = Math.sin(la), dz = Math.cos(lo) * Math.cos(la), q = Math.hypot(dx / sx, dy / sy, dz / sz);
    p.push(dx * sx * k, dy * sy * k, dz * sz * k); n.push(dx / sx / q, dy / sy / q, dz / sz / q); u.push(a * .5 + .5, b * .5 + .5);
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const A = i * (seg + 1) + j, B = A + seg + 1; ix.push(A, B, A + 1, B, B + 1, A + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
}
function roundBox(w, h, d, r, n = 8) {
  const g = new THREE.BoxGeometry(w, h, d, n, n, n), P = g.attributes.position, N = g.attributes.normal, v = new V3(), c = new V3(), H = [w / 2, h / 2, d / 2];
  const push = (x, a) => { const s = clamp(x / a, -1, 1); return Math.sign(s) * (1 - Math.pow(1 - Math.abs(s), 1.9)) * a; };
  for (let k = 0; k < P.count; k++) {
    v.fromBufferAttribute(P, k); v.set(push(v.x, H[0]), push(v.y, H[1]), push(v.z, H[2]));
    c.set(clamp(v.x, -H[0] + r, H[0] - r), clamp(v.y, -H[1] + r, H[1] - r), clamp(v.z, -H[2] + r, H[2] - r)); v.sub(c).normalize(); N.setXYZ(k, v.x, v.y, v.z); v.multiplyScalar(r).add(c); P.setXYZ(k, v.x, v.y, v.z);
  }
  return g;
}
/* Blends each ball's shading into one soft shape, so clouds look like clouds. */
function fluff(g, w, cy, h) { const P = g.attributes.position, N = g.attributes.normal, a = new V3(), b = new V3(); for (let k = 0; k < P.count; k++) { a.fromBufferAttribute(N, k).multiplyScalar(.5); b.set(P.getX(k) / w * .55, (P.getY(k) - cy) / h, P.getZ(k) / h).normalize(); a.add(b).normalize(); N.setXYZ(k, a.x, a.y, a.z); } return g; }
/* A tapering bend made of overlapping balls. */
function trunk(kit, pts, r0, r1, color, n = 16) { const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))); for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n); kit.add(SPL, color, { at: [p.x, p.y, p.z], s: lerp(r0, r1, i / n) }); } }

/* ---------- animal suits ---------- */
const SUITS = {
  chick: { name: '小雞', card: '#ffe794', main: '#ffcf3f', light: '#fff2bd', trim: '#ffe48a', dark: '#ff9138' },
  bunny: { name: '兔子', card: '#ffd6de', main: '#f9b4c5', light: '#fff4f2', trim: '#ffe2e6', dark: '#f07d9c' },
  bear: { name: '小熊', card: '#f4d3a8', main: '#bf7d4c', light: '#f9deb6', trim: '#e6b27a', dark: '#5f3a28' },
  elephant: { name: '大象', card: '#cde1fa', main: '#84afe4', light: '#dfecfb', trim: '#b9d4f5', dark: '#f7abbb' },
  sheep: { name: '綿羊', card: '#eadcf0', main: '#fff3df', light: '#fffaf1', trim: '#ffe0c8', dark: '#735a70' },
  frog: { name: '青蛙', card: '#d3edbf', main: '#75c763', light: '#eef8c6', trim: '#aee08e', dark: '#3c8a49' },
  dino: { name: '恐龍', card: '#bfeae0', main: '#3fbda8', light: '#ddf7e6', trim: '#8ee0cf', dark: '#ff8f4f' }
};
const SUIT_IDS = Object.keys(SUITS);
const HX = .763, HY = .7, HZ = .69, HC = 1.4, FA = .755, FB = .72, F0 = -.075, DOLL_H = 1.98;
const onHead = (lo, la, k = 1) => [Math.sin(lo) * Math.cos(la) * HX * k, Math.sin(la) * HY * k, Math.cos(lo) * Math.cos(la) * HZ * k];
const FACE_GEO = patch(FA, FB, F0, HX, HY, HZ, 1.014);
const RIM_GEO = (() => { const p = []; for (let i = 0; i < 44; i++) { const f = i / 44 * TAU; p.push(new V3(...onHead(Math.cos(f) * FA, Math.sin(f) * FB + F0, 1.012))); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true), 72, .062, 10, true); })();
const MASK_GEO = (() => { /* a sleep mask that sits over the eyes */
  const nx = 26, ny = 8, p = [], n = [], u = [], ix = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = i / nx * 2 - 1, b = j / ny * 2 - 1, d = onHead(a * .76, .05 + b * .27, 1.05); p.push(...d); const q = new V3(d[0] / HX / HX, d[1] / HY / HY, d[2] / HZ / HZ).normalize(); n.push(q.x, q.y, q.z); u.push(i / nx, j / ny); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const A = j * (nx + 1) + i, B = A + nx + 1; ix.push(A, A + 1, B, A + 1, B + 1, B); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
})();
let maskMat = null;
function sleepMask() {
  if (maskMat) return maskMat;
  const c = mk(512, 184), g = c.getContext('2d'); g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 62); g.quadraticCurveTo(60, 44, 90, 30); g.bezierCurveTo(170, -6, 342, -6, 422, 30); g.quadraticCurveTo(452, 44, 512, 62); g.lineTo(512, 100); g.quadraticCurveTo(450, 110, 420, 142); g.bezierCurveTo(370, 196, 292, 176, 256, 122); g.bezierCurveTo(220, 176, 142, 196, 92, 142); g.quadraticCurveTo(62, 110, 0, 100); g.closePath();
  g.fillStyle = '#8f7be0'; g.fill(); g.lineWidth = 9; g.strokeStyle = '#d9cffc'; g.stroke();
  g.strokeStyle = '#3d2a5e'; g.lineWidth = 9;
  for (const x of [156, 356]) { g.beginPath(); g.arc(x, 66, 40, .25, Math.PI - .25); g.stroke(); for (const a of [.5, 1.05, 1.57, 2.1, 2.64]) { g.beginPath(); g.moveTo(x + Math.cos(a) * 41, 66 + Math.sin(a) * 41); g.lineTo(x + Math.cos(a) * 57, 66 + Math.sin(a) * 57); g.stroke(); } }
  const t = texture(c); return maskMat = new THREE.MeshLambertMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: .22, transparent: true, alphaTest: .4 });
}

const suitCache = {};
function suitKit(id) {
  if (suitCache[id]) return suitCache[id];
  const c = SUITS[id], body = new Kit(), head = new Kit(), arm = new Kit(), ears = [], sheep = id === 'sheep', chick = id === 'chick';
  const BX = .575, BY = .54, BZ = .52;
  /* body, tummy, feet */
  body.add(SPH, c.main, { at: [0, .5, 0], s: [BX, BY, BZ], shade: .3 }).add(patch(.78, .86, -.04, BX, BY, BZ, 1.014, 8, 32), c.light, { at: [0, .5, 0], shade: .16 });
  for (const s of [-1, 1]) {
    const fc = chick ? c.dark : sheep ? c.dark : c.main;
    body.add(SPL, fc, { at: [s * .28, .12, .22], s: [.205, .145, .3], shade: .3 });
    if (chick) for (const a of [-.12, 0, .12]) body.add(SPL, c.dark, { at: [s * .28 + a, .07, .48], s: [.065, .06, .1] });
    else body.add(SPL, sheep ? '#8d7189' : c.light, { at: [s * .28, .135, .452], s: [.12, .092, .075] });
  }
  if (sheep) for (let i = 0; i < 40; i++) { const y = 1 - 2 * (i + .5) / 40, r = Math.sqrt(1 - y * y), f = i * 2.39996, d = [Math.cos(f) * r, y, Math.sin(f) * r]; if (d[2] > .5 && Math.abs(d[0]) < .78 || y < -.72) continue; body.add(SPT, c.main, { at: [d[0] * BX * .97, .5 + d[1] * BY * .97, d[2] * BZ * .97], s: .165, shade: .22 }); }
  /* arm hangs from the shoulder along -y, about half a unit long */
  if (chick) arm.add(SPL, c.main, { at: [0, -.25, 0], s: [.115, .31, .2] });
  else { arm.add(new THREE.CapsuleGeometry(sheep ? .15 : .13, .36, 7, 18), c.main, { at: [0, -.22, 0] }); arm.add(SPL, sheep ? c.dark : c.light, { at: [0, -.47, 0], s: [.15, .14, .15] }); }
  /* hood */
  head.add(SPH, c.main, { s: [HX, HY, HZ], shade: .26 }).add(RIM_GEO, c.trim, { shade: .22 });
  const bead = (lo, la, r) => { const p = onHead(lo, la, 1.03); head.add(SPL, '#3a2436', { at: p, s: r, shade: 0 }).add(SPT, '#ffffff', { at: [p[0] - r * .3, p[1] + r * .42, p[2] + r * .78], s: r * .3, shade: 0 }); };
  const ear = (s, at, rz, flop, f) => { const k = new Kit(); f(k, s); ears.push({ s, at: [s * at[0], at[1], at[2]], rz: s * rz, flop: s * flop, geo: k.geo() }); };
  for (const s of [-1, 1]) switch (id) {
    case 'bear': bead(s * .4, .86, .055); ear(s, [.47, .5, -.02], 0, -.35, k => k.add(SPL, c.main, { at: [s * .1, .12, 0], s: [.22, .22, .13] }).add(SPL, c.light, { at: [s * .1, .12, .075], s: [.135, .135, .08] })); break;
    case 'bunny': bead(s * .36, .84, .052); ear(s, [.27, .58, -.04], -.14, -1.15, k => k.add(SPL, c.main, { at: [0, .46, 0], s: [.155, .52, .1] }).add(SPL, c.dark, { at: [0, .45, .058], s: [.085, .4, .055], shade: .05 })); break;
    case 'elephant': bead(s * .42, .82, .052); ear(s, [.7, .1, -.1], 0, -.22, k => k.add(SPL, c.main, { at: [s * .3, .03, 0], s: [.38, .44, .085] }).add(SPL, c.dark, { at: [s * .29, .01, .052], s: [.27, .33, .055], shade: .1 })); break;
    case 'sheep': ear(s, [.72, .06, .06], .3, -.3, k => k.add(SPL, c.dark, { at: [s * .19, -.05, 0], s: [.23, .115, .085], r: [0, 0, s * -.25] }).add(SPL, '#f3a9b9', { at: [s * .2, -.055, .055], s: [.15, .066, .045], r: [0, 0, s * -.25] })); break;
    case 'frog': ear(s, [.33, .44, .16], 0, -.62, k => k.add(SPL, c.main, { at: [0, .2, 0], s: .245 }).add(SPL, '#fffdf4', { at: [0, .225, .1], s: .185, shade: .05 }).add(SPL, '#3a2436', { at: [s * -.015, .22, .236], s: [.092, .105, .06], shade: 0 }).add(SPT, '#fff', { at: [s * -.015 - .03, .262, .288], s: .028, shade: 0 })); break;
    case 'dino': bead(s * .44, .88, .06); head.add(SPL, '#2b8f7f', { at: onHead(s * .13, .74, 1.015), s: [.032, .026, .026], shade: 0 }); break;
    case 'chick': bead(s * .37, .82, .055); break;
  }
  if (id === 'bear') { const p = onHead(0, .75, 1.01); head.add(SPL, c.light, { at: p, s: [.175, .115, .12] }).add(SPL, '#3a2436', { at: [0, p[1] + .045, p[2] + .105], s: [.062, .044, .04], shade: 0 }); }
  if (id === 'bunny') { const p = onHead(0, .76, 1.03); head.add(SPL, c.dark, { at: p, s: [.062, .046, .045], shade: 0 }); }
  if (id === 'chick') { const p = onHead(0, .74, 1); head.add(SPL, c.dark, { at: [0, p[1] + .02, p[2] + .07], s: [.17, .07, .18], shade: .3 }).add(SPL, '#f27a2a', { at: [0, p[1] - .035, p[2] + .05], s: [.125, .05, .14] }); for (const [x, r, l] of [[0, 0, .2], [-.09, .5, .15], [.09, -.5, .15]]) head.add(SPL, c.main, { at: [x, HY + l * .55, .02], s: [.058, l, .058], r: [0, 0, r] }); }
  if (id === 'elephant') { trunk(head, [[0, .47, .47], [0, .52, .76], [0, .62, .93], [0, .82, 1], [.02, .99, .93]], .155, .088, c.main); for (const [y, z, r] of [[.6, .985, .118], [.74, 1.02, .108], [.87, 1.015, .1]]) head.add(SPL, c.trim, { at: [0, y, z - .012], s: [r * 1.02, .022, r * .98] }); }
  if (sheep) for (let i = 0; i < 92; i++) { const y = 1 - 2 * (i + .5) / 92, r = Math.sqrt(1 - y * y), f = i * 2.39996, d = [Math.cos(f) * r, y, Math.sin(f) * r], lo = Math.atan2(d[0], d[2]), la = Math.asin(y); if (Math.hypot(lo / (FA + .23), (la - F0) / (FB + .22)) < 1 || y > .93 || y < -.8) continue; head.add(SPT, c.main, { at: [d[0] * HX, d[1] * HY, d[2] * HZ], s: .168, shade: .22 }); }
  if (id === 'dino') {
    for (const a of [.92, 1.28, 2.05, 2.45, 2.85]) { const d = [0, Math.sin(a), Math.cos(a)]; head.add(CONE, c.dark, { at: [0, d[1] * (HY + .07), d[2] * (HZ + .07)], s: a > 1.2 && a < 1.9 ? [.1, .16, .07] : [.13, .22, .09], dir: d }); }
    for (let i = 0; i < 7; i++) { const f = (38 + i * 17.3) * Math.PI / 180, a = onHead(Math.cos(f) * FA * .97, Math.sin(f) * FB * .97 + F0, 1.05), b = onHead(Math.cos(f) * FA * .78, Math.sin(f) * FB * .78 + F0, 1.05); head.add(CONE, '#fffdf2', { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], s: [.05, .13, .035], dir: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], shade: .05 }); }
  }
  return suitCache[id] = { body: body.geo(), head: head.geo(), arm: arm.geo(), ears };
}

/* ---------- people ---------- */
/* p = {id, name, kind, suit, art}; art is a painted photo (canvas) or null. */
const faceCache = new Map();
function faceSet(p) {
  const key = p.id + '|' + p.kind + '|' + (p.stamp || 0);
  if (!faceCache.has(key)) faceCache.set(key, p.art ? { photo: true, open: texture(hoodShade(p.art)) } : { photo: false, open: texture(hoodShade(toonFace(p.kind, 'open'))), blink: texture(hoodShade(toonFace(p.kind, 'blink'))), happy: texture(hoodShade(toonFace(p.kind, 'happy'))), sleep: texture(hoodShade(toonFace(p.kind, 'sleep'))) });
  return faceCache.get(key);
}
const ARM = { rest: [.76, .42, .3], hold: [.87, 1.5, .16], up: [.62, 2.02, .3], wave: [1, 1.55, .3], peek: [.25, 1.42, .84], kiss: [.16, 1.2, .84], hug: [.42, .72, .72], sleep: [.5, .55, .5], out: [1.05, 1.02, .22] };

class Doll {
  constructor(p) {
    this.p = p; this.size = p.kind === 'baby' ? .86 : 1; this.h = DOLL_H; this.half = .74;
    const S = suitKit(p.suit), g = this.g = new THREE.Group();
    this.rig = new THREE.Group(); g.add(this.rig);
    this.rig.add(mesh(S.body, MAT.plush));
    this.head = new THREE.Group(); this.head.position.y = HC; this.head.add(mesh(S.head, MAT.plush)); this.rig.add(this.head);
    this.arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * .47, .8, .08); a.add(mesh(S.arm, MAT.plush)); this.rig.add(a); const t = ARM.rest; return { g: a, s, now: new V3(s * t[0], t[1], t[2]), to: new V3() }; });
    this.ears = S.ears.map(e => { const a = new THREE.Group(); a.position.set(...e.at); a.add(mesh(e.geo, MAT.plush)); this.head.add(a); return { g: a, e, x: 0, v: 0 }; });
    this.set = faceSet(p); this.fm = picture(this.set.open, this.set.photo ? { emissiveIntensity: .44 } : {}); this.face = mesh(FACE_GEO, this.fm, false, true); this.head.add(this.face);
    this.mask = mesh(MASK_GEO, sleepMask(), false, true); this.mask.visible = false; this.head.add(this.mask);
    this.ex = 'open'; this.pose = 'rest'; this.mood = ''; this.blink = rnd(1, 4); this.a = null; this.busy = false; this.look = 0; this.lookNow = 0; this.fold = 0; this.seed = rnd(9); this.nod = 0; this.nodV = 0;
  }
  show(ex) { if (this.ex === ex) return; this.ex = ex; const m = this.set.photo ? this.set.open : this.set[ex]; if (this.fm.map !== m) { this.fm.map = this.fm.emissiveMap = m; } this.mask.visible = this.set.photo && ex === 'sleep'; }
  act(n) { this.a = { n, t: 0 }; }
  jolt(v) { this.nodV += v; for (const e of this.ears) e.v += v * 5; }
  update(dt, t) {
    let pose = this.pose, ex = this.mood || 'open', yaw = 0, roll = 0, lift = 0, tip = 0; const a = this.a;
    if (!this.mood) { this.blink -= dt; if (this.blink < .13) ex = 'blink'; if (this.blink < 0) this.blink = rnd(1.8, 5); }
    if (a) {
      a.t += dt; const x = a.t;
      if (a.n === 'spin') { const k = clamp(x / .8, 0, 1); yaw = (1 - Math.pow(1 - k, 3)) * TAU; ex = 'happy'; pose = 'out'; if (x > .95) this.a = null; }
      else if (a.n === 'peek') { pose = x < .85 ? 'peek' : 'wave'; ex = x < .85 ? 'blink' : 'happy'; if (x > .85 && !a.f) { a.f = 1; if (this.onPeek) this.onPeek(); } if (x > 1.9) this.a = null; }
      else if (a.n === 'sneeze') { tip = x < .62 ? -.42 * smooth(0, .55, x) + Math.sin(x * 30) * .03 : .5 * Math.exp(-(x - .62) * 5); ex = x < .62 ? 'blink' : 'happy'; pose = x < .62 ? 'up' : 'hug'; if (x > .62 && !a.f) { a.f = 1; if (this.onSneeze) this.onSneeze(); } if (x > 1.5) this.a = null; }
      else if (a.n === 'kiss') { pose = x < .4 ? 'kiss' : 'out'; ex = x < .4 ? 'blink' : 'happy'; if (x > .4 && !a.f) { a.f = 1; if (this.onKiss) this.onKiss(); } if (x > 1.2) this.a = null; }
      else if (a.n === 'giggle') { roll = Math.sin(x * 26) * .13 * Math.max(0, 1 - x / 1); ex = 'happy'; pose = 'hug'; if (x > 1) this.a = null; }
      else if (a.n === 'wave') { pose = 'wave'; ex = 'happy'; if (x > 1.2) this.a = null; }
      else if (a.n === 'cheer') { pose = 'up'; ex = 'happy'; lift = Math.abs(Math.sin(x * 7)) * .16 * (this.busy ? 0 : 1); if (x > 1.7) this.a = null; }
    }
    this.show(ex);
    const T = ARM[pose], k = 1 - Math.exp(-dt * 15);
    for (const m of this.arms) {
      m.to.set(m.s * T[0], T[1], T[2]);
      if (pose === 'wave') { if (m.s > 0) m.to.x += Math.sin(t * 13) * .2; else m.to.set(-.76, .42, .3); }
      else if (pose === 'rest') m.to.y += Math.sin(t * 2.2 + this.seed + m.s) * .03;
      else if (pose === 'hold') m.to.x += Math.sin(t * 3 + this.seed) * .03;
      m.now.lerp(m.to, k); const d = TMP.copy(m.now).sub(m.g.position), L = d.length(); m.g.quaternion.setFromUnitVectors(DOWN, d.normalize()); const f = pose === 'peek' || (pose === 'kiss' && m.s > 0) ? 1 : 0; m.fat = lerp(m.fat || 0, f, k); m.g.scale.set(1 + m.fat * .85, clamp(L / .53, .7, 2.3), 1 + m.fat * .5);
    }
    for (const e of this.ears) { const goal = this.busy ? 1 : 0; e.v += ((goal - e.x) * 170 - e.v * 11) * dt; e.x += e.v * dt; e.g.rotation.z = e.e.rz + e.e.flop * e.x + Math.sin(t * 1.9 + this.seed) * .025 * e.e.s; if (this.p.suit === 'bunny') e.g.rotation.x = lerp(e.g.rotation.x, -1.5 * this.fold, 1 - Math.exp(-dt * 7)); }
    this.nodV += (-this.nod * 160 - this.nodV * 12) * dt; this.nod += this.nodV * dt;
    this.lookNow = lerp(this.lookNow, this.busy ? 0 : this.look, 1 - Math.exp(-dt * 6));
    this.head.rotation.set(this.lookNow + this.nod * .5 + tip, 0, roll + Math.sin(t * 1.3 + this.seed) * .025);
    this.rig.rotation.y = yaw; this.rig.position.y = lift;
    const br = 1 + Math.sin(t * 2.4 + this.seed) * .008; this.rig.scale.set(1 / br, br, 1 / br);
  }
}
const TMP = new V3();

/* ---------- picture blocks ---------- */
const BW = 1.78, BH = 1.45, BD = 1.2;
const blockGeos = {}, blockMats = new Map();
function blockGeo(col) { if (!blockGeos[col]) blockGeos[col] = new Kit().add(roundBox(BW, BH, BD, .16), col, { shade: .24 }).geo(); return blockGeos[col]; }
const PLATE = new THREE.PlaneGeometry(BW - .17, BH - .17);
let giftM = null;
function giftMat() {
  if (giftM) return giftM; const W = 560, H = 452, c = mk(W, H), g = c.getContext('2d');
  g.fillStyle = '#fffaf0'; g.fillRect(W / 2 - 40, 0, 80, H); g.fillRect(0, H / 2 - 40, W, 80); g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = '#ff7b66';
  for (const s of [-1, 1]) { g.save(); g.translate(W / 2, H / 2); g.scale(s, 1); g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(40, -150, 210, -150, 190, -40); g.bezierCurveTo(180, 40, 60, 40, 0, 0); g.fill(); g.stroke(); g.restore(); }
  g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(W / 2, H / 2, 44, 0, TAU); g.fill(); g.stroke();
  return giftM = picture(texture(c), { transparent: true, emissiveIntensity: .35 });
}
class Block {
  /* pic = {id, art: canvas} for a life photo, or a drawing's name */
  constructor(pic, col) {
    this.size = 1; this.h = BH; this.half = BW / 2; this.pic = pic; this.g = new THREE.Group(); this.rig = new THREE.Group(); this.g.add(this.rig); this.rig.add(mesh(blockGeo(col), MAT.gloss));
    const key = typeof pic === 'string' ? pic : pic.id;
    if (!blockMats.has(key)) { const t = texture(typeof pic === 'string' ? blockFace(null, pic) : blockFace(pic.art)); blockMats.set(key, picture(t, { transparent: true, emissiveIntensity: .4 })); }
    const f = mesh(PLATE, blockMats.get(key), false, true); f.position.set(0, BH / 2, BD / 2 + .006); this.rig.add(f); const w = mesh(PLATE, giftMat(), false, true); w.position.set(0, BH / 2, -BD / 2 - .006); w.rotation.y = Math.PI; this.rig.add(w); this.rig.children[0].position.y = BH / 2; this.a = null; this.back = false; this.turn = 0;
  }
  act() { this.a = { t: 0 }; }
  jolt() { }
  update(dt) { this.turn = lerp(this.turn, this.back ? Math.PI : 0, 1 - Math.exp(-dt * 8)); let y = this.turn; if (this.a) { this.a.t += dt; const k = clamp(this.a.t / .8, 0, 1); y += (1 - Math.pow(1 - k, 3)) * TAU; if (k >= 1) this.a = null; } this.rig.rotation.y = y; }
}

/* ---------- one thing in the tower ---------- */
class Piece {
  constructor(toy) { this.toy = toy; this.doll = toy instanceof Doll; this.g = new THREE.Group(); this.g.add(toy.g); this.h = toy.h * toy.size; this.half = toy.half * toy.size; this.s = 0; this.v = 0; this.off = 0; this.yaw = this.doll ? rnd(-.09, .09) : rnd(-.05, .05); this.vy = 0; }
  hit(v) { this.v += v; if (this.doll) this.toy.jolt(v * .35); }
  update(dt, t) {
    this.v += (-this.s * 260 - this.v * 13) * dt; this.s += this.v * dt; this.s = clamp(this.s, -.28, .42);
    const z = this.toy.size; this.g.scale.set(z * (1 + this.s * .55), z * (1 - this.s), z * (1 + this.s * .55)); this.toy.update(dt, t);
  }
  height() { return this.h * (1 - this.s); }
}

/* ---------- balloons ---------- */
const balloonGeos = {};
function balloonGeo(col) {
  if (balloonGeos[col]) return balloonGeos[col];
  const p = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI, y = -Math.cos(a), r = Math.sin(a) * (y < 0 ? 1 - .22 * y * y * Math.abs(y) : 1); p.push(new THREE.Vector2(r * .4, y * .48)); }
  return balloonGeos[col] = new Kit().add(new THREE.LatheGeometry(p, 24), col, { shade: .3 }).add(CONE, col, { at: [0, -.5, 0], s: [.06, .08, .06] }).geo();
}
class Lift {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g); this.g.visible = false; this.free = false; this.t = 0;
    this.b = [[-.42, 1.02, -.1], [.4, 1.12, -.16], [0, 1.5, .06]].map(p => { const m = mesh(balloonGeo(CANDY[0]), MAT.gloss, true, false), s = mesh(CYL, MAT.line, false, false); this.g.add(m, s); return { m, s, home: new V3(...p), p: new V3(), v: new V3(), seed: rnd(9) }; });
  }
  start(gold) { this.free = false; this.g.visible = true; this.t = 0; let i = Math.random() * 6 | 0; for (const b of this.b) { b.m.geometry = balloonGeo(gold ? '#ffd23f' : CANDY[i++ % 6]); b.p.copy(b.home); b.s.visible = true; b.m.visible = true; } }
  release() { if (this.free) return; this.free = true; this.t = 0; for (const b of this.b) { b.v.set(b.home.x * 1.5 + rnd(-.3, .3), rnd(1.1, 1.9), rnd(-.2, .3)); b.s.visible = false; } }
  update(dt, t) {
    if (!this.g.visible) return; this.t += dt;
    for (const b of this.b) {
      if (this.free) { b.v.y += dt * .5; b.v.x *= 1 - dt * .7; b.p.addScaledVector(b.v, dt); b.m.position.copy(b.p); b.m.position.x += Math.sin(t * 5 + b.seed) * .06; b.m.rotation.z = Math.sin(t * 5 + b.seed) * .14; }
      else {
        b.m.position.set(b.home.x + Math.sin(t * 1.7 + b.seed) * .05, b.home.y + Math.sin(t * 2.3 + b.seed) * .05, b.home.z); b.m.rotation.z = -b.m.position.x * .28;
        const d = TMP.copy(b.m.position); d.y -= .5; const L = d.length(); b.s.position.copy(d).multiplyScalar(.5); b.s.quaternion.setFromUnitVectors(UP, d.normalize()); b.s.scale.set(.011, L, .011);
      }
    }
    if (this.free && this.t > 6) this.g.visible = false;
  }
}
