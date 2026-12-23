import { NEUTRAL, growCost, maxHp, fortRange } from './sim.js';

// Cada bando tiene color y silueta propios, para distinguirlos también sin color.
export const TEAMS = [
  { name: 'Tú', c: '#ffb648', d: '#a4501c', l: '#fff0c4' },
  { name: 'Carmín', c: '#ff5c86', d: '#8d1f4d', l: '#ffd3dc' },
  { name: 'Alga', c: '#6fe08a', d: '#1c7356', l: '#ddffd9' },
  { name: 'Lila', c: '#b79bff', d: '#5139a8', l: '#ece3ff' },
];
const GREY = { c: '#7ea3ad', d: '#34525f', l: '#d3e4e6' };
export const team = o => o === NEUTRAL ? GREY : TEAMS[o];
const TAU = Math.PI * 2, DIRS = 24, SPR = 26;

const shapes = [
  g => { g.moveTo(8, 0); g.quadraticCurveTo(2, -5.4, -3.5, -1.4); g.lineTo(-8, -4); g.lineTo(-6.4, 0); g.lineTo(-8, 4); g.lineTo(-3.5, 1.4); g.quadraticCurveTo(2, 5.4, 8, 0); }, // pececillo
  g => { g.moveTo(7, 0); g.lineTo(-6, -5.6); g.lineTo(-2.4, 0); g.lineTo(-6, 5.6); g.closePath(); }, // punta
  g => { g.ellipse(0, 0, 6.8, 3, 0, 0, TAU); }, // grano
  g => { g.arc(-1, 0, 5.6, -1.9, 1.9); g.arc(-4.4, 0, 5.4, 1.25, -1.25, true); }, // media luna
];

