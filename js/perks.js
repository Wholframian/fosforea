// Mejoras permanentes de la campaña. Se pagan con las perlas ganadas y se pueden devolver.
export const COSTS = [2, 4, 6];
export const PERKS = [
  { id: 'cria', name: 'Cría abundante', text: n => `Tus colonias crían un ${n * 6} % más`, apply: (r, n) => { r.prod = 1 + n * 0.06; } },
  { id: 'nado', name: 'Aletas largas', text: n => `Tus unidades nadan un ${n * 6} % más rápido`, apply: (r, n) => { r.speed = 1 + n * 0.06; } },
  { id: 'coral', name: 'Coral duro', text: n => `Tus colonias aguantan un ${n * 12} % más`, apply: (r, n) => { r.hp = 1 + n * 0.12; } },
  { id: 'banco', name: 'Gran banco', text: n => `Empiezas con ${n * 8} unidades más`, apply: (r, n) => { r.start = n * 8; } },
  { id: 'chispa', name: 'Chispa', text: n => `${n * 15} de energía inicial y un ${n * 12} % más de recarga`, apply: (r, n) => { r.energy = n * 15; r.regen = 1 + n * 0.12; } },
  { id: 'maestria', name: 'Maestría', text: n => `Los poderes cuestan un ${n * 8} % menos`, apply: (r, n) => { r.cost = 1 - n * 0.08; } },
];
export const spent = owned => PERKS.reduce((a, p) => a + COSTS.slice(0, owned[p.id] || 0).reduce((x, y) => x + y, 0), 0);
export const rules = owned => { const r = {}; for (const p of PERKS) if (owned[p.id]) p.apply(r, owned[p.id]); return r; };
