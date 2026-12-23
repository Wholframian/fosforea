import { rng, dsin, dcos, hyp } from './sim.js';
const W = 900, H = 1400, CX = W / 2, CY = H / 2;

// Repite una lista de colonias con simetría rotacional para n bandos.
const spin = (n, list) => {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = 6.28318 * k / n, cs = dcos(a), sn = dsin(a);
    for (const [x, y, max, o = -1, type = 'normal', lvl = 1] of list) {
      const u = (x - CX) / 400, v = (y - CY) / 640;
      out.push([Math.round(CX + (u * cs - v * sn) * 400), Math.round(CY + (u * sn + v * cs) * 640), max, o === 0 ? k : o, type, lvl]);
    }
  }
  return out;
};

export const ZONES = [
  { name: 'La Orilla', text: 'Aprende a crecer y a conquistar.', hue: 196 },
  { name: 'Las Corrientes', text: 'El agua empuja. Úsala a tu favor.', hue: 172 },
  { name: 'Los Remolinos', text: 'Atajos que cruzan todo el mapa.', hue: 250 },
  { name: 'La Fosa', text: 'Erizos, corazas y oscuridad.', hue: 222 },
];

// Colonia: [x, y, tamaño 1-4 (y nivel máximo), bando (-1 neutral, 0 tú), tipo, nivel inicial]
export const LEVELS = [
  // ---- La Orilla
  { zone: 0, name: 'Primer brote', owners: 2, ai: [0], tutorial: true, prod: [1.2, 0.5], start: [30, 10],
    colonies: [[450, 1120, 2, 0], [220, 770, 1], [680, 700, 1], [450, 260, 1, 1]] },
  { zone: 0, name: 'Dos orillas', owners: 2, ai: [0], prod: [1, 0.85], tip: 'Las colonias grandes crían más, pero cuesta más tomarlas.',
    colonies: spin(2, [[450, 1180, 2, 0], [190, 980, 1], [690, 900, 3]]) },
  { zone: 0, name: 'La gigante', owners: 2, ai: [1], prod: [1, 0.85], tip: 'Una gigante cría como varias pequeñas juntas.',
    colonies: [[450, 700, 4], ...spin(2, [[220, 1190, 2, 0], [640, 1100, 1], [140, 850, 1]])] },
  { zone: 0, name: 'Tres vecinas', owners: 3, ai: [0, 0], prod: [1, 0.9, 0.9],
    colonies: [[450, 700, 3, -1, 'normal', 2], ...spin(3, [[450, 1220, 2, 0], [230, 1010, 1]])] },
  { zone: 0, name: 'Medusas', owners: 2, ai: [1], prod: [1, 0.9], tip: 'La medusa cría dardos: muy rápidos, pero aportan menos al conquistar.',
    colonies: [[450, 700, 3, -1, 'vivero'], ...spin(2, [[700, 1200, 2, 0], [380, 1090, 1, -1, 'vivero'], [170, 890, 2]])] },
  { zone: 0, name: 'Resiste', owners: 3, ai: [1, 1], goal: { type: 'survive', time: 180 }, start: [60, 30, 30],
    colonies: [[450, 700, 3, 0, 'normal', 2], [240, 630, 1], [660, 770, 1], [450, 160, 2, 1], [450, 1240, 2, 2], [190, 300, 1], [710, 1100, 1]] },
  // ---- Las Corrientes
  { zone: 1, name: 'Río abajo', owners: 2, ai: [1], prod: [1, 0.95], tip: 'Nuevo: poderes. Gastan energía, que se recupera sola y con las perlas.',
    colonies: spin(2, [[250, 1190, 2, 0], [660, 1130, 1], [450, 880, 3]]),
    currents: [{ x: 190, y: 700, r: 160, ax: 0, ay: -45 }, { x: 710, y: 700, r: 160, ax: 0, ay: 45 }] },
  { zone: 1, name: 'La rueda', owners: 2, ai: [1],
    colonies: [[450, 700, 3, -1, 'normal', 2], ...spin(2, [[450, 1240, 2, 0], [160, 1030, 1, -1, 'vivero'], [740, 1010, 2]])],
    currents: [{ x: 240, y: 560, r: 130, ax: 20, ay: -35 }, { x: 660, y: 560, r: 130, ax: 20, ay: 35 }, { x: 660, y: 840, r: 130, ax: -20, ay: 35 }, { x: 240, y: 840, r: 130, ax: -20, ay: -35 }] },
  { zone: 1, name: 'Corazón de agua', owners: 2, ai: [1], goal: { type: 'hold', colony: 0, time: 90 },
    colonies: [[450, 700, 4], ...spin(2, [[450, 1240, 2, 0], [190, 1060, 2], [730, 1010, 1]])],
    currents: [{ x: 450, y: 960, r: 120, ax: 0, ay: 30 }, { x: 450, y: 440, r: 120, ax: 0, ay: -30 }] },
  { zone: 1, name: 'Tres ríos', owners: 3, ai: [1, 1], prod: [1, 0.9, 0.9],
    colonies: [[450, 700, 2, -1, 'vivero', 2], ...spin(3, [[450, 1240, 2, 0], [190, 1040, 1], [580, 970, 2]])],
    currents: [{ x: 700, y: 860, r: 120, ax: 25, ay: -30 }, { x: 450, y: 400, r: 120, ax: -40, ay: 0 }, { x: 190, y: 820, r: 120, ax: 25, ay: 30 }] },
  { zone: 1, name: 'Corazas', owners: 2, ai: [1], prod: [1, 0.9], tip: 'La concha cría corazas: lentas y durísimas. Abren paso a las demás.',
    colonies: spin(2, [[200, 1240, 3, 0], [500, 1180, 1], [740, 990, 2, -1, 'concha'], [310, 890, 1]]),
    currents: [{ x: 450, y: 700, r: 200, ax: 35, ay: 25 }] },
  { zone: 1, name: 'Cuatro mareas', owners: 4, ai: [1, 1, 1], prod: [1, 0.85, 0.85, 0.85],
    colonies: [[450, 700, 4], ...spin(4, [[180, 1190, 2, 0], [450, 1030, 1]])],
    currents: [{ x: 450, y: 1240, r: 110, ax: 40, ay: 0 }, { x: 450, y: 160, r: 110, ax: -40, ay: 0 }] },
  // ---- Los Remolinos
  { zone: 2, name: 'El atajo', owners: 2, ai: [1],
    colonies: spin(2, [[200, 1200, 2, 0], [640, 1190, 1], [430, 910, 3, -1, 'normal', 2]]), gates: [[150, 970, 750, 430]] },
  { zone: 2, name: 'Tinta', owners: 2, ai: [2], prod: [1, 0.85], tip: 'El espinar cría espinas, que disparan de lejos. Los dardos las alcanzan antes.',
    colonies: [[450, 700, 3], ...spin(2, [[450, 1240, 2, 0], [160, 1010, 2, -1, 'espinar'], [740, 980, 1]])],
    inks: [{ x: 450, y: 960, r: 130 }, { x: 450, y: 440, r: 130 }] },
  { zone: 2, name: 'Puerta trasera', owners: 3, ai: [1, 1], prod: [1, 0.9, 0.9],
    colonies: spin(3, [[450, 1230, 3, 0], [220, 1100, 1], [450, 930, 2, -1, 'vivero']]), gates: [[660, 1180, 450, 700]] },
  { zone: 2, name: 'Asedio', owners: 3, ai: [2, 2], goal: { type: 'survive', time: 240 }, start: [80, 30, 30], prod: [1.1, 0.95, 0.95],
    colonies: [[450, 700, 3, 0, 'normal', 2], [450, 930, 2, 0, 'espinar'], [210, 700, 1], [690, 700, 1], [200, 180, 3, 1], [700, 1220, 3, 2], [600, 260, 1], [300, 1160, 1]],
    gates: [[200, 390, 700, 1010]] },
  { zone: 2, name: 'Doble fondo', owners: 2, ai: [2], prod: [1, 0.88],
    colonies: [[450, 700, 3, -1, 'concha'], ...spin(2, [[180, 1240, 2, 0], [450, 1090, 2, -1, 'normal', 2], [750, 1200, 1], [170, 890, 1, -1, 'vivero']])],
    gates: [[750, 970, 150, 430], [320, 1290, 580, 110]], inks: [{ x: 450, y: 700, r: 150 }] },
  { zone: 2, name: 'Ojo del remolino', owners: 4, ai: [1, 1, 1], goal: { type: 'hold', colony: 0, time: 80 }, prod: [1, 0.9, 0.9, 0.9],
    colonies: [[450, 700, 4, -1, 'normal', 2], ...spin(4, [[180, 1210, 2, 0], [530, 1060, 1]])], gates: [[330, 1300, 560, 860], [570, 100, 340, 540]] },
  // ---- La Fosa
  { zone: 3, name: 'Fortines', owners: 2, ai: [2], prod: [1, 0.9],
    colonies: spin(2, [[450, 1250, 2, 0], [180, 1060, 2, -1, 'concha'], [710, 1050, 1], [450, 880, 2, -1, 'fortin', 2]]) },
  { zone: 3, name: 'El guardián', owners: 2, ai: [2], prod: [1, 0.85],
    colonies: [[450, 700, 4, -1, 'normal', 2], ...spin(2, [[250, 1240, 2, 0], [670, 1140, 2, -1, 'espinar'], [160, 930, 1]])],
    urchins: [{ path: [[270, 520], [630, 520], [630, 880], [270, 880]], speed: 55 }] },
  { zone: 3, name: 'Trinchera', owners: 3, ai: [2, 2], prod: [1.05, 0.85, 0.85],
    colonies: [[450, 700, 3, -1, 'fortin', 2], ...spin(3, [[450, 1240, 3, 0], [200, 1090, 1, -1, 'vivero'], [660, 990, 2, -1, 'concha']])],
    urchins: [{ path: [[200, 610], [700, 610]], speed: 50 }] },
  { zone: 3, name: 'Última luz', owners: 3, ai: [2, 2], goal: { type: 'survive', time: 300 }, start: [90, 40, 40], prod: [1.15, 0.95, 0.95],
    colonies: [[450, 700, 4, 0, 'normal', 2], [270, 880, 2, 0, 'fortin'], [630, 520, 2, -1, 'espinar'], [200, 200, 3, 1], [700, 1200, 3, 2], [670, 220, 1], [230, 1180, 1], [130, 560, 1], [770, 840, 1]],
    urchins: [{ path: [[420, 420], [780, 660]], speed: 45 }] },
  { zone: 3, name: 'Laberinto', owners: 2, ai: [3], prod: [1, 0.85],
    colonies: [[450, 700, 4, -1, 'concha'], ...spin(2, [[170, 1250, 2, 0], [450, 1220, 1], [740, 1130, 2, -1, 'vivero'], [220, 950, 2, -1, 'fortin']])],
    gates: [[600, 1310, 760, 560]], inks: [{ x: 640, y: 870, r: 110 }, { x: 260, y: 530, r: 110 }], currents: [{ x: 450, y: 970, r: 100, ax: 0, ay: -35 }, { x: 450, y: 430, r: 100, ax: 0, ay: 35 }] },
  { zone: 3, name: 'Fosforea', owners: 4, ai: [2, 2, 2], prod: [1.1, 0.8, 0.8, 0.8],
    colonies: [[450, 700, 4, -1, 'fortin', 2], ...spin(4, [[160, 1230, 3, 0], [400, 1090, 1, -1, 'vivero'], [220, 950, 2, -1, 'concha']])],
    urchins: [{ path: [[290, 580], [610, 580], [610, 820], [290, 820]], speed: 60 }], gates: [[450, 1300, 450, 100]] },
];
// Tiempo (segundos de juego) para lograr las 3 perlas
const PAR = [90, 210, 150, 170, 200, 150, 250, 210, 130, 260, 400, 590, 160, 230, 300, 120, 320, 150, 330, 300, 340, 140, 350, 520];
// Dificultad: 0 fácil, 1 medio, 2 difícil. Cambia la astucia de la IA y, en la campaña, también cuánto cría.
export const DIFFS = ['Fácil', 'Medio', 'Difícil'];
export const SKILL_BY_DIFF = [0, 1, 3];
export const withDiff = (l, d) => ({ ...l, ai: l.ai.map(k => Math.max(0, Math.min(3, k + d - 1))),
  prod: [0, 1, 2, 3].map(o => (l.prod?.[o] ?? 1) * (o ? [0.8, 1, l.owners > 3 ? 0.93 : 1][d] : 1)) });
