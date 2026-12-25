'use strict';
/* Everything about pictures: cartoon faces used before a photo is added,
   finding faces in a photo, and repainting photos in the game's own style.
   Nothing here leaves the device. */

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

/* ---------- cartoon faces ---------- */
const TOON = {
  baby: { skin: '#ffd2b4', lit: '#ffeddc', hair: '#8a5540' },
  mom: { skin: '#ffcfae', lit: '#ffe9d6', hair: '#6a3b31' },
  dad: { skin: '#f4bd92', lit: '#ffdfc0', hair: '#3a2a35' },
  gma: { skin: '#f8c9a8', lit: '#ffe6d1', hair: '#d3c9dc' },
  gpa: { skin: '#f0b98f', lit: '#ffdabb', hair: '#f4f0f6' },
  aunt: { skin: '#ffd0b2', lit: '#ffebdb', hair: '#a4573d' },
  uncle: { skin: '#efb689', lit: '#ffdab8', hair: '#4a3026' },
  any: { skin: '#fbc8a1', lit: '#ffe5cf', hair: '#55373a' }
};
const INK = '#43283f';

function toonFace(kind, ex) {
  const S = 400, c = mk(S, S), g = c.getContext('2d'), k = TOON[kind] || TOON.any;
  g.scale(S, S); g.lineCap = g.lineJoin = 'round';
  let gr = g.createRadialGradient(.5, .44, .04, .5, .5, .6);
  gr.addColorStop(0, k.lit); gr.addColorStop(1, k.skin);
  g.fillStyle = gr; g.fillRect(0, 0, 1, 1);
  g.translate(.5, .53); g.scale(1.13, 1.13); g.translate(-.5, -.53); /* features fill the hood */
  const blob = (x, y, rx, ry, col, rot = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fill(); };
  const line = (w, col, f) => { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); f(); g.stroke(); };
  /* cheeks */
  for (const x of [.215, .785]) {
    gr = g.createRadialGradient(x, .645, 0, x, .645, .135);
    gr.addColorStop(0, 'rgba(255,104,104,.62)'); gr.addColorStop(1, 'rgba(255,120,110,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 1, 1);
  }
  /* hair */
  g.fillStyle = k.hair;
  if (kind === 'baby') {
    line(.036, k.hair, () => { g.moveTo(.47, .04); g.bezierCurveTo(.46, .2, .62, .26, .63, .175); g.bezierCurveTo(.63, .115, .54, .12, .553, .185); });
  } else if (kind === 'mom') {
    g.beginPath(); g.moveTo(-.05, -.05); g.lineTo(1.05, -.05); g.lineTo(1.05, .5);
    g.bezierCurveTo(.96, .34, .86, .27, .7, .15); g.bezierCurveTo(.54, .28, .28, .33, .1, .42); g.bezierCurveTo(.03, .47, .0, .55, -.05, .6); g.fill();
    line(.01, 'rgba(255,255,255,.18)', () => { g.moveTo(.64, .06); g.bezierCurveTo(.5, .2, .3, .24, .12, .32); });
  } else if (kind === 'dad') {
    g.beginPath(); g.moveTo(-.05, .3); g.lineTo(-.05, -.05); g.lineTo(1.05, -.05); g.lineTo(1.05, .3);
    g.lineTo(.93, .2); g.lineTo(.84, .27); g.lineTo(.74, .15); g.lineTo(.62, .235); g.lineTo(.52, .13); g.lineTo(.4, .225); g.lineTo(.3, .14); g.lineTo(.18, .26); g.lineTo(.08, .19); g.fill();
  } else if (kind === 'aunt') { /* a straight fringe and a yellow clip */
    g.beginPath(); g.moveTo(-.05, .66); g.lineTo(-.05, -.05); g.lineTo(1.05, -.05); g.lineTo(1.05, .66); g.bezierCurveTo(.97, .54, .95, .4, .9, .25); g.quadraticCurveTo(.5, .31, .1, .25); g.bezierCurveTo(.05, .4, .03, .54, -.05, .66); g.fill();
    for (const [x, d] of [[.3, -.02], [.44, -.008], [.58, .008], [.72, .02]]) line(.009, 'rgba(70,25,20,.22)', () => { g.moveTo(x, .1); g.lineTo(x + d, .268); });
    line(.042, '#ffc93c', () => { g.moveTo(.755, .125); g.lineTo(.87, .185); });
  } else if (kind === 'uncle') { /* parted on one side and swept over */
    g.beginPath(); g.moveTo(-.05, .44); g.lineTo(-.05, -.05); g.lineTo(1.05, -.05); g.lineTo(1.05, .42); g.bezierCurveTo(.98, .3, .95, .24, .885, .16); g.bezierCurveTo(.74, .335, .42, .3, .275, .085); g.bezierCurveTo(.22, .19, .08, .22, -.05, .44); g.fill();
    line(.01, 'rgba(255,255,255,.16)', () => { g.moveTo(.36, .1); g.bezierCurveTo(.48, .22, .66, .24, .8, .15); });
  } else if (kind === 'gma') {
    for (const [x, y, r] of [[.02, .3, .1], [.1, .17, .12], [.25, .1, .13], [.42, .075, .125], [.58, .075, .125], [.75, .1, .13], [.9, .17, .12], [.98, .3, .1]]) blob(x, y, r, r, k.hair);
    for (const [x, y] of [[.25, .1], [.5, .06], [.75, .1]]) line(.012, 'rgba(120,95,140,.3)', () => { g.arc(x, y, .065, .3, 2.6); });
  } else if (kind === 'any') {
    g.beginPath(); g.moveTo(-.05, .36); g.lineTo(-.05, -.05); g.lineTo(1.05, -.05); g.lineTo(1.05, .36); g.bezierCurveTo(.9, .12, .7, .2, .5, .19); g.bezierCurveTo(.3, .2, .1, .12, -.05, .36); g.fill();
  }
  /* brows */
  const br = kind === 'gpa' ? [.034, '#dcd4e2', .355] : kind === 'dad' ? [.03, k.hair, .36] : kind === 'uncle' ? [.027, k.hair, .37] : kind === 'gma' ? [.016, '#a795ae', .345] : [.017, k.hair, .36];
  const by = br[2] - (ex === 'happy' ? .025 : 0);
  if (kind !== 'baby' || ex === 'happy') for (const s of [-1, 1]) line(br[0], br[1], () => { g.moveTo(.5 + s * .1, by + .008); g.quadraticCurveTo(.5 + s * .17, by - .036, .5 + s * .245, by + .018); });
  /* eyes */
  const ey = .505, dx = kind === 'baby' ? .178 : .168, big = kind === 'baby' ? 1.36 : 1.2;
  for (const s of [-1, 1]) {
    const x = .5 + s * dx;
    if (ex === 'open') {
      blob(x, ey, .05 * big, .068 * big, INK);
      blob(x - .015, ey - .027, .019 * big, .022 * big, '#fff'); blob(x + .017, ey + .025, .009, .01, 'rgba(255,255,255,.8)');
      if (kind === 'mom' || kind === 'gma' || kind === 'aunt') line(.014, INK, () => { g.moveTo(x + s * .042, ey - .04); g.lineTo(x + s * .078, ey - .066); g.moveTo(x + s * .05, ey - .015); g.lineTo(x + s * .09, ey - .025); });
    } else if (ex === 'happy') line(.026, INK, () => { g.moveTo(x - .058, ey + .02); g.quadraticCurveTo(x, ey - .075, x + .058, ey + .02); });
    else line(.024, INK, () => { g.moveTo(x - .058, ey - .004); g.quadraticCurveTo(x, ey + .055, x + .058, ey - .004); });
  }
  /* glasses */
  if (kind === 'gpa' || kind === 'gma') {
    const col = kind === 'gpa' ? '#7a5a4e' : '#d9728f';
    for (const s of [-1, 1]) line(.019, col, () => { g.arc(.5 + s * dx, ey, .108, 0, TAU); });
    line(.019, col, () => { g.moveTo(.5 - dx + .106, ey - .02); g.quadraticCurveTo(.5, ey - .055, .5 + dx - .106, ey - .02); });
  }
  /* nose */
  blob(.5, .605, .03, .021, 'rgba(226,120,92,.55)');
  /* mouth */
  if (ex === 'happy') {
    g.fillStyle = '#a33346'; g.beginPath(); g.moveTo(.385, .69); g.quadraticCurveTo(.5, .71, .615, .69); g.bezierCurveTo(.6, .84, .4, .84, .385, .69); g.fill();
    g.save(); g.clip(); blob(.5, .815, .07, .05, '#ff8d8d'); if (kind === 'baby') { g.fillStyle = '#fff'; g.fillRect(.465, .69, .032, .032); g.fillRect(.503, .69, .032, .032); } else { g.fillStyle = '#fff'; g.fillRect(.4, .685, .2, .027); } g.restore();
  } else if (ex === 'sleep') blob(.5, .725, .028, .024, '#b8505c');
  else line(.021, '#a8414f', () => { g.moveTo(.425, .7); g.quadraticCurveTo(.5, .775, .575, .7); });
  /* grandpa's moustache */
  if (kind === 'gpa') {
    g.fillStyle = '#fbf8fd'; g.beginPath(); g.moveTo(.5, .632); g.bezierCurveTo(.4, .6, .33, .65, .29, .71); g.bezierCurveTo(.37, .735, .46, .72, .5, .685); g.bezierCurveTo(.54, .72, .63, .735, .71, .71); g.bezierCurveTo(.67, .65, .6, .6, .5, .632); g.fill();
    line(.008, 'rgba(120,95,140,.28)', () => { g.moveTo(.5, .64); g.lineTo(.5, .68); });
  }
  return c;
}

