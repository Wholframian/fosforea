import { Sim, STEP, ORBIT, HOVER, KINDS, TYPES, SIZES, POWERS, BOSSES } from './sim.js';
import { Bot } from './ai.js';
import { LEVELS, ORDER, ZONES, HUGE, daily, DIFFS, SKILL_BY_DIFF, withDiff, skirmish } from './levels.js';
import { Renderer, paletteFor, unitIcon } from './render.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { PERKS, COSTS, spent, rules as perkRules } from './perks.js';
import { Net, TURN } from './net.js';

const screen_ = window.screen, $ = id => document.getElementById(id), menu = $('menu'), hud = $('hud');
const KEY = 'fosforea-v1';
const save = { stars: {}, music: true, fx: true, vibrate: true, speed: 1, diff: 1, full: true, custom: {}, versus: {}, perks: {}, daily: {} };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
if (![0, 1, 2].includes(save.diff)) save.diff = 1;
save.custom = { rivals: 1, size: 1, hazards: true, ...save.custom };
save.versus = { mode: 'todos', size: 1, hazards: true, pace: 1, ...save.versus };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };

const R = new Renderer($('game')), snd = new Sound();
snd.music = save.music; snd.fx = save.fx;
// kind: 'demo' | 'solo' | 'shared' (dos en un móvil) | 'host' | 'client'
let sim, bots = [], level, kind = 'demo', me = 0, screen = 'home', acc = 0, frac = [1, 1], ping = null, endAt = 0, tut = 0, tipUntil = 0;
let pending = [], turns = [], wantState = new Set(), pace = 1, stalled = 0;
const online = () => kind === 'host' || kind === 'client', demo = () => kind === 'demo';
const upright = () => innerHeight > innerWidth && !okPortrait && matchMedia('(pointer: coarse)').matches;
let okPortrait = false;
const running = () => !(upright() && screen === 'play' && !online()) && screen !== 'end' && (screen !== 'pause' || online());