function makeSprites(px) {
  return TEAMS.map((t, o) => {
    const cv = document.createElement('canvas'); cv.width = SPR * DIRS * px; cv.height = SPR * px;
    const g = cv.getContext('2d'); g.scale(px, px);
    for (let k = 0; k < DIRS; k++) {
      g.save(); g.translate(SPR * (k + 0.5), SPR / 2);
      const h = g.createRadialGradient(0, 0, 1, 0, 0, 12);
      h.addColorStop(0, t.c + '66'); h.addColorStop(1, t.c + '00');
      g.fillStyle = h; g.fillRect(-13, -13, 26, 26);
      g.rotate(k / DIRS * TAU); g.fillStyle = t.c; g.beginPath(); shapes[o](g); g.fill();
      g.fillStyle = t.l; g.beginPath(); g.arc(3, 0, 1.3, 0, TAU); g.fill();
      g.restore();
    }
    return cv;
  });
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas; this.g = canvas.getContext('2d', { alpha: false });
    this.parts = []; this.rings = []; this.zaps = [];
    this.view = { x: 450, y: 700, s: 1, fit: 1 };
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.snow = Array.from({ length: 70 }, () => [Math.random(), Math.random(), 0.3 + Math.random() * 1.5]);
    this.resize();
  }

  resize() {
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.W = innerWidth; this.H = innerHeight;
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr);
    this.sprites = makeSprites(2);
    this.bg = null;
    if (this.sim) this.fit();
  }

  setSim(sim) { this.sim = sim; this.parts.length = this.rings.length = this.zaps.length = 0; this.bg = null; this.fit(); }

  fit() {
    const v = this.view, top = 74, bot = 86;
    // En pantallas apaisadas el mapa se gira para aprovechar el ancho.
    v.rot = this.W > this.H * 1.1;
    const [w, h] = v.rot ? [this.sim.h, this.sim.w] : [this.sim.w, this.sim.h];
    v.fit = Math.min(this.W / (w - 40), (this.H - top - bot) / (h - 60));
    v.s = v.fit; v.x = this.sim.w / 2; v.y = this.sim.h / 2; v.oy = (top - bot) / 2;
  }

  toWorld(px, py) {
    const v = this.view, a = (px - this.W / 2) / v.s, b = (py - this.H / 2 - v.oy) / v.s;
    return v.rot ? [v.x - b, v.y + a] : [v.x + a, v.y + b];
  }
  toScreen(x, y) {
    const v = this.view, a = x - v.x, b = y - v.y;
    return v.rot ? [this.W / 2 + b * v.s, this.H / 2 + v.oy - a * v.s] : [this.W / 2 + a * v.s, this.H / 2 + v.oy + b * v.s];
  }

  zoomAt(px, py, k) {
    const v = this.view, [wx, wy] = this.toWorld(px, py);
    v.s = Math.max(v.fit, Math.min(v.fit * 3.2, v.s * k));
    const [nx, ny] = this.toWorld(px, py);
    v.x += wx - nx; v.y += wy - ny; this.clamp();
  }
  pan(dx, dy) {
    const v = this.view;
    if (v.rot) { v.y -= dx / v.s; v.x += dy / v.s; } else { v.x -= dx / v.s; v.y -= dy / v.s; }
    this.clamp();
  }
  clamp() {
    const v = this.view, k = 1 - v.fit / v.s, W = this.sim.w / 2, H = this.sim.h / 2;
    v.x = W + Math.max(-W * k, Math.min(W * k, v.x - W)); v.y = H + Math.max(-H * k, Math.min(H * k, v.y - H));
  }

  background(hue) {
    const c = document.createElement('canvas'), w = c.width = Math.ceil(this.W / 2), h = c.height = Math.ceil(this.H / 2), g = c.getContext('2d');
    const l = g.createLinearGradient(0, 0, 0, h);
    l.addColorStop(0, `hsl(${hue} 62% 27%)`); l.addColorStop(0.45, `hsl(${hue + 8} 62% 17%)`); l.addColorStop(1, `hsl(${hue + 18} 60% 10%)`);
    g.fillStyle = l; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'screen';
    for (let i = 0; i < 6; i++) { // haces de luz desde la superficie
      const x = w * (0.05 + i * 0.19), s = g.createLinearGradient(0, 0, 0, h * 0.75);
      s.addColorStop(0, `hsl(${hue - 10} 70% 60% / .16)`); s.addColorStop(1, 'transparent');
      g.fillStyle = s; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w * 0.07, 0); g.lineTo(x + w * (0.02 + i % 3 * 0.09), h * 0.8); g.lineTo(x - w * 0.16, h * 0.8); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 3; k++) { // dunas del fondo
      g.fillStyle = `hsl(${hue + 14} 55% ${13 - k * 3}%)`; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, h * (0.88 + k * 0.04) + Math.sin(x / w * (5 + k * 3) + k * 2) * h * 0.018);
      g.lineTo(w, h); g.fill();
    }
    return c;
  }

  event(e) {
    const c = team(e.o ?? NEUTRAL).c, big = { capture: 1, level: 1, fall: 1 }[e.t];
    if (e.t === 'pop' && this.parts.length < 260) for (let i = 0; i < 3; i++) this.bit(e.x, e.y, c, 40, 0.45);
    if (e.t === 'zap') { this.zaps.push({ ...e, c, a: 1 }); this.bit(e.tx, e.ty, c, 60, 0.4); }
    if (e.t === 'gate') this.bit(e.x, e.y, c, 50, 0.4);
    if (big) { this.rings.push({ x: e.x, y: e.y, c, a: 1 }); for (let i = 0; i < 22; i++) this.bit(e.x, e.y, c, 150, 0.9); }
  }
  bit(x, y, c, v, life) {
    const a = Math.random() * TAU, s = v * (0.3 + Math.random());
    this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, c, a: 1, k: 1 / life });
  }

  // alpha: fracción de paso para suavizar el movimiento. ui: selección en curso
  draw(t, dt, alpha, ui = {}) {
    const { g, sim, view: v } = this;
    const hue = sim.level.hue ?? 200;
    if (!this.bg) this.bg = this.background(hue);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    g.drawImage(this.bg, 0, 0, this.cv.width, this.cv.height);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = '#cdeff2';
    for (const p of this.snow) {
      const y = (p[1] + (this.reduced ? 0 : t * 0.006 * p[2])) % 1, x = p[0] + Math.sin(t * 0.2 + p[1] * 20) * 0.01;
      g.globalAlpha = 0.1 + p[2] * 0.1; g.beginPath(); g.arc(x * this.W, y * this.H, p[2], 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    const k = v.s * this.dpr, cx = this.W / 2 * this.dpr, cy = (this.H / 2 + v.oy) * this.dpr;
    if (v.rot) g.setTransform(0, -k, k, 0, cx - v.y * k, cy + v.x * k); else g.setTransform(k, 0, 0, k, cx - v.x * k, cy - v.y * k);

    this.terrain(t);
    for (const c of sim.colonies) this.colony(c, t);

    const ex = alpha / 30, spr = this.sprites, S = SPR * 1.3;
    for (let i = 0; i < sim.n; i++) {
      if (sim.dead[i]) continue;
      const o = sim.own[i], x = sim.x[i] + sim.vx[i] * ex, y = sim.y[i] + sim.vy[i] * ex;
      let a = Math.atan2(sim.vy[i], sim.vx[i]) / TAU; if (a < 0) a++;
      const d = Math.round(a * DIRS) % DIRS;
      if (sim.sel[i]) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); }
      g.drawImage(spr[o], d * SPR * 2, 0, SPR * 2, SPR * 2, x - S / 2, y - S / 2, S, S);
    }

    for (const u of sim.urchins) this.urchin(u, t);
    for (const z of this.zaps) { g.globalAlpha = z.a; g.strokeStyle = z.c; g.lineWidth = 3; g.beginPath(); g.moveTo(z.x, z.y); g.quadraticCurveTo((z.x + z.tx) / 2 + 12, (z.y + z.ty) / 2 - 12, z.tx, z.ty); g.stroke(); z.a -= dt * 5; }
    for (const r of this.rings) { g.globalAlpha = r.a * 0.8; g.strokeStyle = r.c; g.lineWidth = 5 * r.a + 1; g.beginPath(); g.arc(r.x, r.y, 40 + (1 - r.a) * 130, 0, TAU); g.stroke(); r.a -= dt * 1.3; }
    for (const p of this.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.a -= dt * p.k; if (p.a > 0) { g.globalAlpha = p.a; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, 1 + 2.4 * p.a, 0, TAU); g.fill(); } }
    this.zaps = this.zaps.filter(z => z.a > 0); this.rings = this.rings.filter(r => r.a > 0); this.parts = this.parts.filter(p => p.a > 0);
    g.globalAlpha = 1;
    this.overlay(ui, t);
  }

  terrain(t) {
    const { g, sim } = this;
    for (const k of sim.inks) {
      g.fillStyle = 'rgba(12,8,30,.5)';
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 0.05; g.beginPath(); g.arc(k.x + Math.cos(a) * k.r * 0.42, k.y + Math.sin(a) * k.r * 0.42, k.r * (0.52 + 0.05 * Math.sin(t * 0.7 + i)), 0, TAU); g.fill(); }
    }
    g.lineCap = 'round';
    for (const k of sim.currents) {
      const m = Math.hypot(k.ax, k.ay), ux = k.ax / m, uy = k.ay / m;
      g.fillStyle = 'rgba(160,240,235,.05)'; g.beginPath(); g.arc(k.x, k.y, k.r, 0, TAU); g.fill();
      g.strokeStyle = '#a5f0ea'; g.lineWidth = 3;
      for (let i = -3; i <= 3; i++) {
        const off = i * k.r * 0.27, half = Math.sqrt(k.r * k.r - off * off), p = ((t * m / (half * 2) + i * 0.37) % 1 + 1) % 1;
        const s = -half + p * half * 2, X = k.x - uy * off + ux * s, Y = k.y + ux * off + uy * s;
        g.globalAlpha = 0.45 * Math.sin(p * Math.PI);
        g.beginPath(); g.moveTo(X - ux * 34, Y - uy * 34); g.lineTo(X, Y); g.lineTo(X - ux * 10 - uy * 8, Y - uy * 10 + ux * 8); g.moveTo(X, Y); g.lineTo(X - ux * 10 + uy * 8, Y - uy * 10 - ux * 8); g.stroke();
      }
      g.globalAlpha = 1;
    }
    sim.gates.forEach((q, n) => {
      g.strokeStyle = ['#8ff3ff', '#ffe38f'][n % 2]; g.lineWidth = 1.5; g.globalAlpha = 0.13;
      g.setLineDash([4, 14]); g.beginPath(); g.moveTo(q.ax, q.ay); g.lineTo(q.bx, q.by); g.stroke(); g.setLineDash([]);
      g.globalAlpha = 0.85; g.lineWidth = 3;
      for (const [x, y] of [[q.ax, q.ay], [q.bx, q.by]]) for (let arm = 0; arm < 3; arm++) {
        g.beginPath();
        for (let s = 0; s <= 12; s++) { const r = 5 + s * 2.3, a = arm / 3 * TAU + s * 0.22 - t * 2.2; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
        g.stroke();
      }
      g.globalAlpha = 1;
    });
  }

  colony(c, t) {
    const { g } = this, q = team(c.owner), r = c.r * (1 + c.flash * 0.05), live = c.owner !== NEUTRAL;
    if (c.type === 'fortin') { g.strokeStyle = q.c; g.globalAlpha = live ? 0.3 : 0.12; g.lineWidth = 2; g.setLineDash([3, 10]); g.beginPath(); g.arc(c.x, c.y, fortRange, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    if (live) { const h = g.createRadialGradient(c.x, c.y, r * 0.5, c.x, c.y, r * 2.3); h.addColorStop(0, q.c + '55'); h.addColorStop(1, q.c + '00'); g.fillStyle = h; g.beginPath(); g.arc(c.x, c.y, r * 2.3, 0, TAU); g.fill(); }

    // Tentáculos: más y más largos con cada nivel
    const n = live ? 9 + c.level * 4 : 9, len = live ? 7 + c.level * 5 : 5;
    g.lineCap = 'round'; g.lineWidth = c.type === 'fortin' ? 7 : 5.5;
    if (c.type === 'fortin') { // púas rectas
      g.fillStyle = q.d; for (let i = 0; i < n; i++) { const a = i / n * TAU, w = 0.13; g.beginPath(); g.moveTo(c.x + Math.cos(a - w) * r, c.y + Math.sin(a - w) * r); g.lineTo(c.x + Math.cos(a) * (r + len + 5), c.y + Math.sin(a) * (r + len + 5)); g.lineTo(c.x + Math.cos(a + w) * r, c.y + Math.sin(a + w) * r); g.fill(); }
    } else {
      const tips = [];
      g.strokeStyle = q.d; g.beginPath();
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + c.i, b = a + (live ? Math.sin(t * 1.4 + i * 1.7 + c.i) * 0.16 : 0), R = r + len;
        g.moveTo(c.x + Math.cos(a) * r * 0.8, c.y + Math.sin(a) * r * 0.8);
        g.quadraticCurveTo(c.x + Math.cos(a) * r * 1.08, c.y + Math.sin(a) * r * 1.08, c.x + Math.cos(b) * R, c.y + Math.sin(b) * R); tips.push(b, R);
      }
      g.stroke(); g.fillStyle = q.c; g.beginPath();
      for (let i = 0; i < tips.length; i += 2) { const x = c.x + Math.cos(tips[i]) * tips[i + 1], y = c.y + Math.sin(tips[i]) * tips[i + 1]; g.moveTo(x + 4, y); g.arc(x, y, 4, 0, TAU); }
      g.fill();
    }
    g.fillStyle = q.d; g.beginPath(); g.arc(c.x, c.y, r, 0, TAU); g.fill();
    g.fillStyle = q.c; g.beginPath(); g.arc(c.x, c.y - r * 0.05, r * 0.84, 0, TAU); g.fill();
    g.fillStyle = q.l; g.globalAlpha = 0.35 + c.flash * 0.4; g.beginPath(); g.ellipse(c.x, c.y - r * 0.32, r * 0.56, r * 0.34, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
    if (c.type === 'vivero') { g.fillStyle = q.d; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + t * 0.5; g.beginPath(); g.arc(c.x + Math.cos(a) * r * 0.55, c.y + Math.sin(a) * r * 0.55, r * 0.13, 0, TAU); g.fill(); } }
    // Yemas: niveles alcanzados y posibles
    for (let i = 0; i < c.maxLevel; i++) {
      const x = c.x + (i - (c.maxLevel - 1) / 2) * 15, on = live && i < c.level;
      g.beginPath(); g.arc(x, c.y, on ? 5.6 : 4.2, 0, TAU);
      if (on) { g.fillStyle = q.d; g.fill(); } else { g.strokeStyle = q.d; g.lineWidth = 1.8; g.stroke(); }
    }
    const arc = (R, k, col, w) => { g.strokeStyle = 'rgba(4,20,30,.45)'; g.lineWidth = w; g.beginPath(); g.arc(c.x, c.y, R, 0, TAU); g.stroke(); g.strokeStyle = col; g.beginPath(); g.arc(c.x, c.y, R, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, k)); g.stroke(); };
    if (c.claim > 0) arc(r + 5, c.claim / c.need, team(c.claimer).c, 6);
    else if (live && c.hp < maxHp(c)) arc(r + 5, c.hp / maxHp(c), '#ffffff', 6);
    else if (live && c.growth > 0) arc(r + 5, c.growth / growCost(c), q.l, 6);
    const goal = this.sim.goal;
    if (goal.type === 'hold' && goal.colony === c.i) this.sim.hold.forEach((h, o) => { if (h > 0) arc(r + 40 + o * 7, h / goal.time, TEAMS[o].c, 5); });
  }

  urchin(u, t) {
    const { g } = this;
    g.strokeStyle = '#120a1f'; g.lineWidth = 4; g.beginPath();
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + t * 0.6, R = u.r * (i % 2 ? 1.25 : 1.02); g.moveTo(u.x, u.y); g.lineTo(u.x + Math.cos(a) * R, u.y + Math.sin(a) * R); }
    g.stroke(); g.fillStyle = '#2a1838'; g.beginPath(); g.arc(u.x, u.y, u.r * 0.66, 0, TAU); g.fill();
    g.fillStyle = '#ff6d4d'; for (const s of [-1, 1]) { g.beginPath(); g.arc(u.x + s * 6, u.y - 2, 3.4, 0, TAU); g.fill(); }
  }

  overlay(ui, t) {
    const { g } = this;
    if (ui.lasso) { g.fillStyle = 'rgba(255,255,255,.1)'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.setLineDash([10, 8]); g.beginPath(); g.arc(ui.lasso.x, ui.lasso.y, ui.lasso.r, 0, TAU); g.fill(); g.stroke(); g.setLineDash([]); }
    if (ui.aim) {
      const { x0, y0, x1, y1, hit } = ui.aim, d = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / d, uy = (y1 - y0) / d;
      g.strokeStyle = '#fff'; g.lineWidth = 5; g.setLineDash([2, 14]); g.lineDashOffset = -t * 40; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]); g.lineDashOffset = 0;
      if (hit) { g.lineWidth = 4; g.beginPath(); g.arc(hit.x, hit.y, hit.r + 16, 0, TAU); g.stroke(); }
      else { g.beginPath(); g.moveTo(x1 - ux * 20 - uy * 14, y1 - uy * 20 + ux * 14); g.lineTo(x1, y1); g.lineTo(x1 - ux * 20 + uy * 14, y1 - uy * 20 - ux * 14); g.stroke(); }
    }
    if (ui.ping && ui.ping.a > 0) { g.globalAlpha = ui.ping.a; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(ui.ping.x, ui.ping.y, 14 + 26 * (1 - ui.ping.a), 0, TAU); g.stroke(); g.globalAlpha = 1; }
    if (ui.hint) { const p = 0.5 + 0.5 * Math.sin(t * 4); g.strokeStyle = '#fff'; g.lineWidth = 5; g.globalAlpha = 0.4 + 0.6 * p; g.beginPath(); g.arc(ui.hint.x, ui.hint.y, ui.hint.r + 26 + p * 10, 0, TAU); g.stroke(); g.globalAlpha = 1; }
  }
}
