// Música generativa y efectos, todo sintetizado: no hay archivos de audio.
const SCALE = [0, 2, 3, 7, 9]; // pentatónica menor con sexta
const CHORDS = [[0, 7, 15], [-4, 3, 12], [-7, 0, 9], [-5, 2, 10]];
const f = n => 146.83 * 2 ** (n / 12);

export class Sound {
  constructor() { this.music = true; this.fx = true; this.last = {}; this.tick = 0; }

  unlock() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = this.ac = new AC();
    this.out = ac.createDynamicsCompressor(); this.out.connect(ac.destination);
    this.mus = ac.createGain(); this.mus.gain.value = this.music ? 0.5 : 0;
    this.sfx = ac.createGain(); this.sfx.gain.value = 0.6;
    const echo = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain();
    echo.delayTime.value = 0.42; fb.gain.value = 0.38; wet.gain.value = 0.35;
    for (const b of [this.mus, this.sfx]) { b.connect(this.out); b.connect(echo); }
    echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(this.out);
    this.at = ac.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 200);
  }
  setMusic(on) { this.music = on; if (this.ac) this.mus.gain.setTargetAtTime(on ? 0.5 : 0, this.ac.currentTime, 0.3); }
  pause(p) { if (this.ac) (p ? this.ac.suspend() : this.ac.resume()).catch(() => {}); }

  tone(n, t, len, vol, type = 'sine', to = this.sfx, slide = 0) {
    const ac = this.ac, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f(n), t);
    if (slide) o.frequency.exponentialRampToValueAtTime(f(n + slide), t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, len / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(to); o.start(t); o.stop(t + len + 0.05);
  }
  pad(n, t, len) {
    const ac = this.ac, o = ac.createOscillator(), l = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = f(n - 12); o.detune.value = Math.random() * 12 - 6; l.type = 'lowpass'; l.frequency.value = 520;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + len * 0.4); g.gain.linearRampToValueAtTime(0, t + len * 1.2);
    o.connect(l); l.connect(g); g.connect(this.mus); o.start(t); o.stop(t + len * 1.25);
  }
  schedule() {
    const ac = this.ac; if (ac.state !== 'running') return;
    if (this.at < ac.currentTime) this.at = ac.currentTime + 0.05;
    while (this.at < ac.currentTime + 0.5) {
      const k = this.tick++, beat = 0.5;
      if (this.music) {
        if (k % 16 === 0) for (const n of CHORDS[(k / 16) % 4]) this.pad(n, this.at, beat * 16);
        if (Math.random() < (k % 4 === 0 ? 0.5 : 0.2)) this.tone(12 + SCALE[Math.random() * 5 | 0] + (Math.random() < 0.3 ? 12 : 0), this.at, 1.6, 0.07, 'sine', this.mus);
      }
      this.at += beat;
    }
  }

  play(name, k = 0) {
    if (!this.ac || !this.fx || this.ac.state !== 'running') return;
    const t = this.ac.currentTime, gap = { pop: 0.07, feed: 0.06, zap: 0.12, gate: 0.12 }[name] || 0;
    if (t - (this.last[name] || 0) < gap) return; this.last[name] = t;
    const s = SCALE[Math.random() * 5 | 0];
    if (name === 'pop') this.tone(24 + s, t, 0.09, 0.05, 'sine', this.sfx, 9);
    if (name === 'feed') { const i = Math.floor(k * 9); this.tone(12 + SCALE[i % 5] + 12 * (i / 5 | 0), t, 0.18, 0.07, 'triangle'); }
    if (name === 'zap') this.tone(36 + s, t, 0.1, 0.04, 'sawtooth', this.sfx, -20);
    if (name === 'gate') this.tone(12 + s, t, 0.25, 0.05, 'sine', this.sfx, 12);
    if (name === 'select') this.tone(19, t, 0.1, 0.09, 'triangle');
    if (name === 'send') this.tone(12, t, 0.18, 0.1, 'triangle', this.sfx, 7);
    if (name === 'capture') [12, 15, 19, 24].forEach((n, i) => this.tone(n, t + i * 0.07, 0.6, 0.12, 'triangle'));
    if (name === 'level') [12, 19, 27].forEach((n, i) => this.tone(n, t + i * 0.05, 0.7, 0.12));
    if (name === 'fall') this.tone(7, t, 0.7, 0.16, 'triangle', this.sfx, -14);
    if (name === 'pearl') [24, 31, 36].forEach((n, i) => this.tone(n, t + i * 0.06, 0.5, 0.09));
    if (name === 'cast') { this.tone(0, t, 0.8, 0.16, 'triangle', this.sfx, 19); this.tone(24, t + 0.1, 0.6, 0.07); }
    if (name === 'win') [12, 15, 19, 24, 27, 31].forEach((n, i) => this.tone(n, t + i * 0.13, 1.3, 0.13, 'triangle'));
    if (name === 'lose') [15, 12, 7, 3].forEach((n, i) => this.tone(n, t + i * 0.24, 1.2, 0.13, 'triangle'));
  }
}
