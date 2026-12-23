import { Sim, STEP, ORBIT, HOVER } from './sim.js';
import { Bot } from './ai.js';
import { LEVELS, ZONES, skirmish } from './levels.js';
import { Renderer, TEAMS } from './render.js';
import { Sound } from './audio.js';
import { Input } from './input.js';

const $ = id => document.getElementById(id), menu = $('menu'), hud = $('hud');
const KEY = 'fosforea-v1';
const save = { stars: {}, music: true, fx: true, vibrate: true, speed: 1, custom: { rivals: 1, skill: 1, size: 1, hazards: true } };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };

const R = new Renderer($('game')), snd = new Sound();
snd.music = save.music; snd.fx = save.fx;
let sim, bots = [], level, screen = 'home', running = false, acc = 0, demo = true, frac = 1, ping = null, endAt = 0, tut = 0, tipUntil = 0;

// ---------- Partida
function load(l, isDemo = false) {
  level = l; l.hue ??= ZONES[l.zone].hue; demo = isDemo;
  sim = new Sim(l, (Math.random() * 1e9) | 0);
  bots = l.ai.map((k, i) => new Bot(sim, i + 1, k));
  if (isDemo) bots.push(new Bot(sim, 0, 2));
  R.setSim(sim); acc = 0; endAt = 0; ping = null; input.ui.lasso = input.ui.aim = null;
}
function start(l) {
  load(l); frac = 1; tut = l.tutorial ? 1 : 0; running = true; show('play'); buttons();
  const g = l.goal;
  tip(tut ? '' : g?.type === 'survive' ? `Aguanta ${clock(g.time)} sin perder todas tus colonias.` : g?.type === 'hold' ? `Domina la colonia central durante ${g.time} segundos en total.` : l.tip || '', 6);
}
function tip(text, secs = 0) { $('tip').textContent = text; $('tip').hidden = !text; tipUntil = secs ? performance.now() + secs * 1000 : 0; }
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const buzz = ms => { if (save.vibrate && !demo) try { navigator.vibrate?.(ms); } catch {} };

const selected = () => { const a = []; for (let i = 0; i < sim.n; i++) if (sim.sel[i] && !sim.dead[i]) a.push(i); return a; };
const clear = () => sim.sel.fill(0);
function pick(test, add) {
  if (!add) clear();
  const a = []; for (let i = 0; i < sim.n; i++) if (sim.own[i] === 0 && !sim.dead[i] && test(i)) a.push(i);
  const n = Math.ceil(a.length * frac); for (let k = 0; k < n; k++) sim.sel[a[k]] = 1;
  if (n) snd.play('select');
  return n;
}
const around = c => i => sim.st[i] <= HOVER && (sim.st[i] === ORBIT ? sim.home[i] === c.i : Math.hypot(sim.x[i] - c.x, sim.y[i] - c.y) < c.r + 60);
function send(ids, x, y) {
  if (!ids.length) return;
  const c = sim.order(ids, x, y); clear(); snd.play('send');
  ping = c ? { x: c.x, y: c.y, a: 1 } : { x, y, a: 1 };
  if (tut === 2 || (tut === 1 && c && c.owner !== 0)) tut = 3;
  else if (tut === 4 && c?.owner === 0) tut = 5;
}
const input = new Input($('game'), R, {
  active: () => running && !demo && !sim.result,
  ownColony: (x, y, p) => { const c = sim.colonyAt(x, y, p); return c?.owner === 0 ? c : null; },
  colonyAt: (x, y) => sim.colonyAt(x, y, 10),
  tap(x, y, dbl) {
    const c = sim.colonyAt(x, y, 14), ids = selected();
    if (dbl && c?.owner === 0) return void pick(() => true);
    if (ids.length) send(ids, x, y);
    else if (c?.owner === 0) { if (pick(around(c)) && tut === 1) tut = 2; }
    else pick(i => sim.st[i] === HOVER && Math.hypot(sim.x[i] - x, sim.y[i] - y) < 60);
  },
  dragSend(c, x, y) { let ids = selected(); if (!ids.length || !ids.some(around(c))) { pick(around(c)); ids = selected(); } send(ids, x, y); },
  lasso(l) { if (l && pick(i => Math.hypot(sim.x[i] - l.x, sim.y[i] - l.y) < l.r) && tut === 1) tut = 2; },
});

