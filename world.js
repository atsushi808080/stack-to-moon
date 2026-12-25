'use strict';
/* The place: one tall world whose bottom is a morning garden and whose top
   is the night sky with the moon. Colour and light depend on height. */

const SKY = [[0, '#fff0c8'], [.08, '#dcf3ea'], [.24, '#86d4f2'], [.42, '#8db8f4'], [.545, '#f4abc4'], [.655, '#c683cd'], [.785, '#6150b2'], [.91, '#2f2d78'], [1.1, '#1c1e54']];
const LIGHT = [
  { a: 0, sun: '#ffe7bf', i: .8, top: '#dff1ff', low: '#dfd79c', h: .62, rim: '#fff2d2', r: .34 },
  { a: .3, sun: '#fff4de', i: .78, top: '#def1ff', low: '#efdcc6', h: .64, rim: '#ffffff', r: .34 },
  { a: .58, sun: '#ffd2b6', i: .84, top: '#ffe2ee', low: '#d9a9d2', h: .74, rim: '#ffcdbb', r: .55 },
  { a: .9, sun: '#e2e2ff', i: .74, top: '#cfd0ff', low: '#a08fd8', h: .8, rim: '#c9d4ff', r: .7 }
];
const groundY = (x, z) => -(x * x + z * z) / 52;

