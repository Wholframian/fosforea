// Juega cada nivel con un bot en el lugar del jugador y comprueba que se puede ganar.
import { Sim } from '../js/sim.js';
import { Bot } from '../js/ai.js';
import { LEVELS, skirmish } from '../js/levels.js';
const RUNS = +process.argv[2] || 3;
export function play(level, seed, skill = 3, limit = 1200) {
  const s = new Sim(level, seed), bots = [new Bot(s, 0, skill), ...level.ai.map((k, i) => new Bot(s, i + 1, k))];
  let peak = 0;
  while (!s.result && s.time < limit) { s.step(); s.events.length = 0; bots.forEach(b => b.update()); peak = Math.max(peak, s.n); }
  let c = 0; for (let i = 0; i < s.n; i++) { if (!(s.x[i] >= 0)) throw Error('NaN'); if (!s.dead[i]) c++; }
  if (c !== s.count.reduce((a, b) => a + b)) throw Error('recuento de larvas incoherente');
  return { r: s.result || 'timeout', t: Math.round(s.time), peak };
}
let bad = 0;
for (const l of LEVELS) for (const c of l.colonies) if (c[0] < 50 || c[0] > 850 || c[1] < 50 || c[1] > 1350) console.log('fuera de mapa', l.name, c);
for (const l of LEVELS) {
  const rs = []; for (let i = 1; i <= RUNS; i++) rs.push(play(l, i));
  const wins = rs.filter(r => r.r === 'win').length; if (!wins) bad++;
  console.log(String(l.id + 1).padStart(2), l.name.padEnd(18), `${wins}/${RUNS}`, rs.map(r => `${r.r}:${r.t}s`).join(' '), 'pico', Math.max(...rs.map(r => r.peak)));
}
for (let i = 0; i < 9; i++) { const l = skirmish({ rivals: 1 + i % 3, skill: i % 4, size: i % 3, hazards: i % 2 === 0, seed: i + 1 }); const r = play(l, i); console.log('escaramuza', i, l.colonies.length, r.r, r.t); }
if (bad) { console.log(`${bad} niveles sin victoria`); process.exitCode = 1; }