function tutorial() {
  const me = sim.colonies[0], near = sim.colonies[1], ui = input.ui; ui.hint = null;
  if (!tut || demo) return;
  if (tut === 1) { tip('Toca tu colonia para seleccionar sus larvas.'); ui.hint = me; }
  else if (tut === 2) { tip('Ahora toca la colonia gris para conquistarla.'); ui.hint = near; if (!selected().length) tut = 1; }
  else if (tut === 3) { tip('Muy bien. Cada colonia tuya cría más larvas.'); if (sim.colonies.filter(c => c.owner === 0).length > 1) tut = 4; }
  else if (tut === 4) { tip('Arrastra desde una colonia vecina hasta la grande, o selecciona y tócala, para hacerla crecer.'); ui.hint = me; if (me.level > 1) tut = 5; }
  else if (tut === 5) { tip('Las larvas enemigas y las tuyas se anulan una a una. ¡Conquista la colonia rival!', 7); ui.hint = sim.colonies[3]; tut = 6; }
  else if (tut === 6 && !tipUntil) { tip(''); tut = 0; }
}

// ---------- Bucle
let prev = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
  if (running) {
    acc += dt * (demo ? 1 : save.speed);
    let k = 0;
    while (acc >= STEP && k++ < 10) { sim.step(); acc -= STEP; for (const b of bots) b.update(); for (const e of sim.events) event(e); sim.events.length = 0; }
    if (k > 10) acc = 0;
    if (demo && (sim.result || sim.time > 400)) load(demoLevel(), true);
    if (!demo) { hudTick(); tutorial(); if (tipUntil && now > tipUntil) tip(''); if (sim.result && !endAt) { endAt = now + 1300; snd.play(sim.result); buzz(80); } if (endAt && now > endAt) finish(); }
  }
  if (ping) ping.a -= dt * 2.5;
  R.draw(now / 1000, running ? dt : 0, running ? Math.min(1, acc / STEP) : 0, { ...input.ui, ping });
}
function event(e) {
  R.event(e);
  if (demo) return;
  if (e.t === 'feed' && e.o !== 0) return;
  snd.play(e.t, e.k);
  if (e.t === 'capture' && e.o === 0) buzz(30);
  if (e.t === 'fall' && e.o === 0) buzz([40, 40, 40]);
  if (e.t === 'out' && e.o > 0) tip(`${TEAMS[e.o].name} se ha apagado.`, 3);
}
let hudAt = 0;
function hudTick() {
  const now = performance.now(); if (now < hudAt) return; hudAt = now + 150;
  [...$('power').children].forEach((el, o) => { el.style.flexGrow = sim.count[o] + 0.01; });
  const g = sim.goal;
  $('clock').textContent = g.type === 'survive' ? clock(Math.max(0, g.time - sim.time)) : clock(sim.time);
  const n = selected().length; $('b-clear').hidden = !n; $('nsel').textContent = n; $('b-all').hidden = !!n;
}
function buttons() {
  $('power').innerHTML = TEAMS.slice(0, sim.owners).map(t => `<i style="background:${t.c};flex-grow:1"></i>`).join('');
  $('b-frac').textContent = `${frac * 100} %`; $('b-speed').textContent = `${save.speed}×`;
}
$('b-all').onclick = () => pick(() => true);
$('b-clear').onclick = clear;
$('b-frac').onclick = () => { frac = frac === 1 ? 0.5 : frac === 0.5 ? 0.25 : 1; buttons(); };
$('b-speed').onclick = () => { save.speed = save.speed % 3 + 1; store(); buttons(); };
$('b-pause').onclick = () => pause();

function pause() { if (screen === 'play' && !sim.result) show('pause'); }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); snd.pause(document.hidden); });
addEventListener('pointerdown', () => snd.unlock(), true);
addEventListener('resize', () => R.resize());
addEventListener('keydown', e => { if (e.key === 'Escape') screen === 'pause' ? show('play') : screen === 'play' ? pause() : show('home'); });

