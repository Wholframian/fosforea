import { rng } from './sim.js';
const W = 900, H = 1400, CX = W / 2, CY = H / 2;

// Repite una lista de colonias con simetría rotacional para n bandos.
const spin = (n, list) => {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = 6.28318 * k / n, cs = Math.cos(a), sn = Math.sin(a);
    for (const [x, y, max, o = -1, type, lvl] of list) {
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
  { name: 'La Fosa', text: 'Erizos, fortines y oscuridad.', hue: 222 },
];

// Colonia: [x, y, nivelMáximo, bando (-1 neutral, 0 tú), tipo, nivelInicial]
export const LEVELS = [
  // ---- La Orilla
  { zone: 0, name: 'Primer brote', owners: 2, ai: [0], tutorial: true, prod: [1.2, 0.5], start: [30, 10],
    colonies: [[450, 1120, 2, 0], [240, 760, 1], [670, 700, 1], [450, 260, 1, 1]] },
  { zone: 0, name: 'Dos orillas', owners: 2, ai: [0], prod: [1, 0.8],
    colonies: spin(2, [[450, 1180, 2, 0], [200, 960, 1], [690, 900, 2]]) },
  { zone: 0, name: 'Madre coral', owners: 2, ai: [1], prod: [1, 0.85],
    colonies: [[450, 700, 3], ...spin(2, [[220, 1180, 2, 0], [640, 1080, 1], [150, 820, 1]])] },
  { zone: 0, name: 'Tres vecinas', owners: 3, ai: [0, 0], prod: [1, 0.85, 0.85],
    colonies: [[450, 700, 3], ...spin(3, [[450, 1210, 2, 0], [240, 1000, 1]])] },
  { zone: 0, name: 'El vivero', owners: 2, ai: [1],
    colonies: [[450, 700, 2, -1, 'vivero'], ...spin(2, [[700, 1200, 2, 0], [380, 1080, 1], [180, 880, 2]])] },
  { zone: 0, name: 'Resiste', owners: 3, ai: [1, 1], goal: { type: 'survive', time: 180 }, start: [60, 30, 30],
    colonies: [[450, 700, 3, 0, 'normal', 2], [250, 640, 1], [650, 760, 1], [450, 160, 2, 1], [450, 1240, 2, 2], [200, 300, 1], [700, 1100, 1]] },
  // ---- Las Corrientes
  { zone: 1, name: 'Río abajo', owners: 2, ai: [1],
    colonies: spin(2, [[250, 1180, 2, 0], [650, 1120, 1], [450, 860, 2]]),
    currents: [{ x: 200, y: 700, r: 170, ax: 0, ay: -45 }, { x: 700, y: 700, r: 170, ax: 0, ay: 45 }] },
  { zone: 1, name: 'La rueda', owners: 2, ai: [1],
    colonies: [[450, 700, 3], ...spin(2, [[450, 1240, 2, 0], [170, 1020, 1], [740, 1010, 2]])],
    currents: [{ x: 250, y: 560, r: 130, ax: 20, ay: -35 }, { x: 650, y: 560, r: 130, ax: 20, ay: 35 }, { x: 650, y: 840, r: 130, ax: -20, ay: 35 }, { x: 250, y: 840, r: 130, ax: -20, ay: -35 }] },
  { zone: 1, name: 'Corazón de agua', owners: 2, ai: [1], goal: { type: 'hold', colony: 0, time: 90 },
    colonies: [[450, 700, 3], ...spin(2, [[450, 1230, 2, 0], [200, 1060, 2], [720, 1000, 1]])],
    currents: [{ x: 450, y: 950, r: 120, ax: 0, ay: 30 }, { x: 450, y: 450, r: 120, ax: 0, ay: -30 }] },
  { zone: 1, name: 'Tres ríos', owners: 3, ai: [1, 1], prod: [1, 0.85, 0.85],
    colonies: [[450, 700, 2, -1, 'vivero'], ...spin(3, [[450, 1230, 2, 0], [200, 1040, 1], [560, 960, 2]])],
    currents: [{ x: 700, y: 860, r: 130, ax: 25, ay: -30 }, { x: 450, y: 420, r: 130, ax: -40, ay: 0 }, { x: 200, y: 820, r: 130, ax: 25, ay: 30 }] },
  { zone: 1, name: 'Contracorriente', owners: 2, ai: [2], prod: [1, 0.9],
    colonies: spin(2, [[200, 1240, 3, 0], [500, 1180, 1], [740, 980, 2], [330, 880, 1]]),
    currents: [{ x: 450, y: 700, r: 210, ax: 35, ay: 25 }] },
  { zone: 1, name: 'Cuatro mareas', owners: 4, ai: [1, 1, 1], prod: [1, 0.85, 0.85, 0.85],
    colonies: [[450, 700, 3], ...spin(4, [[190, 1180, 2, 0], [450, 1020, 1]])],
    currents: [{ x: 450, y: 1230, r: 110, ax: 40, ay: 0 }, { x: 450, y: 170, r: 110, ax: -40, ay: 0 }] },
  // ---- Los Remolinos
  { zone: 2, name: 'El atajo', owners: 2, ai: [1], prod: [1, 0.85],
    colonies: spin(2, [[200, 1200, 2, 0], [620, 1180, 1], [420, 900, 2]]), gates: [[160, 960, 740, 440]] },
  { zone: 2, name: 'Tinta', owners: 2, ai: [1], prod: [1, 0.85],
    colonies: [[450, 700, 3], ...spin(2, [[450, 1230, 2, 0], [170, 1000, 2], [740, 980, 1]])],
    inks: [{ x: 450, y: 960, r: 130 }, { x: 450, y: 440, r: 130 }] },
  { zone: 2, name: 'Puerta trasera', owners: 3, ai: [1, 1], prod: [1, 0.88, 0.88],
    colonies: spin(3, [[450, 1230, 3, 0], [240, 1090, 1], [450, 900, 2]]), gates: [[640, 1180, 450, 640]] },
  { zone: 2, name: 'Asedio', owners: 3, ai: [2, 2], goal: { type: 'survive', time: 240 }, start: [90, 30, 30], prod: [1.15, 0.9, 0.9],
    colonies: [[450, 700, 3, 0, 'normal', 2], [450, 900, 2, 0], [230, 700, 1], [670, 700, 1], [200, 180, 2, 1], [700, 1220, 2, 2], [600, 260, 1], [300, 1160, 1]],
    gates: [[200, 380, 700, 1020]] },
  { zone: 2, name: 'Doble fondo', owners: 2, ai: [2], prod: [1, 0.95],
    colonies: [[450, 700, 2, -1, 'vivero'], ...spin(2, [[190, 1230, 2, 0], [450, 1080, 2], [740, 1200, 1], [180, 880, 1]])],
    gates: [[740, 960, 160, 440], [320, 1260, 580, 140]], inks: [{ x: 450, y: 700, r: 150 }] },
  { zone: 2, name: 'Ojo del remolino', owners: 4, ai: [1, 1, 1], goal: { type: 'hold', colony: 0, time: 80 },
    colonies: [[450, 700, 3], ...spin(4, [[190, 1200, 2, 0], [520, 1050, 1]])], gates: [[330, 1270, 570, 830], [570, 130, 330, 570]] },
  // ---- La Fosa
  { zone: 3, name: 'Fortines', owners: 2, ai: [1], prod: [1, 0.8],
    colonies: spin(2, [[450, 1240, 2, 0], [200, 1050, 2], [700, 1040, 1], [450, 860, 2, -1, 'fortin']]) },
  { zone: 3, name: 'El guardián', owners: 2, ai: [2], prod: [1, 0.95],
    colonies: [[450, 700, 3], ...spin(2, [[250, 1230, 2, 0], [660, 1130, 2], [180, 920, 1]])],
    urchins: [{ path: [[290, 540], [610, 540], [610, 860], [290, 860]], speed: 55 }] },
  { zone: 3, name: 'Trinchera', owners: 3, ai: [1, 1], prod: [1.1, 0.8, 0.8],
    colonies: [[450, 700, 3, -1, 'fortin'], ...spin(3, [[450, 1230, 3, 0], [220, 1080, 1], [640, 980, 2]])],
    urchins: [{ path: [[200, 700], [700, 700]], speed: 50 }] },
  { zone: 3, name: 'Última luz', owners: 3, ai: [2, 2], goal: { type: 'survive', time: 300 }, start: [100, 40, 40], prod: [1.2, 0.95, 0.95],
    colonies: [[450, 700, 3, 0, 'normal', 2], [300, 860, 2, 0, 'fortin'], [600, 540, 2], [200, 200, 3, 1], [700, 1200, 3, 2], [650, 220, 1], [250, 1180, 1], [160, 560, 1], [740, 840, 1]],
    urchins: [{ path: [[450, 440], [760, 640]], speed: 45 }] },
  { zone: 3, name: 'Laberinto', owners: 2, ai: [2], prod: [1.1, 0.85],
    colonies: [[450, 700, 3], ...spin(2, [[180, 1240, 2, 0], [450, 1200, 1], [730, 1120, 2, -1, 'vivero'], [240, 940, 2, -1, 'fortin']])],
    gates: [[600, 1280, 740, 560]], inks: [{ x: 620, y: 860, r: 110 }, { x: 280, y: 540, r: 110 }], currents: [{ x: 450, y: 950, r: 100, ax: 0, ay: -35 }, { x: 450, y: 450, r: 100, ax: 0, ay: 35 }] },
  { zone: 3, name: 'Fosforea', owners: 4, ai: [2, 2, 2], prod: [1.15, 0.85, 0.85, 0.85],
    colonies: [[450, 700, 3, -1, 'fortin'], ...spin(4, [[170, 1220, 3, 0], [390, 1080, 1], [250, 900, 2]])],
    urchins: [{ path: [[300, 600], [600, 600], [600, 800], [300, 800]], speed: 60 }], gates: [[450, 1290, 450, 110]] },
];
// Tiempo (segundos de juego) para lograr las 3 perlas
const PAR = [80, 170, 240, 200, 170, 170, 210, 230, 210, 190, 380, 450, 180, 240, 370, 110, 260, 140, 240, 340, 330, 170, 270, 490];
LEVELS.forEach((l, i) => { l.id = i; l.par = PAR[i]; });

// Escaramuza: mapa simétrico aleatorio
export function skirmish({ rivals, skill, size, hazards, seed }) {
  const n = rivals + 1;
  for (let attempt = 0; ; attempt++) {
    const r = rng(seed * 977 + attempt * 31 + 7);
    const per = [2, 3, 5][size] - (n === 4 ? 1 : 0);
    const base = [[n === 4 ? 180 : 450, n === 4 ? 1200 : 1230, 3, 0]];
    for (let i = 0; i < per; i++) base.push([110 + r() * 680, 720 + r() * 560, 1 + Math.floor(r() * 2.4), -1, r() < 0.14 ? 'vivero' : r() < 0.14 ? 'fortin' : 'normal']);
    const colonies = [[CX, CY, 3], ...spin(n, base)];
    let ok = colonies.every(c => c[0] > 70 && c[0] < W - 70 && c[1] > 70 && c[1] < H - 70);
    for (let i = 0; ok && i < colonies.length; i++) for (let j = 0; j < i; j++)
      if (Math.hypot(colonies[i][0] - colonies[j][0], colonies[i][1] - colonies[j][1]) < (attempt > 3000 ? 95 : 135)) ok = false;
    if (!ok) continue;
    const lvl = { name: 'Escaramuza', zone: Math.floor(r() * 4), owners: n, ai: Array(rivals).fill(skill), colonies, custom: true };
    if (hazards) {
      const far = (x, y, d) => colonies.every(c => Math.hypot(c[0] - x, c[1] - y) > d);
      for (let t = 0; t < 60 && !lvl.gates; t++) { const x = 90 + r() * 720, y = 800 + r() * 480; if (far(x, y, 85) && far(W - x, H - y, 85)) lvl.gates = [[x, y, W - x, H - y]]; }
      const x = 150 + r() * 600, y = 780 + r() * 300;
      if (r() < 0.5) lvl.inks = [{ x, y, r: 105 }, { x: W - x, y: H - y, r: 105 }];
      else { const a = r() * 6.28; lvl.currents = [{ x, y, r: 125, ax: Math.cos(a) * 38, ay: Math.sin(a) * 38 }, { x: W - x, y: H - y, r: 125, ax: -Math.cos(a) * 38, ay: -Math.sin(a) * 38 }]; }
      if (r() < 0.5) lvl.urchins = [{ path: [[CX - 150, CY - 130], [CX + 150, CY - 130], [CX + 150, CY + 130], [CX - 150, CY + 130]], speed: 50 }];
    }
    return lvl;
  }
}
