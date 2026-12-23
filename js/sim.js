// Simulación pura (sin DOM): se puede ejecutar en el navegador o en Node para pruebas.
export const STEP = 1 / 30;
export const MAX_UNITS = 2200;
export const MAX_OWNERS = 4;
export const NEUTRAL = -1;
// Estados de una larva
export const ORBIT = 0, HOVER = 1, GO_POINT = 2, GO_ENTER = 3, GO_GATHER = 4;

const UNIT_SPEED = 72;
const HIT = 9;
const CELL = 26;
const CLAIM_BY_MAX = [0, 16, 26, 40];
const GROW_COST = [0, 40, 80];
const FORT_RANGE = 125;

export const growCost = c => GROW_COST[c.level] || 0;
export const maxHp = c => (c.type === 'vivero' ? 18 : 30) + 25 * (c.level - 1) + (c.type === 'fortin' ? 25 : 0);
export const fortRange = FORT_RANGE;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Sim {
  constructor(level, seed = 1) {
    this.level = level;
    this.w = level.w || 900;
    this.h = level.h || 1400;
    this.rand = rng(seed);
    this.time = 0;
    this.events = [];
    this.result = null; // 'win' | 'lose'
    this.owners = level.owners;
    this.prod = level.prod || [1, 1, 1, 1];
    this.goal = level.goal || { type: 'conquer' };
    this.hold = new Float32Array(MAX_OWNERS);
    this.alive = Array.from({ length: MAX_OWNERS }, (_, i) => i < this.owners);
    this.stats = { made: 0, lost: 0, captured: 0 };

    this.colonies = level.colonies.map(([x, y, max, owner = NEUTRAL, type = 'normal', lvl = 1], i) => {
      const c = { i, x, y, maxLevel: max, owner, type, level: lvl, r: 25 + max * 7, hp: 0, growth: 0,
        claim: 0, claimer: NEUTRAL, need: CLAIM_BY_MAX[max], spawn: this.rand(), cool: 0, flash: 0 };
      c.hp = maxHp(c);
      return c;
    });
    this.currents = level.currents || [];   // {x,y,r,ax,ay}
    this.inks = level.inks || [];           // {x,y,r}
    this.gates = (level.gates || []).map(([ax, ay, bx, by]) => ({ ax, ay, bx, by }));
    this.urchins = (level.urchins || []).map(u => ({ path: u.path, speed: u.speed || 40, r: u.r || 26,
      x: u.path[0][0], y: u.path[0][1], k: 1, cool: 0 }));

    const F = () => new Float32Array(MAX_UNITS);
    this.n = 0;
    this.x = F(); this.y = F(); this.vx = F(); this.vy = F(); this.tx = F(); this.ty = F(); this.ph = F();
    this.own = new Uint8Array(MAX_UNITS); this.st = new Uint8Array(MAX_UNITS);
    this.sel = new Uint8Array(MAX_UNITS); this.dead = new Uint8Array(MAX_UNITS);
    this.home = new Int16Array(MAX_UNITS); this.via = new Int8Array(MAX_UNITS);
    this.count = new Int32Array(MAX_OWNERS);

    this.gw = Math.ceil(this.w / CELL) + 2; this.gh = Math.ceil(this.h / CELL) + 2;
    this.head = new Int32Array(this.gw * this.gh * MAX_OWNERS);
    this.next = new Int32Array(MAX_UNITS);
    this.mask = new Uint8Array(this.gw * this.gh);

    const start = level.start || [30, 30, 30, 30];
    const first = {};
    for (const c of this.colonies) if (c.owner >= 0 && !first[c.owner]) {
      first[c.owner] = 1;
      for (let k = 0; k < start[c.owner]; k++) this.spawn(c);
    }
  }

  cap(o) {
    let l = 0;
    for (const c of this.colonies) if (c.owner === o) l += c.level;
    return Math.min(MAX_UNITS / 4 - 20, 60 + 60 * l);
  }

  spawn(c) {
    if (this.n >= MAX_UNITS) return;
    const i = this.n++, a = this.rand() * 6.283, d = c.r * 0.6;
    this.x[i] = c.x + Math.cos(a) * d; this.y[i] = c.y + Math.sin(a) * d;
    this.vx[i] = Math.cos(a) * 60; this.vy[i] = Math.sin(a) * 60;
    this.own[i] = c.owner; this.st[i] = ORBIT; this.home[i] = c.i; this.via[i] = -1;
    this.sel[i] = 0; this.dead[i] = 0; this.ph[i] = this.rand() * 6.283;
    this.count[c.owner]++;
    if (c.owner === 0) this.stats.made++;
  }

  colonyAt(x, y, pad = 0) {
    let best = null, bd = 1e9;
    for (const c of this.colonies) {
      const d = Math.hypot(c.x - x, c.y - y) - c.r - pad;
      if (d < 0 && d < bd) { bd = d; best = c; }
    }
    return best;
  }

  // Mejor ruta: directa (-1) o a través de un remolino (2*i ó 2*i+1)
  route(x, y, tx, ty) {
    let best = Math.hypot(tx - x, ty - y), via = -1;
    this.gates.forEach((g, i) => {
      const d1 = Math.hypot(g.ax - x, g.ay - y) + Math.hypot(tx - g.bx, ty - g.by) + 20;
      const d2 = Math.hypot(g.bx - x, g.by - y) + Math.hypot(tx - g.ax, ty - g.ay) + 20;
      if (d1 < best) { best = d1; via = i * 2; }
      if (d2 < best) { best = d2; via = i * 2 + 1; }
    });
    return { d: best, via };
  }

  // Envía larvas (lista de índices) a un punto o colonia.
  // mode: 'enter' (alimentar / atacar) o 'gather' (agruparse alrededor).
  orderColony(ids, c, mode = 'enter') {
    for (const i of ids) {
      this.st[i] = mode === 'enter' ? GO_ENTER : GO_GATHER;
      this.home[i] = c.i;
      this.tx[i] = c.x; this.ty[i] = c.y;
      this.via[i] = this.route(this.x[i], this.y[i], c.x, c.y).via;
    }
  }

  orderPoint(ids, x, y) {
    const R = Math.sqrt(ids.length) * 3.6;
    for (const i of ids) {
      const a = this.rand() * 6.283, d = Math.sqrt(this.rand()) * R;
      this.tx[i] = Math.min(this.w - 6, Math.max(6, x + Math.cos(a) * d));
      this.ty[i] = Math.min(this.h - 6, Math.max(6, y + Math.sin(a) * d));
      this.st[i] = GO_POINT; this.home[i] = -1;
      this.via[i] = this.route(this.x[i], this.y[i], x, y).via;
    }
  }

  // Toque genérico del jugador
  order(ids, x, y) {
    const c = this.colonyAt(x, y, 10);
    if (c) { this.orderColony(ids, c, 'enter'); return c; }
    const near = this.colonyAt(x, y, 55);
    if (near && near.owner === this.own[ids[0]]) { this.orderColony(ids, near, 'gather'); return near; }
    this.orderPoint(ids, x, y);
    return null;
  }

  // Quien iba de camino a esta colonia pasa a orbitarla en vez de sacrificarse.
  release(c, o) {
    for (let i = 0; i < this.n; i++)
      if (this.st[i] === GO_ENTER && this.home[i] === c.i && this.own[i] === o) this.st[i] = GO_GATHER;
  }

  kill(i, quiet) {
    if (this.dead[i]) return;
    this.dead[i] = 1;
    this.count[this.own[i]]--;
    if (this.own[i] === 0 && !quiet) this.stats.lost++;
    if (!quiet) this.events.push({ t: 'pop', x: this.x[i], y: this.y[i], o: this.own[i] });
  }

  arrive(i, c) {
    const o = this.own[i];
    if (c.owner === o) {
      const m = maxHp(c);
      if (c.hp < m) { c.hp = Math.min(m, c.hp + 1); this.kill(i, true); c.flash = 1; }
      else if (c.level < c.maxLevel) {
        c.growth++; this.kill(i, true); c.flash = 1;
        this.events.push({ t: 'feed', x: c.x, y: c.y, o, k: c.growth / growCost(c) });
        if (c.growth >= growCost(c)) {
          c.level++; c.growth = 0; c.hp = maxHp(c);
          this.events.push({ t: 'level', x: c.x, y: c.y, o, c });
          this.release(c, o);
        }
      } else this.st[i] = ORBIT;
    } else if (c.owner === NEUTRAL) {
      this.kill(i, true); c.flash = 1;
      if (c.claimer === o || c.claim <= 0) {
        c.claimer = o; c.claim++;
        this.events.push({ t: 'feed', x: c.x, y: c.y, o, k: c.claim / c.need });
        if (c.claim >= c.need) {
          c.owner = o; c.claim = 0; c.claimer = NEUTRAL; c.level = 1; c.growth = 0; c.hp = maxHp(c); c.spawn = 0;
          if (o === 0) this.stats.captured++;
          this.events.push({ t: 'capture', x: c.x, y: c.y, o, c });
          this.release(c, o);
        }
      } else c.claim--;
    } else {
      this.kill(i); c.hp--; c.flash = 1;
      if (c.hp <= 0) {
        const old = c.owner;
        c.owner = NEUTRAL; c.level = 1; c.growth = 0; c.claim = 0; c.claimer = NEUTRAL;
        this.events.push({ t: 'fall', x: c.x, y: c.y, o: old, by: o, c });
      }
    }
  }

  step() {
    if (this.result) return;
    const dt = STEP;
    this.time += dt;
    const t = this.time, { x, y, vx, vy, tx, ty, own, st, home, via, ph, dead } = this;

    for (const c of this.colonies) {
      c.flash = Math.max(0, c.flash - dt * 4);
      if (c.owner < 0) continue;
      const rate = 0.75 * c.level * (c.type === 'vivero' ? 1.7 : c.type === 'fortin' ? 0.6 : 1) * this.prod[c.owner];
      c.spawn += rate * dt;
      while (c.spawn >= 1) { c.spawn--; if (this.count[c.owner] < this.cap(c.owner)) this.spawn(c); }
    }

    // Rejilla espacial por bando
    const { gw, gh, head, next, mask } = this, cells = gw * gh;
    head.fill(-1); mask.fill(0);
    const cellOf = i => {
      const cx = Math.min(gw - 1, Math.max(0, (x[i] / CELL | 0) + 1)), cy = Math.min(gh - 1, Math.max(0, (y[i] / CELL | 0) + 1));
      return cy * gw + cx;
    };
    for (let i = 0; i < this.n; i++) {
      const k = cellOf(i), h = own[i] * cells + k;
      next[i] = head[h]; head[h] = i; mask[k] |= 1 << own[i];
    }

    const n0 = this.n;
    for (let i = 0; i < n0; i++) {
      if (dead[i]) continue;
      const o = own[i];
      // Combate: busca el enemigo más cercano en las celdas vecinas
      let foe = -1, fd = CELL * CELL;
      const k = cellOf(i), kx = k % gw, ky = k / gw | 0;
      for (let yy = Math.max(0, ky - 1); yy <= Math.min(gh - 1, ky + 1); yy++)
        for (let xx = Math.max(0, kx - 1); xx <= Math.min(gw - 1, kx + 1); xx++) {
          const kk = yy * gw + xx, m = mask[kk] & ~(1 << o);
          if (!m) continue;
          for (let q = 0; q < this.owners; q++) if (m >> q & 1)
            for (let j = head[q * cells + kk]; j >= 0; j = next[j]) {
              if (dead[j]) continue;
              const d = (x[j] - x[i]) ** 2 + (y[j] - y[i]) ** 2;
              if (d < fd) { fd = d; foe = j; }
            }
        }
      if (foe >= 0 && fd < HIT * HIT) { this.kill(i); this.kill(foe); continue; }

      let gx, gy, sp = UNIT_SPEED, turn = 5;
      const s = st[i];
      if (s === ORBIT) {
        const c = this.colonies[home[i]], w = ph[i];
        const R = c.r + 16 + 30 * (0.5 + 0.5 * Math.sin(w * 7.3)), a = w + t * (0.45 + 0.2 * Math.sin(w * 3.1));
        gx = c.x + Math.cos(a) * R; gy = c.y + Math.sin(a) * R;
      } else if (s === HOVER) {
        gx = tx[i] + Math.cos(t * 1.3 + ph[i]) * 7; gy = ty[i] + Math.sin(t * 1.1 + ph[i] * 2) * 7;
      } else if (via[i] >= 0) {
        const g = this.gates[via[i] >> 1], fwd = !(via[i] & 1);
        gx = fwd ? g.ax : g.bx; gy = fwd ? g.ay : g.by;
        if ((gx - x[i]) ** 2 + (gy - y[i]) ** 2 < 24 * 24) {
          const ox = fwd ? g.bx : g.ax, oy = fwd ? g.by : g.ay, a = ph[i];
          x[i] = ox + Math.cos(a) * 16; y[i] = oy + Math.sin(a) * 16; via[i] = -1;
          this.events.push({ t: 'gate', x: ox, y: oy, o });
          continue;
        }
      } else {
        gx = tx[i]; gy = ty[i];
        const d = Math.hypot(gx - x[i], gy - y[i]);
        if (s === GO_POINT) { if (d < 8) st[i] = HOVER; }
        else {
          const c = this.colonies[home[i]];
          if (s === GO_GATHER) { if (d < c.r + 45) st[i] = ORBIT; }
          else if (d < c.r) { this.arrive(i, c); if (dead[i]) continue; }
        }
      }
      if (foe >= 0 && s <= HOVER) { gx = x[foe]; gy = y[foe]; turn = 9; }

      let dx = gx - x[i], dy = gy - y[i];
      const d = Math.hypot(dx, dy) || 1;
      if (s <= HOVER && foe < 0) sp = Math.min(sp, d * 3);
      for (const k of this.inks) if ((x[i] - k.x) ** 2 + (y[i] - k.y) ** 2 < k.r * k.r) { sp *= 0.42; break; }
      dx = dx / d * sp; dy = dy / d * sp;
      if (s > HOVER) { // ligera ondulación al nadar
        const w = Math.sin(t * 5 + ph[i] * 4) * 0.22;
        const ex = dx - dy * w; dy = dy + dx * w; dx = ex;
        for (const k of this.currents) if ((x[i] - k.x) ** 2 + (y[i] - k.y) ** 2 < k.r * k.r) { dx += k.ax; dy += k.ay; }
      }
      const f = Math.min(1, turn * dt);
      vx[i] += (dx - vx[i]) * f; vy[i] += (dy - vy[i]) * f;
      x[i] = Math.min(this.w, Math.max(0, x[i] + vx[i] * dt));
      y[i] = Math.min(this.h, Math.max(0, y[i] + vy[i] * dt));
    }

    for (const c of this.colonies) if (c.type === 'fortin' && c.owner >= 0) {
      c.cool -= dt;
      if (c.cool > 0) continue;
      let best = -1, bd = FORT_RANGE ** 2;
      for (let i = 0; i < this.n; i++) if (own[i] !== c.owner && !dead[i]) {
        const d = (x[i] - c.x) ** 2 + (y[i] - c.y) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0) { this.events.push({ t: 'zap', x: c.x, y: c.y, tx: x[best], ty: y[best], o: c.owner }); this.kill(best); c.cool = 0.6 / c.level; }
    }

    for (const u of this.urchins) {
      const [px, py] = u.path[u.k], d = Math.hypot(px - u.x, py - u.y);
      if (d < 3) u.k = (u.k + 1) % u.path.length;
      else { u.x += (px - u.x) / d * u.speed * dt; u.y += (py - u.y) / d * u.speed * dt; }
      u.cool -= dt;
      if (u.cool <= 0) for (let i = 0; i < this.n; i++)
        if (!dead[i] && (x[i] - u.x) ** 2 + (y[i] - u.y) ** 2 < (u.r + 5) ** 2) { this.kill(i); u.cool = 0.09; break; }
    }

    for (let i = this.n - 1; i >= 0; i--) if (dead[i]) this.removeAt(i);
    this.judge(dt);
  }

  removeAt(i) {
    const j = --this.n;
    if (i !== j) for (const a of [this.x, this.y, this.vx, this.vy, this.tx, this.ty, this.ph, this.own, this.st, this.sel, this.home, this.via, this.dead]) a[i] = a[j];
    this.dead[j] = 0;
  }

  judge(dt) {
    const has = new Array(MAX_OWNERS).fill(0);
    for (const c of this.colonies) if (c.owner >= 0) has[c.owner]++;
    for (let o = 0; o < this.owners; o++) if (this.alive[o] && !has[o] && this.count[o] < 12) {
      this.alive[o] = false;
      for (let i = 0; i < this.n; i++) if (this.own[i] === o) this.kill(i);
      this.events.push({ t: 'out', o });
    }
    const g = this.goal;
    if (!this.alive[0]) { this.result = 'lose'; return; }
    if (!this.alive.some((a, i) => a && i > 0)) { this.result = 'win'; return; }
    if (g.type === 'survive' && this.time >= g.time) this.result = 'win';
    if (g.type === 'hold') {
      const o = this.colonies[g.colony].owner;
      if (o >= 0) {
        this.hold[o] += dt;
        if (this.hold[o] >= g.time) this.result = o === 0 ? 'win' : 'lose';
      }
    }
  }
}