const World = {
  T: 20, things: [], t: 0,

  build(scene) {
    this.scene = scene; const root = this.root = new THREE.Group(); scene.add(root);
    this.skyU = { C: { value: SKY.map(s => { const n = parseInt(s[1].slice(1), 16); return new V3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); }) }, S: { value: SKY.map(s => s[0]) }, uCam: { value: 0 }, uSpan: { value: 9 }, uT: { value: 20 }, uTime: { value: 0 }, uAsp: { value: .5 }, uX: { value: 0 } };
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.skyU, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: `uniform vec3 C[9]; uniform float S[9]; uniform float uCam, uSpan, uT, uTime, uAsp, uX; varying vec2 u;
        float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
        float stars(vec2 w, float k){ vec2 id = floor(w), f = fract(w) - .5; float r = h(id); if (r < k) return 0.; vec2 o = (vec2(h(id + 3.1), h(id + 7.7)) - .5) * .74; float d = length(f - o), s = .035 + .055 * h(id + 1.7); return smoothstep(s, s * .25, d) * (.62 + .38 * sin(uTime * (1. + r * 2.6) + r * 60.)); }
        void main(){
          float y = uCam + (u.y - .5) * uSpan, a = y / uT; vec3 c = C[0];
          for (int i = 1; i < 9; i++) c = mix(c, C[i], smoothstep(S[i-1], S[i], a));
          float n = smoothstep(.64, .98, a); vec2 w = vec2((u.x - .5) * uSpan * uAsp + uX, (u.y - .5) * uSpan);
          if (n > 0.) c += n * (stars((w + vec2(0., uCam * .55)) * 1.05, .52) + .6 * stars((w + vec2(4., uCam * .4)) * 2.1 + 9., .6)) * vec3(1., .96, .86);
          c += (h(gl_FragCoord.xy * .731) - .5) / 170.;
          gl_FragColor = vec4(c, 1.);
        }`
    }));
    sky.frustumCulled = false; sky.renderOrder = -100; scene.add(sky);
    this.hemi = new THREE.HemisphereLight(); scene.add(this.hemi);
    const s = this.sun = new THREE.DirectionalLight(); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -.0006; s.shadow.normalBias = .035; Object.assign(s.shadow.camera, { left: -6, right: 6, top: 8, bottom: -8, near: 1, far: 34 }); scene.add(s, s.target);

    const glowC = mk(128, 128), gg = glowC.getContext('2d'), gr = gg.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.42)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = gr; gg.fillRect(0, 0, 128, 128); this.glowT = new THREE.CanvasTexture(glowC);
    this.garden(); this.sky3d(); this.moonAndSun(); this.bed();
  },
  halo(col, size, op) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowT, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(size, size, 1); return s; },

  garden() {
    const g = this.gard = new THREE.Group(), R = 26; this.root.add(g);
    const noise = (x, z) => Math.sin(x * 1.7 + z * .6) * Math.sin(z * 1.3 - x * .4) * .5 + Math.sin(x * .5 + 1) * .3;
    const A = new THREE.Color('#8fd069'), B = new THREE.Color('#70bb57'), C = new THREE.Color();
    const hill = new Kit().add(new THREE.SphereGeometry(R, 90, 46, 0, TAU, 0, .72), '#fff', { at: [0, -R, 0], shade: 0, paint: p => '#' + C.copy(A).lerp(B, clamp(.45 + noise(p.x, p.z) * .8, 0, 1)).getHexString() });
    g.add(mesh(hill.geo(), MAT.far, false, true));
    const far = new Kit(); for (const [x, y, z, r, c] of [[-13, -11.5, -19, 13.6, '#a4dc8b'], [12, -13, -22, 15.6, '#b3e29a'], [-1, -17, -32, 20, '#c6ebb4'], [24, -14, -30, 18, '#c9edba'], [-27, -14, -30, 18, '#cdeec0']]) far.add(SPH, c, { at: [x, y, z], s: r, shade: .12 });
    const tree = (k, x, y, z, s, c, fruit) => { k.add(CYL, '#a9714d', { at: [x, y + .55 * s, z], s: [.13 * s, 1.1 * s, .13 * s] }); for (const [dx, dy, dz, r] of [[0, 1.55, 0, .74], [-.42, 1.3, .12, .52], [.44, 1.34, .08, .54], [.05, 2.08, -.02, .52]]) k.add(SPL, c, { at: [x + dx * s, y + dy * s, z + dz * s], s: r * s, shade: .34 }); if (fruit) for (const [dx, dy] of [[-.32, 1.5], [.28, 1.72], [.06, 1.25], [.5, 1.3], [-.1, 2.1]]) k.add(SPT, fruit, { at: [x + dx * s, y + dy * s, z + .66 * s], s: .092 * s, shade: .1 }); };
    for (const [x, z, s] of [[-7, -14, 1.2], [-9.5, -15.5, 1.5], [7.5, -14, 1.3], [10, -16, 1.6], [4.6, -15, 1], [-3.6, -15, 1], [14, -17, 1.5], [-14, -17, 1.6]]) tree(far, x, -1.9 - Math.abs(x) * .05, z, s, pick(['#8ccf78', '#9bd886', '#80c670']));
    g.add(mesh(far.geo(), MAT.far, false, false));
    const near = new Kit();
    tree(near, 2.5, groundY(2.5, -3.7), -3.7, 1.32, '#5fb45a', '#ff6f5e'); tree(near, -6, groundY(-6, -4.4), -4.4, 1.5, '#6abf60'); tree(near, 6.4, groundY(6.4, -3.4), -3.4, 1.25, '#74c566', '#ffc93c'); tree(near, 9.6, groundY(9.6, -5), -5, 1.6, '#5fb45a'); tree(near, -9.8, groundY(-9.8, -3.2), -3.2, 1.35, '#74c566', '#ff6f5e');
    /* the family's house */
    const hx = -2.45, hz = -4.5, hy = groundY(hx, hz) - .1;
    near.add(roundBox(2.1, 1.7, 1.7, .16), '#fff2dc', { at: [hx, hy + .85, hz], shade: .16 }).add(new THREE.ConeGeometry(1.78, 1.25, 4, 1), '#ff7b66', { at: [hx, hy + 2.22, hz], r: [0, Math.PI / 4, 0], s: [1, 1, .9], shade: .3 }).add(roundBox(.32, .8, .32, .06, 4), '#f4c9a4', { at: [hx + .62, hy + 2.35, hz - .1] }).add(roundBox(.42, .14, .42, .05, 4), '#e58c74', { at: [hx + .62, hy + 2.75, hz - .1] })
      .add(roundBox(.52, .94, .16, .07, 5), '#58b9e6', { at: [hx - .46, hy + .5, hz + .85] }).add(SPT, '#ffe08a', { at: [hx - .3, hy + .48, hz + .95], s: .045 }).add(roundBox(.74, .72, .12, .06, 5), '#ffffff', { at: [hx + .46, hy + .92, hz + .83] });
    /* fence */
    for (let i = -9; i <= 9; i++) { const x = i * .92 + .3, z = -2.75 - Math.abs(i) * .05; near.add(roundBox(.17, .66, .1, .05, 3), '#fffaf0', { at: [x, groundY(x, z) + .28, z], shade: .16 }); if (i < 9) near.add(CYL, '#fff4e2', { at: [x + .46, groundY(x + .46, z) + .36, z - .04], s: [.035, .92, .035], r: [0, 0, Math.PI / 2 + (x + .46) / 26] }); }
    /* stage the tower stands on */
    near.add(CYL, '#ffcf5a', { at: [0, .01, 0], s: [1.12, .16, 1.0], shade: .3 }).add(CYL, '#fff4dc', { at: [0, .1, 0], s: [1.02, .06, .9], shade: 0 });
    g.add(mesh(near.geo(), MAT.plush, true, true));
    this.winM = new THREE.MeshLambertMaterial({ color: '#8fd3f4', emissive: '#ffd36b', emissiveIntensity: .15 }); const win = mesh(new THREE.PlaneGeometry(.54, .52), this.winM, false, false); win.position.set(hx + .46, hy + .92, hz + .896); g.add(win);
    const bar = new Kit().add(CYL, '#fff', { at: [hx + .46, hy + .92, hz + .9], s: [.022, .54, .022], shade: 0 }).add(CYL, '#fff', { at: [hx + .46, hy + .92, hz + .9], s: [.022, .54, .022], r: [0, 0, Math.PI / 2], shade: 0 }); g.add(mesh(bar.geo(), MAT.far, false, false));
    /* flowers and grass */
    const fl = new Kit(), blossom = (k, x, y, z, s, c) => { k.add(CYL, '#5aa84e', { at: [x, y + .13 * s, z], s: [.022 * s, .28 * s, .022 * s] }); for (let j = 0; j < 5; j++) { const a = j * TAU / 5 + .3; k.add(SPT, c, { at: [x + Math.cos(a) * .1 * s, y + .32 * s + Math.sin(a) * .1 * s, z + .02], s: [.082 * s, .082 * s, .045 * s], shade: .1 }); } k.add(SPT, '#ffd84f', { at: [x, y + .32 * s, z + .055 * s], s: .062 * s, shade: 0 }); };
    const cols = ['#ff8fae', '#ffffff', '#ffb648', '#b99bf2', '#ff7b66'];
    let seed = 7; const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 74; i++) { const x = (rr() - .5) * 19, z = 2.8 - rr() * 5.2; if (Math.hypot(x, z) < 1.5) continue; blossom(fl, x, groundY(x, z), z, .72 + rr() * .5, cols[rr() * 5 | 0]); }
    for (let i = 0; i < 420; i++) { const x = (rr() - .5) * 20, z = 3.2 - rr() * 6; if (Math.hypot(x, z) < 1.2) continue; const s = .1 + rr() * .13; fl.add(CONE, rr() < .5 ? '#7cc85d' : '#62ad4e', { at: [x, groundY(x, z) + s * .45, z], s: [.026, s, .026], r: [(rr() - .5) * .5, 0, (rr() - .5) * .5], shade: .1 }); }
    g.add(mesh(fl.geo(), MAT.far, false, true));
    /* flowers a tap can grow */
    this.grown = []; for (let i = 0; i < 14; i++) { const k = new Kit(); blossom(k, 0, 0, 0, 1.75, cols[i % 5]); const m = mesh(k.geo(), MAT.plush, true, false); m.visible = false; m.userData.s = 0; m.userData.v = 0; g.add(m); this.grown.push(m); } this.gi = 0;
    /* butterflies */
    this.flies = ['#ff9db8', '#ffc24a', '#a892f0'].map((c, i) => { const f = new THREE.Group(), w = [-1, 1].map(s => { const k = new Kit().add(SPL, c, { at: [s * .13, .05, 0], s: [.13, .12, .015] }).add(SPL, c, { at: [s * .1, -.09, 0], s: [.09, .085, .015] }), m = mesh(k.geo(), MAT.plush, false, false); f.add(m); return m; }); f.add(mesh(new Kit().add(SPT, '#5a3a52', { s: [.022, .11, .022] }).geo(), MAT.far, false, false)); g.add(f); return { f, w, i }; });
  },
  grow(x, z) { const m = this.grown[this.gi++ % this.grown.length]; x = clamp(x, -7, 7); z = clamp(z, -2, 2.6); if (Math.hypot(x, z) < 1.35) { const k = 1.35 / Math.max(.2, Math.hypot(x, z)); x *= k; z = Math.abs(z * k) + .3; } m.position.set(x, groundY(x, z), z); m.visible = true; m.userData.s = 0; m.userData.v = 9; },

  thing(g, a, x, z, o = {}) { this.root.add(g); const t = Object.assign({ g, a, x, z }, o); this.things.push(t); return t; },
  sky3d() {
    const cm = this.cloudM = rimmed(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: .1 }), .8);
    const cloud = (seed, w) => { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, k = new Kit(), n = 6 + (seed % 3); for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, h = (1 - u * u) * .5 + .34; k.add(SPL, '#ffffff', { at: [u * w, h * .42 + r() * .08, (r() - .5) * .5], s: [h * (.92 + r() * .3), h * .82, h * .8], shade: .22 }); } k.add(SPL, '#ffffff', { at: [0, .02, 0], s: [w * 1.12, .3, .52], shade: .26 }); return fluff(k.geo(), w, .1, .7); };
    const cg = [cloud(11, 1.25), cloud(29, 1.65), cloud(53, .95), cloud(77, 1.45)];
    const C = [[.2, -3.6, -5, 1], [.27, 3.5, -4.4, 1.15], [.31, -2.5, 1.5, .62], [.36, 4.6, -7, 1.5], [.4, -4.7, -5.6, 1.4], [.44, 2.55, 1.7, .66], [.5, -2.9, -3.4, .95], [.53, 5.6, -6, 1.5], [.59, 3.1, -4, 1], [.63, -2.65, 1.6, .6], [.68, -5, -6, 1.4], [.74, 2.75, -3.6, .85], [.23, 9, -6, 1.5], [.34, -9, -6, 1.6], [.48, 9.5, -5, 1.4], [.56, -9, -5, 1.5], [.7, 8.5, -6, 1.4]];
    C.forEach(([a, x, z, s], i) => { const m = mesh(cg[i % 4], cm, false, false); m.scale.setScalar(s); this.thing(m, a, x, z, { cloud: 1, dr: .12 + (i % 3) * .05, ph: i * 1.7 }); });
    /* birds */
    for (let i = 0; i < 4; i++) { const c = ['#ff7b66', '#58b9e6', '#ffc93c', '#f07ba6'][i], b = new THREE.Group(), k = new Kit().add(SPL, c, { s: [.26, .2, .19] }).add(SPL, c, { at: [.24, .13, 0], s: .145 }).add(SPT, '#fff8ea', { at: [.06, -.05, .06], s: [.2, .14, .16] }).add(CONE, '#ff9a3d', { at: [.43, .12, 0], s: [.05, .13, .05], dir: [1, 0, 0] }).add(SPT, '#3a2436', { at: [.3, .18, .115], s: .028, shade: 0 }).add(SPL, c, { at: [-.3, .05, 0], s: [.16, .05, .09], r: [0, 0, -.3] }); b.add(mesh(k.geo(), MAT.plush, false, false)); const w = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(0, .08, s * .13); p.add(mesh(new Kit().add(SPL, c, { at: [-.03, 0, s * .2], s: [.13, .035, .24] }).geo(), MAT.plush, false, false)); b.add(p); return p; }); this.thing(b, .17 + i * .055, 0, -2.4 - (i % 2) * 1.2, { bird: i, w, sp: .8 + i * .16, ph: i * 5.3 }); }
    /* hot-air balloon */
    { const pts = []; for (let i = 0; i <= 22; i++) { const a = i / 22 * Math.PI, y = -Math.cos(a), r = Math.sin(a) * (y < 0 ? 1 + y * .34 : 1); pts.push(new THREE.Vector2(Math.max(.001, r * 1.1), y * 1.24)); } const cs = ['#ff7b66', '#fff3da', '#ffc93c', '#fff3da']; const k = new Kit().add(new THREE.LatheGeometry(pts, 48), '#fff', { shade: .24, paint: p => cs[((Math.atan2(p.z, p.x) / TAU + 1.0001) * 12 | 0) % 4] }).add(roundBox(.52, .4, .46, .08, 4), '#b87a4b', { at: [0, -1.86, 0] }).add(roundBox(.6, .1, .54, .05, 4), '#8d5a3a', { at: [0, -1.66, 0] }); for (const [x, z] of [[-.22, -.2], [.22, -.2], [-.22, .2], [.22, .2]]) k.add(CYL, '#8d5a3a', { at: [x * 1.15, -1.36, z], s: [.016, .62, .016], r: [0, 0, -x * .5] }); const b = new THREE.Group(); b.add(mesh(k.geo(), MAT.plush, false, false)); this.thing(b, .47, 3, -6.5, { bob: 1, ph: 0 }); }
    /* rainbow */
    { const k = new Kit(); ['#ff7f77', '#ffb35c', '#ffe07a', '#9fdc85', '#86c9f2', '#b7a0f0'].forEach((c, i) => k.add(new THREE.TorusGeometry(4.5 - i * .27, .15, 8, 60, Math.PI), c, { shade: 0 })); const m = new THREE.Mesh(k.geo(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .72 })); this.thing(m, .3, 0, -9.5, { rainbow: 1 }); }
    /* ringed planet, only met by grown-ups who climb past the moon */
    { const k = new Kit().add(SPH, '#ffb36b', { shade: .35, paint: p => Math.sin(p.y * 9) > .3 ? '#ffc98a' : '#f79a62' }), r = new Kit().add(new THREE.TorusGeometry(1.62, .16, 6, 60), '#ffe2b8', { s: [1, 1, .12], shade: 0 }), b = new THREE.Group(); b.add(mesh(k.geo(), MAT.plush, false, false)); const q = mesh(r.geo(), MAT.far, false, false); q.rotation.set(1.25, .28, 0); b.add(q); b.scale.setScalar(.95); this.thing(b, 1.34, -2.3, -5, { bob: 1, ph: 2, high: 1 }); const c = b.clone(); c.scale.setScalar(.6); this.thing(c, 1.75, 2.2, -6, { bob: 1, ph: 4, high: 1 }); }
  },

  moonAndSun() {
    const mf = (sleep) => { const S = 512, c = mk(S, S), g = c.getContext('2d'); g.lineCap = 'round'; for (const x of [150, 362]) { const gr = g.createRadialGradient(x, 318, 0, x, 318, 62); gr.addColorStop(0, 'rgba(255,140,110,.6)'); gr.addColorStop(1, 'rgba(255,150,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S); } g.strokeStyle = g.fillStyle = '#7a4d5c'; g.lineWidth = 13; for (const x of [178, 334]) { if (sleep) { g.beginPath(); g.arc(x, 236, 30, .2, Math.PI - .2); g.stroke(); } else { g.beginPath(); g.ellipse(x, 246, 19, 25, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 6, 236, 7, 0, TAU); g.fill(); g.fillStyle = '#7a4d5c'; } } g.lineWidth = 11; g.beginPath(); g.arc(256, 292, 32, .3, Math.PI - .3); g.stroke(); return c; };
    const m = this.moon = new THREE.Group(), k = new Kit().add(new THREE.SphereGeometry(1, 72, 48), '#ffe9a8', { shade: .18 }); for (const [lo, la, r] of [[-.75, .62, .2], [.7, .82, .15], [.95, -.35, .17], [-1.05, -.42, .13], [.1, 1.15, .12], [-.35, -.95, .16]]) k.add(patch(r, r, 0, 1, 1, 1, 1.004, 3, 20), '#f3d183', { r: [-la, lo, 0], shade: .05 });
    this.moonM = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffdf8a', emissiveIntensity: .42 }); m.add(mesh(k.geo(), this.moonM, false, false));
    this.moonF = [mf(false), mf(true)].map(c => new THREE.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false })); this.moonFace = new THREE.Mesh(patch(.72, .72, 0, 1, 1, 1, 1.01), this.moonF[0]); m.add(this.moonFace);
    this.moonH = this.halo('#ffe2a0', 5.6, .55); this.moonH.position.z = -.4; m.add(this.moonH); this.root.add(m); this.moonS = 0; this.moonV = 0;
    const s = this.sunny = new THREE.Group(), sk = new Kit().add(SPH, '#ffcf4a', { shade: .12 }); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; sk.add(CONE, '#ffb93a', { at: [Math.cos(a) * 1.3, Math.sin(a) * 1.3, -.1], s: [.2, .38, .1], dir: [Math.cos(a), Math.sin(a), 0], shade: 0 }); }
    const sm = mesh(sk.geo(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffb648', emissiveIntensity: .35 }), false, false); s.add(sm); const sf = new THREE.Mesh(patch(.74, .74, 0, 1, 1, 1, 1.012), new THREE.MeshBasicMaterial({ map: texture(mf(false)), transparent: true, depthWrite: false })); s.add(sf); s.add(this.halo('#ffe6a0', 6, .5)); s.scale.setScalar(.82); this.sunT = this.thing(s, .27, 2.35, -7.4, { sun: 1 });
  },

  /* where everyone falls asleep */
  bed() {
    const b = this.bedG = new THREE.Group(); b.visible = false; this.root.add(b);
    const k = new Kit(), puff = (x, y, z, r, q = .8) => k.add(SPH, '#ffffff', { at: [x, y, z], s: [r, r * q, r * .85], shade: .24 });
    for (let i = -5; i <= 5; i++) { puff(i * .82, .55 + .28 * Math.cos(i * 1.3) - Math.abs(i) * .06, -2.1, 1.05); puff(i * .92 + .1, -1.5 + .2 * Math.sin(i * 2.3), 1 + .16 * Math.cos(i * 3.1), .74 + .17 * Math.sin(i * 1.7 + 1), .84); puff(i * .98 - .3, -2.05, .8, .9, .8); }
    puff(-3.15, .1, -.2, 1.15); puff(3.15, .1, -.2, 1.15); puff(-3.2, -1, .7, 1); puff(3.2, -1, .7, 1);
    b.add(mesh(k.geo(), this.cloudM, false, true)); this.quilt = null;
  },
  makeQuilt(arts) {
    if (this.quilt) { this.bedG.remove(this.quilt); this.quilt.geometry.dispose(); this.quilt.material.map.dispose(); this.quilt.material.dispose(); }
    const cols = 6, rows = 3, U = 170, c = mk(cols * U, rows * U), g = c.getContext('2d'), base = ['#ff9f8c', '#ffd66b', '#8fd0f2', '#a6dc8e', '#f6a3c0', '#bda9f2', '#fff1d6'], names = Object.keys(BLOCK_ART); let n = 0;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      g.save(); g.beginPath(); g.rect(x * U, y * U, U, U); g.clip(); g.fillStyle = base[(x * 3 + y * 5) % base.length]; g.fillRect(x * U, y * U, U, U);
      if ((x + y) % 2 === 0) { const a = arts.length ? arts[n % arts.length] : null; if (a) { const q = Math.max(U / a.width, U / a.height); g.drawImage(a, x * U + U / 2 - a.width * q / 2, y * U + U / 2 - a.height * q / 2, a.width * q, a.height * q); } else { g.translate(x * U + U / 2, y * U + U / 2); g.scale(U * .86, U * .86); BLOCK_ART[names[n % names.length]](g); } n++; }
      else { g.fillStyle = 'rgba(255,255,255,.42)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(x * U + (i % 3 + .5) * U / 3, y * U + ((i / 3 | 0) + .5) * U / 3, 13, 0, TAU); g.fill(); } }
      g.restore();
    }
    g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 7; g.setLineDash([17, 13]); for (let x = 0; x <= cols; x++) { g.beginPath(); g.moveTo(x * U, 0); g.lineTo(x * U, rows * U); g.stroke(); } for (let y = 1; y <= rows; y++) { g.beginPath(); g.moveTo(0, y * U); g.lineTo(cols * U, y * U); g.stroke(); }
    g.setLineDash([]); g.fillStyle = '#fff8ea'; g.fillRect(0, 0, c.width, 34);
    const nx = 60, ny = 26, W = 5.5, H = 2.25, geo = new THREE.PlaneGeometry(W, H, nx, ny), P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), v = .5 - y / H, u = x / (W / 2); const bump = .3 * Math.pow(Math.cos(x * Math.PI / 1.42), 2) * Math.exp(-Math.pow(u * .98, 8)); P.setXYZ(i, x * (1 - .05 * v), y + .1 * Math.cos(x * TAU / 1.42) * (1 - v) - .1 * u * u, .62 + Math.sin(Math.min(1, v * 1.7) * Math.PI / 2) * .5 + bump * (1 - v * .55) - Math.pow(Math.abs(u), 6) * .7); }
    geo.computeVertexNormals(); const t = texture(c); this.quilt = mesh(geo, new THREE.MeshLambertMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: .12, side: THREE.DoubleSide }), true, true); this.bedG.add(this.quilt);
  },

  place(T, top) {
    this.T = T; this.top = !!top;
    const small = T < 15; let ci = 0; /* a short world gets fewer, smaller clouds */
    for (const t of this.things) { if (t.cloud) { t.off = small && ci++ % 2 === 1; t.s0 = t.s0 || t.g.scale.x; t.g.scale.setScalar(t.s0 * (small ? .74 : 1)); }
      t.g.position.set(t.x, t.a * T, t.z); if (t.rainbow) t.g.position.y = t.a * T - 1.4; t.g.visible = !t.high || this.top; }
    this.moon.visible = true;
  },
  setMoon(x, y, z, r) { this.moon.position.set(x, y, z); this.moonR = r; this.moon.scale.setScalar(r); },
  moonSleep(on) { this.moonFace.material = this.moonF[on ? 1 : 0]; },

  update(dt, t, view) {
    const T = this.T, a = clamp(view.y / T, 0, 1.2);
    this.skyU.uCam.value = view.y; this.skyU.uSpan.value = view.h; this.skyU.uT.value = T; this.skyU.uTime.value = t; this.skyU.uAsp.value = view.asp; this.skyU.uX.value = view.x;
    const la = view.light === undefined ? a : view.light; let i = 0; while (i < LIGHT.length - 2 && la > LIGHT[i + 1].a) i++;
    const p = LIGHT[i], q = LIGHT[i + 1], k = smooth(p.a, q.a, la), c = (o, m, n) => o.set(m).lerp(COL.set(n), k);
    c(this.sun.color, p.sun, q.sun); this.sun.intensity = lerp(p.i, q.i, k); c(this.hemi.color, p.top, q.top); c(this.hemi.groundColor, p.low, q.low); this.hemi.intensity = lerp(p.h, q.h, k); c(RIM.value, p.rim, q.rim); RIM.value.multiplyScalar(lerp(p.r, q.r, k)); AMB.value = .04 + .24 * smooth(.35, .85, la);
    this.sun.target.position.set(view.x, view.y - .6, 0); this.sun.position.set(view.x - 4.2, view.y + 9, 9.5);
    this.winM.emissiveIntensity = .15 + .85 * smooth(.35, .7, la);
    const lo = view.y - view.h * .75 - 2, hi = view.y + view.h * .75 + 2; this.gard.visible = lo < 5;
    for (const o of this.things) {
      const y = o.a * T; if (o.off || o.high && !this.top) { o.g.visible = false; continue; } o.g.visible = o.rainbow ? hi > y - 2 && lo < y + 5 : y > lo - 1 && y < hi + 1; if (!o.g.visible) continue;
      if (o.cloud) { o.g.position.x = o.x * (T < 15 ? 1.12 : 1) + Math.sin(t * o.dr + o.ph) * .55; o.bump = (o.bump || 0) * Math.exp(-dt * 4); o.g.position.y = y + Math.sin(t * .5 + o.ph) * .08 - o.bump * .2; }
      else if (o.bob) { o.g.position.x = o.x + Math.sin(t * .22 + o.ph) * .9; o.g.position.y = y + Math.sin(t * .7 + o.ph) * .22; o.g.rotation.y = t * .16; o.g.rotation.z = Math.sin(t * .6 + o.ph) * .04; }
      else if (o.bird !== undefined) { const L = 17, u = ((t * o.sp + o.ph) % (L * 2)), d = u < L ? 1 : -1; o.g.position.set((u < L ? u : L * 2 - u) - L / 2, y + Math.sin(t * 1.3 + o.ph) * .35, o.z); o.g.scale.x = 1; o.g.rotation.y = d > 0 ? -.35 : Math.PI + .35; const f = Math.sin(t * 13 + o.ph) * .75; o.w[0].rotation.x = f; o.w[1].rotation.x = -f; }
      else if (o.sun) { o.g.children[0].rotation.z = t * .1; o.g.position.y = y + Math.sin(t * .8) * .08; }
    }
    if (this.gard.visible) {
      for (const f of this.flies) { const q = t * .55 + f.i * 2.1; f.f.position.set(Math.sin(q) * (1.9 + f.i * .5) + (f.i - 1) * .5, 1.15 + Math.sin(q * 2.3) * .5 + f.i * .35, 1 + Math.cos(q * 1.4) * .7); f.f.rotation.y = Math.cos(q) * .7; const w = Math.abs(Math.sin(t * 11 + f.i)) * 1.15; f.w[0].rotation.y = w; f.w[1].rotation.y = -w; }
      for (const m of this.grown) if (m.visible) { const d = m.userData; d.v += ((1 - d.s) * 210 - d.v * 13) * dt; d.s += d.v * dt; m.scale.setScalar(Math.max(.01, d.s)); m.rotation.z = Math.sin(t * 2 + m.position.x) * .07; }
    }
    this.moonV += (-this.moonS * 90 - this.moonV * 7) * dt; this.moonS += this.moonV * dt; const r = this.moonR || 1; this.moon.scale.set(r * (1 + this.moonS), r * (1 - this.moonS), r); this.moon.rotation.z = Math.sin(t * .7) * .05; this.moonH.material.opacity = .5 + Math.sin(t * 1.4) * .07;
  }
};
const COL = new THREE.Color();

