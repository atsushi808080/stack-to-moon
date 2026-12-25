'use strict';
/* Plays recorded audio only: nothing is synthesised here.
   The songs and sounds were made with ElevenLabs and live in audio/.
   One song at a time: the bright one by day, the lullaby near the moon. */

const FILES = {};
for (const k of 'note land pop boo fall crash cheer giggle giggle2 sneeze kiss yawn miss chick bunny bear elephant sheep frog dino day night'.split(' ')) FILES[k] = 'audio/' + k + '.mp3';
const SONG = { day: 59.52, night: 59.077 };             /* whole bars, so each song comes round on the beat */
const STEPS = [0, 2, 5, 7, 9, 12, 14, 17, 19, 21, 24];  /* landing notes climb from G through C D E G A, the notes both songs are built on */
const pitch = i => Math.pow(2, STEPS[i % STEPS.length] / 12 - 1);

const Snd = {
  c: null, night: 0, raw: {}, buf: {}, said: {}, now: '', song: null,

  /* fetch quietly once the game is up; decode on the first touch */
  bytes(k) { return this.raw[k] = this.raw[k] || fetch(FILES[k]).then(r => { if (!r.ok) throw new Error(k); return r.arrayBuffer(); }).catch(() => null); },
  async warm() { await Promise.all(Object.keys(FILES).filter(k => !SONG[k]).map(k => this.bytes(k))); await this.bytes('day'); await this.bytes('night'); },
  boot() {
    if (this.c) return this.wake();
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older browsers */ }
    const c = this.c = new A(), lim = c.createDynamicsCompressor(), gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    lim.threshold.value = -14; lim.ratio.value = 8; lim.attack.value = .003; lim.release.value = .2; lim.connect(c.destination);   /* never loud for small ears */
    this.fx = gain(.85, lim); this.dk = gain(1, gain(.7, lim)); this.mus = gain(.5, this.dk);
    this.wake(); for (const k in FILES) if (k !== 'night') this.decode(k);
  },
  /* phones pause sound after a call or a locked screen; the next touch brings it back */
  wake() { if (this.c && this.c.state !== 'running' && !document.hidden) this.c.resume().catch(() => { }); },
  sleep(off) { if (this.c) (off ? this.c.suspend() : this.c.resume()).catch(() => { }); },
  async decode(k) {
    const a = await this.bytes(k); this.raw[k] = null; if (!a || this.buf[k]) return;
    try {
      const b = await new Promise((ok, no) => this.c.decodeAudioData(a, ok, no)), x = b.getChannelData(0); let i = 0; while (i < x.length && Math.abs(x[i]) < .003) i++;
      b.at = Math.max(0, i / b.sampleRate - .002); this.buf[k] = b;   /* skip the silence MP3 adds, so a sound answers the finger at once */
    } catch (e) { /* that sound stays silent */ }
  },

  tick() {
    if (!this.c) return; if (this.night > .3 && !this.asked) { this.asked = true; this.decode('night'); }
    const k = this.buf.night && this.night > (this.now === 'night' ? .45 : .6) ? 'night' : 'day'; if (k !== this.now && this.buf[k]) this.sing(k);
  },
  sing(k) {
    const c = this.c, t = c.currentTime, b = this.buf[k], old = this.song, s = c.createBufferSource(), g = c.createGain();
    if (old) { old.g.gain.setTargetAtTime(0, t, .5); old.s.stop(t + 3.5); }
    s.buffer = b; s.loop = true; s.loopStart = b.at; s.loopEnd = Math.min(b.duration, b.at + SONG[k]); g.gain.value = 0; g.gain.setTargetAtTime(1, t + (old ? .5 : 0), old ? .5 : .05);
    s.connect(g); g.connect(this.mus); s.start(t + (old ? .5 : 0), b.at); this.song = { s, g }; this.now = k;
  },
  volume(v, s = 1) { if (this.c) this.mus.gain.setTargetAtTime(v, this.c.currentTime, s / 3); },
  /* the song steps back for a moment so a voice is easy to hear */
  duck(to, hold) { const t = this.c.currentTime, g = this.dk.gain; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .04); g.setTargetAtTime(1, t + hold, .3); },

  /* little hands tap fast: a sound never piles up on itself */
  free(k, gap) { if (!this.c || this.c.state !== 'running') return false; const t = this.c.currentTime; if (t - (this.said[k] || -9) < gap) return false; this.said[k] = t; return true; },
  play(k, v = 1, rate = 1, at = 0, skip = 0, cut = 0) {
    const b = this.buf[k], c = this.c; if (!b || c.state !== 'running') return; const t = c.currentTime + at, s = c.createBufferSource(), g = c.createGain();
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
