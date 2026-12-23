// Juega cada nivel con un bot en el lugar del jugador y comprueba que se puede ganar.
// Uso: node tools/balance.mjs [partidas] [parte/total] [dificultad 0-2]
import { Sim } from '../js/sim.js';
import { Bot } from '../js/ai.js';
import { LEVELS, withDiff, skirmish } from '../js/levels.js';
const RUNS = +process.argv[2] || 3, DIFF = +(process.argv[4] ?? 1), [part, parts] = (process.argv[3] || '0/1').split('/').map(Number);
const RAD = [0, 24, 38, 53, 70];
function play(level, seed, skill = 2, limit = 900) {
  const s = new Sim(level, seed), bots = [new Bot(s, 0, skill), ...level.ai.map((k, i) => new Bot(s, i + 1, k))];
  let peak = 0;
  while (s.winner === null && s.time < limit) { s.step(); s.events.length = 0; bots.forEach(b => b.update()); peak = Math.max(peak, s.n); }
  for (let i = 0; i < s.n; i++) if (!(s.x[i] >= 0)) throw Error('NaN');
  const c = [0, 0, 0, 0]; for (let i = 0; i < s.n; i++) c[s.own[i]]++;
  if (c.join() !== s.count.join()) throw Error('recuento incoherente');
  return { r: s.winner === null ? 'tablas' : s.winner === s.teams[0] ? 'gana' : 'pierde', t: Math.round(s.time), peak };
}
let bad = 0;
for (const l of LEVELS) {
  if (l.id % parts !== part || l.id < (+process.env.DESDE || 0)) continue;
  l.colonies.forEach((a, i) => { for (const b of l.colonies.slice(0, i)) if (Math.hypot(a[0] - b[0], a[1] - b[1]) < RAD[a[2]] + RAD[b[2]] + 12) console.log('  solapadas', l.name, a, b); if (a[0] < 50 || a[0] > (l.w || 900) - 50 || a[1] < 50 || a[1] > (l.h || 1400) - 50) console.log('  fuera', l.name, a); });
  const rs = []; for (let i = 1; i <= RUNS; i++) rs.push(play(withDiff(l, DIFF), i, DIFF === 2 ? 3 : 2));
  const wins = rs.filter(r => r.r === 'gana').length; if (!wins) bad++;
  console.log(String(l.id + 1).padStart(2), l.name.padEnd(18), `${wins}/${RUNS}`, rs.map(r => `${r.r}:${r.t}`).join(' '), 'pico', Math.max(...rs.map(r => r.peak)));
}
// Mapas aleatorios: con rivales iguales nadie debería tener ventaja por su posición
if (part === 0 && DIFF === 1) for (const mode of ['todos', 'parejas']) {
  const w = {}; for (let i = 0; i < 10; i++) { const r = play(skirmish({ rivals: 1, skill: 2, size: i % 3, hazards: i % 2 === 0, seed: i + 1, mode }), i); w[r.r] = (w[r.r] || 0) + 1; }
  console.log(mode === 'todos' ? 'duelo' : '2 vs 2', JSON.stringify(w));
}
if (bad) { console.log(`${bad} niveles sin victoria`); process.exitCode = 1; }
