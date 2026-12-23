// Simulación pura (sin DOM) y determinista: con la misma semilla y las mismas
// órdenes da exactamente el mismo resultado en cualquier dispositivo. El modo en
// línea depende de ello, así que aquí no se usan Math.sin, Math.hypot ni Math.random.
export const STEP = 1 / 30;
export const MAX_UNITS = 2400;
export const MAX_OWNERS = 4;
export const NEUTRAL = -1;
// Estados de una unidad
export const ORBIT = 0, HOVER = 1, GO_POINT = 2, GO_ENTER = 3, GO_GATHER = 4, GO_HUNT = 5;

// Unidades. val: cuánto aporta al entrar en una colonia (y cuánto ocupa de población).
export const KINDS = [
  { name: 'Larva', speed: 72, hp: 2, atk: 2, val: 1, rate: 1, hit: 10 },
  { name: 'Dardo', speed: 118, hp: 2, atk: 2, val: 0.8, rate: 1.1, hit: 10 },
  { name: 'Coraza', speed: 50, hp: 8, atk: 2, val: 3.5, rate: 0.29, hit: 14 },
  { name: 'Espina', speed: 62, hp: 2, atk: 2, val: 1.5, rate: 0.55, hit: 10, range: 95, shot: 2, every: 1.1 },
];
export const LARVA = 0, DARDO = 1, CORAZA = 2, ESPINA = 3;
// Colonias: qué cría cada tipo
export const TYPES = {
  normal: { name: 'Anémona', kind: LARVA, rate: 1, hp: 0 },
  vivero: { name: 'Medusa', kind: DARDO, rate: 1, hp: -8 },
  concha: { name: 'Concha', kind: CORAZA, rate: 1, hp: 12 },
  espinar: { name: 'Espinar', kind: ESPINA, rate: 1, hp: 0 },
  fortin: { name: 'Fortín', kind: LARVA, rate: 0.6, hp: 25 },
};
// Tamaños: cuanto mayor es la colonia, más cría, más aguanta y más cuesta tomarla y mejorarla.
// El tamaño marca también su nivel máximo.
export const SIZES = [null,
  { name: 'Pequeña', r: 23, rate: 0.7, hp: 0.7, cost: 0.7 },
  { name: 'Mediana', r: 34, rate: 1, hp: 1, cost: 1 },
  { name: 'Grande', r: 46, rate: 1.35, hp: 1.35, cost: 1.3 },
  { name: 'Gigante', r: 60, rate: 1.75, hp: 1.8, cost: 1.65 },
];
// Poderes: gastan energía, que se recupera sola y con las perlas.
export const POWERS = {
  oleada: { name: 'Oleada', cost: 40, time: 8 },
  escudo: { name: 'Escudo', cost: 45, time: 10 },
  estallido: { name: 'Estallido', cost: 60, r: 95, dmg: 6 },
};
// Jefes: luchan junto al bando 1. trick: su truco; every: cada cuántos segundos lo usa.
export const BOSSES = {
  ermitano: { name: 'Don Pinzón', r: 58, speed: 20, bite: 1.8, eat: 0.7, trick: 'caparazon', every: 13, hint: 'Cuando se encierra en su concha no le haces daño. Espera a que salga.' },
  anguila: { name: 'Voltaria', r: 50, speed: 32, bite: 1.5, eat: 0.9, trick: 'descarga', every: 9, hint: 'Cada pocos segundos suelta una descarga. Atácala en oleadas, no con goteo.' },
  pulpo: { name: 'Tía Tinta', r: 60, speed: 24, bite: 1.6, eat: 0.8, trick: 'tinta', every: 10, hint: 'Deja manchas de tinta que frenan y aparece junto a tus colonias sin avisar.' },
  reina: { name: 'Reina Púa', r: 58, speed: 18, bite: 1.6, eat: 0.8, trick: 'camada', every: 11, hint: 'Suelta camadas de dardos contra tus colonias. No las dejes vacías.' },
  rape: { name: 'Fauce', r: 74, speed: 22, bite: 2, eat: 0.6, trick: 'remolino', every: 13, hint: 'Aspira todo lo que tiene cerca y suelta crías. Golpéalo después de aspirar.' },
};
const GARRISON = 8, ROUTE_EVERY = 45; // rutas automáticas: reserva que se queda y pasos entre envíos
const PEARL_EVERY = 28, PEARL_GAIN = 30, ENERGY_RATE = 0.8;
const RATE = [0, 0.8, 1.4, 1.9, 2.3];
const GROW = [0, 40, 75, 120];
const NEED = [0, 18, 32, 48, 66];
const CELL = 26;
export const fortRange = 125;
const ALERT = 150, PIN = 24; // distancia a la que sale la defensa, y a la que un defensor frena a un atacante

export const rateOf = (c, level = c.level) => RATE[level] * SIZES[c.maxLevel].rate * TYPES[c.type].rate; // valor por segundo aproximado
export const growCost = c => c.level < c.maxLevel ? Math.round(GROW[c.level] * SIZES[c.maxLevel].cost) : 0;
const needOf = c => Math.round(NEED[c.level] * SIZES[c.maxLevel].cost);
export const maxHp = c => Math.round((32 + 20 * (c.level - 1)) * SIZES[c.maxLevel].hp * (c.mul || 1)) + TYPES[c.type].hp;

