import { NEUTRAL, KINDS, POWERS, BOSSES, SIZES, growCost, maxHp, fortRange, rng } from './sim.js';

const AMBER = { name: 'Ámbar', c: '#ffb648', d: '#8f4212', l: '#fff0c4' }, ROSE = { name: 'Carmín', c: '#ff5c86', d: '#86194a', l: '#ffd3dc' };
const ALGA = { name: 'Alga', c: '#6fe08a', d: '#17664d', l: '#ddffd9' }, LILA = { name: 'Lila', c: '#b79bff', d: '#4a329c', l: '#ece3ff' };
const CORAL = { name: 'Coral', c: '#ff8160', d: '#8a2a1c', l: '#ffdccd' }, HIELO = { name: 'Hielo', c: '#86d8ff', d: '#1d5a8f', l: '#e6f8ff' };
const PALETTES = { free: [AMBER, ROSE, ALGA, LILA], pairs: [AMBER, LILA, HIELO, CORAL] }; // parejas: cálidos contra fríos
const GREY = { name: 'Libre', c: '#7ea3ad', d: '#2e4a57', l: '#d3e4e6' };
export const paletteFor = level => level.teams ? PALETTES.pairs : PALETTES.free;
const HOVER_ = 1, TAU = Math.PI * 2, DIRS = 32, SPR = 40, PX = 2;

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
    const top = v.rot ? 22 : this.local ? 86 : 74, bot = v.rot ? 4 : 92, side = v.rot ? 76 : 0; v.side = side; v.pad = top + bot;
    const [w, h] = v.rot ? [this.sim.h, this.sim.w] : [this.sim.w, this.sim.h];
    v.fit = Math.min((this.W - side * 2) / (w - 40), (this.H - top - bot) / (h - (v.rot ? 30 : 60)));
    // En los mapas grandes se empieza cerca de tu base, al tamaño de un mapa normal
    const [bw, bh] = v.rot ? [1400, 900] : [900, 1400], base = Math.min((this.W - side * 2) / (bw - 40), (this.H - top - bot) / (bh - (v.rot ? 30 : 60)));
    this.big = !this.local && base > v.fit * 1.12; v.max = Math.max(v.fit, base) * 3.2; v.oy = (top - bot) / 2;
    v.s = this.big ? base : v.fit; v.x = this.sim.w / 2; v.y = this.sim.h / 2;
    const home = this.big && this.sim.colonies.find(c => c.owner === this.me); if (home) this.look(home.x, home.y);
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
    v.s = Math.max(v.fit, Math.min(v.max, v.s * k));
    const [nx, ny] = this.toWorld(px, py); v.x += wx - nx; v.y += wy - ny; this.clamp();
  }
  look(x, y) { this.view.x = x; this.view.y = y; this.clamp(); }
  pan(dx, dy) { const v = this.view, [a, b] = this.toWorld(0, 0), [c, d] = this.toWorld(dx, dy); v.x -= c - a; v.y -= d - b; this.clamp(); }
  clamp() { // el borde del mapa puede llegar hasta donde empiezan los botones, nunca debajo
    const v = this.view, { w, h } = this.sim, a = Math.max(0, (v.rot ? h : w) / 2 - (this.W / 2 - v.side) / v.s), b = Math.max(0, (v.rot ? w : h) / 2 - (this.H - v.pad) / 2 / v.s);
    const [lx, ly] = v.rot ? [b, a] : [a, b];
    v.x = w / 2 + Math.max(-lx, Math.min(lx, v.x - w / 2)); v.y = h / 2 + Math.max(-ly, Math.min(ly, v.y - h / 2));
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
    if (e.t === 'trick') { this.rings.push({ x: e.x, y: e.y, c: e.k === 'descarga' ? '#fff6a8' : c, a: 1, r: e.k === 'remolino' ? 250 : 150, fill: e.k === 'descarga' }); for (let i = 0; i < 20; i++) this.bit(e.x, e.y, c, 130, 0.8); }
    if (e.t === 'bossdown') for (let k = 0; k < 3; k++) { this.rings.push({ x: e.x, y: e.y, c: ['#fff', c, '#ffe38f'][k], a: 1 + k * 0.25, r: 180 + k * 90 }); for (let i = 0; i < 50; i++) this.bit(e.x, e.y, ['#fff', c, '#ffe38f'][k], 240, 1.6); }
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

    this.terrain(t); this.routes(t);
    for (const c of sim.colonies) this.colony(c, t);
    for (const p of sim.pearls) this.pearl(p, t);
    this.units(alpha / 30, t);
    for (const u of sim.urchins) this.urchin(u, t);
    if (sim.boss && sim.boss.hp > 0) this.monster(sim.boss, t);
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

  // Rutas automáticas: hilo de burbujas de una colonia a otra
  routes(t) {
    const { g, sim } = this;
    for (const c of sim.colonies) {
      if (c.route < 0 || c.owner < 0 || (sim.foes(c.owner, this.me) && !this.local)) continue;
      const q = sim.colonies[c.route], d = Math.hypot(q.x - c.x, q.y - c.y) || 1, ux = (q.x - c.x) / d, uy = (q.y - c.y) / d, col = this.team(c.owner);
      g.strokeStyle = col.c; g.globalAlpha = 0.28; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(c.x + ux * c.r, c.y + uy * c.r); g.lineTo(q.x - ux * q.r, q.y - uy * q.r); g.stroke();
      g.globalAlpha = 0.9; g.strokeStyle = col.l; g.lineWidth = 3.5; g.beginPath();
      for (let s = c.r + 12 + (t * 40 % 42); s < d - q.r - 6; s += 42) { const X = c.x + ux * s, Y = c.y + uy * s; g.moveTo(X - ux * 8 - uy * 7, Y - uy * 8 + ux * 7); g.lineTo(X, Y); g.lineTo(X - ux * 8 + uy * 7, Y - uy * 8 - ux * 7); }
      g.stroke(); g.globalAlpha = 1;
    }
  }

  // Jefes: cada uno con su silueta, dibujados siempre derechos
  monster(b, t) {
    const { g, sim } = this, q = this.team(b.o), r = b.r, asleep = b.wake > 0, busy = b.busy > 0, m = this.reduced ? 0 : 1, sw = k => Math.sin(t * k) * m;
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6; g.drawImage(this.glows[b.o], b.x - r * 2.4, b.y - r * 2.4, r * 4.8, r * 4.8); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.save(); g.translate(b.x, b.y); this.upright(); g.lineCap = 'round'; g.lineJoin = 'round';
    const ball = (x, y, R, a, z) => { const h = g.createRadialGradient(x - R * 0.3, y - R * 0.4, R * 0.1, x, y, R); h.addColorStop(0, a); h.addColorStop(1, z); g.fillStyle = h; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill(); };
    const look = (x, y, R) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill(); g.fillStyle = '#1c1030'; if (asleep) { g.fillRect(x - R, y - R * 0.18, R * 2, R * 0.36); } else { g.beginPath(); g.arc(x + sw(0.8) * R * 0.3, y + R * 0.15, R * 0.5, 0, TAU); g.fill(); } };
    if (b.k === 'ermitano') {
      if (!busy) {
        g.strokeStyle = q.d; g.lineWidth = r * 0.16; g.beginPath(); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.moveTo(s * r * 0.4, r * 0.35); g.quadraticCurveTo(s * r * (0.9 + i * 0.12), r * (0.25 + i * 0.12), s * r * (0.85 + i * 0.2), r * (0.75 + i * 0.12 + sw(3 + i) * 0.05)); } g.stroke();
        for (const s of [-1, 1]) { g.save(); g.translate(s * r * 0.95, r * 0.12); g.rotate(s * (0.3 + sw(2) * 0.12)); ball(0, 0, r * 0.36, q.l, q.c); g.fillStyle = '#0d2233'; g.beginPath(); g.moveTo(0, -r * 0.02); g.lineTo(s * r * 0.12, -r * 0.42); g.lineTo(s * r * 0.3, -r * 0.3); g.fill(); g.restore(); }
      }
      const n = 5; for (let i = 0; i < n; i++) { const k = 1 - i * 0.17; ball(r * 0.1 * i, -r * (0.05 + i * 0.2), r * 0.95 * k, i % 2 ? '#fff1d6' : '#f3cfa4', i % 2 ? '#b98a63' : '#8a5a45'); }
      if (!busy) { ball(0, r * 0.52, r * 0.46, q.l, q.c); look(-r * 0.18, r * 0.42, r * 0.13); look(r * 0.18, r * 0.42, r * 0.13); } else { g.fillStyle = '#3a2233'; g.beginPath(); g.ellipse(0, r * 0.55, r * 0.4, r * 0.24, 0, 0, TAU); g.fill(); }
    } else if (b.k === 'anguila') {
      const P = Array.from({ length: 15 }, (_, i) => [(-1.35 + i * 0.19) * r, Math.sin(i * 0.75 - t * 4 * m) * r * 0.42]);
      for (const [w, c] of [[0.62, q.d], [0.44, q.c]]) { g.strokeStyle = c; g.lineWidth = r * w; g.beginPath(); P.forEach(p => g.lineTo(...p)); g.stroke(); }
      g.strokeStyle = busy ? '#fff' : '#fff6a8'; g.lineWidth = busy ? 5 : 2.5; g.beginPath(); P.forEach((p, i) => { if (i % 3 === 1) { const u = 6 + 12 * Math.abs(sw(9 + i)); g.moveTo(p[0], p[1] - r * 0.3); g.lineTo(p[0] + 5, p[1] - r * 0.3 - u); g.lineTo(p[0] - 3, p[1] - r * 0.34 - u * 0.8); g.lineTo(p[0] + 4, p[1] - r * 0.4 - u * 1.6); } }); g.stroke();
      const [hx, hy] = P[14]; ball(hx, hy, r * 0.46, q.l, q.c); look(hx + r * 0.1, hy - r * 0.14, r * 0.15); g.strokeStyle = q.d; g.lineWidth = 4; g.beginPath(); g.moveTo(hx + r * 0.05, hy + r * 0.2); g.lineTo(hx + r * 0.4, hy + r * 0.12); g.stroke();
    } else if (b.k === 'pulpo') {
      for (const [w, c] of [[0.27, q.d], [0.17, q.c]]) { g.strokeStyle = c; g.lineWidth = r * w; for (let i = 0; i < 8; i++) { const a = 0.15 + i / 7 * 2.84, u = sw(1.6 + i * 0.13) * 0.25; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.35, r * 0.25); g.quadraticCurveTo(Math.cos(a + u) * r * 1.1, r * 0.35 + Math.sin(a) * r * 0.6, Math.cos(a - u) * r * 1.35, r * 0.3 + Math.sin(a + u) * r * 1.05); g.stroke(); } }
      ball(0, -r * 0.25, r * 0.78, q.l, q.c); g.fillStyle = q.d; g.globalAlpha = 0.45; for (const [x, y, R] of [[-0.35, -0.65, 0.11], [0.1, -0.8, 0.08], [0.42, -0.5, 0.12]]) { g.beginPath(); g.arc(x * r, y * r, R * r, 0, TAU); g.fill(); } g.globalAlpha = 1;
      look(-r * 0.27, -r * 0.12, r * 0.19); look(r * 0.27, -r * 0.12, r * 0.19); g.strokeStyle = '#1c1030'; g.lineWidth = 3; g.beginPath(); g.arc(-r * 0.27, -r * 0.12, r * 0.24, 0, TAU); g.moveTo(r * 0.51, -r * 0.12); g.arc(r * 0.27, -r * 0.12, r * 0.24, 0, TAU); g.moveTo(-r * 0.03, -r * 0.12); g.lineTo(r * 0.03, -r * 0.12); g.stroke(); // con gafas
    } else if (b.k === 'reina') {
      for (const [n, R, w, c, s] of [[26, 1.45, 0.09, q.d, 0.25], [26, 1.2, 0.07, q.c, -0.2]]) { g.fillStyle = c; for (let i = 0; i < n; i++) { const a = i / n * TAU + t * s * m; g.beginPath(); g.moveTo(Math.cos(a - w) * r * 0.7, Math.sin(a - w) * r * 0.7); g.lineTo(Math.cos(a) * r * R, Math.sin(a) * r * R); g.lineTo(Math.cos(a + w) * r * 0.7, Math.sin(a + w) * r * 0.7); g.fill(); } }
      ball(0, 0, r * 0.76, q.l, q.d); g.fillStyle = '#ffd76a'; g.beginPath(); g.moveTo(-r * 0.42, -r * 0.5); for (let i = 0; i < 5; i++) { g.lineTo((-0.42 + i * 0.21) * r, r * (i % 2 ? -0.62 : -1.02)); } g.lineTo(r * 0.42, -r * 0.5); g.fill();
      look(-r * 0.26, -r * 0.08, r * 0.17); look(r * 0.26, -r * 0.08, r * 0.17); g.strokeStyle = '#1c1030'; g.lineWidth = 4; g.beginPath(); g.arc(0, r * 0.5, r * 0.2, 3.6, 5.8); g.stroke();
    } else {
      g.fillStyle = q.d; g.beginPath(); g.moveTo(-r * 0.7, 0); g.lineTo(-r * 1.5, -r * (0.55 + sw(3) * 0.1)); g.lineTo(-r * 1.25, 0); g.lineTo(-r * 1.5, r * (0.55 + sw(3) * 0.1)); g.fill();
      ball(0, 0, r, q.c, q.d); const o = busy ? 0.62 : 0.34 + 0.05 * sw(2);
      g.fillStyle = '#150a22'; g.beginPath(); g.ellipse(r * 0.42, r * 0.22, r * 0.52, r * o, 0, 0, TAU); g.fill();
      g.fillStyle = '#f6f3df'; for (let i = 0; i < 6; i++) { const x = r * (0.04 + i * 0.15), e = Math.sqrt(Math.max(0, 1 - ((x - r * 0.42) / (r * 0.52)) ** 2)) * r * o; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x - r * 0.06, r * 0.22 + s * e); g.lineTo(x + r * 0.06, r * 0.22 + s * e); g.lineTo(x, r * 0.22 + s * e * 0.35); g.fill(); } }
      look(r * 0.22, -r * 0.48, r * 0.17); g.strokeStyle = q.d; g.lineWidth = 6; g.beginPath(); g.moveTo(-r * 0.05, -r * 0.9); g.quadraticCurveTo(r * 0.5, -r * 1.7, r * 1.05, -r * (0.95 + sw(1.5) * 0.08)); g.stroke(); g.drawImage(this.white, r * 1.05 - 40, -r * 0.95 - 40, 80, 80); g.fillStyle = '#fffbd0'; g.beginPath(); g.arc(r * 1.05, -r * (0.95 + sw(1.5) * 0.08), r * 0.13, 0, TAU); g.fill();
    }
    if (b.flash > 0.4) { g.globalAlpha = (b.flash - 0.4) * 0.5; g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.globalAlpha = 1; }
    // Barra de vida
    const w = r * 2.2, y = r * 1.5; g.fillStyle = 'rgba(4,16,28,.75)'; g.beginPath(); g.roundRect(-w / 2 - 3, y - 3, w + 6, 18, 9); g.fill(); g.fillStyle = sim.bossOpen ? q.c : '#9fb4bb'; g.beginPath(); g.roundRect(-w / 2, y, Math.max(12, w * b.hp / b.max), 12, 6); g.fill();
    if (asleep) { g.fillStyle = '#fff'; g.font = `800 ${r * 0.36}px Grandstander, sans-serif`; for (let i = 0; i < 3; i++) { const p = (t * 0.4 + i / 3) % 1; g.globalAlpha = Math.sin(p * Math.PI); g.fillText('z', r * (0.7 + p * 0.5), -r * (0.7 + p * 0.8)); } g.globalAlpha = 1; }
    g.restore();
  }

  // Minimapa de los mapas grandes
  mini(cv) {
    const { sim, view: v } = this, g = cv.getContext('2d'), [mw, mh] = v.rot ? [sim.h, sim.w] : [sim.w, sim.h], k = Math.min(cv.width / mw, cv.height / mh), f = this.flip ? -1 : 1, ox = cv.width / 2, oy = cv.height / 2;
    const at = (x, y) => { const a = f * (x - sim.w / 2) * k, b = f * (y - sim.h / 2) * k; return v.rot ? [ox + b, oy - a] : [ox + a, oy + b]; };
    g.clearRect(0, 0, cv.width, cv.height); g.fillStyle = 'rgba(4,24,36,.72)'; g.fillRect(ox - mw * k / 2, oy - mh * k / 2, mw * k, mh * k);
    for (const c of sim.colonies) { const [x, y] = at(c.x, c.y); g.fillStyle = this.team(c.owner).c; g.beginPath(); g.arc(x, y, 3 + c.maxLevel * 1.3, 0, TAU); g.fill(); }
    g.globalAlpha = 0.8; for (let i = 0; i < sim.n; i += 3) if (sim.st[i] > HOVER_) { const [x, y] = at(sim.x[i], sim.y[i]); g.fillStyle = this.team(sim.own[i]).c; g.fillRect(x - 1, y - 1, 2.4, 2.4); } g.globalAlpha = 1;
    if (sim.boss?.hp > 0) { const [x, y] = at(sim.boss.x, sim.boss.y); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.stroke(); }
    const [x, y] = at(v.x, v.y), w = this.W / v.s * k, h = this.H / v.s * k; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.strokeRect(Math.max(1, x - w / 2), Math.max(1, y - h / 2), Math.min(cv.width - 2, w), Math.min(cv.height - 2, h));
  }
  miniLook(cv, px, py) { // px, py: posición relativa 0..1 dentro del minimapa
    const { sim, view: v } = this, [mw, mh] = v.rot ? [sim.h, sim.w] : [sim.w, sim.h], k = Math.min(cv.width / mw, cv.height / mh), f = this.flip ? -1 : 1, a = f * (px - 0.5) * cv.width / k, b = f * (py - 0.5) * cv.height / k;
    if (v.rot) this.look(sim.w / 2 - b, sim.h / 2 + a); else this.look(sim.w / 2 + a, sim.h / 2 + b);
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
    for (const { x0, y0, x1, y1, hit, c, held } of ui.aims || []) {
      const d = Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2) || 1, ux = (x1 - x0) / d, uy = (y1 - y0) / d;
      g.strokeStyle = c || '#fff'; g.lineWidth = 6; g.lineCap = 'round'; g.setLineDash(held ? [] : [2, 14]); if (held) g.lineWidth = 11; g.lineDashOffset = -t * 40; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]); g.lineDashOffset = 0;
      g.lineWidth = 4; g.beginPath(); if (hit) g.arc(hit.x, hit.y, hit.r + 18, 0, TAU); else { g.moveTo(x1 - ux * 20 - uy * 14, y1 - uy * 20 + ux * 14); g.lineTo(x1, y1); g.lineTo(x1 - ux * 20 + uy * 14, y1 - uy * 20 - ux * 14); } g.stroke();
    }
    if (ui.cast) { g.strokeStyle = '#fff'; g.lineWidth = 4; g.setLineDash([12, 10]); g.lineDashOffset = -t * 30; const mine = ui.cast === 'escudo'; for (const c of this.sim.colonies) if (mine && c.owner >= 0 && !this.sim.foes(c.owner, this.me)) { g.beginPath(); g.arc(c.x, c.y, c.r + 24, 0, TAU); g.stroke(); } if (ui.castAt) { g.beginPath(); g.arc(...ui.castAt, POWERS[ui.cast].r || 50, 0, TAU); g.stroke(); } g.setLineDash([]); g.lineDashOffset = 0; }
    if (ui.ping && ui.ping.a > 0) { g.globalAlpha = ui.ping.a; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(ui.ping.x, ui.ping.y, 14 + 26 * (1 - ui.ping.a), 0, TAU); g.stroke(); g.globalAlpha = 1; }
    if (ui.hint) { const p = 0.5 + 0.5 * Math.sin(t * 4); g.strokeStyle = '#fff'; g.lineWidth = 5; g.globalAlpha = 0.4 + 0.6 * p; g.beginPath(); g.arc(ui.hint.x, ui.hint.y, ui.hint.r + 28 + p * 10, 0, TAU); g.stroke(); g.globalAlpha = 1; }
  }
}