// ---------- Partida
const withPerks = l => { const perks = perkRules(save.perks); return { ...l, perks, prod: l.prod.map((p, o) => o ? p : p * (perks.prod || 1)) }; };
function begin(l, { as = 'solo', seat = 0, seed = (Math.random() * 1e9) | 0, ai } = {}) {
  level = l; l.hue ??= ZONES[l.zone].hue; kind = as; me = seat;
  let rules = l;
  if (as === 'solo') rules = l.custom ? { ...l, ai: l.daily ? l.ai : l.ai.map(() => SKILL_BY_DIFF[save.diff]) } : withPerks(withDiff(l, save.diff));
  sim = new Sim(rules, seed);
  bots = (ai || rules.ai.map((k, i) => [i + 1, k])).map(([o, k]) => new Bot(sim, o, k));
  if (as === 'demo') bots.push(new Bot(sim, 0, 2));
  pending = []; turns = []; wantState.clear(); stalled = 0; acc = 0; endAt = 0; ping = null; tut = 0;
  input.clear(); input.shared = as === 'shared'; input.ui.hint = null;
  R.setSim(sim, me, as === 'shared');
}
// Pantalla completa y en horizontal. Android solo deja girarla tras un toque y a pantalla completa.
async function landscape() {
  try { if (save.full && !document.fullscreenElement && matchMedia('(pointer: coarse)').matches) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch {}
  try { await screen_.orientation?.lock?.('landscape'); } catch {}
}
function rotateHint() { $('rotate').hidden = !(screen === 'play' && upright()); }
function play(l, o) {
  if (l.daily) o = { ...o, seed: l.seed };
  landscape();
  begin(l, o); frac = [1, 1]; tut = l.tutorial ? 1 : 0; show('play'); layout();
  const g = l.goal, name = R.team(me).name.toLowerCase();
  tip(tut ? '' : g?.type === 'boss' ? `${BOSSES[l.boss.k].name} duerme. Derrótalo para ganar. ${BOSSES[l.boss.k].hint}` : g?.type === 'survive' ? `Aguanta ${clock(g.time)} sin perder todas tus colonias.` : g?.type === 'hold' ? `Domina la colonia central durante ${g.time} segundos en total.`
    : kind === 'shared' ? innerWidth > innerHeight ? 'Arrastrad desde vuestras colonias. Ámbar a la izquierda, carmín a la derecha.' : 'Arrastrad desde vuestras colonias. Ámbar abajo, rival arriba.' : online() ? `Tu color es ${name}.${l.teams ? ` Tu aliado es ${R.team(3 - me).name.toLowerCase()}.` : ''}` : l.teams ? 'Tu aliado es coral. Los rivales son lila y hielo.' : l.tip || (R.big ? 'Mapa grande: mueve la cámara con dos dedos o toca el minimapa.' : ''), g?.type === 'boss' ? 10 : 7);
}
function tip(text, secs = 0) { $('tip').textContent = text; $('tip').hidden = !text; tipUntil = secs ? performance.now() + secs * 1000 : 0; }
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const buzz = ms => { if (save.vibrate && !demo()) try { navigator.vibrate?.(ms); } catch {} };

// Toda acción de un jugador es una orden; en línea pasa antes por el anfitrión.
function issue(cmd) { if (kind === 'client') net?.send({ t: 'c', c: cmd }); else if (kind === 'host') pending.push(cmd); else sim.command(cmd); }
function apply(cmd) { if (cmd.bot !== undefined) { if (!bots.some(b => b.o === cmd.bot)) bots.push(new Bot(sim, cmd.bot, 2)); } else sim.command(cmd); }
const validCmd = (c, o) => c && c.o === o && (c.from !== undefined || (Number.isFinite(c.x) && Number.isFinite(c.y))) && (c.p ? Object.hasOwn(POWERS, c.p) : c.from !== undefined ? Number.isInteger(c.from) && Number.isInteger(c.to) : Array.isArray(c.ids) && c.ids.length <= 2400 && c.ids.every(Number.isInteger));

const uids = ids => ids.map(i => sim.uid[i]);
const selected = () => { const a = []; for (let i = 0; i < sim.n; i++) if (sim.sel[i] && !sim.dead[i]) a.push(i); return a; };
const clear = () => sim.sel.fill(0);
function choose(o, test, f) { const a = []; for (let i = 0; i < sim.n; i++) if (sim.own[i] === o && !sim.dead[i] && test(i)) a.push(i); return a.slice(0, Math.ceil(a.length * f)); }
function pick(test) { clear(); const a = choose(me, test, frac[0]); for (const i of a) sim.sel[i] = 1; if (a.length) snd.play('select'); return a.length; }
const around = c => i => sim.st[i] <= HOVER && (sim.st[i] === ORBIT ? sim.home[i] === c.i : Math.hypot(sim.x[i] - c.x, sim.y[i] - c.y) < c.r + 60);
function send(ids, x, y) {
  if (!ids.length) return;
  const { c, boss } = sim.aim(me, x, y); issue({ o: me, ids: uids(ids), x, y }); clear(); snd.play('send');
  ping = { x: (c || boss)?.x ?? x, y: (c || boss)?.y ?? y, a: 1 };
  if (tut === 2 || (tut === 1 && c && c.owner !== me)) tut = 3; else if (tut === 4 && c?.owner === me) tut = 5;
}
const describe = c => `${TYPES[c.type].name} ${SIZES[c.maxLevel].name.toLowerCase()}, nivel ${c.level} de ${c.maxLevel}. Cría ${KINDS[TYPES[c.type].kind].name.toLowerCase()}s${c.owner < 0 ? ` y pide ${Math.ceil(c.need)}` : ''}.`;
const input = new Input($('game'), R, {
  active: () => screen === 'play' && !demo() && sim.winner === null && (kind === 'shared' || sim.alive[me]),
  ownColony: (x, y, p) => { const c = sim.colonyAt(x, y, p); return c?.owner === me ? c : null; },
  target: (x, y) => sim.bossAt(x, y) || sim.colonyAt(x, y, 10),
  held() { snd.play('select'); buzz(35); },
  route(from, to) {
    if (to.i === from.i) return this.unroute(from);
    const off = from.route === to.i; issue({ o: from.owner, from: from.i, to: to.i }); snd.play('send');
    if (kind !== 'shared') tip(off ? 'Ruta automática quitada.' : 'Ruta automática puesta. Mantén pulsada la colonia para quitarla.', 3);
  },
  unroute(c) { if (c.route < 0) return; issue({ o: c.owner, from: c.i, to: -1 }); snd.play('select'); buzz(20); if (kind !== 'shared') tip('Ruta automática quitada.', 2.5); },
  tap(x, y, dbl) {
    const c = sim.colonyAt(x, y, 14), ids = selected();
    if (dbl && c?.owner === me) return void pick(() => true);
    if (ids.length) send(ids, x, y);
    else if (c?.owner === me) { if (pick(around(c)) && tut === 1) tut = 2; }
    else if (!pick(i => sim.st[i] === HOVER && Math.hypot(sim.x[i] - x, sim.y[i] - y) < 60) && c && !tut) tip(describe(c), 3);
  },
  dragSend(c, x, y) { let ids = selected(); if (!ids.length || !ids.some(around(c))) { pick(around(c)); ids = selected(); } send(ids, x, y); },
  lasso(l) { if (l && pick(i => Math.hypot(sim.x[i] - l.x, sim.y[i] - l.y) < l.r) && tut === 1) tut = 2; },
  cast(p, x, y) { cast(me, p, x, y); powers(); },
  // Dos jugadores en el mismo móvil
  grab(x, y) {
    const c = sim.colonyAt(x, y, 26);
    if (c && (c.owner === 0 || c.owner === 1)) return { x: c.x, y: c.y, r: c.r, o: c.owner, i: c.i, c: R.team(c.owner).l };
    let o = -1, bd = 3600; for (let i = 0; i < sim.n; i++) if (sim.own[i] < 2 && sim.st[i] === HOVER) { const d = (sim.x[i] - x) ** 2 + (sim.y[i] - y) ** 2; if (d < bd) { bd = d; o = sim.own[i]; } }
    return o < 0 ? null : { x, y, r: 30, o, i: -1, c: R.team(o).l };
  },
  sharedSend(d, x, y, hold) {
    if (hold && d.i >= 0 && hold.i !== undefined) return this.route(sim.colonies[d.i], hold);
    const ids = choose(d.o, d.i >= 0 ? around(sim.colonies[d.i]) : i => sim.st[i] === HOVER && Math.hypot(sim.x[i] - d.x0, sim.y[i] - d.y0) < 80, frac[d.o]);
    if (ids.length) { issue({ o: d.o, ids: uids(ids), x, y }); snd.play('send'); }
  },
});

// ---------- Poderes
const ICONS = {
  oleada: '<path d="M4 7l5 5-5 5M12 7l5 5-5 5"/>', escudo: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>',
  estallido: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/>',
};
function cast(o, p, x, y) {
  if (sim.energy[o] < sim.cost(o, p) || !sim.alive[o]) return;
  if (p === 'escudo') { const c = sim.colonyAt(x, y, 40); if (!c || c.owner < 0 || sim.foes(o, c.owner)) return void (kind !== 'shared' && tip('Toca una colonia tuya para protegerla.', 2.5)); }
  issue({ o, p, x, y });
}
// En el mismo móvil los poderes eligen solos el mejor objetivo
function autoTarget(o, p) {
  let best = null, bs = 0;
  if (p === 'escudo') { for (const c of sim.colonies) if (c.owner === o) { let k = 1; for (let i = 0; i < sim.n; i++) if (sim.home[i] === c.i && sim.st[i] > HOVER && sim.foes(sim.own[i], o)) k++; if (k > bs) { bs = k; best = c; } } return best; }
  for (let i = 0; i < sim.n; i += 3) if (sim.foes(sim.own[i], o)) {
    let k = 0; for (let j = 0; j < sim.n; j += 2) if (sim.foes(sim.own[j], o) && Math.hypot(sim.x[j] - sim.x[i], sim.y[j] - sim.y[i]) < POWERS.estallido.r) k++;
    if (k > bs) { bs = k; best = { x: sim.x[i], y: sim.y[i] }; }
  }
  return best;
}
hud.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.frac) { const s = +b.dataset.frac; frac[s] = frac[s] === 1 ? 0.5 : frac[s] === 0.5 ? 0.25 : 1; b.textContent = `${frac[s] * 100} %`; }
  const p = b.dataset.p; if (!p) return;
  const o = kind === 'shared' ? +b.dataset.o : me;
  if (sim.energy[o] < sim.cost(o, p)) return void (kind !== 'shared' && tip(`${POWERS[p].name}: ${{ oleada: 'tus unidades nadan más rápido', escudo: 'una colonia tuya no recibe daño', estallido: 'daña a los enemigos de una zona' }[p]}. Le falta energía.`, 3));
  if (p === 'oleada') cast(o, p, 0, 0);
  else if (kind === 'shared') { const t = autoTarget(o, p); if (t) cast(o, p, t.x, t.y); }
  else { input.ui.cast = input.ui.cast === p ? null : p; if (input.ui.cast) tip(p === 'escudo' ? 'Toca una colonia tuya para protegerla.' : 'Toca donde quieras el estallido.', 3); }
  powers();
});
function powers() {
  for (const b of hud.querySelectorAll('[data-p]')) { const o = kind === 'shared' ? +b.dataset.o : me, k = sim.energy[o] / sim.cost(o, b.dataset.p); b.style.setProperty('--k', Math.min(1, k).toFixed(2)); b.classList.toggle('ready', k >= 1); b.setAttribute('aria-pressed', input.ui.cast === b.dataset.p); }
}