const PI = 3.141592653589793, TAU = PI * 2;
export const dsin = a => {
  a -= Math.floor(a / TAU + 0.5) * TAU;
  if (a > PI / 2) a = PI - a; else if (a < -PI / 2) a = -PI - a;
  const s = a * a;
  return a * (1 + s * (-1 / 6 + s * (1 / 120 + s * (-1 / 5040 + s / 362880))));
};
export const dcos = a => dsin(a + PI / 2);
export const hyp = (x, y) => Math.sqrt(x * x + y * y);

export const nextRand = o => {
  const a = o.seed = (o.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const rng = seed => { const o = { seed: seed | 0 }; return () => nextRand(o); };

const F32 = ['x', 'y', 'vx', 'vy', 'tx', 'ty', 'ph', 'hp', 'cd'], I32 = ['uid'], U8 = ['own', 'kind', 'st', 'dead'], I16 = ['home', 'via'];
const FIELDS = [...F32, ...I32, ...U8, ...I16];

export class Sim {
  constructor(level, seed = 1) {
    this.level = level;
    this.w = level.w || 900; this.h = level.h || 1400;
    this.seed = seed | 0;
    this.time = 0; this.tick = 0; this.nextUid = 1;
    this.events = [];
    this.winner = null; // equipo ganador; -1 si solo se sabe que el jugador ha perdido
    this.owners = level.owners;
    this.teams = level.teams || [0, 1, 2, 3];
    this.prod = level.prod || [1, 1, 1, 1];
    this.goal = level.goal || { type: 'conquer' };
    this.hold = [0, 0, 0, 0];
    this.alive = [0, 1, 2, 3].map(i => i < this.owners);
    this.stats = [0, 1, 2, 3].map(() => ({ made: 0, lost: 0, captured: 0 }));

    // Mejoras permanentes del jugador (solo campaña)
    const P = level.perks || {};
    this.perks = [0, 1, 2, 3].map(o => o ? {} : P);
    this.colonies = level.colonies.map(([x, y, max, owner = NEUTRAL, type = 'normal', lvl = 1], i) => {
      const c = { i, x, y, maxLevel: max, owner, type, level: lvl, r: 0, hp: 0, growth: 0,
        claim: 0, claimer: NEUTRAL, need: 0, spawn: this.rand(), cool: 0, flash: 0, shield: 0, route: -1, mul: owner === 0 ? P.hp || 1 : 1 };
      c.need = needOf(c); this.sized(c); c.hp = maxHp(c);
      return c;
    });
    this.currents = level.currents || []; // {x,y,r,ax,ay}
    this.inks = (level.inks || []).map(k => ({ ...k })); // {x,y,r,until?}
    this.gates = (level.gates || []).map(([ax, ay, bx, by]) => ({ ax, ay, bx, by }));
    this.urchins = (level.urchins || []).map(u => ({ path: u.path, speed: u.speed || 40, r: u.r || 26, x: u.path[0][0], y: u.path[0][1], k: 1, cool: 0 }));

    this.energy = [30 + (P.energy || 0), 30, 30, 30]; this.boost = [0, 0, 0, 0];
    this.pearls = []; this.pearlAt = 15;

    const b = level.boss;
    this.boss = b ? { k: b.k, x: b.x, y: b.y, r: BOSSES[b.k].r, hp: b.hp, max: b.hp, o: 1, target: -1, think: 6, wake: b.wake || 45, next: BOSSES[b.k].every, busy: 0, cool: 0, flash: 0 } : null;

    this.n = 0;
    for (const f of F32) this[f] = new Float32Array(MAX_UNITS);
    for (const f of I32) this[f] = new Int32Array(MAX_UNITS);
    for (const f of U8) this[f] = new Uint8Array(MAX_UNITS);
    for (const f of I16) this[f] = new Int16Array(MAX_UNITS);
    this.sel = new Uint8Array(MAX_UNITS); // selección del jugador: no forma parte de la simulación
    this.count = [0, 0, 0, 0]; this.pop = [0, 0, 0, 0];

    this.gw = Math.ceil(this.w / CELL) + 2; this.gh = Math.ceil(this.h / CELL) + 2;
    this.head = new Int32Array(this.gw * this.gh * MAX_OWNERS);
    this.next = new Int32Array(MAX_UNITS); this.foeOf = new Int32Array(MAX_UNITS);
    this.mask = new Uint8Array(this.gw * this.gh);

    const start = [...(level.start || [30, 30, 30, 30])], first = {};
    start[0] += P.start || 0;
    for (const c of this.colonies) if (c.owner >= 0 && !first[c.owner]) {
      first[c.owner] = 1;
      const k = Math.round(start[c.owner] / KINDS[TYPES[c.type].kind].val);
      for (let j = 0; j < k; j++) this.spawn(c);
    }
  }

  rand() { return nextRand(this); }
  sized(c) { c.r = SIZES[c.maxLevel].r + (c.level - 1) * 3; }
  foes(a, b) { return this.teams[a] !== this.teams[b]; }
  cap(o) {
    let l = 0;
    for (const c of this.colonies) if (c.owner === o) l += c.level;
    return Math.min(420, 50 + 40 * l);
  }

  spawn(c, k = TYPES[c.type].kind, o = c.owner) {
    if (this.n >= MAX_UNITS) return -1;
    const i = this.n++, a = this.rand() * TAU, d = c.r * 0.6;
    this.x[i] = c.x + dcos(a) * d; this.y[i] = c.y + dsin(a) * d;
    this.vx[i] = dcos(a) * 60; this.vy[i] = dsin(a) * 60; this.tx[i] = c.x; this.ty[i] = c.y;
    this.own[i] = o; this.kind[i] = k; this.hp[i] = KINDS[k].hp; this.cd[i] = this.rand();
    this.st[i] = ORBIT; this.home[i] = c.i; this.via[i] = -1; this.uid[i] = this.nextUid++;
    this.sel[i] = 0; this.dead[i] = 0; this.ph[i] = this.rand() * TAU;
    this.count[o]++; this.pop[o] += KINDS[k].val; this.stats[o].made++;
    return i;
  }

  colonyAt(x, y, pad = 0) {
    let best = null, bd = 1e9;
    for (const c of this.colonies) {
      const d = hyp(c.x - x, c.y - y) - c.r - pad;
      if (d < 0 && d < bd) { bd = d; best = c; }
    }
    return best;
  }

  // Mejor ruta: directa (-1) o por un remolino (2*i ó 2*i+1)
  route(x, y, tx, ty) {
    let best = hyp(tx - x, ty - y), via = -1;
    for (let i = 0; i < this.gates.length; i++) {
      const g = this.gates[i];
      const d1 = hyp(g.ax - x, g.ay - y) + hyp(tx - g.bx, ty - g.by) + 20;
      const d2 = hyp(g.bx - x, g.by - y) + hyp(tx - g.ax, ty - g.ay) + 20;
      if (d1 < best) { best = d1; via = i * 2; }
      if (d2 < best) { best = d2; via = i * 2 + 1; }
    }
    return { d: best, via };
  }

  // mode: 'enter' (alimentar, curar o atacar) o 'gather' (agruparse alrededor)
  orderColony(ids, c, mode = 'enter') {
    for (const i of ids) {
      this.st[i] = mode === 'enter' ? GO_ENTER : GO_GATHER;
      this.home[i] = c.i; this.tx[i] = c.x; this.ty[i] = c.y;
      this.via[i] = this.route(this.x[i], this.y[i], c.x, c.y).via;
    }
  }
  orderPoint(ids, x, y) {
    const R = Math.sqrt(ids.length) * 4.4;
    for (const i of ids) {
      const a = this.rand() * TAU, d = Math.sqrt(this.rand()) * R;
      this.tx[i] = Math.min(this.w - 6, Math.max(6, x + dcos(a) * d));
      this.ty[i] = Math.min(this.h - 6, Math.max(6, y + dsin(a) * d));
      this.st[i] = GO_POINT; this.home[i] = -1;
      this.via[i] = this.route(this.x[i], this.y[i], x, y).via;
    }
  }
  orderHunt(ids) {
    const b = this.boss;
    for (const i of ids) { this.st[i] = GO_HUNT; this.home[i] = -1; this.tx[i] = b.x; this.ty[i] = b.y; this.via[i] = this.route(this.x[i], this.y[i], b.x, b.y).via; }
  }
  bossAt(x, y, pad = 12) { const b = this.boss; return b && b.hp > 0 && hyp(b.x - x, b.y - y) < b.r + pad ? b : null; }

  // Qué se ordena al señalar un punto: entrar, agruparse o esperar en el agua
  aim(o, x, y) {
    const boss = this.bossAt(x, y); if (boss && this.foes(o, boss.o)) return { boss, x: boss.x, y: boss.y };
    const c = this.colonyAt(x, y, 10);
    if (c) {
      const mine = c.owner >= 0 && !this.foes(o, c.owner);
      return { c, mode: mine && c.hp >= maxHp(c) && c.level >= c.maxLevel ? 'gather' : 'enter' };
    }
    const near = this.colonyAt(x, y, 55);
    if (near && near.owner >= 0 && !this.foes(o, near.owner)) return { c: near, mode: 'gather' };
    return { x, y };
  }
  // Orden de un jugador: {o, ids:[uid], x, y}
  command(cmd) {
    if (cmd.p) return void this.cast(cmd.o, cmd.p, cmd.x, cmd.y);
    if (cmd.from !== undefined) { // ruta automática: {o, from, to}; repetirla o to = -1 la quita
      const c = this.colonies[cmd.from], t = this.colonies[cmd.to];
      if (c && c.owner === cmd.o) c.route = !t || t === c || c.route === cmd.to ? -1 : cmd.to;
      if (t && c && c.route === t.i && t.route === c.i && t.owner === c.owner) t.route = -1; // sin bucles de ida y vuelta
      return;
    }
    const want = new Set(cmd.ids), ids = [];
    for (let i = 0; i < this.n; i++) if (this.own[i] === cmd.o && !this.dead[i] && want.has(this.uid[i])) ids.push(i);
    if (!ids.length) return;
    const t = this.aim(cmd.o, cmd.x, cmd.y);
    if (t.boss) this.orderHunt(ids); else if (t.c) this.orderColony(ids, t.c, t.mode); else this.orderPoint(ids, t.x, t.y);
  }

  cost(o, p) { return Math.round(POWERS[p].cost * (this.perks[o].cost || 1)); }
  // Lanza un poder. Devuelve false si no se puede.
  cast(o, p, x, y) {
    const P = POWERS[p];
    if (!this.level.powers || !this.alive[o] || this.energy[o] < this.cost(o, p)) return false;
    if (p === 'oleada') this.boost[o] = P.time;
    if (p === 'escudo') {
      const c = this.colonyAt(x, y, 40);
      if (!c || c.owner < 0 || this.foes(o, c.owner)) return false;
      c.shield = P.time; x = c.x; y = c.y;
    }
    if (p === 'estallido') for (let i = 0; i < this.n; i++) if (!this.dead[i] && this.foes(this.own[i], o)) {
      const a = this.x[i] - x, b = this.y[i] - y;
      if (a * a + b * b < P.r * P.r) this.hurt(i, P.dmg);
    }
    if (p === 'estallido' && this.boss && this.foes(o, this.boss.o) && hyp(this.boss.x - x, this.boss.y - y) < P.r + this.boss.r) this.hitBoss(15);
    this.energy[o] -= this.cost(o, p);
    this.events.push({ t: 'cast', p, x, y, o });
    return true;
  }

  // Perlas: aparecen por parejas simétricas, para que nadie tenga ventaja
  sea(dt) {
    if (!this.level.powers) return;
    for (let o = 0; o < this.owners; o++) { if (this.alive[o]) this.energy[o] = Math.min(100, this.energy[o] + ENERGY_RATE * (this.perks[o].regen || 1) * dt); this.boost[o] = Math.max(0, this.boost[o] - dt); }
    if (this.time >= this.pearlAt && this.pearls.length < 4) {
      this.pearlAt = this.time + PEARL_EVERY;
      for (let k = 0; k < 20; k++) {
        const x = 90 + this.rand() * (this.w - 180), y = this.h * (0.3 + this.rand() * 0.4);
        if (this.colonyAt(x, y, 60) || this.colonyAt(this.w - x, this.h - y, 60)) continue;
        this.pearls.push({ x, y }, { x: this.w - x, y: this.h - y }); break;
      }
    }
    for (let k = this.pearls.length - 1; k >= 0; k--) {
      const p = this.pearls[k];
      for (let i = 0; i < this.n; i++) {
        const a = this.x[i] - p.x, b = this.y[i] - p.y;
        if (this.dead[i] || a * a + b * b > 484) continue;
        const o = this.own[i];
        this.energy[o] = Math.min(100, this.energy[o] + PEARL_GAIN);
        this.pearls.splice(k, 1); this.events.push({ t: 'pearl', x: p.x, y: p.y, o });
        break;
      }
    }
  }

  // Quien iba de camino a esta colonia pasa a rodearla en vez de sacrificarse.
  release(c, team) {
    for (let i = 0; i < this.n; i++)
      if (this.st[i] === GO_ENTER && this.home[i] === c.i && this.teams[this.own[i]] === team) this.st[i] = GO_GATHER;
  }

  kill(i, quiet) {
    if (this.dead[i]) return;
    const o = this.own[i];
    this.dead[i] = 1; this.count[o]--; this.pop[o] -= KINDS[this.kind[i]].val;
    if (!quiet) { this.stats[o].lost++; this.events.push({ t: 'pop', x: this.x[i], y: this.y[i], o, k: this.kind[i] }); }
  }
  hurt(i, d) { this.hp[i] -= d; if (this.hp[i] <= 0) this.kill(i); }

  arrive(i, c) {
    const o = this.own[i], v = KINDS[this.kind[i]].val;
    if (c.owner >= 0 && !this.foes(c.owner, o)) {
      const m = maxHp(c);
      if (c.hp < m) { c.hp = Math.min(m, c.hp + v); this.kill(i, true); c.flash = 1; }
      else if (c.level < c.maxLevel) {
        c.growth += v; this.kill(i, true); c.flash = 1;
        this.events.push({ t: 'feed', x: c.x, y: c.y, o, k: c.growth / growCost(c) });
        if (c.growth >= growCost(c)) {
          c.level++; c.growth = 0; this.sized(c); c.hp = maxHp(c);
          this.events.push({ t: 'level', x: c.x, y: c.y, o: c.owner, i: c.i });
          this.release(c, this.teams[o]);
        }
      } else this.st[i] = ORBIT;
    } else if (c.owner === NEUTRAL) {
      this.kill(i, true); c.flash = 1;
      if (c.claim <= 0 || !this.foes(c.claimer, o)) {
        if (c.claim <= 0) { c.claimer = o; c.claim = 0; }
        c.claim += v;
        this.events.push({ t: 'feed', x: c.x, y: c.y, o, k: c.claim / c.need });
        if (c.claim >= c.need) {
          const w = c.claimer;
          c.owner = w; c.route = -1; c.mul = this.perks[w].hp || 1; c.claim = 0; c.claimer = NEUTRAL; c.growth = 0; c.hp = maxHp(c) * 0.6; c.spawn = 0;
          this.stats[w].captured++;
          this.events.push({ t: 'capture', x: c.x, y: c.y, o: w, i: c.i });
          this.release(c, this.teams[w]);
        }
      } else c.claim -= v;
    } else {
      this.kill(i); c.flash = 1;
      if (c.shield > 0) return;
      c.hp -= v;
      if (c.hp <= 0) this.fall(c, o);
    }
  }
  fall(c, by) { // al caer pierde un nivel y queda libre
    const old = c.owner;
    c.owner = NEUTRAL; c.route = -1; c.mul = 1; c.level = Math.max(1, c.level - 1); c.growth = 0; c.claim = 0; c.claimer = NEUTRAL;
    c.need = Math.round(needOf(c) * 0.6); c.shield = 0; this.sized(c);
    this.events.push({ t: 'fall', x: c.x, y: c.y, o: old, by, i: c.i });
  }

  // ---- Jefes
  get bossOpen() { const b = this.boss; return !!b && b.hp > 0 && !(b.busy > 0 && BOSSES[b.k].trick === 'caparazon'); }
  hitBoss(d) {
    const b = this.boss;
    if (!this.bossOpen) return;
    b.hp -= d; b.flash = 1;
    if (b.hp <= 0) {
      b.hp = 0; this.events.push({ t: 'bossdown', x: b.x, y: b.y, o: b.o });
      for (let i = 0; i < this.n; i++) if (this.st[i] === GO_HUNT) { this.st[i] = HOVER; this.tx[i] = this.x[i]; this.ty[i] = this.y[i]; }
    }
  }
  bossStep(dt) {
    const b = this.boss;
    if (!b || b.hp <= 0) return;
    b.flash = Math.max(0, b.flash - dt * 4);
    if (b.wake > 0) { // duerme hasta que pasa un rato o le quitas un cuarto de la vida
      b.wake = b.hp < b.max * 0.75 ? 0 : b.wake - dt;
      if (b.wake <= 0) this.events.push({ t: 'trick', k: 'despierta', x: b.x, y: b.y, o: b.o });
      return;
    }
    const B = BOSSES[b.k], prey = this.colonies.filter(c => c.owner >= 0 && this.foes(c.owner, b.o));
    b.think -= dt; b.next -= dt; b.busy = Math.max(0, b.busy - dt); b.cool -= dt;
    let c = this.colonies[b.target];
    if (!c || !prey.includes(c) || b.think <= 0) { // va a por una de tus dos colonias más cercanas
      const near = prey.sort((p, q) => hyp(p.x - b.x, p.y - b.y) - hyp(q.x - b.x, q.y - b.y) || p.i - q.i).slice(0, 2);
      c = near[Math.floor(this.rand() * near.length)]; b.target = c ? c.i : -1; b.think = 22;
    }
    const still = b.busy > 0 && (B.trick === 'caparazon' || B.trick === 'remolino');
    if (c && !still) {
      const d = hyp(c.x - b.x, c.y - b.y);
      if (d > c.r + b.r * 0.75) { b.x += (c.x - b.x) / d * B.speed * dt; b.y += (c.y - b.y) / d * B.speed * dt; }
      else if (!(c.shield > 0)) { c.hp -= B.bite * dt; c.flash = Math.max(c.flash, 0.5); if (c.hp <= 0) this.fall(c, b.o); }
    }
    const each = (R, f) => { for (let i = 0; i < this.n; i++) if (!this.dead[i] && this.foes(this.own[i], b.o)) { const p = this.x[i] - b.x, q = this.y[i] - b.y; if (p * p + q * q < R * R) f(i, p, q); } };
    if (b.cool <= 0 && this.bossOpen) { let done = false; each(b.r + 16, i => { if (!done) { this.hurt(i, 3); done = true; } }); b.cool = done ? B.eat : 0.1; }
    if (b.next <= 0) {
      b.next = B.every; this.events.push({ t: 'trick', k: B.trick, x: b.x, y: b.y, o: b.o });
      if (B.trick === 'caparazon') b.busy = 4;
      if (B.trick === 'descarga') { b.busy = 0.5; each(150, i => this.hurt(i, 2)); }
      if (B.trick === 'tinta') {
        this.inks.push({ x: b.x, y: b.y, r: 105, until: this.time + 16 });
        if (c && this.rand() < 0.4) { const a = this.rand() * TAU; b.x = Math.min(this.w - 80, Math.max(80, c.x + dcos(a) * 210)); b.y = Math.min(this.h - 80, Math.max(80, c.y + dsin(a) * 210)); this.events.push({ t: 'trick', k: 'aparece', x: b.x, y: b.y, o: b.o }); }
      }
      if (B.trick === 'remolino') b.busy = 2.6;
      if ((B.trick === 'camada' || B.trick === 'remolino') && c && this.pop[b.o] < 160) for (let k = 0; k < 7; k++) {
        const i = this.spawn(b, DARDO, b.o); if (i < 0) break; this.orderColony([i], c);
      }
    }
    if (B.trick === 'remolino' && b.busy > 0) each(250, (i, p, q) => { const d = hyp(p, q) || 1; this.x[i] -= p / d * 62 * dt; this.y[i] -= q / d * 62 * dt; });
  }

  // ---- Rutas automáticas
  routes() {
    if (this.tick % ROUTE_EVERY) return;
    for (const c of this.colonies) {
      if (c.route < 0 || c.owner < 0) continue;
      const t = this.colonies[c.route], ids = [];
      for (let i = 0; i < this.n; i++) if (this.st[i] === ORBIT && this.home[i] === c.i && this.own[i] === c.owner && !this.dead[i]) ids.push(i);
      let keep = GARRISON; while (ids.length && keep > 0) keep -= KINDS[this.kind[ids.pop()]].val;
      if (ids.length) this.orderColony(ids, t, t.owner >= 0 && !this.foes(t.owner, c.owner) ? 'gather' : 'enter');
    }
  }

  cellOf(x, y) {
    const { gw, gh } = this;
    return Math.min(gh - 1, Math.max(0, (y / CELL | 0) + 1)) * gw + Math.min(gw - 1, Math.max(0, (x / CELL | 0) + 1));
  }
  // Enemigo más cercano a la unidad i dentro de R
  nearest(i, R) {
    const { gw, gh, head, next, mask, x, y, dead } = this, cells = gw * gh, team = this.teams[this.own[i]], n = Math.ceil(R / CELL);
    let foe = -1, fd = R * R;
    const k = this.cellOf(x[i], y[i]), kx = k % gw, ky = k / gw | 0;
    for (let yy = Math.max(0, ky - n); yy <= Math.min(gh - 1, ky + n); yy++)
      for (let xx = Math.max(0, kx - n); xx <= Math.min(gw - 1, kx + n); xx++) {
        const kk = yy * gw + xx, m = mask[kk];
        if (!m) continue;
        for (let q = 0; q < this.owners; q++) if (m >> q & 1 && this.teams[q] !== team)
          for (let j = head[q * cells + kk]; j >= 0; j = next[j]) {
            if (dead[j]) continue;
            const a = x[j] - x[i], b = y[j] - y[i], d = a * a + b * b;
            if (d < fd) { fd = d; foe = j; }
          }
      }
    return foe;
  }

  // Defensa: quien rodea una colonia amiga sale al encuentro de los que vienen a atacarla.
  // Cada atacante recibe los defensores justos, así el resto cubre a los demás.
  guard() {
    const { x, y, own, st, home, kind, hp, dead, foeOf } = this, C = this.colonies;
    foeOf.fill(-1, 0, this.n);
    const raid = C.map(() => null), army = C.map(() => null);
    for (let i = 0; i < this.n; i++) {
      if (dead[i]) continue;
      if (st[i] === GO_ENTER || st[i] === GO_POINT || st[i] === HOVER) for (const c of C) {
        if (c.owner < 0 || !this.foes(own[i], c.owner)) continue;
        const a = x[i] - c.x, b = y[i] - c.y, R = c.r + (st[i] === GO_ENTER && home[i] === c.i ? ALERT : 75);
        if (a * a + b * b < R * R) (raid[c.i] ||= []).push({ i, d: a * a + b * b, need: Math.ceil(hp[i] / 2) });
      }
      else if (st[i] === ORBIT) { const c = C[home[i]]; if (c.owner >= 0 && this.boss && this.bossOpen && this.foes(own[i], this.boss.o) && !KINDS[kind[i]].range && hyp(this.boss.x - c.x, this.boss.y - c.y) < c.r + this.boss.r + 45) { foeOf[i] = -2; continue; } if (c.owner >= 0 && !this.foes(own[i], c.owner) && !KINDS[kind[i]].range) (army[c.i] ||= []).push(i); }
    }
    for (const c of C) {
      const R = raid[c.i], A = army[c.i];
      if (!R || !A) continue;
      R.sort((p, q) => p.d - q.d || p.i - q.i); // primero, los que están más cerca de entrar
      const idle = new Set(A);
      for (let round = 0; round < 2 && idle.size; round++) for (const e of R) for (let k = round ? 1 : e.need; k > 0 && idle.size; k--) {
        let best = -1, bd = 1e9;
        for (const j of idle) { const a = x[j] - x[e.i], b = y[j] - y[e.i], d = a * a + b * b; if (d < bd) { bd = d; best = j; } }
        foeOf[best] = e.i; idle.delete(best);
      }
    }
  }

  step() {
    if (this.winner !== null) return;
    const dt = STEP;
    this.tick++; this.time = this.tick * dt;
    const t = this.time, { x, y, vx, vy, tx, ty, own, kind, st, home, via, ph, dead, cd } = this;

    for (const c of this.colonies) {
      c.flash = Math.max(0, c.flash - dt * 4); c.shield = Math.max(0, c.shield - dt);
      if (c.owner < 0) continue;
      c.spawn += rateOf(c) * KINDS[TYPES[c.type].kind].rate * this.prod[c.owner] * dt;
      while (c.spawn >= 1) { c.spawn--; if (this.pop[c.owner] < this.cap(c.owner)) this.spawn(c); }
    }

    const { gw, gh, head, next, mask } = this, cells = gw * gh;
    head.fill(-1); mask.fill(0);
    for (let i = 0; i < this.n; i++) {
      if (dead[i]) continue;
      const k = this.cellOf(x[i], y[i]), h = own[i] * cells + k;
      next[i] = head[h]; head[h] = i; mask[k] |= 1 << own[i];
    }

    this.inks = this.inks.filter(k => !(k.until < t));
    this.bossStep(dt); this.routes();
    this.guard();
    const n0 = this.n;
    for (let i = 0; i < n0; i++) {
      if (dead[i]) continue;
      const K = KINDS[kind[i]], foe = this.nearest(i, CELL);
      if (foe >= 0) {
        const a = x[foe] - x[i], b = y[foe] - y[i], h = Math.max(K.hit, KINDS[kind[foe]].hit);
        if (a * a + b * b < h * h) {
          const back = KINDS[kind[foe]].atk;
          this.hurt(foe, K.atk); this.hurt(i, back);
          if (dead[i]) continue;
        }
      }
      if (K.range) {
        cd[i] -= dt;
        if (cd[i] <= 0) {
          const v = foe >= 0 && !dead[foe] ? foe : this.nearest(i, K.range);
          if (v >= 0) { this.events.push({ t: 'spit', x: x[i], y: y[i], tx: x[v], ty: y[v], o: own[i] }); this.hurt(v, K.shot); cd[i] = K.every; }
          else if (this.bossOpen && this.foes(own[i], this.boss.o) && hyp(this.boss.x - x[i], this.boss.y - y[i]) < this.boss.r + K.range) { this.events.push({ t: 'spit', x: x[i], y: y[i], tx: this.boss.x, ty: this.boss.y, o: own[i] }); this.hitBoss(K.shot * 0.5); cd[i] = K.every; }
          else cd[i] = 0.2;
        }
      }

      let gx, gy, sp = K.speed * (this.boost[own[i]] > 0 ? 1.7 : 1) * (this.perks[own[i]].speed || 1), turn = 5;
      const s = st[i];
      if (via[i] < 0 && (s === GO_HUNT || (s === ORBIT && this.foeOf[i] === -2 && this.bossOpen))) {
        const b = this.boss, a = b.x - x[i], e = b.y - y[i], d = hyp(a, e);
        if (this.bossOpen) { gx = b.x; gy = b.y; if (d < b.r * 0.85) { this.hitBoss(K.val); this.kill(i); continue; } }
        else { const w = ph[i] + t * 0.5, R = b.r + 45 + 14 * dsin(ph[i] * 5); gx = b.x + dcos(w) * R; gy = b.y + dsin(w) * R; } // espera a que se abra
      } else if (s === ORBIT) {
        const c = this.colonies[home[i]], w = ph[i];
        const R = c.r + 20 + 34 * (0.5 + 0.5 * dsin(w * 7.3)), a = w + t * (0.4 + 0.18 * dsin(w * 3.1));
        gx = c.x + dcos(a) * R; gy = c.y + dsin(a) * R;
      } else if (s === HOVER) {
        gx = tx[i] + dcos(t * 1.3 + ph[i]) * 7; gy = ty[i] + dsin(t * 1.1 + ph[i] * 2) * 7;
      } else if (via[i] >= 0) {
        const g = this.gates[via[i] >> 1], fwd = !(via[i] & 1);
        gx = fwd ? g.ax : g.bx; gy = fwd ? g.ay : g.by;
        const a = gx - x[i], b = gy - y[i];
        if (a * a + b * b < 576) {
          const ox = fwd ? g.bx : g.ax, oy = fwd ? g.by : g.ay;
          x[i] = ox + dcos(ph[i]) * 16; y[i] = oy + dsin(ph[i]) * 16; via[i] = -1;
          this.events.push({ t: 'gate', x: ox, y: oy, o: own[i] });
          continue;
        }
      } else {
        gx = tx[i]; gy = ty[i];
        const d = hyp(gx - x[i], gy - y[i]);
        if (s === GO_POINT) { if (d < 8) st[i] = HOVER; }
        else {
          const c = this.colonies[home[i]];
          if (s === GO_GATHER) { if (d < c.r + 50) st[i] = ORBIT; }
          else if (d < c.r) { this.arrive(i, c); if (dead[i]) continue; }
        }
      }
      // A quién persigue: al enemigo de al lado o, si defiende, al atacante que le toca
      let prey = foe >= 0 && !dead[foe] ? foe : -1;
      if (s > HOVER && prey >= 0) { // un atacante no puede ignorar a un defensor que le cierra el paso
        const c = s === GO_ENTER ? this.colonies[home[i]] : null, a = x[prey] - x[i], b = y[prey] - y[i];
        if (!c || c.owner < 0 || st[prey] !== ORBIT || home[prey] !== c.i || a * a + b * b > PIN * PIN) prey = -1;
      }
      if (prey < 0 && s === ORBIT && this.foeOf[i] >= 0 && !dead[this.foeOf[i]]) { prey = this.foeOf[i]; sp *= 1.2; }
      const chase = prey >= 0 && !K.range;
      if (chase) { gx = x[prey]; gy = y[prey]; turn = 9; }

      let dx = gx - x[i], dy = gy - y[i];
      const d = hyp(dx, dy) || 1;
      if (s <= HOVER && !chase) sp = Math.min(sp, d * 3);
      for (const k of this.inks) { const a = x[i] - k.x, b = y[i] - k.y; if (a * a + b * b < k.r * k.r) { sp *= 0.42; break; } }
      dx = dx / d * sp; dy = dy / d * sp;
      if (s > HOVER) { // ondulación al nadar
        const w = dsin(t * 5 + ph[i] * 4) * 0.22, ex = dx - dy * w;
        dy = dy + dx * w; dx = ex;
        for (const k of this.currents) { const a = x[i] - k.x, b = y[i] - k.y; if (a * a + b * b < k.r * k.r) { dx += k.ax; dy += k.ay; } }
      }
      const f = Math.min(1, turn * dt);
      vx[i] += (dx - vx[i]) * f; vy[i] += (dy - vy[i]) * f;
      x[i] = Math.min(this.w, Math.max(0, x[i] + vx[i] * dt));
      y[i] = Math.min(this.h, Math.max(0, y[i] + vy[i] * dt));
    }

    for (const c of this.colonies) if (c.type === 'fortin' && c.owner >= 0) {
      c.cool -= dt;
      if (c.cool > 0) continue;
      let best = -1, bd = fortRange * fortRange;
      for (let i = 0; i < this.n; i++) if (!dead[i] && this.foes(own[i], c.owner)) {
        const a = x[i] - c.x, b = y[i] - c.y, d = a * a + b * b;
        if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0) { this.events.push({ t: 'zap', x: c.x, y: c.y, tx: x[best], ty: y[best], o: c.owner }); this.hurt(best, 2); c.cool = 0.7 / (0.6 + c.level * 0.4); }
    }

    for (const u of this.urchins) {
      const [px, py] = u.path[u.k], d = hyp(px - u.x, py - u.y);
      if (d < 3) u.k = (u.k + 1) % u.path.length;
      else { u.x += (px - u.x) / d * u.speed * dt; u.y += (py - u.y) / d * u.speed * dt; }
      u.cool -= dt;
      if (u.cool <= 0) for (let i = 0; i < this.n; i++) {
        const a = x[i] - u.x, b = y[i] - u.y;
        if (!dead[i] && a * a + b * b < (u.r + 5) * (u.r + 5)) { this.hurt(i, 2); u.cool = 0.09; break; }
      }
    }

    this.sea(dt);
    if (this.colonies.some(c => c.type === 'fortin') && this.bossOpen) for (const c of this.colonies) if (c.type === 'fortin' && c.owner >= 0 && this.foes(c.owner, this.boss.o) && c.cool <= 0 && hyp(this.boss.x - c.x, this.boss.y - c.y) < fortRange + this.boss.r) { this.events.push({ t: 'zap', x: c.x, y: c.y, tx: this.boss.x, ty: this.boss.y, o: c.owner }); this.hitBoss(1); c.cool = 0.7; }
    this.judge(dt);
    for (let i = this.n - 1; i >= 0; i--) if (dead[i]) this.removeAt(i);
  }

  removeAt(i) {
    const j = --this.n;
    if (i !== j) { for (const f of FIELDS) this[f][i] = this[f][j]; this.sel[i] = this.sel[j]; }
    this.dead[j] = 0;
  }

  judge(dt) {
    const has = [0, 0, 0, 0], T = this.teams;
    for (const c of this.colonies) if (c.owner >= 0) has[c.owner]++;
    for (let o = 0; o < this.owners; o++) if (this.alive[o] && !has[o] && this.pop[o] < 11) {
      this.alive[o] = false;
      for (let i = 0; i < this.n; i++) if (this.own[i] === o) this.kill(i);
      this.events.push({ t: 'out', o });
    }
    const up = new Set(); this.alive.forEach((a, o) => a && up.add(T[o]));
    if (!this.level.versus && !this.alive[0]) this.winner = -1;
    else if (this.goal.type === 'boss') { if (this.boss.hp <= 0) this.winner = T[0]; }
    else if (up.size <= 1) this.winner = up.size ? [...up][0] : -1;
    else if (this.goal.type === 'survive' && this.time >= this.goal.time) this.winner = T[0];
    else if (this.goal.type === 'hold') {
      const o = this.colonies[this.goal.colony].owner;
      if (o >= 0 && (this.hold[T[o]] += dt) >= this.goal.time) this.winner = T[o];
    }
  }

  // ---- Sincronización en línea
  hash() {
    let h = this.n ^ this.seed;
    for (let i = 0; i < this.n; i += 3) h = Math.imul(h ^ this.uid[i] ^ (this.x[i] * 64 | 0) ^ (this.y[i] * 64 | 0) << 12, 16777619);
    for (const c of this.colonies) h = Math.imul(h ^ (c.owner + 2) ^ (c.hp * 16 | 0), 16777619);
    return h | 0;
  }
  dump() {
    const { boss, inks, energy, boost, pearls, pearlAt, seed, tick, nextUid, n, hold, alive, stats, count, pop, colonies, urchins, winner } = this;
    const arr = {}; for (const f of FIELDS) arr[f] = Array.from(this[f].subarray(0, n));
    return JSON.parse(JSON.stringify({ boss, inks, energy, boost, pearls, pearlAt, seed, tick, nextUid, n, hold, alive, stats, count, pop, colonies, urchins, winner, arr }));
  }
  restore(d) {
    const { arr, ...rest } = d; Object.assign(this, rest); this.time = this.tick * STEP;
    for (const f of FIELDS) { this[f].fill(0); this[f].set(arr[f]); }
    this.sel.fill(0); this.events.length = 0;
  }
}