/* ---------- photo in ---------- */
const Photo = {
  _cls: null,

  async read(file) {
    let b;
    try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) {
      b = await new Promise((ok, no) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('unreadable')); i.src = u; });
    }
    const w = b.width || b.naturalWidth, h = b.height || b.naturalHeight, k = Math.min(1, 1600 / Math.max(w, h)), c = mk(w * k, h * k);
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    if (b.close) b.close();
    return c;
  },

  /* Faces in a canvas, largest first: [{x, y, s}] centre and size in canvas pixels. */
  faces(c) {
    if (typeof FACE_CASCADE === 'undefined') return [];
    if (!this._cls) {
      const s = atob(FACE_CASCADE), a = new Int8Array(s.length);
      for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
      this._cls = pico.unpack_cascade(a);
    }
    const k = Math.min(1, 720 / Math.max(c.width, c.height)), t = mk(c.width * k, c.height * k), g = t.getContext('2d', { willReadFrequently: true });
    g.drawImage(c, 0, 0, t.width, t.height);
    const d = g.getImageData(0, 0, t.width, t.height).data, px = new Uint8Array(t.width * t.height);
    for (let i = 0; i < px.length; i++) px[i] = (2 * d[i * 4] + 7 * d[i * 4 + 1] + d[i * 4 + 2]) / 10;
    const m = Math.min(t.width, t.height);
    let r = pico.run_cascade({ pixels: px, nrows: t.height, ncols: t.width, ldim: t.width }, this._cls, { shiftfactor: .1, scalefactor: 1.1, minsize: Math.max(28, m * .055), maxsize: m });
    r = pico.cluster_detections(r, .2).filter(f => f[3] > 7).sort((a, b) => b[2] - a[2]);
    const top = r.length ? r[0][2] : 0;
    return r.filter(f => f[2] > top * .3 || f[3] > 40).map(f => ({ x: f[1] / k, y: f[0] / k, s: f[2] / k, q: f[3] }));
  },

  /* Square crop; anything past the photo's edge is filled from a stretched, blurred copy. */
  crop(c, x, y, s, n) {
    const o = mk(n, n), g = o.getContext('2d'), k = n / s, tiny = mk(8, 8);
    tiny.getContext('2d').drawImage(c, clamp(x - s / 2, 0, c.width - 1), clamp(y - s / 2, 0, c.height - 1), Math.min(s, c.width), Math.min(s, c.height), 0, 0, 8, 8);
    g.imageSmoothingQuality = 'high'; g.drawImage(tiny, 0, 0, n, n);
    g.drawImage(c, (s / 2 - x) * k, (s / 2 - y) * k, c.width * k, c.height * k);
    return o;
  },

  faceCrop(c, f, n = 420) { return this.crop(c, f.x, f.y + f.s * .02, f.s * 1.08, n); },

  /* A 5:4 crop for a picture block, kept around the faces when there are any. */
  blockCrop(c) {
    const R = 1.24, fs = this.faces(c).slice(0, 6);
    let w = c.width, h = c.height;
    if (w / h > R) w = h * R; else h = w / R;
    let cx = c.width / 2, cy = c.height * (c.height > c.width ? .42 : .5);
    if (fs.length) { cx = fs.reduce((a, f) => a + f.x, 0) / fs.length; cy = fs.reduce((a, f) => a + f.y, 0) / fs.length + h * .06; }
    const x = clamp(cx - w / 2, 0, c.width - w), y = clamp(cy - h / 2, 0, c.height - h), o = mk(560, 560 / R);
    const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, x, y, w, h, 0, 0, o.width, o.height);
    return o;
  }
};