// ---------- Resultado
function finish() {
  endAt = 0; const win = sim.result === 'win', t = sim.time; let stars = 0;
  if (win) {
    if (level.goal?.type === 'survive') { const c = sim.colonies.filter(c => c.owner === 0).length; stars = c >= 4 ? 3 : c >= 2 ? 2 : 1; }
    else stars = t <= level.par ? 3 : t <= level.par * 1.7 ? 2 : 1;
    if (!level.custom) { save.stars[level.id] = Math.max(stars, save.stars[level.id] || 0); store(); }
  }
  show('end', { win, stars });
}
const dots = (n, big) => `<div class="stars${big ? ' big' : ''}" role="img" aria-label="${n} de 3 perlas">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>`;

// ---------- Pantallas
const open = i => i === 0 || save.stars[i - 1] || save.stars[i];
const next = () => { const i = LEVELS.findIndex(l => !save.stars[l.id]); return i < 0 ? LEVELS.length - 1 : i; };
const opts = (key, label, list) => `<fieldset><legend>${label}</legend><div class="opts">${list.map(([v, t]) => `<button data-opt="${key}" data-v="${v}" aria-pressed="${String(save.custom[key]) === String(v)}">${t}</button>`).join('')}</div></fieldset>`;
const toggle = (key, label) => `<button data-toggle="${key}" aria-pressed="${save[key]}">${label}: ${save[key] ? 'sí' : 'no'}</button>`;
const back = (t, extra = '') => `<div class="bar"><button class="round" data-go="home" aria-label="Volver"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h2>${t}</h2>${extra}</div>`;