LEVELS.forEach((l, i) => { l.id = i; l.par = PAR[i]; l.powers = l.zone > 0; });

const pickType = r => r < 0.46 ? 'normal' : r < 0.62 ? 'vivero' : r < 0.76 ? 'concha' : r < 0.9 ? 'espinar' : 'fortin';
const RAD = [0, 24, 38, 53, 70];

// Mapa simétrico aleatorio. mode: 'todos' (cada uno por su cuenta) o 'parejas' (2 contra 2)
export function skirmish({ rivals = 1, skill, size, hazards, seed, mode = 'todos' }) {
  const n = mode === 'parejas' ? 4 : rivals + 1;
  for (let attempt = 0; ; attempt++) {
    const r = rng(seed * 977 + attempt * 31 + 7);
    const per = [2, 3, 5][size] - (n === 4 ? 1 : 0);
    const base = [[n === 4 ? 175 : 450, n === 4 ? 1210 : 1235, 3, 0]];
    for (let i = 0; i < per; i++) {
      const max = [1, 1, 2, 2, 3][Math.floor(r() * 5)];
      base.push([90 + r() * 720, 720 + r() * 570, max, -1, pickType(r()), 1 + Math.floor(r() * Math.min(2, max))]);
    }
    const colonies = [[CX, CY, 4, -1, pickType(r() * 0.8), 1 + Math.floor(r() * 2)], ...spin(n, base)];
    let ok = colonies.every(c => c[0] > 75 && c[0] < W - 75 && c[1] > 75 && c[1] < H - 75);
    const gap = Math.max(12, 62 - attempt / 60);
    for (let i = 0; ok && i < colonies.length; i++) for (let j = 0; j < i; j++)
      if (hyp(colonies[i][0] - colonies[j][0], colonies[i][1] - colonies[j][1]) < RAD[colonies[i][2]] + RAD[colonies[j][2]] + gap) ok = false;
    if (!ok) continue;
    const lvl = { name: mode === 'parejas' ? 'Parejas' : n === 2 ? 'Duelo' : 'Escaramuza', zone: Math.floor(r() * 4), owners: n, ai: Array(n - 1).fill(skill), colonies, custom: true, powers: true };
    if (mode === 'parejas') { lvl.teams = [0, 1, 1, 0]; lvl.versus = true; }
    if (hazards) {
      const far = (x, y, d) => colonies.every(c => hyp(c[0] - x, c[1] - y) > d + RAD[c[2]]);
      for (let t = 0; t < 80 && !lvl.gates; t++) { const x = 90 + r() * 720, y = 800 + r() * 480; if (far(x, y, 40) && far(W - x, H - y, 40)) lvl.gates = [[x, y, W - x, H - y]]; }
      const x = 150 + r() * 600, y = 800 + r() * 280;
      if (r() < 0.5) lvl.inks = [{ x, y, r: 105 }, { x: W - x, y: H - y, r: 105 }];
      else { const a = r() * 6.28; lvl.currents = [{ x, y, r: 125, ax: dcos(a) * 38, ay: dsin(a) * 38 }, { x: W - x, y: H - y, r: 125, ax: -dcos(a) * 38, ay: -dsin(a) * 38 }]; }
      if (r() < 0.4) lvl.urchins = [[0, 2], [2, 0]].map(([k]) => { const P = [[CX - 170, CY - 150], [CX + 170, CY - 150], [CX + 170, CY + 150], [CX - 170, CY + 150]]; return { path: [...P.slice(k), ...P.slice(0, k)], speed: 50, r: 22 }; });
    }
    return lvl;
  }
}