/* ---------- the paint style ----------
   Brush strokes (a smoothed Kuwahara filter), a few soft tone steps, warm
   colour, and drawn lines where the photo has fine dark detail. */
function brush(ch, w, h, r) {
  const W = w + 1, sat = [], sq = new Float64Array(W * (h + 1));
  for (const a of ch) {
    const s = new Float64Array(W * (h + 1));
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += a[y * w + x]; s[(y + 1) * W + x + 1] = s[y * W + x + 1] + row; } }
    sat.push(s);
  }
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { const i = y * w + x, l = .3 * ch[0][i] + .59 * ch[1][i] + .11 * ch[2][i]; row += l * l; sq[(y + 1) * W + x + 1] = sq[y * W + x + 1] + row; } }
  const m = r >> 1, win = [[-r, 0, -r, 0], [0, r, -r, 0], [-r, 0, 0, r], [0, r, 0, r], [-m, m, -r, 0], [-m, m, 0, r], [-r, 0, -m, m], [0, r, -m, m]];
  const out = ch.map(() => new Float32Array(w * h));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let R = 0, G = 0, B = 0, T = 0;
    for (const q of win) {
      const x0 = Math.max(0, x + q[0]), x1 = Math.min(w, x + q[1] + 1), y0 = Math.max(0, y + q[2]), y1 = Math.min(h, y + q[3] + 1);
      const a = y0 * W + x0, b = y0 * W + x1, c = y1 * W + x0, d = y1 * W + x1, n = 1 / ((x1 - x0) * (y1 - y0));
      const mr = (sat[0][d] - sat[0][b] - sat[0][c] + sat[0][a]) * n, mg = (sat[1][d] - sat[1][b] - sat[1][c] + sat[1][a]) * n, mb = (sat[2][d] - sat[2][b] - sat[2][c] + sat[2][a]) * n;
      const l = .3 * mr + .59 * mg + .11 * mb, v = Math.max(0, (sq[d] - sq[b] - sq[c] + sq[a]) * n - l * l);
      let k = 1 / (6 + v); k = k * k * k; R += mr * k; G += mg * k; B += mb * k; T += k;
    }
    const i = y * w + x; out[0][i] = R / T; out[1][i] = G / T; out[2][i] = B / T;
  }
  return out;
}
function gauss(a, w, h, s) {
  const r = Math.ceil(s * 2.4), k = []; let t = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * s * s)); k.push(v); t += v; }
  const b = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -r; i <= r; i++) v += a[y * w + clamp(x + i, 0, w - 1)] * k[i + r]; b[y * w + x] = v / t; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -r; i <= r; i++) v += b[clamp(y + i, 0, h - 1) * w + x] * k[i + r]; o[y * w + x] = v / t; }
  return o;
}
function paint(src, face) {
  const w = src.width, h = src.height, N = w * h, o = mk(w, h), g = o.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, 0, 0);
  const im = g.getImageData(0, 0, w, h), d = im.data;
  let ch = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
  /* even out exposure, judged on the middle of the picture */
  const hist = new Uint32Array(256); let n = 0;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (!face || Math.hypot(x / w - .5, y / h - .5) < .36) { const i = (y * w + x) * 4; hist[(.3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]) | 0]++; n++; }
  const pct = p => { let s = 0; for (let i = 0; i < 256; i++) { s += hist[i]; if (s >= n * p) return i; } return 255; };
  let lo = pct(.015), hi = pct(.985); if (hi - lo < 60) { const m = (hi + lo) / 2; lo = m - 30; hi = m + 30; }
  lo *= .8; hi = Math.min(255, hi + (255 - hi) * .35);
  const mid = clamp((pct(.5) - lo) / (hi - lo), .05, .95), gam = Math.pow(clamp(Math.log(face ? .7 : .58) / Math.log(mid), .5, 1.4), .75), lut = new Float32Array(256);
  for (let i = 0; i < 256; i++) lut[i] = 18 + 232 * Math.pow(clamp((i - lo) / (hi - lo), 0, 1), gam);
  for (let i = 0; i < N; i++) { ch[0][i] = lut[d[i * 4]]; ch[1][i] = lut[d[i * 4 + 1]]; ch[2][i] = lut[d[i * 4 + 2]]; }
  const L0 = new Float32Array(N); for (let i = 0; i < N; i++) L0[i] = .3 * ch[0][i] + .59 * ch[1][i] + .11 * ch[2][i];
  const u = Math.max(w, h) / 420, fine = gauss(L0, w, h, (face ? 1.9 : 1.3) * u), wide = gauss(L0, w, h, (face ? 6 : 4) * u);
  for (const r of face ? [7, 7, 5] : [7, 5]) ch = brush(ch, w, h, Math.round(r * u));
  const step = face ? 40 : 34, sat = face ? 1.3 : 1.5;
  for (let i = 0; i < N; i++) {
    let r = ch[0][i], gg = ch[1][i], b = ch[2][i];
    const l = .3 * r + .59 * gg + .11 * b, q = Math.round(l / step) * step, l2 = lerp(l, q + step * .5 * Math.tanh((l - q) * .14), .8);
    /* shadows lean plum, lights lean cream: the game's own palette */
    const t = clamp(l2 / 255, 0, 1), sh = (1 - t) * (1 - t) * .42, hl = t * t * (face ? .2 : .13);
    r = l2 + (r - l) * sat; gg = l2 + (gg - l) * sat; b = l2 + (b - l) * sat;
    r = lerp(lerp(r, 104, sh), 255, hl); gg = lerp(lerp(gg, 58, sh), 240, hl); b = lerp(lerp(b, 92, sh), 214, hl);
    let e = clamp((wide[i] - fine[i] - 6) / 17, 0, 1); e = e * e * (3 - 2 * e) * (face ? .86 : .66);
    d[i * 4] = lerp(r, 74, e); d[i * 4 + 1] = lerp(gg, 40, e); d[i * 4 + 2] = lerp(b, 62, e); d[i * 4 + 3] = 255;
  }
  if (face) { /* doll cheeks, only where the paint is close to this person's own skin colour */
    const m = [0, 0, 0]; let c = 0;
    for (let y = h * .5 | 0; y < h * .68; y += 3) for (let x = w * .36 | 0; x < w * .64; x += 3) { const i = (y * w + x) * 4; m[0] += d[i]; m[1] += d[i + 1]; m[2] += d[i + 2]; c++; }
    for (const cx of [.21, .79]) for (let y = h * .48 | 0; y < h * .8; y++) for (let x = Math.max(0, (cx - .16) * w | 0); x < Math.min(w, (cx + .16) * w); x++) {
      const r = Math.hypot(x / w - cx, y / h - .64) / .155; if (r >= 1) continue; const i = (y * w + x) * 4, q = Math.hypot(d[i] - m[0] / c, d[i + 1] - m[1] / c, d[i + 2] - m[2] / c), a = .52 * (1 - r) * (1 - r) * (1 + 2 * r) * Math.exp(-q * q / 5200);
      d[i] = lerp(d[i], 255, a); d[i + 1] = lerp(d[i + 1], 96, a); d[i + 2] = lerp(d[i + 2], 98, a);
    }
  }
  g.putImageData(im, 0, 0); return o;
}