const SCREENS = {
  play: () => '',
  home: () => `<section class="home"><h1>Fosforea</h1><p>Enciende el fondo del mar.</p>
    <button class="go" data-level="${next()}">${Object.keys(save.stars).length ? `Continuar: nivel ${next() + 1}` : 'Jugar'}</button>
    <button data-go="map">Campaña</button><button data-go="custom">Escaramuza</button>
    <div class="pair"><button data-go="help">Cómo se juega</button><button data-go="settings">Ajustes</button></div></section>`,
  map: () => back('Campaña', `<span>${Object.values(save.stars).reduce((a, b) => a + b, 0)} / ${LEVELS.length * 3} perlas</span>`) +
    ZONES.map((z, k) => `<section class="zone"><h3>${z.name}</h3><p>${z.text}</p><div>${LEVELS.filter(l => l.zone === k).map(l =>
      `<button class="lvl${l.id === next() ? ' next' : ''}" data-level="${l.id}" ${open(l.id) ? '' : 'disabled'}><b>${l.id + 1}</b>${l.name}${dots(save.stars[l.id] || 0)}</button>`).join('')}</div></section>`).join(''),
  custom: () => `<section class="sheet"><h2>Escaramuza</h2><p>Un arrecife nuevo cada vez.</p>
    ${opts('rivals', 'Rivales', [[1, '1'], [2, '2'], [3, '3']])}${opts('skill', 'Dificultad', [[0, 'Fácil'], [1, 'Media'], [2, 'Difícil'], [3, 'Experta']])}
    ${opts('size', 'Colonias', [[0, 'Pocas'], [1, 'Normal'], [2, 'Muchas']])}${opts('hazards', 'Corrientes, remolinos y erizos', [[true, 'Con ellos'], [false, 'Sin ellos']])}
    <button class="go" data-act="skirmish">Empezar</button><button data-go="home">Volver</button></section>`,
  settings: () => `<section class="sheet"><h2>Ajustes</h2>${toggle('music', 'Música')}${toggle('fx', 'Efectos')}${toggle('vibrate', 'Vibración')}<button data-go="home">Volver</button></section>`,
  help: () => `<section class="sheet"><h2>Cómo se juega</h2><dl>
    <div><dt>Seleccionar</dt><dd>Toca una colonia tuya, o arrastra sobre el agua para rodear larvas. Doble toque: todas.</dd></div>
    <div><dt>Enviar</dt><dd>Toca el destino. También puedes arrastrar directamente desde tu colonia.</dd></div>
    <div><dt>Crecer</dt><dd>Envía larvas a una colonia tuya: primero se cura y luego sube de nivel, si le quedan yemas vacías. Más nivel, más larvas.</dd></div>
    <div><dt>Conquistar</dt><dd>Una colonia gris pide unas cuantas larvas. Una enemiga hay que apagarla antes.</dd></div>
    <div><dt>Colonias especiales</dt><dd>El vivero, con puntos que giran, cría más rápido. El fortín, con púas, dispara a quien se acerca.</dd></div>
    <div><dt>El mar</dt><dd>Las corrientes empujan, la tinta frena, los remolinos teletransportan y los erizos devoran larvas de cualquiera.</dd></div>
    <div><dt>Cámara</dt><dd>Pellizca con dos dedos para acercar y mover.</dd></div></dl><button data-go="home">Volver</button></section>`,
  pause: () => `<section class="sheet"><h2>Pausa</h2><p>${level.name}</p><button class="go" data-go="play">Seguir</button><button data-act="retry">Reiniciar</button>${toggle('music', 'Música')}${toggle('fx', 'Efectos')}<button data-act="quit">Salir al menú</button></section>`,
  end: ({ win, stars }) => `<section class="sheet"><h2>${win ? 'El arrecife es tuyo' : 'Tu luz se ha apagado'}</h2>${win ? dots(stars, true) : '<p>Prueba a crecer antes de atacar, o a concentrar tus larvas en un solo rival.</p>'}
    ${win && stars < 3 ? `<p>${level.goal?.type === 'survive' ? 'Termina con 4 colonias para lograr las 3 perlas.' : `Gana antes de ${clock(level.par)} para lograr las 3 perlas.`}</p>` : ''}
    <div class="nums"><div><b>${clock(sim.time)}</b>tiempo</div><div><b>${sim.stats.made}</b>larvas</div><div><b>${sim.stats.captured}</b>conquistas</div></div>
    ${win && !level.custom && level.id < LEVELS.length - 1 ? `<button class="go" data-level="${level.id + 1}">Siguiente nivel</button><button data-act="retry">Repetir</button>` : `<button class="go" data-act="retry">${win ? 'Repetir' : 'Reintentar'}</button>`}<button data-act="quit">Salir al menú</button></section>`,
};
function show(name, data) {
  screen = name; menu.innerHTML = SCREENS[name](data); menu.scrollTop = 0;
  const inGame = name === 'play' || name === 'pause' || name === 'end';
  hud.hidden = name !== 'play'; menu.className = name === 'play' ? '' : name === 'home' ? 'dim' : 'over';
  running = name !== 'pause' && name !== 'end';
  if (!inGame && !demo) load(demoLevel(), true);
  if (name === 'map') menu.querySelector('.next')?.scrollIntoView({ block: 'center' });
  try { if (name !== 'home' && !history.state?.in) history.pushState({ in: 1 }, ''); } catch {}
}
// Botón Atrás de Android
addEventListener('popstate', () => { if (screen === 'play') pause(); else if (screen !== 'home') show('home'); });

const newSkirmish = () => { const l = skirmish({ ...save.custom, seed: (Math.random() * 1e6) | 0 }); l.par = 150 + 60 * save.custom.size + 40 * save.custom.rivals; return l; };
const demoLevel = () => LEVELS[[2, 4, 7, 13][Math.random() * 4 | 0]];
menu.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset; snd.play('select');
  if (d.go) show(d.go);
  if (d.level) start(LEVELS[+d.level]);
  if (d.act === 'retry') start(level);
  if (d.act === 'quit') show(level.custom ? 'home' : 'map');
  if (d.act === 'skirmish') start(newSkirmish());
  if (d.opt) { save.custom[d.opt] = d.v === 'true' ? true : d.v === 'false' ? false : +d.v; store(); show('custom'); }
  if (d.toggle) { const s = screen; save[d.toggle] = !save[d.toggle]; store(); if (d.toggle === 'music') snd.setMusic(save.music); snd.fx = save.fx; show(s); }
});

load(demoLevel(), true); show('home');
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (new URLSearchParams(location.search).has('prueba')) window.juego = { get sim() { return sim; }, get screen() { return screen; }, R, save, start, LEVELS, show };
