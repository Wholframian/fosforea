import { NEUTRAL, KINDS, POWERS, SIZES, growCost, maxHp, fortRange, rng } from './sim.js';

const AMBER = { name: 'Ámbar', c: '#ffb648', d: '#8f4212', l: '#fff0c4' }, ROSE = { name: 'Carmín', c: '#ff5c86', d: '#86194a', l: '#ffd3dc' };
const ALGA = { name: 'Alga', c: '#6fe08a', d: '#17664d', l: '#ddffd9' }, LILA = { name: 'Lila', c: '#b79bff', d: '#4a329c', l: '#ece3ff' };
const CORAL = { name: 'Coral', c: '#ff8160', d: '#8a2a1c', l: '#ffdccd' }, HIELO = { name: 'Hielo', c: '#86d8ff', d: '#1d5a8f', l: '#e6f8ff' };
const PALETTES = { free: [AMBER, ROSE, ALGA, LILA], pairs: [AMBER, LILA, HIELO, CORAL] }; // parejas: cálidos contra fríos
const GREY = { name: 'Libre', c: '#7ea3ad', d: '#2e4a57', l: '#d3e4e6' };
export const paletteFor = level => level.teams ? PALETTES.pairs : PALETTES.free;
const TAU = Math.PI * 2, DIRS = 32, SPR = 40, PX = 2;