/* Soft shadow the hood casts around a face. */
function hoodShade(c) {
  const S = 400, o = mk(S, S), g = o.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, S, S);
  let gr = g.createRadialGradient(S / 2, S * .53, S * .37, S / 2, S * .5, S * .505);
  gr.addColorStop(0, 'rgba(92,34,62,0)'); gr.addColorStop(.6, 'rgba(92,34,62,.09)'); gr.addColorStop(1, 'rgba(82,28,58,.55)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return o;
}

/* ---------- pictures for the plain toy blocks ---------- */
const BLOCK_ART = {
  apple(g) { g.fillStyle = '#ff6f5e'; g.beginPath(); g.moveTo(0, -.12); g.bezierCurveTo(-.16, -.27, -.36, -.16, -.33, .07); g.bezierCurveTo(-.31, .28, -.13, .38, 0, .31); g.bezierCurveTo(.13, .38, .31, .28, .33, .07); g.bezierCurveTo(.36, -.16, .16, -.27, 0, -.12); g.fill(); g.strokeStyle = '#7b4a35'; g.lineWidth = .045; g.beginPath(); g.moveTo(0, -.12); g.quadraticCurveTo(.01, -.25, .06, -.33); g.stroke(); g.fillStyle = '#7cc261'; g.beginPath(); g.ellipse(.16, -.29, .11, .055, -.4, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-.19, -.02, .045, .085, .4, 0, TAU); g.fill(); },
  car(g) { g.fillStyle = '#4fb0e6'; g.beginPath(); g.roundRect(-.4, -.03, .8, .24, .09); g.fill(); g.beginPath(); g.moveTo(-.25, 0); g.bezierCurveTo(-.2, -.24, -.12, -.25, 0, -.25); g.bezierCurveTo(.15, -.25, .2, -.2, .27, 0); g.fill(); g.fillStyle = '#eafaff'; g.beginPath(); g.moveTo(-.17, -.01); g.quadraticCurveTo(-.13, -.18, -.025, -.18); g.lineTo(-.025, -.01); g.fill(); g.beginPath(); g.moveTo(.025, -.01); g.lineTo(.025, -.18); g.quadraticCurveTo(.14, -.18, .18, -.01); g.fill(); for (const x of [-.22, .22]) { g.fillStyle = '#4b2d4d'; g.beginPath(); g.arc(x, .22, .105, 0, TAU); g.fill(); g.fillStyle = '#ffd45c'; g.beginPath(); g.arc(x, .22, .048, 0, TAU); g.fill(); } },
  star(g) { g.fillStyle = '#ffc93c'; g.strokeStyle = '#ffc93c'; g.lineWidth = .1; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? .17 : .33; g.lineTo(Math.cos(a) * r, .02 + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); g.fillStyle = INK; for (const x of [-.085, .085]) { g.beginPath(); g.ellipse(x, .01, .026, .036, 0, 0, TAU); g.fill(); } g.strokeStyle = '#c2543e'; g.lineWidth = .026; g.lineCap = 'round'; g.beginPath(); g.arc(0, .055, .055, .35, Math.PI - .35); g.stroke(); },
  fish(g) { g.fillStyle = '#ff9a4d'; g.beginPath(); g.moveTo(.17, 0); g.lineTo(.42, -.2); g.quadraticCurveTo(.36, 0, .42, .2); g.fill(); g.beginPath(); g.ellipse(-.07, 0, .31, .22, 0, 0, TAU); g.fill(); g.save(); g.clip(); g.fillStyle = '#fff3dc'; g.fillRect(-.12, -.3, .07, .6); g.fillRect(.06, -.3, .07, .6); g.restore(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-.23, -.045, .062, 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(-.24, -.042, .034, 0, TAU); g.fill(); },
  flower(g) { for (let i = 0; i < 6; i++) { const a = i * TAU / 6; g.fillStyle = i % 2 ? '#f48bb2' : '#f7a3c3'; g.beginPath(); g.ellipse(Math.cos(a) * .19, Math.sin(a) * .19, .16, .125, a, 0, TAU); g.fill(); } g.fillStyle = '#ffd45c'; g.beginPath(); g.arc(0, 0, .13, 0, TAU); g.fill(); },
  boat(g) { g.fillStyle = '#ee6c5e'; g.beginPath(); g.moveTo(-.36, .1); g.lineTo(.36, .1); g.quadraticCurveTo(.3, .3, .14, .3); g.lineTo(-.14, .3); g.quadraticCurveTo(-.3, .3, -.36, .1); g.fill(); g.fillStyle = '#8a5a44'; g.fillRect(-.02, -.34, .035, .44); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(.04, -.32); g.quadraticCurveTo(.3, -.14, .31, .05); g.lineTo(.04, .05); g.fill(); g.fillStyle = '#ffd45c'; g.beginPath(); g.moveTo(-.045, -.24); g.quadraticCurveTo(-.23, -.1, -.25, .05); g.lineTo(-.045, .05); g.fill(); },
  house(g) { g.fillStyle = '#fff1d8'; g.fillRect(-.25, -.05, .5, .36); g.fillStyle = '#ff7b66'; g.strokeStyle = '#ff7b66'; g.lineWidth = .06; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-.33, -.04); g.lineTo(0, -.31); g.lineTo(.33, -.04); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#58b9e6'; g.beginPath(); g.roundRect(-.18, .08, .13, .23, .05); g.fill(); g.fillStyle = '#ffd45c'; g.beginPath(); g.roundRect(.04, .05, .14, .13, .03); g.fill(); },
  duck(g) { g.fillStyle = '#ffce45'; g.beginPath(); g.ellipse(.03, .12, .31, .19, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(.24, .06); g.quadraticCurveTo(.42, -.03, .39, -.12); g.quadraticCurveTo(.4, .15, .28, .2); g.fill(); g.beginPath(); g.arc(-.17, -.12, .17, 0, TAU); g.fill(); g.fillStyle = '#ff8b3f'; g.beginPath(); g.ellipse(-.36, -.09, .09, .045, -.1, 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(-.21, -.16, .028, 0, TAU); g.fill(); g.fillStyle = '#f2b52d'; g.beginPath(); g.ellipse(.07, .1, .15, .09, .2, 0, TAU); g.fill(); }
};
const BLOCK_BG = { apple: '#fff3cf', car: '#ffe2cf', star: '#cfeaf8', fish: '#c9eef0', flower: '#e2f4cd', boat: '#cdeafc', house: '#d9f0c9', duck: '#d8ecff' };

/* Front of a block: a painted picture (photo or drawing) inside a white border. */
function blockFace(img, art) {
  const W = 560, H = 452, c = mk(W, H), g = c.getContext('2d'), b = 26, r = 40;
  g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(0, 0, W, H, r + 14); g.fill();
  g.save(); g.beginPath(); g.roundRect(b, b, W - b * 2, H - b * 2, r - 6); g.clip();
  if (img) { const k = Math.max((W - b * 2) / img.width, (H - b * 2) / img.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, W / 2 - img.width * k / 2, H / 2 - img.height * k / 2, img.width * k, img.height * k); }
  else { g.fillStyle = BLOCK_BG[art]; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(W / 2, H * .86, W * .5, H * .2, 0, 0, TAU); g.fill(); g.translate(W / 2, H / 2); g.scale(H * .92, H * .92); BLOCK_ART[art](g); }
  g.restore();
  g.save(); g.beginPath(); g.roundRect(b, b, W - b * 2, H - b * 2, r - 6); g.lineWidth = 7; g.strokeStyle = 'rgba(90,40,60,.2)'; g.stroke(); g.restore();
  return c;
}
