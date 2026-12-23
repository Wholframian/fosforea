import { ORBIT, HOVER, GO_POINT, GO_ENTER, NEUTRAL, growCost, maxHp } from './sim.js';

// skill: 0 (fácil) … 3 (experta)
const PROFILE = [
  { every: 5.0, margin: 1.7, keep: 0.45, wait: 14, noise: 0.6 },
  { every: 3.2, margin: 1.4, keep: 0.3, wait: 6, noise: 0.35 },
  { every: 2.0, margin: 1.25, keep: 0.18, wait: 2, noise: 0.15 },
  { every: 1.1, margin: 1.15, keep: 0.1, wait: 0, noise: 0.05 },
];

export class Bot {
  constructor(sim, owner, skill) {
    this.sim = sim; this.o = owner; this.p = PROFILE[skill];
    this.next = this.p.wait + sim.rand() * 2;
    const C = sim.colonies;
    this.dist = C.map(a => C.map(b => sim.route(a.x, a.y, b.x, b.y).d));
  }

  update() {
    if (this.sim.time < this.next || !this.sim.alive[this.o]) return;
    this.next = this.sim.time + this.p.every * (0.8 + this.sim.rand() * 0.4);
    this.think();
  }

  think() {
    const s = this.sim, o = this.o, p = this.p, C = s.colonies, N = C.length;
    const mine = new Float32Array(N), foes = new Float32Array(N), incoming = new Float32Array(N), sent = new Float32Array(N);
    const ids = C.map(() => []);
    for (let i = 0; i < s.n; i++) {
      const st = s.st[i], me = s.own[i] === o;
      let c = s.home[i];
      if (st === HOVER || st === GO_POINT) {
        c = -1; let bd = 1e9;
        const px = st === HOVER ? s.x[i] : s.tx[i], py = st === HOVER ? s.y[i] : s.ty[i];
        for (const k of C) { const d = Math.hypot(k.x - px, k.y - py); if (d < bd && (me || d < 170)) { bd = d; c = k.i; } }
        if (c < 0) continue;
      }
      if (me) {
        if (st === ORBIT || st === HOVER) { mine[c]++; ids[c].push(i); } else sent[c]++;
      } else if (st === GO_ENTER) incoming[c]++;
      else foes[c]++;
    }
    const send = (target, need, mode, frac = 1) => {
      const src = C.filter(c => ids[c.i].length > 2 && (c !== target || mode === 'enter')).sort((a, b) => this.dist[a.i][target.i] - this.dist[b.i][target.i]);
      let left = need;
      for (const c of src) {
        if (left <= 0) break;
        const k = Math.min(Math.floor(ids[c.i].length * frac), Math.ceil(left));
        if (k > 0) { s.orderColony(ids[c.i].splice(0, k), target, mode); left -= k; }
      }
    };
    const own = C.filter(c => c.owner === o);
    let total = 0; for (let i = 0; i < N; i++) total += ids[i].length;

    // 1. Defender y curar
    for (const c of own) {
      const danger = incoming[c.i] + foes[c.i] - mine[c.i] - sent[c.i];
      if (danger > 4) { const k = Math.min(danger * 1.2, total * 0.7); send(c, k, 'gather'); total -= k; }
      else if (c.hp < maxHp(c) * 0.8 && incoming[c.i] < 3 && ids[c.i].length > 6) send(c, maxHp(c) - c.hp, 'enter', 0.6);
    }

    const full = s.count[o] > s.cap(o) * 0.85;
    const free = total * (full ? 1 : 1 - p.keep);

    // 2. Evaluar expansión, ataque o crecimiento
    let best = null, score = 0;
    for (const c of C) {
      let need, value, enter = true;
      let d = 1e9;
      for (const a of C) if (ids[a.i].length > 4 || a.owner === o) d = Math.min(d, a === c ? 0 : this.dist[a.i][c.i]);
      if (c.owner === o) {
        if (c.level >= c.maxLevel || incoming[c.i] > 6) continue;
        need = growCost(c) - c.growth + (maxHp(c) - c.hp) - sent[c.i]; value = 1.05;
      } else if (c.owner === NEUTRAL) {
        need = c.need + (c.claimer === o ? -c.claim : c.claim) + foes[c.i] * p.margin - sent[c.i];
        value = 1 + (c.maxLevel - 1) * 0.35;
      } else {
        need = (foes[c.i] + c.hp + c.need) * p.margin + 6 - sent[c.i];
        value = 1.5 + c.level * 0.6 + (c.owner === 0 ? 0.1 : 0);
        if (full) value *= 1.6;
      }
      if (c.type === 'vivero') value *= 1.3;
      if (c.type === 'fortin' && c.owner !== o && c.owner >= 0) need += 15 * c.level;
      if (s.goal.type === 'hold' && s.goal.colony === c.i && c.owner !== o) value *= 2.6;
      if (need <= 1) continue;
      if (need > free && !(full && c.owner >= 0 && c.owner !== o && need < free * 1.3)) continue;
      const sc = value / (need + 12 + d * 0.09) * (1 + (s.rand() - 0.5) * 2 * p.noise);
      if (sc > score) { score = sc; best = { c, need }; }
    }
    if (best) send(best.c, Math.min(best.need + 2, free), 'enter');
    else if (!own.length && total) { // sin colonias: jugárselo todo a la neutral más cercana
      const c = C.filter(c => c.owner === NEUTRAL)[0]; if (c) send(c, total, 'enter');
    }
  }
}