// ---- Unidades: cada tipo es una criatura distinta, mirando a la derecha
const eye = (g, x, y, r = 1.5) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = '#10222e'; g.beginPath(); g.arc(x + r * 0.3, y, r * 0.55, 0, TAU); g.fill(); };
const CREATURES = [
  (g, t) => { // larva: renacuajo
    g.fillStyle = t.d; g.beginPath(); g.moveTo(0, -2.6); g.quadraticCurveTo(-8, -1, -13, -4.5); g.quadraticCurveTo(-10.5, 0, -13, 4.5); g.quadraticCurveTo(-8, 1, 0, 2.6); g.fill();
    g.fillStyle = t.c; g.beginPath(); g.ellipse(2, 0, 7, 5.2, 0, 0, TAU); g.fill();
    g.fillStyle = t.l; g.beginPath(); g.ellipse(2.5, -2, 4, 1.7, 0, 0, TAU); g.fill(); eye(g, 5.6, 0.6);
  },
  (g, t) => { // dardo: pez afilado
    g.fillStyle = t.d; g.beginPath(); g.moveTo(-7, 0); g.lineTo(-14, -5.5); g.lineTo(-11.5, 0); g.lineTo(-14, 5.5); g.fill(); g.beginPath(); g.moveTo(1, -2); g.lineTo(-6, -7.5); g.lineTo(-4, 0); g.lineTo(-6, 7.5); g.lineTo(1, 2); g.fill();
    g.fillStyle = t.c; g.beginPath(); g.moveTo(14, 0); g.quadraticCurveTo(2, -5.4, -9, 0); g.quadraticCurveTo(2, 5.4, 14, 0); g.fill();
    g.fillStyle = t.l; g.beginPath(); g.moveTo(11, -0.4); g.quadraticCurveTo(2, -3, -6, -0.4); g.fill(); eye(g, 6.4, 0.6, 1.2);
  },
  (g, t) => { // coraza: cangrejo acorazado
    g.strokeStyle = t.d; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); for (const s of [-1, 1]) for (const x of [-5, 0, 5]) { g.moveTo(x, s * 7); g.lineTo(x - 2, s * 13); } g.stroke();
    g.fillStyle = t.c; for (const s of [-1, 1]) { g.beginPath(); g.arc(12, s * 7, 3.8, 0.5 * s, TAU - 1.2); g.lineTo(12, s * 7); g.fill(); }
    g.fillStyle = t.d; g.beginPath(); g.ellipse(0, 0, 11.5, 10, 0, 0, TAU); g.fill();
    g.fillStyle = t.c; g.beginPath(); g.ellipse(-0.5, 0, 9.4, 8, 0, 0, TAU); g.fill();
    g.strokeStyle = t.d; g.lineWidth = 1.5; g.beginPath(); for (const x of [-5, -0.5, 4]) { g.moveTo(x, -7); g.quadraticCurveTo(x + 3, 0, x, 7); } g.stroke();
    g.fillStyle = t.l; g.globalAlpha = 0.7; g.beginPath(); g.ellipse(-1, -4, 5, 1.8, 0, 0, TAU); g.fill(); g.globalAlpha = 1; eye(g, 9.6, -2.6, 1.6); eye(g, 9.6, 2.6, 1.6);
  },
  (g, t) => { // espina: estrella que dispara
    g.fillStyle = t.d; g.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, r = i % 2 ? 5 : 12.5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill();
    g.fillStyle = t.c; g.beginPath(); g.arc(0, 0, 6.2, 0, TAU); g.fill(); g.fillStyle = t.l; g.beginPath(); g.arc(-0.8, -1.8, 2.6, 0, TAU); g.fill(); eye(g, 3, 0.8, 1.7);
  },
];
export function unitIcon(kind, t, size = 34) {
  const c = document.createElement('canvas'); c.width = c.height = size * 2; const g = c.getContext('2d');
  g.translate(size, size); g.scale(size / 17, size / 17); g.rotate(-0.35); CREATURES[kind](g, t); return c.toDataURL();
}
const glowSprite = c => { const v = document.createElement('canvas'); v.width = v.height = 64; const g = v.getContext('2d'), h = g.createRadialGradient(32, 32, 0, 32, 32, 32); h.addColorStop(0, c + 'aa'); h.addColorStop(0.35, c + '44'); h.addColorStop(1, c + '00'); g.fillStyle = h; g.fillRect(0, 0, 64, 64); return v; };
function sheet(kind, t) {
  const cv = document.createElement('canvas'); cv.width = SPR * DIRS * PX; cv.height = SPR * PX;
  const g = cv.getContext('2d'); g.scale(PX, PX);
  for (let k = 0; k < DIRS; k++) { g.save(); g.translate(SPR * (k + 0.5), SPR / 2); g.rotate(k / DIRS * TAU); g.scale(kind === 2 ? 1.1 : 1, kind === 2 ? 1.1 : 1); CREATURES[kind](g, t); g.restore(); }
  return cv;
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas; this.g = canvas.getContext('2d', { alpha: false });
    this.parts = []; this.rings = []; this.zaps = [];
    this.view = { x: 450, y: 700, s: 1, fit: 1 }; this.bodies = new Map(); this.me = 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.bubbles = Array.from({ length: 46 }, () => [Math.random(), Math.random(), 0.5 + Math.random() * 2]);
    this.palette = null; this.setPalette(PALETTES.free); this.caustic = this.makeCaustic(); this.resize();
  }
  team(o) { return o === NEUTRAL ? GREY : this.palette[o]; }
  setPalette(p) {
    if (this.palette === p) return;
    this.palette = p; this.bodies.clear();
    this.sheets = p.map(t => KINDS.map((_, k) => sheet(k, t))); this.glows = p.map(t => glowSprite(t.c)); this.white = glowSprite('#ffffff');
  }
  resize() {
    this.dpr = Math.min(2, devicePixelRatio || 1); this.W = innerWidth; this.H = innerHeight;
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr);
    this.bg = null; if (this.sim) this.fit();
  }
  setSim(sim, me = 0, local = false) {
    this.sim = sim; this.me = me; this.local = local; this.setPalette(paletteFor(sim.level));
    this.parts.length = this.rings.length = this.zaps.length = 0; this.bg = null;
    const home = sim.colonies.find(c => c.owner === me);
    this.far = !!home && me > 0 && home.y < sim.h / 2;
    this.fit();
  }
  fit() {
    const v = this.view; v.rot = this.W > this.H; // en horizontal, el mapa se tumba
    this.flip = v.rot ? !this.far : this.far;     // tu base, siempre a la izquierda (o abajo en vertical)
    const top = v.rot ? 22 : this.local ? 86 : 74, bot = v.rot ? 4 : 92, side = v.rot ? 76 : 0;
    const [w, h] = v.rot ? [this.sim.h, this.sim.w] : [this.sim.w, this.sim.h];
    v.fit = Math.min((this.W - side * 2) / (w - 40), (this.H - top - bot) / (h - (v.rot ? 30 : 60)));
    v.s = v.fit; v.x = this.sim.w / 2; v.y = this.sim.h / 2; v.oy = (top - bot) / 2;
  }
  toWorld(px, py) {
    const v = this.view, f = this.flip ? -1 : 1, a = f * (px - this.W / 2) / v.s, b = f * (py - this.H / 2 - v.oy) / v.s;
    return v.rot ? [v.x - b, v.y + a] : [v.x + a, v.y + b];
  }
  toScreen(x, y) {
    const v = this.view, f = this.flip ? -1 : 1, a = f * (x - v.x) * v.s, b = f * (y - v.y) * v.s;
    return v.rot ? [this.W / 2 + b, this.H / 2 + v.oy - a] : [this.W / 2 + a, this.H / 2 + v.oy + b];
  }
  zoomAt(px, py, k) {
    const v = this.view, [wx, wy] = this.toWorld(px, py);
    v.s = Math.max(v.fit, Math.min(v.fit * 3.2, v.s * k));
    const [nx, ny] = this.toWorld(px, py); v.x += wx - nx; v.y += wy - ny; this.clamp();
  }
  pan(dx, dy) { const v = this.view, [a, b] = this.toWorld(0, 0), [c, d] = this.toWorld(dx, dy); v.x -= c - a; v.y -= d - b; this.clamp(); }
  clamp() {
    const v = this.view, k = 1 - v.fit / v.s, W = this.sim.w / 2, H = this.sim.h / 2;
    v.x = W + Math.max(-W * k, Math.min(W * k, v.x - W)); v.y = H + Math.max(-H * k, Math.min(H * k, v.y - H));
  }

  // ---- Fondo pintado una sola vez
  makeCaustic() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rng(5), P = Array.from({ length: 16 }, () => [r() * 256, r() * 256]);
    const im = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      let a = 1e9, b = 1e9;
      for (const p of P) { let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); if (dx > 128) dx = 256 - dx; if (dy > 128) dy = 256 - dy; const d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      const k = (y * 256 + x) * 4; im.data[k] = 190; im.data[k + 1] = 245; im.data[k + 2] = 240; im.data[k + 3] = Math.max(0, 1 - (b - a) / 11) ** 2 * 150;
    }
    g.putImageData(im, 0, 0); return c;
  }
  background(hue) {
    const c = document.createElement('canvas'), w = c.width = Math.ceil(this.W), h = c.height = Math.ceil(this.H), g = c.getContext('2d'), r = rng(hue * 13 + 3);
    const l = g.createLinearGradient(0, 0, 0, h);
    l.addColorStop(0, `hsl(${hue} 66% 33%)`); l.addColorStop(0.4, `hsl(${hue + 8} 62% 20%)`); l.addColorStop(1, `hsl(${hue + 20} 58% 10%)`);
    g.fillStyle = l; g.fillRect(0, 0, w, h);
    const sun = g.createRadialGradient(w * 0.62, -h * 0.05, 0, w * 0.62, -h * 0.05, h * 0.55);
    sun.addColorStop(0, `hsl(${hue - 14} 80% 72% / .5)`); sun.addColorStop(1, 'transparent'); g.fillStyle = sun; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'screen';
    for (let i = 0; i < 9; i++) {
      const a = (i - 4) * 0.13 + r() * 0.06, x = w * 0.62, wd = 0.02 + r() * 0.035, s = g.createLinearGradient(0, 0, 0, h * 0.8);
      s.addColorStop(0, `hsl(${hue - 10} 70% 62% / .17)`); s.addColorStop(1, 'transparent'); g.fillStyle = s; g.beginPath(); g.moveTo(x, -h * 0.2);
      g.lineTo(x + Math.tan(a - wd) * h, h * 0.8); g.lineTo(x + Math.tan(a + wd) * h, h * 0.8); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    const reef = (depth, light, amp) => { // siluetas de roca a los lados y en el suelo
      g.fillStyle = `hsl(${hue + 12} 50% ${light}%)`;
      for (const s of [0, 1]) { g.beginPath(); g.moveTo(s * w, h); for (let k = 0; k <= 14; k++) { const y = h * (1 - k / 14 * depth), x = w * (amp * (1 - k / 14) + 0.035 * Math.sin(k * 1.9 + s * 3 + depth * 9)); g.lineTo(s ? w - x : x, y); } g.lineTo(s * w, h * (1 - depth)); g.fill(); }
    };
    reef(0.62, 15, 0.16); reef(0.42, 12, 0.24);
    for (let k = 0; k < 3; k++) {
      g.fillStyle = `hsl(${hue + 14} 52% ${12 - k * 2.6}%)`; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, h * (0.9 + k * 0.035) + Math.sin(x / w * (5 + k * 3) + k * 2 + hue) * h * 0.014); g.lineTo(w, h); g.fill();
    }
    g.lineCap = 'round';
    for (let i = 0; i < 16; i++) { // algas y corales
      const side = i % 2, x = side ? w - r() * w * 0.2 : r() * w * 0.2, y = h * (0.93 + r() * 0.07), H = h * (0.08 + r() * 0.15);
      if (i % 4 < 2) { g.strokeStyle = `hsl(${hue - 26} 48% ${15 + r() * 8}%)`; g.lineWidth = 3 + r() * 4; g.beginPath(); g.moveTo(x, y); for (let k = 1; k <= 7; k++) g.lineTo(x + Math.sin(k * 1.1 + i) * 7, y - H * k / 7); g.stroke(); }
      else { g.strokeStyle = `hsl(${hue + 128} 34% ${20 + r() * 7}%)`; const branch = (X, Y, a, L, n) => { g.lineWidth = n * 2.2; const ex = X + Math.cos(a) * L, ey = Y + Math.sin(a) * L; g.beginPath(); g.moveTo(X, Y); g.lineTo(ex, ey); g.stroke(); if (n > 1) { branch(ex, ey, a - 0.5, L * 0.75, n - 1); branch(ex, ey, a + 0.45, L * 0.75, n - 1); } }; branch(x, y, -Math.PI / 2, H * 0.3, 4); }
    }
    const v = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.5, Math.max(w, h) * 0.75); v.addColorStop(0, 'transparent'); v.addColorStop(1, 'rgba(2,10,20,.5)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
    return c;
  }

  event(e) {
    const c = e.o === undefined ? GREY.c : this.team(e.o).c;
    if (e.t === 'pop' && this.parts.length < 280) for (let i = 0; i < (e.k === 2 ? 7 : 3); i++) this.bit(e.x, e.y, c, 50, 0.5);
    if (e.t === 'zap' || e.t === 'spit') { this.zaps.push({ ...e, c, a: 1 }); this.bit(e.tx, e.ty, c, 60, 0.4); }
    if (e.t === 'gate') this.bit(e.x, e.y, c, 50, 0.4);
    if (e.t === 'capture' || e.t === 'level' || e.t === 'fall') { this.rings.push({ x: e.x, y: e.y, c, a: 1, r: 170 }); for (let i = 0; i < 24; i++) this.bit(e.x, e.y, c, 160, 1); }
    if (e.t === 'pearl') { this.rings.push({ x: e.x, y: e.y, c: '#ffffff', a: 1, r: 90 }); for (let i = 0; i < 12; i++) this.bit(e.x, e.y, '#ffffff', 100, 0.8); }
    if (e.t === 'cast' && e.p !== 'oleada') { this.rings.push({ x: e.x, y: e.y, c, a: 1, r: POWERS.estallido.r, fill: e.p === 'estallido' }); for (let i = 0; i < 40; i++) this.bit(e.x, e.y, e.p === 'estallido' ? '#ffffff' : c, 190, 0.8); }
  }
  bit(x, y, c, v, life) { const a = Math.random() * TAU, s = v * (0.3 + Math.random()); this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, c, a: 1, k: 1 / life }); }

  draw(t, dt, alpha, ui = {}) {
    const { g, sim, view: v } = this, hue = sim.level.hue ?? 200;
    if (!this.bg) this.bg = this.background(hue);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(this.bg, 0, 0, this.cv.width, this.cv.height);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (!this.reduced) { // reflejos del agua en movimiento
      g.globalCompositeOperation = 'lighter'; const T = 300;
      for (const [sp, al] of [[7, 0.07], [-5, 0.055]]) { g.globalAlpha = al; const ox = ((t * sp) % T + T) % T, oy = ((t * sp * 0.6) % T + T) % T; for (let y = -T + oy; y < this.H * 0.8; y += T) for (let x = -T + ox; x < this.W; x += T) g.drawImage(this.caustic, x, y, T, T); }
      g.globalCompositeOperation = 'source-over';
    }
    g.strokeStyle = '#d5f6f6'; g.lineWidth = 1;
    for (const p of this.bubbles) { const y = ((p[1] - (this.reduced ? 0 : t * 0.012 * p[2])) % 1 + 1) % 1, x = p[0] + Math.sin(t * 0.5 + p[1] * 20) * 0.01; g.globalAlpha = 0.12 + p[2] * 0.09; g.beginPath(); g.arc(x * this.W, y * this.H, p[2] * 1.3, 0, TAU); g.stroke(); }
    g.globalAlpha = 1;
    const k = v.s * this.dpr * (this.flip ? -1 : 1), cx = this.W / 2 * this.dpr, cy = (this.H / 2 + v.oy) * this.dpr;
    if (v.rot) g.setTransform(0, -k, k, 0, cx - v.y * k, cy + v.x * k); else g.setTransform(k, 0, 0, k, cx - v.x * k, cy - v.y * k);

    this.terrain(t);
    for (const c of sim.colonies) this.colony(c, t);
    for (const p of sim.pearls) this.pearl(p, t);
    this.units(alpha / 30, t);
    for (const u of sim.urchins) this.urchin(u, t);
    for (const z of this.zaps) { g.globalAlpha = z.a; g.strokeStyle = z.c; g.lineWidth = z.t === 'zap' ? 3.5 : 2; g.beginPath(); g.moveTo(z.x, z.y); if (z.t === 'zap') g.quadraticCurveTo((z.x + z.tx) / 2 + 12, (z.y + z.ty) / 2 - 12, z.tx, z.ty); else g.lineTo(z.tx, z.ty); g.stroke(); z.a -= dt * 5; }
    for (const r of this.rings) { g.globalAlpha = r.a * 0.85; g.strokeStyle = r.c; g.lineWidth = 6 * r.a + 1; g.beginPath(); g.arc(r.x, r.y, r.r * (1 - r.a * r.a * 0.8), 0, TAU); g.stroke(); if (r.fill) { g.globalAlpha = r.a * 0.35; g.fillStyle = r.c; g.fill(); } r.a -= dt * 1.4; }
    for (const p of this.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.a -= dt * p.k; if (p.a > 0) { g.globalAlpha = p.a; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, 1 + 3 * p.a, 0, TAU); g.fill(); } }
    this.zaps = this.zaps.filter(z => z.a > 0); this.rings = this.rings.filter(r => r.a > 0); this.parts = this.parts.filter(p => p.a > 0);
    g.globalAlpha = 1; this.overlay(ui, t);
  }

  units(ex, t) {
    const { g, sim } = this, { x, y, vx, vy, own, kind } = sim;
    const mark = i => sim.sel[i]; let any = false;
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < sim.n; i++) if (!sim.dead[i]) { const s = sim.boost[own[i]] > 0 ? 44 : 26; g.drawImage(this.glows[own[i]], x[i] + vx[i] * ex - s / 2, y[i] + vy[i] * ex - s / 2, s, s); any ||= mark(i); }
    g.globalCompositeOperation = 'source-over';
    if (any) { g.strokeStyle = '#fff'; g.lineWidth = 2.2; g.beginPath(); for (let i = 0; i < sim.n; i++) if (mark(i) && !sim.dead[i]) { const X = x[i] + vx[i] * ex, Y = y[i] + vy[i] * ex, r = kind[i] === 2 ? 17 : 11.5; g.moveTo(X + r, Y); g.arc(X, Y, r, 0, TAU); } g.stroke(); }
    for (let i = 0; i < sim.n; i++) {
      if (sim.dead[i]) continue;
      let a = Math.atan2(vy[i], vx[i]) / TAU; if (a < 0) a++;
      const d = Math.round(a * DIRS) % DIRS, S = kind[i] === 2 ? 40 : 31;
      g.drawImage(this.sheets[own[i]][kind[i]], d * SPR * PX, 0, SPR * PX, SPR * PX, x[i] + vx[i] * ex - S / 2, y[i] + vy[i] * ex - S / 2, S, S);
    }
  }

  pearl(p, t) {
    const { g } = this, r = 10 + Math.sin(t * 3) * 1;
    g.drawImage(this.white, p.x - 34, p.y - 34, 68, 68);
    const h = g.createRadialGradient(p.x - 3, p.y - 4, 1, p.x, p.y, r); h.addColorStop(0, '#fff'); h.addColorStop(0.6, '#e6ddf5'); h.addColorStop(1, '#a9b7d8');
    g.fillStyle = h; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill();
  }

  terrain(t) {
    const { g, sim } = this;
    for (const k of sim.inks) for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU + t * 0.06, X = k.x + Math.cos(a) * k.r * 0.45, Y = k.y + Math.sin(a) * k.r * 0.45, R = k.r * (0.6 + 0.06 * Math.sin(t * 0.7 + i)), h = g.createRadialGradient(X, Y, 0, X, Y, R);
      h.addColorStop(0, 'rgba(16,8,38,.5)'); h.addColorStop(1, 'rgba(16,8,38,0)'); g.fillStyle = h; g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fill();
    }
    g.lineCap = 'round';
    for (const k of sim.currents) {
      const m = Math.sqrt(k.ax * k.ax + k.ay * k.ay), ux = k.ax / m, uy = k.ay / m, h = g.createRadialGradient(k.x, k.y, k.r * 0.2, k.x, k.y, k.r);
      h.addColorStop(0, 'rgba(150,240,235,.13)'); h.addColorStop(1, 'rgba(150,240,235,0)'); g.fillStyle = h; g.beginPath(); g.arc(k.x, k.y, k.r, 0, TAU); g.fill();
      g.strokeStyle = '#b8f6f0';
      for (let i = -4; i <= 4; i++) {
        const off = i * k.r * 0.21, half = Math.sqrt(k.r * k.r - off * off), p = ((t * m / (half * 2) + i * 0.37) % 1 + 1) % 1, s = -half + p * half * 2, X = k.x - uy * off + ux * s, Y = k.y + ux * off + uy * s, w = Math.sin(t * 2 + i) * 7;
        g.globalAlpha = 0.5 * Math.sin(p * Math.PI); g.lineWidth = 3; g.beginPath(); g.moveTo(X - ux * 44, Y - uy * 44); g.quadraticCurveTo(X - ux * 22 - uy * w, Y - uy * 22 + ux * w, X, Y); g.stroke();
        g.beginPath(); g.moveTo(X - ux * 9 - uy * 7, Y - uy * 9 + ux * 7); g.lineTo(X, Y); g.lineTo(X - ux * 9 + uy * 7, Y - uy * 9 - ux * 7); g.stroke();
      }
      g.globalAlpha = 1;
    }
    sim.gates.forEach((q, n) => {
      const col = ['#8ff3ff', '#ffe38f'][n % 2];
      for (const [x, y] of [[q.ax, q.ay], [q.bx, q.by]]) {
        const h = g.createRadialGradient(x, y, 2, x, y, 42); h.addColorStop(0, 'rgba(3,12,26,.9)'); h.addColorStop(0.5, 'rgba(3,12,26,.45)'); h.addColorStop(1, 'rgba(3,12,26,0)'); g.fillStyle = h; g.beginPath(); g.arc(x, y, 42, 0, TAU); g.fill();
        g.strokeStyle = col;
        for (let arm = 0; arm < 4; arm++) { g.globalAlpha = 0.85; g.beginPath(); for (let s = 0; s <= 14; s++) { const r = 6 + s * 2.3, a = arm / 4 * TAU + s * 0.24 - t * 2.4; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.lineWidth = 3; g.stroke(); }
      }
      g.globalAlpha = 1;
    });
  }

  // Cuerpo de la colonia, dibujado una vez por tipo, bando y tamaño
  body(c) {
    const key = `${c.type}|${c.owner}|${c.r}`; let b = this.bodies.get(key); if (b) return b;
    const q = this.team(c.owner), r = c.r, S = Math.ceil(r * 2.9), v = document.createElement('canvas'); v.width = v.height = S * 2; const g = v.getContext('2d'); g.scale(2, 2); g.translate(S / 2, S / 2);
    const orb = (R, a, m, z) => { const h = g.createRadialGradient(-R * 0.35, -R * 0.45, R * 0.05, 0, 0, R); h.addColorStop(0, a); h.addColorStop(0.45, m); h.addColorStop(1, z); g.fillStyle = h; };
    const disc = R => { g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); };
    if (c.type === 'concha') { // abanico de concha
      g.fillStyle = q.d; g.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU, R = r * (1.2 + 0.09 * Math.cos(a * 12)); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.fill();
      orb(r * 1.12, q.l, q.c, q.d); g.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU, R = r * (1.07 + 0.08 * Math.cos(a * 12)); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.fill();
      g.strokeStyle = q.d; g.globalAlpha = 0.55; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU; g.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); g.lineTo(Math.cos(a) * r * 0.99, Math.sin(a) * r * 0.99); } g.stroke(); g.globalAlpha = 1;
    } else if (c.type === 'espinar') { // erizado de coral
      for (const [n, R, w, col] of [[16, 1.42, 0.15, q.d], [16, 1.2, 0.12, q.c]]) { g.fillStyle = col; for (let i = 0; i < n; i++) { const a = i / n * TAU; g.beginPath(); g.moveTo(Math.cos(a - w) * r * 0.85, Math.sin(a - w) * r * 0.85); g.lineTo(Math.cos(a) * r * R, Math.sin(a) * r * R); g.lineTo(Math.cos(a + w) * r * 0.85, Math.sin(a + w) * r * 0.85); g.fill(); } }
      orb(r, q.l, q.c, q.d); disc(r * 0.97);
    } else if (c.type === 'fortin') { // torre almenada
      g.fillStyle = q.d; disc(r * 1.12); for (let i = 0; i < 8; i++) { g.save(); g.rotate(i / 8 * TAU); g.fillStyle = q.d; g.fillRect(r * 0.95, -r * 0.2, r * 0.38, r * 0.4); g.fillStyle = q.c; g.fillRect(r * 1.0, -r * 0.13, r * 0.26, r * 0.26); g.restore(); }
      orb(r, q.c, q.c, q.d); disc(r * 0.98); g.strokeStyle = q.d; g.lineWidth = r * 0.12; g.beginPath(); g.arc(0, 0, r * 0.72, 0, TAU); g.stroke();
    } else if (c.type === 'vivero') { // campana de medusa
      orb(r * 1.05, '#ffffff', q.c, q.d); g.globalAlpha = 0.92; disc(r * 1.05); g.globalAlpha = 0.55; g.strokeStyle = q.l; g.lineWidth = r * 0.09; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.78; g.beginPath(); g.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.2, 0, TAU); g.stroke(); } g.globalAlpha = 1;
    } else { g.fillStyle = q.d; disc(r * 1.06); orb(r, q.l, q.c, q.d); disc(r * 0.98); }
    g.fillStyle = q.d; g.globalAlpha = 0.85; disc(r * 0.52); g.globalAlpha = 1; // boca, donde va el nivel
    g.fillStyle = '#fff'; g.globalAlpha = 0.4; g.beginPath(); g.ellipse(-r * 0.36, -r * 0.62, r * 0.3, r * 0.14, -0.5, 0, TAU); g.fill();
    b = { v, S }; this.bodies.set(key, b); return b;
  }

  upright() { if (this.view.rot) this.g.rotate(Math.PI / 2); if (this.flip) this.g.rotate(Math.PI); }

  colony(c, t) {
    const { g } = this, q = this.team(c.owner), live = c.owner !== NEUTRAL, r = c.r;
    if (c.type === 'fortin') { g.strokeStyle = q.c; g.globalAlpha = live ? 0.35 : 0.13; g.lineWidth = 2; g.setLineDash([3, 10]); g.beginPath(); g.arc(c.x, c.y, fortRange, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    if (live) { g.globalCompositeOperation = 'lighter'; const G = r * (4.2 + 0.25 * Math.sin(t * 1.6 + c.i)); g.globalAlpha = 0.65; g.drawImage(this.glows[c.owner], c.x - G / 2, c.y - G / 2, G, G); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    // Tentáculos: una corona más por cada nivel
    if (c.type === 'normal' || c.type === 'vivero') {
      const layers = live ? c.level : 1, jelly = c.type === 'vivero'; g.lineCap = 'round';
      for (let L = layers - 1; L >= 0; L--) {
        const n = Math.round(r / 3.1) + 2, len = r * 0.3 + 5 + L * 6, tips = []; g.strokeStyle = L % 2 ? q.c : q.d; g.lineWidth = jelly ? 3 : 6.5 - L * 0.6; g.beginPath();
        for (let i = 0; i < n; i++) {
          const a = (i + L * 0.5) / n * TAU + c.i, b = a + (live && !this.reduced ? Math.sin(t * 1.5 + i * 1.7 + L * 2 + c.i) * 0.15 : 0), R = r + len * (jelly ? 1.2 : 1);
          g.moveTo(c.x + Math.cos(a) * r * 0.8, c.y + Math.sin(a) * r * 0.8); g.quadraticCurveTo(c.x + Math.cos(a) * r * 1.08, c.y + Math.sin(a) * r * 1.08, c.x + Math.cos(b) * R, c.y + Math.sin(b) * R); tips.push(b, R);
        }
        g.stroke(); g.fillStyle = L % 2 ? q.l : q.c; g.beginPath(); const tr = jelly ? 2.6 : 4.2; for (let i = 0; i < tips.length; i += 2) { const x = c.x + Math.cos(tips[i]) * tips[i + 1], y = c.y + Math.sin(tips[i]) * tips[i + 1]; g.moveTo(x + tr, y); g.arc(x, y, tr, 0, TAU); } g.fill();
      }
    }
    const b = this.body(c), z = b.S * (1 + c.flash * 0.05 + (live && !this.reduced ? Math.sin(t * 2 + c.i) * 0.012 : 0));
    // Nivel en el centro y yemas pendientes debajo; siempre derecho, gire como gire el mapa
    g.save(); g.translate(c.x, c.y); this.upright(); g.drawImage(b.v, -z / 2, -z / 2, z, z);
    g.fillStyle = q.l; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${r * 0.86}px Grandstander, sans-serif`; g.fillText(c.level, 0, r * 0.08);
    if (c.maxLevel > 1) for (let i = 0; i < c.maxLevel; i++) { const a = Math.PI / 2 - (i - (c.maxLevel - 1) / 2) * 0.42; g.beginPath(); g.arc(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75, r * 0.085 + 1, 0, TAU); g.fillStyle = i < c.level ? q.l : q.d; g.fill(); }
    g.restore();
    if (c.shield > 0) { g.globalAlpha = Math.min(1, c.shield) * (0.5 + 0.15 * Math.sin(t * 6)); g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(c.x, c.y, r * 1.55, 0, TAU); g.stroke(); g.globalAlpha *= 0.3; g.fillStyle = q.l; g.fill(); g.globalAlpha = 1; }
    const arc = (R, k, col, w) => { g.lineCap = 'round'; g.strokeStyle = 'rgba(4,16,28,.6)'; g.lineWidth = w + 3; g.beginPath(); g.arc(c.x, c.y, R, 0, TAU); g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(c.x, c.y, R, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, k)); g.stroke(); };
    if (c.claim > 0.01) arc(r + 6, c.claim / c.need, this.team(c.claimer).c, 5); else if (live && c.hp < maxHp(c) - 0.01) arc(r + 6, c.hp / maxHp(c), '#fff', 5); else if (live && c.growth > 0) arc(r + 6, c.growth / growCost(c), q.l, 5);
    const goal = this.sim.goal; if (goal.type === 'hold' && goal.colony === c.i) this.sim.hold.forEach((h, o) => { if (h > 0) arc(r + 46 + o * 9, h / goal.time, this.palette[o].c, 5); });
  }

  urchin(u, t) {
    const { g } = this; g.save(); g.translate(u.x, u.y); this.upright(); g.translate(-u.x, -u.y); g.strokeStyle = '#1b0f2c'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath();
    for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + t * 0.6, R = u.r * (i % 2 ? 1.4 : 1.1); g.moveTo(u.x, u.y); g.lineTo(u.x + Math.cos(a) * R, u.y + Math.sin(a) * R); } g.stroke();
    const h = g.createRadialGradient(u.x - 6, u.y - 8, 2, u.x, u.y, u.r * 0.75); h.addColorStop(0, '#6a4585'); h.addColorStop(1, '#23123a'); g.fillStyle = h; g.beginPath(); g.arc(u.x, u.y, u.r * 0.75, 0, TAU); g.fill();
    for (const s of [-1, 1]) { g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(u.x + s * 7, u.y - 2, 4.6, 0, TAU); g.fill(); g.fillStyle = '#23123a'; g.beginPath(); g.arc(u.x + s * 6, u.y - 1, 2.1, 0, TAU); g.fill(); }
    g.restore();
  }

  overlay(ui, t) {
    const { g } = this;
    if (ui.lasso) { g.fillStyle = 'rgba(255,255,255,.1)'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.setLineDash([10, 8]); g.beginPath(); g.arc(ui.lasso.x, ui.lasso.y, ui.lasso.r, 0, TAU); g.fill(); g.stroke(); g.setLineDash([]); }
    for (const { x0, y0, x1, y1, hit, c } of ui.aims || []) {
      const d = Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2) || 1, ux = (x1 - x0) / d, uy = (y1 - y0) / d;
      g.strokeStyle = c || '#fff'; g.lineWidth = 6; g.lineCap = 'round'; g.setLineDash([2, 14]); g.lineDashOffset = -t * 40; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]); g.lineDashOffset = 0;
      g.lineWidth = 4; g.beginPath(); if (hit) g.arc(hit.x, hit.y, hit.r + 18, 0, TAU); else { g.moveTo(x1 - ux * 20 - uy * 14, y1 - uy * 20 + ux * 14); g.lineTo(x1, y1); g.lineTo(x1 - ux * 20 + uy * 14, y1 - uy * 20 - ux * 14); } g.stroke();
    }
    if (ui.cast) { g.strokeStyle = '#fff'; g.lineWidth = 4; g.setLineDash([12, 10]); g.lineDashOffset = -t * 30; const mine = ui.cast === 'escudo'; for (const c of this.sim.colonies) if (mine && c.owner >= 0 && !this.sim.foes(c.owner, this.me)) { g.beginPath(); g.arc(c.x, c.y, c.r + 24, 0, TAU); g.stroke(); } if (ui.castAt) { g.beginPath(); g.arc(...ui.castAt, POWERS[ui.cast].r || 50, 0, TAU); g.stroke(); } g.setLineDash([]); g.lineDashOffset = 0; }
    if (ui.ping && ui.ping.a > 0) { g.globalAlpha = ui.ping.a; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(ui.ping.x, ui.ping.y, 14 + 26 * (1 - ui.ping.a), 0, TAU); g.stroke(); g.globalAlpha = 1; }
    if (ui.hint) { const p = 0.5 + 0.5 * Math.sin(t * 4); g.strokeStyle = '#fff'; g.lineWidth = 5; g.globalAlpha = 0.4 + 0.6 * p; g.beginPath(); g.arc(ui.hint.x, ui.hint.y, ui.hint.r + 28 + p * 10, 0, TAU); g.stroke(); g.globalAlpha = 1; }
  }
}
