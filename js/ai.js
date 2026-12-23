import { ORBIT, HOVER, GO_POINT, GO_ENTER, GO_HUNT, NEUTRAL, KINDS, CORAZA, ESPINA, growCost, maxHp, rateOf, SIZES } from './sim.js';

// skill: 0 (fácil) … 3 (experta). Ninguna hace trampas: ven y producen lo mismo que tú.
// every: segundos entre decisiones · acts: decisiones por turno · margin: superioridad que exige
// keep: reserva en casa · sync: coordina las llegadas · smart: anticipa refuerzos, espera, se retira
const PROFILE = [
  { every: 5, acts: 1, margin: 1.6, keep: 0.4, wait: 12, noise: 0.6 },
  { every: 3, acts: 1, margin: 1.4, keep: 0.25, wait: 5, noise: 0.3 },
  { every: 2.8, acts: 1, margin: 1.4, keep: 0.25, wait: 3, noise: 0.25, smart: true },
  { every: 0.9, acts: 2, margin: 1.22, keep: 0.05, wait: 0, noise: 0, sync: true, smart: true },
];
const PACE = 66; // velocidad media de crucero
const val = (s, i) => KINDS[s.kind[i]].val * (0.4 + 0.6 * s.hp[i] / KINDS[s.kind[i]].hp);

export class Bot {
  constructor(sim, owner, skill) {
    this.sim = sim; this.o = owner; this.skill = skill; this.p = PROFILE[skill];
    this.next = sim.time + this.p.wait + sim.rand() * 1.5;
    this.plans = []; // envíos aplazados para que todos lleguen a la vez
    this.dist = sim.colonies.map(a => sim.colonies.map(b => sim.route(a.x, a.y, b.x, b.y).d));
  }
  dump() { return { o: this.o, skill: this.skill, next: this.next, plans: this.plans.map(p => ({ ...p })) }; }
  static from(sim, d) { const seed = sim.seed, b = new Bot(sim, d.o, d.skill); sim.seed = seed; b.next = d.next; b.plans = d.plans; return b; }

  update() {
    const s = this.sim;
    if (!s.alive[this.o] || s.winner !== null) return;
    if (this.plans.length) {
      const due = this.plans.filter(p => p.at <= s.time);
      if (due.length) {
        this.plans = this.plans.filter(p => p.at > s.time);
        for (const p of due) this.launch(p.from, p.to, p.v, p.mode);
      }
    }
    if (s.time < this.next) return;
    this.next = s.time + this.p.every * (0.8 + s.rand() * 0.4);
    this.think();
  }

  // Envía unidades por valor v desde una colonia; las corazas abren paso y las espinas se quedan si pueden
  launch(from, to, v, mode) {
    const s = this.sim, ids = [], c = s.colonies[to];
    for (let i = 0; i < s.n; i++) if (s.own[i] === this.o && !s.dead[i] && s.st[i] <= HOVER && this.near(i) === from) ids.push(i);
    const rank = k => k === CORAZA ? 0 : k === ESPINA ? 2 : 1;
    ids.sort((a, b) => rank(s.kind[a]) - rank(s.kind[b]) || s.uid[a] - s.uid[b]);
    const go = [];
    for (const i of ids) { if (v <= 0.01) break; go.push(i); v -= KINDS[s.kind[i]].val; }
    if (go.length) s.orderColony(go, c, mode);
  }
  near(i) {
    const s = this.sim;
    if (s.st[i] === ORBIT) return s.home[i];
    const x = s.st[i] === HOVER ? s.x[i] : s.tx[i], y = s.st[i] === HOVER ? s.y[i] : s.ty[i];
    let b = -1, bd = 1e9;
    for (const c of s.colonies) { const a = c.x - x, e = c.y - y, d = a * a + e * e; if (d < bd) { bd = d; b = c.i; } }
    return b;
  }

  magic(foeIn, foe, sent, friend, hostile) {
    const s = this.sim, o = this.o, e = s.energy[o], C = s.colonies;
    if (e >= 45) for (const c of C) if (friend(c) && !c.shield && foeIn[c.i] > c.hp * 0.8 && foeIn[c.i] > 14) {
      let hit = false; // solo si el golpe está a punto de llegar
      for (let i = 0; i < s.n && !hit; i++) if (s.st[i] === GO_ENTER && s.home[i] === c.i && s.foes(s.own[i], o)) { const a = s.x[i] - c.x, b = s.y[i] - c.y; hit = a * a + b * b < 130 * 130; }
      if (hit) return void s.cast(o, 'escudo', c.x, c.y);
    }
    if (e >= 60) for (const c of C) { // estallido sobre la mayor concentración
      let n = 0, x = 0, y = 0;
      if (hostile(c) && sent[c.i] > 12 && foe[c.i] > 26) return void s.cast(o, 'estallido', c.x, c.y);
      if (friend(c) && foeIn[c.i] > 26) {
        for (let i = 0; i < s.n; i++) if (s.st[i] === GO_ENTER && s.home[i] === c.i && s.foes(s.own[i], o)) { n++; x += s.x[i]; y += s.y[i]; }
        if (n > 20) return void s.cast(o, 'estallido', x / n, y / n);
      }
    }
    if (e >= 85 && C.some(c => hostile(c) && sent[c.i] > 25)) s.cast(o, 'oleada');
  }