/* A round curtain that closes and opens between rounds, like an old cartoon. */
const Iris = {
  r: 2, to: 2, build(sc) { this.m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { r: { value: 2 }, asp: { value: .5 }, y: { value: .42 } }, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, -1., 1.); }', fragmentShader: 'uniform float r, asp, y; varying vec2 u; void main(){ vec2 p = u - vec2(.5, y); p.x *= asp; float d = length(p); if (d < r) discard; gl_FragColor = vec4(mix(vec3(1., .79, .24), vec3(1., .96, .88), smoothstep(r + .03, r + .024, d)), 1.); }' })); this.m.frustumCulled = false; this.m.renderOrder = 200; this.m.visible = false; sc.add(this.m); },
  update(dt, asp) { const u = this.m.material.uniforms, big = Math.hypot(asp, 1.2); this.r += (this.to > 0 ? 1 : -1) * dt * big * 1.9; this.r = clamp(this.r, 0, big); u.r.value = this.r; u.asp.value = asp; this.m.visible = this.r < big; return this.r; }
};

/* A shower of balloons to pop. */
const Pops = {
  a: [], build(sc) { for (let i = 0; i < 12; i++) { const m = mesh(balloonGeo(CANDY[i % 6]), MAT.gloss, false, false); m.visible = false; sc.add(m); this.a.push({ m, v: 0, s: 1, seed: i * 1.7 }); } },
  go(n, w, y) { this.a.slice(0, n).forEach((b, i) => { b.m.visible = true; b.s = rnd(1.05, 1.5); b.m.scale.setScalar(b.s); b.x = ((i + .5) / n * 2 - 1) * w * .86 + rnd(-.2, .2); b.m.position.set(b.x, y - 1 - rnd(2.6), 1.3 + (i % 3) * .3); b.v = rnd(1.7, 2.7); }); },
  update(dt, t, top) { for (const b of this.a) if (b.m.visible) { b.m.position.y += b.v * dt; b.m.position.x = b.x + Math.sin(t * 2 + b.seed) * .16; b.m.rotation.z = Math.sin(t * 2 + b.seed) * .12; if (b.m.position.y > top + 1) b.m.visible = false; } },
  off() { for (const b of this.a) b.m.visible = false; }
};
