'use strict';
/* Plays recorded audio only: nothing is synthesised here.
   The songs and sounds were made with ElevenLabs and live in audio/.
   One song at a time: the bright one by day, the lullaby near the moon. */

const FILES = {};
for (const k of 'note land pop boo fall crash cheer giggle giggle2 sneeze kiss yawn miss chick bunny bear elephant sheep frog dino day night'.split(' ')) FILES[k] = 'audio/' + k + '.mp3';
const SONG = { day: 59.52, night: 59.077 };             /* whole bars, so each song comes round on the beat */
const STEPS = [0, 2, 5, 7, 9, 12, 14, 17, 19, 21, 24];  /* landing notes climb from G through C D E G A, the notes both songs are built on */
const pitch = i => Math.pow(2, STEPS[i % STEPS.length] / 12 - 1);
/* iPhone and iPad. After another app, a call or a locked screen, their sound player can stay silent while it says
   "running" (WebKit bugs 263627, 276016, 281566, 291892), and a page cannot tell. So there the player is put away when
   the game is left, and the first touch after coming back gets a new one that carries on with the same song. */
const APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

const Snd = {
  c: null, night: 0, vol: .5, raw: {}, buf: {}, said: {}, now: '', song: null, stale: false, ran: false, born: 0, seen: null, late: [],

  /* fetch quietly once the game is up; decode on the first touch */
  bytes(k) { return this.raw[k] = this.raw[k] || fetch(FILES[k]).then(r => { if (!r.ok) throw new Error(k); return r.arrayBuffer(); }).catch(() => null); },
  async warm() { await Promise.all(Object.keys(FILES).filter(k => !SONG[k]).map(k => this.bytes(k))); await this.bytes('day'); await this.bytes('night'); },
  boot() {
    if (this.c || !this.make()) return;
    try { navigator.audioSession.addEventListener('statechange', () => { if (navigator.audioSession.state === 'interrupted') this.stale = true; }); } catch (e) { /* only on newer iPhones */ }
    for (const k in FILES) if (k !== 'night') this.decode(k);
  },
  make() {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return false;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older browsers */ }
    let c; try { c = new A(); } catch (e) { return false; }
    const lim = c.createDynamicsCompressor(), gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    lim.threshold.value = -14; lim.ratio.value = 8; lim.attack.value = .003; lim.release.value = .2; lim.connect(c.destination);   /* never loud for small ears */
    this.fx = gain(.85, lim); this.dk = gain(1, gain(.7, lim)); this.mus = gain(this.vol, this.dk);
    this.c = c; this.born = performance.now(); this.stale = this.ran = false; this.seen = null;
    c.onstatechange = () => { if (c !== this.c) return; if (c.state === 'running') this.up(); else if (c.state === 'interrupted') this.stale = true; };
    this.go(); return true;
  },
  go() { const c = this.c; c.resume().then(() => { if (c === this.c && c.state === 'running') this.up(); }).catch(() => { }); },
  /* playing again: a sound the finger asked for a moment ago is still welcome */
  up() { this.ran = true; const n = performance.now(); for (const [t, ...a] of this.late.splice(0)) if (n - t < 450) this.play(...a); },
  /* every lifted finger checks that the player is alive: phones only let a real touch start one */
  wake() {
    const c = this.c; if (!c || document.hidden) return;
    const n = performance.now(), t = c.currentTime, [n0, t0] = this.seen = this.seen || [n, t]; let dead = this.ran || n - this.born > 1500;
    if (c.state === 'running') { dead = n - n0 > 600 && (t - t0) * 1000 < (n - n0) * .5; if (n - n0 > 600) this.seen = [n, t]; }   /* its clock should keep up with ours */
    if (this.stale || dead) this.renew(); else if (c.state !== 'running') this.go();
  },
  renew() {
    const c = this.c, o = this.song, k = this.now, at = o ? Math.max(0, c.currentTime - o.t0) % SONG[k] : 0;
    this.stale = true; if (c.state !== 'closed') c.close().catch(() => { });
    if (!this.make()) return;   /* the next touch tries again */
    this.song = null; this.now = ''; if (k && this.buf[k]) this.sing(k, at);
    for (const f in FILES) if (!this.buf[f] && (f !== 'night' || this.asked)) this.decode(f);   /* anything that was cut off half way */
  },
  sleep(off) {
    const c = this.c; if (!c) return; this.seen = null;
    if (!APPLE) (off ? c.suspend() : c.resume()).catch(() => { });
    else if (off && c.state !== 'closed') { this.stale = true; c.close().catch(() => { }); }
  },
  async decode(k) {
    const a = await this.bytes(k); this.raw[k] = null; if (!a || this.buf[k]) return;
    try {
      const b = await new Promise((ok, no) => this.c.decodeAudioData(a, ok, no)), x = b.getChannelData(0); let i = 0; while (i < x.length && Math.abs(x[i]) < .003) i++;
      b.at = Math.max(0, i / b.sampleRate - .002); this.buf[k] = b;   /* skip the silence MP3 adds, so a sound answers the finger at once */
    } catch (e) { /* that sound stays silent */ }
  },

  tick() {
    if (!this.c || this.stale) return; if (this.night > .3 && !this.asked) { this.asked = true; this.decode('night'); }
    const k = this.buf.night && this.night > (this.now === 'night' ? .45 : .6) ? 'night' : 'day'; if (k !== this.now && this.buf[k]) this.sing(k);
  },
  sing(k, from = 0) {
    const c = this.c, t = c.currentTime, b = this.buf[k], old = this.song, s = c.createBufferSource(), g = c.createGain();
    if (old) { old.g.gain.setTargetAtTime(0, t, .5); old.s.stop(t + 3.5); }
    s.buffer = b; s.loop = true; s.loopStart = b.at; s.loopEnd = Math.min(b.duration, b.at + SONG[k]); g.gain.value = 0; g.gain.setTargetAtTime(1, t + (old ? .5 : 0), old ? .5 : .05);
    s.connect(g); g.connect(this.mus); s.start(t + (old ? .5 : 0), b.at + from); this.song = { s, g, t0: t + (old ? .5 : 0) - from }; this.now = k;
  },
  volume(v, s = 1) { this.vol = v; if (this.c) this.mus.gain.setTargetAtTime(v, this.c.currentTime, s / 3); },
  /* the song steps back for a moment so a voice is easy to hear */
  duck(to, hold) { const t = this.c.currentTime, g = this.dk.gain; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .04); g.setTargetAtTime(1, t + hold, .3); },

  /* little hands tap fast: a sound never piles up on itself */
  free(k, gap) { if (!this.c) return false; const t = performance.now() / 1000; if (t - (this.said[k] || -9) < gap) return false; this.said[k] = t; return true; },
  play(k, v = 1, rate = 1, at = 0, skip = 0, cut = 0) {
    const b = this.buf[k], c = this.c; if (!b) return;
    if (this.stale || c.state !== 'running') { this.late.push([performance.now(), k, v, rate, at, skip, cut]); if (this.late.length > 9) this.late.shift(); }
    if (c.state !== 'running') return; const t = c.currentTime + at, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(this.fx); s.start(t, b.at + skip); if (cut) { g.gain.setTargetAtTime(0, t + cut, .2); s.stop(t + cut + 1.2); }
  },
  buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not on this phone */ } },

  voice(suit, k = 1, at = 0) { if (this.free('voice', .16)) { this.play(suit, .8, clamp(.55 + k * .45, .8, 1.25), at); this.duck(.6, .5 + at); } },
  giggle(k = 1, at = 0) { if (this.free('giggle', .3)) { this.play(Math.random() < .6 ? 'giggle' : 'giggle2', .8, clamp(.6 + k * .4, .85, 1.2), at); this.duck(.5, .9 + at); } },
  tap(i) { if (this.free('tap', .05)) this.play('note', .2, pitch(i % 5), 0, 0, .25); },
  pop() { this.buzz(10); if (this.free('pop', .05)) this.play('pop', .7, rnd(.9, 1.2)); },
  boo() { this.buzz(14); if (this.free('boo', .3)) { this.play('boo', .95, rnd(.96, 1.06)); this.duck(.45, .7); } },
  fall() { if (this.free('fall', .3)) this.play('fall', .45); },
  land(level) { this.buzz(18); if (this.free('land', .06)) { this.play('land', .85, rnd(.94, 1.08)); this.play('note', .5, pitch(level), .03, 0, .6); } },
  perfect(n) { for (let i = 0; i < 3; i++) this.play('note', .35, pitch(n + 2 + i * 2), .06 + i * .07, 0, .5); },
  /* the "choo" always meets the picture, 0.62 s in, however high the voice */
  sneeze(k) { if (!this.free('sneeze', .25)) return; const r = clamp(.6 + k * .4, .85, 1.2), d = .62 - .62 / r; this.play('sneeze', .9, r, Math.max(0, d), Math.max(0, -d) * r); this.duck(.45, 1); },
  /* "mmm-mwah": starts with the lips, and the smack meets the hearts 0.4 s in */
  kiss() { if (this.free('kiss', .4)) { this.play('kiss', .9); this.duck(.45, .7); } },
  miss() { this.play('miss', .8); },
  crash() { this.buzz([20, 40, 20, 40, 30]); if (this.free('crash', .4)) { this.play('crash', .95); for (let i = 0; i < 4; i++) this.play('land', .42, rnd(.8, 1.45), .14 + i * .19 + rnd(.07)); this.said.giggle = 0; this.giggle(1, .75); } },
  cheer() { if (this.free('cheer', 1)) { this.play('cheer', .9); this.duck(.4, 1.2); } },
  yawn(k = 1) { if (this.free('yawn', .3)) this.play('yawn', .7, clamp(.6 + k * .4, .85, 1.2)); }
};
for (const n of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, () => Snd.wake(), true);