function tutorial() {
  const home = sim.colonies[0], near = sim.colonies[1], ui = input.ui; ui.hint = null;
  if (!tut || demo()) return;
  if (tut === 1) { tip('Toca tu colonia para seleccionar sus larvas.'); ui.hint = home; }
  else if (tut === 2) { tip('Ahora toca la colonia gris para conquistarla.'); ui.hint = near; if (!selected().length) tut = 1; }
  else if (tut === 3) { tip('Muy bien. Cada colonia tuya cría más larvas.'); if (sim.colonies.filter(c => c.owner === 0).length > 1) tut = 4; }
  else if (tut === 4) { tip('Arrastra desde una colonia vecina hasta la mediana, o selecciona y tócala, para subirla de nivel.'); ui.hint = home; if (home.level > 1) tut = 5; }
  else if (tut === 5) { tip('Las larvas enemigas y las tuyas se anulan una a una. ¡Conquista la colonia rival!', 7); ui.hint = sim.colonies[3]; tut = 6; }
  else if (tut === 6 && !tipUntil) { tip(''); tut = 0; }
}

// ---------- Bucle
// Un paso de simulación. Devuelve false si falta el turno del anfitrión.
function advance() {
  if (online() && sim.tick % TURN === 0 && sim.winner === null) {
    const n = sim.tick / TURN;
    if (kind === 'host') {
      for (const id of wantState) net.send({ t: 'state', d: JSON.stringify({ sim: sim.dump(), bots: bots.map(b => b.dump()) }) }, id);
      wantState.clear();
      const c = pending; pending = [];
      net.send(n % 50 === 0 ? { t: 't', n, c, h: sim.hash() } : { t: 't', n, c }); c.forEach(apply);
    } else {
      while (turns.length && turns[0].n < n) turns.shift();
      const q = turns[0]; if (!q || q.n !== n) return false;
      turns.shift();
      if (q.h !== undefined && q.h !== sim.hash()) net.send({ t: 'desync' });
      for (const c of q.c) if (c.bot !== undefined || validCmd(c, c.o)) apply(c);
    }
  }
  sim.step(); for (const b of bots) b.update();
  for (const e of sim.events) event(e); sim.events.length = 0;
  return true;
}
let prev = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - prev) / 1000); prev = now; const go = running();
  if (go && screen === 'play' && !demo()) input.tick(now, dt);
  if (go) {
    let sp = demo() ? 1 : online() ? pace : kind === 'shared' ? save.versus.pace : save.speed;
    if (kind === 'client' && turns.length > 3) sp *= turns.length > 15 ? 8 : 1.3; // ponerse al día
    acc += dt * sp; let k = 0;
    while (acc >= STEP && k++ < 24) { if (!advance()) { stalled += dt; acc = 0; break; } stalled = 0; acc -= STEP; }
    if (k > 24) acc = 0;
    if (demo() && (sim.winner !== null || sim.time > 400)) begin(demoLevel(), { as: 'demo' });
    if (!demo()) {
      hudTick(now); tutorial(); if (tipUntil && now > tipUntil) tip('');
      if (stalled > 2) tip('Esperando al anfitrión…', 1);
      if (sim.winner !== null && !endAt) { endAt = now + 1400; snd.play(kind === 'shared' || won() ? 'win' : 'lose'); buzz(80); }
      if (endAt && now > endAt) finish();
    }
  }
  if (ping) ping.a -= dt * 2.5;
  R.draw(now / 1000, go ? dt : 0, go ? Math.min(1, acc / STEP) : 0, { ...input.ui, ping });
}
const won = () => sim.winner === sim.teams[me];
function event(e) {
  R.event(e); if (demo()) return;
  const friend = e.o !== undefined && !sim.foes(e.o, me);
  if (e.t === 'feed' && !friend) return;
  if (e.t === 'trick') { snd.play(e.k === 'descarga' ? 'zap' : 'cast'); if (e.k === 'despierta') { tip(`¡${BOSSES[sim.boss.k].name} se ha despertado!`, 3); buzz(120); } return; }
  if (e.t === 'bossdown') { snd.play('capture'); buzz([60, 40, 120]); return; }
  snd.play(e.t === 'spit' ? 'zap' : e.t, e.k);
  if (e.t === 'capture' && e.o === me) buzz(30);
  if (e.t === 'fall' && e.o === me) buzz([40, 40, 40]);
  if (e.t === 'out') tip(e.o === me && kind !== 'shared' ? 'Has perdido todas tus colonias.' : `${R.team(e.o).name} se ha apagado.`, 3);
}
let hudAt = 0;
function hudTick(now) {
  if (now < hudAt) return; hudAt = now + 150;
  for (const el of $('power').children) el.style.flexGrow = sim.pop[el.dataset.o] + 0.01;
  $('clock').textContent = clock(sim.goal.type === 'survive' ? Math.max(0, sim.goal.time - sim.time) : sim.time);
  const n = selected().length; $('b-clear').hidden = !n; $('nsel').textContent = n; $('b-all').hidden = !!n || kind === 'shared';
  if (level.powers) powers();
  if (R.big) R.mini($('mini'));
}
function layout() {
  const pal = paletteFor(level), order = [...Array(sim.owners).keys()].sort((a, b) => sim.foes(a, me) - sim.foes(b, me) || (b === me) - (a === me));
  $('power').innerHTML = order.map(o => `<i data-o="${o}" style="background:${pal[o].c};flex-grow:1"></i>`).join('');
  const shared = kind === 'shared'; hud.classList.toggle('shared', shared); $('side2').hidden = !shared;
  $('b-speed').hidden = online() || shared; $('b-speed').textContent = `${save.speed}×`;
  for (const b of hud.querySelectorAll('[data-frac]')) b.textContent = '100 %';
  for (const s of hud.querySelectorAll('[data-powers]')) s.innerHTML = level.powers ? Object.keys(POWERS).map(p => `<button data-p="${p}" data-o="${s.dataset.powers}" aria-label="${POWERS[p].name}"><svg viewBox="0 0 24 24">${ICONS[p]}</svg></button>`).join('') : '';
  $('mini').hidden = !R.big; hudAt = 0;
}
function sizeMini() { const land = innerWidth > innerHeight; $('mini').width = land ? 200 : 130; $('mini').height = land ? 130 : 200; $('mini').hidden = !R.big; }
for (const t of ['pointerdown', 'pointermove']) $('mini').addEventListener(t, e => { if (t === 'pointermove' && !e.buttons) return; const b = $('mini').getBoundingClientRect(); R.miniLook($('mini'), (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); hudAt = 0; });
$('b-all').onclick = () => pick(() => true);
$('b-clear').onclick = clear;
$('b-speed').onclick = () => { save.speed = save.speed % 3 + 1; store(); $('b-speed').textContent = `${save.speed}×`; };
$('b-pause').onclick = () => pause();
function pause() { if (screen === 'play' && sim.winner === null) show('pause'); }
document.addEventListener('visibilitychange', () => { if (document.hidden && !online()) pause(); snd.pause(document.hidden); });
addEventListener('pointerdown', () => snd.unlock(), true);
addEventListener('resize', () => { R.resize(); sizeMini(); input.clear(); rotateHint(); });
$('b-rotate').onclick = landscape;
$('b-portrait').onclick = () => { okPortrait = true; rotateHint(); };
addEventListener('keydown', e => { if (e.key === 'Escape') screen === 'pause' ? show('play') : goBack(); });

// ---------- En línea
let net = null, lobby = null;
const seatsFor = mode => mode === 'parejas' ? 4 : 2;
function leave() { net?.close(); net = null; lobby = null; }
const netError = e => ({ 'peer-unavailable': 'No existe ninguna sala con ese código.', 'browser-incompatible': 'Este navegador no permite partidas en línea.' }[e?.type] || 'No se ha podido conectar. Revisa la conexión y vuelve a intentarlo.');
async function connect(code) {
  leave(); show('notice', { title: code ? 'Entrando en la sala' : 'Creando la sala', text: 'Un momento…', busy: true });
  const n = net = new Net({ join: seat, leave: unseat, msg: receive, closed: () => { leave(); show('notice', { title: 'Partida terminada', text: 'Se ha perdido la conexión con el anfitrión.' }); } });
  try {
    if (code) { lobby = { mode: 'todos', seats: [], me: -1 }; await n.join(code); }
    else { const c = await n.host(); if (net !== n) return n.close(); lobby = { code: c, mode: save.versus.mode, seats: ['yo'], me: 0 }; lobby.seats.length = seatsFor(lobby.mode); show('lobby'); }
  } catch (e) { if (net !== n) return; leave(); show('notice', { title: 'Sin conexión', text: netError(e), retry: true }); }
}
function shareLobby() {
  lobby.seats.forEach((id, i) => { if (id && id !== 'yo') net.send({ t: 'lobby', mode: lobby.mode, seats: Array.from(lobby.seats, Boolean), me: i }, id); });
  if (screen === 'lobby') show('lobby');
}
function seat(id) {
  const free = (lobby.mode === 'parejas' ? [1, 3, 2] : [1]).find(i => !lobby.seats[i]);
  if (free === undefined || online()) { net.send({ t: 'full' }, id); setTimeout(() => net?.drop(id), 500); return; }
  lobby.seats[free] = id; snd.play('capture'); buzz(40); shareLobby();
}
function unseat(id) {
  const i = lobby?.seats.indexOf(id); if (i === undefined || i < 0) return;
  lobby.seats[i] = undefined;
  if (kind === 'host' && screen !== 'lobby') { pending.push({ bot: i }); tip(`${R.team(i).name} se ha ido. Sigue la IA.`, 4); }
  shareLobby();
}
function swapSeat(i) { const mate = [0, 1, 1, 0], to = [0, 1, 2, 3].find(k => mate[k] !== mate[i] && !lobby.seats[k]); if (to === undefined) return; lobby.seats[to] = lobby.seats[i]; lobby.seats[i] = undefined; if (lobby.me === i) lobby.me = to; shareLobby(); }
function receive(id, d) {
  if (net.isHost) {
    const o = lobby.seats.indexOf(id); if (o < 0) return;
    if (d.t === 'c' && kind === 'host' && validCmd(d.c, o)) pending.push(d.c);
    if (d.t === 'desync') wantState.add(id);
    if (d.t === 'swap' && screen === 'lobby' && lobby.mode === 'parejas') swapSeat(o);
    return;
  }
  if (d.t === 'lobby') { lobby = { ...lobby, mode: d.mode, seats: d.seats, me: d.me }; if (!online() || screen === 'lobby') show('lobby'); }
  if (d.t === 'full') { leave(); show('notice', { title: 'Sala llena', text: 'La partida ya ha empezado o no quedan sitios.' }); }
  if (d.t === 'start') { pace = d.pace; play(JSON.parse(d.level), { as: 'client', seat: d.me, seed: d.seed, ai: d.ai }); }
  if (d.t === 't' && kind === 'client') turns.push(d);
  if (d.t === 'state' && kind === 'client') { const s = JSON.parse(d.d); sim.restore(s.sim); bots = s.bots.map(b => Bot.from(sim, b)); turns = []; }
}
function startOnline() {
  const l = newVersus(lobby.mode), seed = (Math.random() * 1e9) | 0, ai = [], text = JSON.stringify(l);
  for (let i = 0; i < seatsFor(lobby.mode); i++) if (!lobby.seats[i]) ai.push([i, SKILL_BY_DIFF[save.diff]]);
  pace = save.versus.pace;
  lobby.seats.forEach((id, i) => { if (id && id !== 'yo') net.send({ t: 'start', level: text, seed, me: i, ai, pace }, id); });
  play(JSON.parse(text), { as: 'host', seat: lobby.me, seed, ai });
}

// ---------- Resultado
function finish() {
  endAt = 0; let stars = 0; const win = won();
  if (win && kind === 'solo' && !level.custom) {
    if (level.goal?.type === 'survive') { const c = sim.colonies.filter(c => c.owner === 0).length; stars = c >= 4 ? 3 : c >= 2 ? 2 : 1; }
    else stars = sim.time <= level.par ? 3 : sim.time <= level.par * 1.7 ? 2 : 1;
    save.stars[level.id] = Math.max(stars, save.stars[level.id] || 0); store();
  }
  let best = false;
  if (level.daily && win) {
    const d = save.daily, prevDay = dayKey(new Date(Date.now() - 864e5));
    if (d.day !== level.daily) { d.streak = d.day === prevDay ? (d.streak || 0) + 1 : 1; d.day = level.daily; d.best = Infinity; }
    if (sim.time < (d.best ?? Infinity)) { d.best = Math.round(sim.time * 10) / 10; best = true; } store();
  }
  show('end', { win, stars, best });
}
const dots = (n, big) => `<div class="stars${big ? ' big' : ''}" role="img" aria-label="${n} de 3 perlas">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>`;

// ---------- Pantallas
// place: posición en la campaña; el id del nivel solo identifica el progreso guardado
const place = id => ORDER.findIndex(l => l.id === id);
const open = id => { const p = place(id); return p === 0 || save.stars[id] || save.stars[ORDER[p - 1].id]; };
const next = () => (ORDER.find(l => !save.stars[l.id]) || ORDER.at(-1)).id;
const pearls = () => Object.values(save.stars).reduce((a, b) => a + b, 0), purse = () => pearls() - spent(save.perks);
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const opts = (set, key, label, list) => `<fieldset><legend>${label}</legend><div class="opts">${list.map(([v, t]) => `<button data-set="${set}" data-opt="${key}" data-v="${v}" aria-pressed="${String((set ? save[set] : save)[key]) === String(v)}">${t}</button>`).join('')}</div></fieldset>`;
const toggle = (key, label) => `<button data-toggle="${key}" aria-pressed="${save[key]}">${label}: ${save[key] ? 'sí' : 'no'}</button>`;
const back = (t, extra = '') => `<div class="bar"><button class="round" data-go="home" aria-label="Volver"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h2>${t}</h2>${extra}</div>`;
const diffOpts = (label = 'Dificultad') => opts('', 'diff', label, DIFFS.map((t, i) => [i, t]));
const SIZE = [[0, 'Pocas'], [1, 'Normal'], [2, 'Muchas'], [HUGE, 'Enorme']], PACE = [[1, 'Tranquilo'], [1.5, 'Medio'], [2, 'Rápido']], MODE = [['todos', '1 vs 1'], ['parejas', '2 vs 2']];
const seats = () => { const pairs = lobby.mode === 'parejas', pal = paletteFor({ teams: pairs }); return `<div class="seats${pairs ? '' : ' two'}">${(pairs ? [0, 3, 1, 2] : [0, 1]).map(i => { const on = lobby.seats[i], mine = i === lobby.me; return `<div class="seat${on ? '' : ' ai'}" style="background:${pal[i].c}">${pal[i].name}<small>${mine ? 'Tú' : on ? 'Jugador' : pairs ? 'IA, o libre' : 'Esperando'}</small></div>`; }).join('')}</div>`; };
const UNIT_TEXT = ['Equilibrada. La cría la anémona.', 'Muy rápido, ideal contra espinas. Aporta menos al conquistar. Lo cría la medusa.', 'Lenta y muy resistente. Vale por tres y media al conquistar. La cría la concha.', 'Dispara de lejos y frena a las corazas. La cría el espinar.'];

const SCREENS = {
  play: () => '',
  home: () => `<section class="home"><h1>Fosforea</h1><p>Enciende el fondo del mar.</p>${diffOpts()}
    <button class="go" data-level="${next()}">${Object.keys(save.stars).length ? `Continuar: nivel ${place(next()) + 1}` : 'Jugar'}</button>
    <button data-go="versus">1 vs 1 y 2 vs 2</button><div class="pair"><button data-go="map">Campaña</button><button data-go="custom">Escaramuza</button></div>
    <div class="pair"><button data-go="daily">Reto diario</button><button data-go="perks">Mejoras${purse() >= 2 && Object.keys(save.stars).length ? ' <i class="dot" aria-label="Tienes perlas para gastar"></i>' : ''}</button></div>
    <div class="pair"><button data-go="help">Cómo se juega</button><button data-go="settings">Ajustes</button></div></section>`,
  map: () => back('Campaña', `<span>${pearls()} / ${LEVELS.length * 3} perlas</span>`) +
    `<div class="zone">${diffOpts().replace('<div class="opts">', '<div class="opts" style="grid-template-columns:none">')}</div>` +
    ZONES.map((z, k) => `<section class="zone"><h3>${z.name}</h3><p>${z.text}</p><div>${ORDER.filter(l => l.zone === k).map(l =>
      `<button class="lvl${l.id === next() ? ' next' : ''}${l.boss ? ' boss' : ''}" data-level="${l.id}" ${open(l.id) ? '' : 'disabled'}><b>${l.boss ? 'Jefe' : place(l.id) + 1}</b>${l.name}${dots(save.stars[l.id] || 0)}</button>`).join('')}</div></section>`).join(''),
  perks: () => back('Mejoras', `<span>${purse()} ${purse() === 1 ? 'perla libre' : 'perlas libres'}</span>`) + `<section class="shop"><p>Gasta las perlas de la campaña en mejoras permanentes. Solo cuentan en la campaña, así que los duelos siguen igualados.</p>
    ${PERKS.map(p => { const n = save.perks[p.id] || 0, full = n >= COSTS.length, c = COSTS[n]; return `<div class="perk"><b>${p.name}</b>${dots(n).replace('perlas', 'niveles')}<span>${p.text(Math.min(3, n + (full ? 0 : 1)))}.</span><button data-perk="${p.id}" ${full || purse() < c ? 'disabled' : ''}>${full ? 'Al máximo' : `${c} perlas`}</button></div>`; }).join('')}
    ${spent(save.perks) ? '<button data-act="refund">Recuperar todas las perlas</button>' : ''}</section>`,
  daily: () => { const l = daily(dayKey()), d = save.daily, done = d.day === dayKey(), on = done || d.day === dayKey(new Date(Date.now() - 864e5)); return `<section class="sheet wide"><h2>Reto diario</h2>
    <p>Un arrecife nuevo cada día, el mismo para todo el mundo. Sin mejoras y contra una IA difícil.</p>
    <div class="nums"><div><b>${l.owners - 1}</b>${l.owners > 2 ? 'rivales' : 'rival'}</div><div><b>${done ? clock(d.best) : '–'}</b>tu mejor tiempo</div><div><b>${on ? d.streak || 0 : 0}</b>días seguidos</div></div>
    <button class="go" data-act="daily">${done ? 'Mejorar tiempo' : 'Jugar el reto'}</button><button data-go="home">Volver</button></section>`; },
  custom: () => `<section class="sheet wide"><h2>Escaramuza</h2>
    ${opts('custom', 'rivals', 'Rivales', [[1, '1'], [2, '2'], [3, '3']])}${diffOpts()}${opts('custom', 'size', 'Colonias', SIZE)}${opts('custom', 'hazards', 'Corrientes, remolinos y erizos', [[true, 'Con ellos'], [false, 'Sin ellos']])}
    <button class="go" data-act="skirmish">Empezar</button><button data-go="home">Volver</button></section>`,
  versus: () => `<section class="sheet wide head"><h2>1 vs 1 y 2 vs 2</h2>${opts('versus', 'mode', 'Modo', MODE)}${diffOpts('Dificultad de la IA')}${opts('versus', 'size', 'Colonias', SIZE)}${opts('versus', 'pace', 'Ritmo entre jugadores', PACE)}
    <button class="go" data-go="online">En línea</button><div class="row"><button data-act="shared">En este móvil</button><button data-act="versus-ai">Contra la IA</button></div>
    <p class="note">${save.versus.mode === 'parejas' ? 'La IA ocupa los puestos que queden libres.' : 'En este móvil, cada jugador usa un lado de la pantalla.'}</p><button data-go="home">Volver</button></section>`,
  online: () => `<section class="sheet wide"><h2>En línea</h2><p>Crea una sala y pasa el código, o escribe el de otra persona.</p><button class="go" data-act="host">Crear sala</button>
    <input id="code" maxlength="5" placeholder="Código" aria-label="Código de la sala" autocomplete="off" autocapitalize="characters" spellcheck="false"><button data-act="join">Unirse</button><button data-go="versus">Volver</button></section>`,
  lobby: () => { const pairs = lobby.mode === 'parejas', ready = pairs || lobby.seats[1]; return net?.isHost
    ? `<section class="sheet wide"><h2>Tu sala</h2><div class="code">${lobby.code}</div><button data-act="share">Compartir enlace</button>${seats()}${pairs ? '<button data-act="swap">Cambiar de equipo</button>' : ''}
      <button class="go" data-act="start" ${ready ? '' : 'disabled style="opacity:.5"'}>${ready ? 'Empezar' : 'Esperando rival'}</button><button data-act="leave">Cerrar sala</button></section>`
    : `<section class="sheet wide"><h2>Estás dentro</h2>${seats()}${pairs ? '<button data-act="swap">Cambiar de equipo</button>' : ''}<p>La partida empieza cuando quiera el anfitrión.</p><button data-act="leave">Salir</button></section>`; },
  notice: ({ title, text, busy, retry }) => `<section class="sheet"><h2>${title}</h2><p>${text}</p>${busy ? '<button data-act="leave">Cancelar</button>' : `<button class="go" data-go="${retry ? 'online' : 'home'}">${retry ? 'Volver a intentar' : 'Volver al menú'}</button>`}</section>`,
  settings: () => `<section class="sheet wide"><h2>Ajustes</h2>${toggle('music', 'Música')}${toggle('fx', 'Efectos')}${toggle('vibrate', 'Vibración')}${toggle('full', 'Pantalla completa')}<button data-go="home">Volver</button></section>`,
  help: () => { const t = paletteFor({})[0]; return `<section class="sheet wide"><h2>Cómo se juega</h2><dl>
    <div><dt>Seleccionar</dt><dd>Toca una colonia tuya, o arrastra sobre el agua para rodear unidades. Doble toque: todas.</dd></div>
    <div><dt>Enviar</dt><dd>Toca el destino, o arrastra directamente desde tu colonia.</dd></div>
    <div><dt>Crecer</dt><dd>Envía unidades a una colonia tuya: primero se cura y luego sube de nivel. El número central es su nivel y los puntos, hasta dónde llega.</dd></div>
    <div><dt>Conquistar</dt><dd>Una colonia gris pide unas cuantas unidades. Una enemiga hay que apagarla antes, y al caer pierde un nivel.</dd></div>
    <div><dt>Rutas automáticas</dt><dd>Arrastra de una colonia tuya a otra colonia y mantén el dedo un momento. Le irá enviando lo que críe, menos una pequeña guardia. Para quitarla, mantén pulsada la colonia.</dd></div>
    <div><dt>Mapas grandes</dt><dd>Mueve la cámara con dos dedos, toca el minimapa o acerca el dedo al borde mientras arrastras.</dd></div>
    <div><dt>Jefes</dt><dd>Toca al jefe con unidades seleccionadas para atacarlo. Las que defienden una colonia también lo atacan si se acerca.</dd></div>
    <div><dt>Defender</dt><dd>Las unidades que rodean una colonia salen solas a frenar a quien la ataca. Si la dejas vacía, queda indefensa. Las espinas no salen: disparan desde su sitio.</dd></div>
    <div><dt>Tamaños</dt><dd>De pequeña a gigante. Las grandes crían más, aguantan más y llegan a más nivel, pero cuestan más. Toca una gris o enemiga para ver qué es.</dd></div></dl>
    <h3 class="sec">Unidades</h3><div class="zoo">${KINDS.map((k, i) => `<div><img src="${unitIcon(i, t)}" alt=""><span><b style="color:var(--ink)">${k.name}.</b> ${UNIT_TEXT[i]}</span></div>`).join('')}</div>
    <h3 class="sec">Poderes</h3><dl><div><dt>Oleada, ${POWERS.oleada.cost} de energía</dt><dd>Tus unidades nadan mucho más rápido durante ${POWERS.oleada.time} segundos.</dd></div><div><dt>Escudo, ${POWERS.escudo.cost}</dt><dd>Una colonia no recibe daño durante ${POWERS.escudo.time} segundos.</dd></div><div><dt>Estallido, ${POWERS.estallido.cost}</dt><dd>Daña a todos los enemigos de una zona.</dd></div><div><dt>Perlas</dt><dd>Pasa por encima con cualquier unidad para ganar energía.</dd></div></dl>
    <h3 class="sec">El mar</h3><p>El fortín dispara a quien se acerca. Las corrientes empujan, la tinta frena, los remolinos teletransportan y los erizos devoran unidades de cualquiera. Pellizca para acercar la cámara.</p><button data-go="home">Volver</button></section>`; },
  pause: () => `<section class="sheet wide"><h2>${online() ? 'Menú' : 'Pausa'}</h2><p>${online() ? 'La partida en línea sigue en marcha.' : `${level.name}${kind === 'solo' ? ` · ${DIFFS[save.diff]}` : ''}`}</p><button class="go" data-go="play">Seguir</button>${online() ? '' : '<button data-act="retry">Reiniciar</button>'}${toggle('music', 'Música')}${toggle('fx', 'Efectos')}<button data-act="quit">${online() ? 'Abandonar' : 'Salir al menú'}</button></section>`,
  end: ({ win, stars, best }) => {
    const camp = kind === 'solo' && !level.custom, st = sim.stats[me], w = level.teams ? (sim.winner ? 'lila y hielo' : 'ámbar y coral') : R.team(Math.max(0, sim.winner)).name.toLowerCase();
    const title = kind === 'shared' ? `Gana ${w}` : win ? 'El arrecife es tuyo' : 'Tu luz se ha apagado';
    const again = kind === 'client' ? '<p>Si el anfitrión quiere la revancha, empezará sola.</p>' : kind === 'host' ? '<button class="go" data-act="lobby">Volver a la sala</button>' : '';
    return `<section class="sheet wide"><h2>${title}</h2>${camp && win ? dots(stars, true) : ''}${!win && camp ? '<p>Prueba a crecer antes de atacar, a usar los poderes, o baja la dificultad en el menú.</p>' : ''}
    ${camp && win && stars < 3 ? `<p>${level.goal?.type === 'survive' ? 'Termina con 4 colonias para lograr las 3 perlas.' : `Gana antes de ${clock(level.par)} para lograr las 3 perlas.`}</p>` : ''}
    ${level.daily && win ? `<p>${best ? 'Es tu mejor tiempo de hoy.' : `Tu mejor tiempo de hoy es ${clock(save.daily.best)}.`} Llevas ${save.daily.streak} ${save.daily.streak === 1 ? 'día' : 'días seguidos'}.</p>` : ''}
    <div class="nums"><div><b>${clock(sim.time)}</b>tiempo</div><div><b>${st.made}</b>unidades</div><div><b>${st.captured}</b>conquistas</div></div>
    ${again || (win && camp && level.id !== ORDER.at(-1).id ? `<button class="go" data-level="${ORDER[place(level.id) + 1].id}">Siguiente nivel</button><button data-act="retry">Repetir</button>` : `<button class="go" data-act="retry">${win || !camp ? 'Repetir' : 'Reintentar'}</button>`)}${level.daily && win ? '<button data-act="brag">Compartir tiempo</button>' : ''}<button data-act="quit">Salir al menú</button></section>`;
  },
};
function show(name, data) {
  const same = screen === name, y = menu.scrollTop;
  screen = name; menu.innerHTML = SCREENS[name](data); menu.scrollTop = same ? y : 0;
  hud.hidden = name !== 'play'; rotateHint(); menu.className = name === 'play' ? '' : name === 'home' ? 'dim' : 'over';
  if (!['play', 'pause', 'end'].includes(name) && !demo()) begin(demoLevel(), { as: 'demo' });
  if (name === 'map' && !same) menu.querySelector('.next')?.scrollIntoView({ block: 'center' });
  try { if (name !== 'home' && !history.state?.in) history.pushState({ in: 1 }, ''); } catch {}
}
// Botón Atrás de Android
function goBack() {
  if (screen === 'play') { if (input.ui.cast) { input.ui.cast = null; show('play'); } else pause(); }
  else if (['lobby', 'notice', 'online'].includes(screen)) { leave(); show('versus'); }
  else if (screen === 'pause' && online()) show('play');
  else if (screen !== 'home') { leave(); show('home'); }
}
addEventListener('popstate', goBack);
addEventListener('pagehide', () => net?.close());

const seed = () => (Math.random() * 1e6) | 0;
const newSkirmish = () => skirmish({ ...save.custom, skill: 1, seed: seed() });
const newVersus = (mode, size = save.versus.size) => { const l = skirmish({ ...save.versus, size, skill: 1, mode, rivals: 1, seed: seed() }); l.versus = true; l.hue = ZONES[l.zone].hue; return l; };
const demoLevel = () => LEVELS[[2, 7, 10, 13, 19][Math.random() * 5 | 0]];
const roomLink = () => `${location.origin}${location.pathname}?sala=${lobby.code}`;
const ACTIONS = {
  retry: () => kind === 'shared' ? ACTIONS.shared() : play(level),
  quit: () => { const c = level.custom; leave(); show(c ? 'home' : 'map'); },
  skirmish: () => play(newSkirmish()),
  daily: () => play(daily(dayKey())),
  refund: () => { save.perks = {}; store(); show('perks'); },
  async brag(b) { const text = `He completado el reto diario de Fosforea en ${clock(save.daily.best)}. ¿Me ganas?`, url = location.origin + location.pathname; try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); b.textContent = 'Copiado'; } } catch {} },
  'versus-ai': () => play(newVersus(save.versus.mode)),
  shared: () => { const pairs = save.versus.mode === 'parejas'; play(newVersus(save.versus.mode, Math.min(2, save.versus.size)), { as: 'shared', ai: pairs ? [[2, SKILL_BY_DIFF[save.diff]], [3, SKILL_BY_DIFF[save.diff]]] : [] }); },
  host: () => connect(),
  join: () => { const c = $('code').value.trim().toUpperCase(); if (/^[A-Z0-9]{5}$/.test(c)) connect(c); else $('code').focus(); },
  start: startOnline, lobby: () => { show('lobby'); shareLobby(); },
  swap: () => net.isHost ? swapSeat(lobby.me) : net.send({ t: 'swap' }),
  leave: () => { leave(); show('versus'); },
  async share(b) { try { if (navigator.share) await navigator.share({ title: 'Fosforea', text: `Juega conmigo a Fosforea. Sala ${lobby.code}`, url: roomLink() }); else { await navigator.clipboard.writeText(roomLink()); b.textContent = 'Enlace copiado'; } } catch {} },
};
menu.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset; snd.play('select');
  if (d.go) show(d.go);
  if (d.level) play(LEVELS[+d.level]);
  if (d.act) ACTIONS[d.act](b);
  if (d.opt) { (d.set ? save[d.set] : save)[d.opt] = d.v === 'true' ? true : d.v === 'false' ? false : isNaN(d.v) ? d.v : +d.v; store(); show(screen); }
  if (d.perk) { const n = save.perks[d.perk] || 0; if (n < COSTS.length && purse() >= COSTS[n]) { save.perks[d.perk] = n + 1; store(); snd.play('level'); } show('perks'); }
  if (d.toggle) { save[d.toggle] = !save[d.toggle]; store(); if (d.toggle === 'music') snd.setMusic(save.music); snd.fx = save.fx; show(screen); }
});

sizeMini(); begin(demoLevel(), { as: 'demo' }); show('home');
requestAnimationFrame(frame);
const params = new URLSearchParams(location.search), room = params.get('sala')?.toUpperCase();
if (room && /^[A-Z0-9]{5}$/.test(room)) { try { history.replaceState(null, '', location.pathname + (params.has('peer') ? `?peer=${+params.get('peer')}&prueba` : '')); } catch {} connect(room); }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (params.has('prueba')) window.juego = { get sim() { return sim; }, get bots() { return bots; }, get screen() { return screen; }, get lobby() { return lobby; }, get kind() { return kind; }, get turns() { return turns; }, R, save, play, LEVELS, show };