  think() {
    const s = this.sim, o = this.o, p = this.p, C = s.colonies, N = C.length, zero = () => new Array(N).fill(0);
    const mine = zero(), ally = zero(), foe = zero(), foeIn = zero(), foeEta = new Array(N).fill(99), sent = zero(), allyIn = zero();
    for (let i = 0; i < s.n; i++) {
      if (s.dead[i]) continue;
      const v = val(s, i), st = s.st[i], q = s.own[i], enemy = s.foes(q, o);
      if (st === GO_HUNT) continue;
      if (st <= HOVER || st === GO_POINT) { const c = this.near(i); (q === o ? mine : enemy ? foe : ally)[c] += v; continue; }
      const c = s.home[i];
      if (q === o) sent[c] += v;
      else if (!enemy) allyIn[c] += v;
      else if (st === GO_ENTER || (C[c].owner >= 0 && s.foes(C[c].owner, o))) {
        if (st === GO_ENTER) foeIn[c] += v; else foe[c] += v;
        foeEta[c] = Math.min(foeEta[c], s.route(s.x[i], s.y[i], C[c].x, C[c].y).d / KINDS[s.kind[i]].speed);
      }
    }
    for (const q of this.plans) { sent[q.to] += q.v; mine[q.from] -= q.v; }
    const friend = c => c.owner >= 0 && !s.foes(c.owner, o), hostile = c => c.owner >= 0 && s.foes(c.owner, o);
    const free = zero(), D = this.dist;

    // 1. Cuánto puede salir de cada colonia, y defensa de las amenazadas
    const calls = [];
    for (const c of C) {
      const i = c.i;
      if (mine[i] <= 0 && c.owner !== o) continue;
      let lock = 0;
      if (friend(c)) {
        const def = mine[i] + ally[i] + sent[i] + allyIn[i];
        lock = Math.min(mine[i], foeIn[i] * 1.1);
        const eta = Math.min(foeEta[i], 12), gap = foeIn[i] * 1.15 - def - rateOf(c) * eta * 0.8;
        if (gap > 2) calls.push({ c, gap, eta });
        // reserva según el enemigo más peligroso de los alrededores
        let risk = 0;
        for (const e of C) if (hostile(e) && D[e.i][i] < 520) risk = Math.max(risk, foe[e.i] * (1 - D[e.i][i] / 700));
        lock = Math.max(lock, risk * p.keep, mine[i] * (p.smart ? 0 : p.keep));
      }
      free[i] = Math.max(0, mine[i] - lock);
    }
    const total = () => free.reduce((a, b) => a + b, 0);
    // Reúne valor v para el objetivo desde las colonias más cercanas
    const send = (c, v, mode, sync) => {
      const src = C.filter(k => free[k.i] > 1.5 && (k !== c || mode === 'enter')).sort((a, b) => D[a.i][c.i] - D[b.i][c.i] || a.i - b.i);
      const use = []; let left = v;
      for (const k of src) { if (left <= 0) break; const q = Math.min(free[k.i], left); use.push([k.i, q]); free[k.i] -= q; mine[k.i] -= q; left -= q; }
      const far = use.reduce((m, [k]) => Math.max(m, D[k][c.i]), 0);
      for (const [k, q] of use) {
        const delay = sync ? Math.min(9, (far - D[k][c.i]) / PACE) : 0;
        if (delay > 0.8) this.plans.push({ at: s.time + delay, from: k, to: c.i, v: q, mode }); else this.launch(k, c.i, q, mode);
      }
      sent[c.i] += v - Math.max(0, left);
    };
    calls.sort((a, b) => b.c.level - a.c.level || a.gap - b.gap);
    for (const { c, gap, eta } of calls) {
      let reach = 0;
      for (const k of C) if (k !== c && D[k.i][c.i] / PACE < eta + 5) reach += free[k.i];
      if (p.smart && reach < gap * 0.6) continue; // imposible de salvar: mejor contraatacar
      send(c, gap + 2, 'gather');
    }

    // 2. Retirada: ataques que ya no pueden prosperar
    if (p.smart) for (const c of C) if (hostile(c) && sent[c.i] > 3) {
      if (sent[c.i] + allyIn[c.i] < (foe[c.i] + c.hp * 0.5) * 0.75) {
        this.plans = this.plans.filter(q => q.to !== c.i);
        const home = C.filter(friend).sort((a, b) => D[a.i][c.i] - D[b.i][c.i] || a.i - b.i)[0];
        if (home) { const ids = []; for (let i = 0; i < s.n; i++) if (s.own[i] === o && s.st[i] === GO_ENTER && s.home[i] === c.i) ids.push(i); s.orderColony(ids, home, 'gather'); sent[c.i] = 0; }
      }
    }

    // Poderes
    if (s.level.powers && this.skill > 0) this.magic(foeIn, foe, sent, friend, hostile);

    // Jefe: golpearlo con fuerza suficiente mientras esté expuesto
    if (s.bossOpen && s.foes(o, s.boss.o)) {
      const have = total(), b = s.boss;
      if (have > Math.min(45, b.hp * 0.6 + 5)) {
        const ids = []; for (let i = 0; i < s.n; i++) if (s.own[i] === o && !s.dead[i] && s.st[i] <= HOVER && free[this.near(i)] > 8 && s.rand() < 0.75) ids.push(i);
        s.orderHunt(ids); free.fill(0);
      }
    }

    // 3. Expansión, ataque y crecimiento: lo que más rinde por unidad gastada
    const full = s.pop[o] > s.cap(o) * 0.85, power = new Array(4).fill(0);
    for (const c of C) if (c.owner >= 0) power[c.owner] += 25 * c.level;
    for (let q = 0; q < s.owners; q++) power[q] += s.pop[q];
    const horizon = 75, goal = s.goal;
    for (let act = 0; act < p.acts; act++) {
      const have = total(); if (have < 4) break;
      let best = null, bs = 0, wish = 0;
      for (const c of C) {
        const i = c.i; let d = 1e9;
        for (const k of C) if (free[k.i] > 3) d = Math.min(d, k === c ? 0 : D[k.i][i]);
        if (d > 1e8) continue;
        const eta = d / PACE + 2;
        let need, gain;
        if (friend(c)) {
          if (foeIn[i] > 6 || (c.owner !== o && c.hp >= maxHp(c))) continue;
          const heal = maxHp(c) - c.hp;
          if (c.level < c.maxLevel && c.owner === o) { need = growCost(c) - c.growth + heal - sent[i]; gain = (rateOf(c, c.level + 1) - rateOf(c)) * horizon; }
          else if (heal > 8) { need = heal - sent[i]; gain = heal * 0.8; } else continue;
        } else if (c.owner === NEUTRAL) {
          const own = c.claimer !== NEUTRAL && c.claim > 0 && !s.foes(c.claimer, o);
          need = c.need + (own ? -c.claim : c.claim) - sent[i] - allyIn[i] + foe[i] * p.margin;
          if (p.smart && foeIn[i] > 5) need += foeIn[i] * 0.9;
          gain = rateOf(c) * horizon + 12;
        } else {
          const def = foe[i] + (p.smart ? rateOf(c) * eta : 0);
          need = def * p.margin + c.hp + c.level * 11 * SIZES[c.maxLevel].cost + 4 - sent[i] - allyIn[i] * 0.8;
          if (c.type === 'fortin') need += 10 + 8 * c.level;
          gain = rateOf(c) * horizon * 1.7 + 15;
          // rematar al débil y frenar al que va ganando
          if (s.owners > 2) { const q = power[c.owner], top = Math.max(...power); gain *= q === top && q > power[o] ? 1.25 : q < power[o] * 0.5 ? 1.3 : 1; }
          if (full) gain *= 1.8;
        }
        if (goal.type === 'hold' && goal.colony === i && !friend(c)) gain = gain * 2 + 60;
        if (goal.type === 'survive' && s.teams[o] !== s.teams[0] && c.owner === 0) gain *= 1.4;
        if (need <= 1) continue;
        const sc = gain / (need + 8 + d * 0.07) * (1 + (s.rand() - 0.5) * 2 * p.noise);
        wish = Math.max(wish, need < have * 1.8 ? sc : 0);
        if (need <= have * (full && hostile(c) ? 1.25 : 1) && sc > bs) { bs = sc; best = { c, need }; }
      }
      if (!best || (p.smart && !full && bs < wish * 0.55)) break; // ahorra para algo mejor
      send(best.c, Math.min(best.need + 1.5, have), 'enter', p.sync && hostile(best.c));
    }
  }
}
