// Menú principal: conecta los botones con la escena, el sonido y lo guardado.
import { createBeats } from './beats.js';
import { settings, player, save, DEFAULTS } from './settings.js';
import { CHARACTERS } from './characters.js';
import { GAME } from './title.js';
import * as audio from './audio.js';
import { createChat } from './interior/charla.js';
import { schedule, preload, voiceFor } from './story.js';

const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
document.title = $('#intro h1').textContent = GAME;
const body = document.body, items = $$('#menu button'), order = ['play', 'characters', 'options', 'quit'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const IDLE = 20; // segundos quieto hasta que aparece la segunda sombra
let swung = 0, swungAt = -1e5; // la hamaca del camino
let stage = null, view = 'intro', focus = 0, lastInput = performance.now(), haunted = false, playAfter = false, walking = false, driving = false, timer, capTimer, keysTimer;

/* Subtítulos */
function caption(text, ms = 3200) {
  if (!settings.subtitles) return;
  const c = $('#caption'); c.textContent = text; c.classList.add('on');
  clearTimeout(capTimer); capTimer = setTimeout(() => c.classList.remove('on'), ms);
}

/* Navegación entre pantallas */
function go(next) {
  view = body.dataset.view = next; clearTimeout(timer); if (next === 'characters') stage?.layout();
  for (const id of ['menu', 'characters', 'options', 'quit', 'pause', 'black']) $('#' + id).inert = id !== next;
  if (next !== 'menu') $('#caption').classList.remove('on');
  if (stage) { Object.assign(stage.state, { view: next, darkTo: next === 'black' || next === 'cut' ? 1 : 0, torchOn: walking ? torch : !['black', 'intro', 'quit'].includes(next), paused: !['play', 'drive', 'cut'].includes(next), darkRate: next === 'cut' ? 1.5 : 2.4 }); if (next === 'pause' || ((walking || driving) && next === 'options')) stage.state.darkTo = 0.45; if (next === 'menu') stage.state.houseLit = true; }
  const first = { menu: items[focus], characters: $('#cards [tabindex="0"]'), options: $('#options [aria-selected=true]'), quit: $('#quit .main'), pause: $('#resume') }[next];
  setTimeout(() => first?.focus({ preventScroll: true }), 60);
  if (next === 'black') timer = setTimeout(() => $('#black button').focus(), 1500);
}
const playerIndex = () => { const i = CHARACTERS.findIndex((c) => c.id === player.character); return i < 0 ? 1 : i; };
function setFocus(i, sound = true) {
  if (i === focus && sound) return;
  focus = i; if (stage) stage.state.focus = i; if (sound) audio.knock();
}
function black(title, text) { $('#black h2').textContent = title; $('#black p').textContent = text; go('black'); }

function play() {
  if (!player.character) { playAfter = true; pick(0); go('characters'); return; }
  if (!stage) return black('Hace falta 3D.', 'Este navegador no puede mostrar la escena. Probá con Chrome o Edge actualizados.');
  startDrive();
}

/* La cinemática: el viaje en auto, hablando con mamá. Espacio la saltea. */
let story = null, said = -1, fired = new Set();
const pants = () => [1, 2].map((n) => voiceFor(`jadeo-${girl() ? 'ella' : 'el'}-${n}`)).filter(Boolean); // dos grabaciones por personaje
const myName = () => CHARACTERS[playerIndex()].name;
const girl = () => playerIndex() === 0;
const mode = () => (driving ? 'drive' : 'play');
function talk(line) {
  const p = $('#talk'); p.classList.toggle('on', !!line); if (!line) return;
  p.classList.toggle('mama', line.who === 'mama'); p.classList.toggle('cut', line.cut > 0.5); p.children[0].textContent = { mama: 'Mamá', nene: 'Noah', nena: 'Emily' }[line.who] || myName(); p.dataset.who = line.who; p.children[1].textContent = line.text;
}
function startDrive() {
  driving = true; go('cut'); lock(); stage.stranger(false); audio.hush(true); // la pantalla se va a negro de a poco
  const ready = schedule(girl(), audio.clipLength);
  timer = setTimeout(async () => {
    story = await ready; if (!driving) return;
    said = -1; fired = new Set(); stage.startDrive(story, girl()); audio.car(true); stage.state.dark = 1; go('drive');
  }, 2400);
}
function driveTick() {
  const t = stage.drive.time, i = story.lines.findIndex((l) => t >= l.at && t < l.end);
  if (i !== said) { said = i; const l = story.lines[i]; talk(l); if (l?.clip) audio.say(l.clip, l.who === 'mama', t - l.at, l.cut); else if (l) { audio.hushVoice(); audio.badSignal(l.cut, l.end - t); } }
  for (const e of ['ring', 'drop']) if (t >= story.events[e] && !fired.has(e)) { fired.add(e); if (t < story.events[e] + 1) audio[e](); }
  audio.carSpeed(stage.drive.speed, stage.drive.gravel, false);
  if (t >= story.length) endDrive();
}
function endDrive() {
  if (view !== 'drive') return;
  go('cut'); talk(null); audio.hushVoice(); audio.car(false); $('#prompt').textContent = '';
  setTimeout(() => { if (driving) audio.carDoor(); }, 1300);
  timer = setTimeout(startWalk, 2700);
}

/* A pie por el monte. Lo que pasa en el camino depende de cuánto avanzaste. */
let beats = null, hinted = false; // lo que pasa en el camino
function startWalk() {
  driving = false; walking = true; torch = false; hinted = false; beats ??= createBeats({ stage, audio, talk, caption, light }); beats.reset();
  stage.startWalk(myName()); stage.state.dark = 1; audio.hush(false); go('play'); if (!document.pointerLockElement) lock(); showKeys(9000);
}
let blocked = false; // la linterna no responde
const say = (text, ms) => beats.say(text, ms, { urgent: true });
const light = {
  cut() { const had = torch; torch = stage.state.torchOn = false; blocked = true; audio.click(); $('#prompt').textContent = ''; return had; },
  back() { blocked = false; torch = stage.state.torchOn = true; stage.state.flicker = 0.75; }, off() { torch = stage.state.torchOn = false; }, mama: () => voiceFor('41'),
};
function walkTick(dt) {
  if (!hinted && !stage.indoors && stage.walker.p.z < 300 && !torch) { hinted = true; $('#prompt').textContent = F_HINT; }
  audio.effort(stage.walker.p.tired, pants()); beats.tick(dt);
  { const h = stage.hammock, w = stage.walker.p; if (h.turn !== swung) { swung = h.turn; const dx = h.x - w.x, dz = h.z - w.z, d = Math.hypot(dx, dz), near = stage.indoors ? 0 : 1 - Math.max(0, d - 2) / 34; if (near > 0) { audio.swing(near, 0.85 * (dx * Math.cos(w.yaw) - dz * Math.sin(w.yaw)) / Math.max(d, 1.5), h.turn % 2 === 0); if (near > 0.3 && performance.now() - swungAt > 14000) { swungAt = performance.now(); caption('[rechina una hamaca]'); } } } }
}

/* Caminar hasta la casa */
let torch = false;
const canvas = $('#scene');
function showKeys(ms) { $('#keys').classList.add('on'); clearTimeout(keysTimer); keysTimer = setTimeout(() => $('#keys').classList.remove('on'), ms); }
// El navegador puede negar la captura del mouse (por ejemplo, justo después de Esc): se pide de nuevo con un clic
function lock() {
  document.activeElement?.blur();
  const no = () => { if (view === 'play' || view === 'drive') $('#prompt').textContent = 'Hacé clic para mirar con el mouse'; };
  // Se pide el movimiento crudo del mouse, sin la aceleración de Windows; si no se puede, el común
  try { const p = canvas.requestPointerLock({ unadjustedMovement: true }); p?.catch?.((e) => (e.name === 'NotSupportedError' ? canvas.requestPointerLock()?.catch?.(no) : no())); } catch { no(); }
}
function pause() { if (view !== 'play' && view !== 'drive') return; stage.walker.release(); if (driving) { audio.hushVoice(); audio.carSpeed(0, false, true); talk(null); said = -2; } audio.effort(0); $('#prompt').textContent = hint = ''; $('#keys').classList.remove('on'); audio.simmer('boil', 0); audio.simmer('fry', 0); go('pause'); if (document.pointerLockElement) document.exitPointerLock(); }
function resume() { audio.click(); go(mode()); lock(); if (walking) showKeys(4000); }
function leaveWalk() { chat.stop(); $('#talk').classList.remove('chat'); audio.chase(null); body.removeAttribute('data-inside'); audio.indoors(false); audio.simmer('boil', 0); audio.simmer('fry', 0); hideTasks(true); hint = ''; walking = driving = false; doorAt = -1; body.removeAttribute('data-note'); clearTimeout(timer); talk(null); audio.hushVoice(); audio.car(false); audio.hush(false); audio.effort(0); blocked = false; stage.stopWalk(); $('#prompt').textContent = ''; $('#keys').classList.remove('on'); if (document.pointerLockElement) document.exitPointerLock(); }
// Las notas del árbol y de la puerta. Cada paso es una E: agarrar, leer, guardar o dar vuelta, y usar lo que había.
const STEPS = { tree: ['E para agarrar la nota', 'E para guardar la nota', 'E para agarrar la linterna'], door: ['E para agarrar la nota', 'E para dar vuelta la hoja', 'E para agarrar la llave', 'E para abrir con la llave'] };
const stepText = (n) => STEPS[n === stage.first ? 'tree' : 'door'][n.st.step], F_HINT = 'F para prender la linterna';
let doorAt = -1, warned = 0; // segundos desde que puso la llave; cuándo avisó que falta la linterna
function useNote(n) {
  const what = n.next(); if (!what) return; $('#prompt').textContent = '';
  if (what === 'grab') { stage.walker.release(); audio.rustle(); if (n === stage.note) audio.hush(true); caption('[papel]', 1500); }
  if (what === 'keep') { audio.rustle(); say('Menos mal. Ya casi no se ve nada.', 3000); }
  if (what === 'lamp') { stage.walker.release(); beats.later(1.5, () => { audio.click(); $('#prompt').textContent = F_HINT; }); }
  if (what === 'flip') { audio.rustle(1.2); beats.later(0.9, () => say('Ni me esperaron para darme la llave.', 3600)); }
  if (what === 'key') { audio.rip(); caption('[cinta que se despega]', 1800); beats.later(0.7, () => say('Dibujaron cinco. Otra vez cinco.', 3400)); }
  if (what === 'open') { stage.walker.release(); audio.jingle(); doorAt = 0; }
}
function doorTick(dt) {
  const n = stage.using(), p = $('#prompt'), text = n?.ready && stepText(n); body.toggleAttribute('data-note', !!n && stage.reading && n.st.step > 0 && n.st.step < 3);
  if (text) p.textContent = text; else if (Object.values(STEPS).flat().includes(p.textContent)) p.textContent = '';
  if (!stage.armed && stage.walker.p.z < stage.gate + 0.6 && performance.now() - warned > 9000) { warned = performance.now(); say('Se está haciendo de noche. En el tronco hay algo pegado, mejor me fijo.', 4600); }
  if (doorAt < 0) return; const was = doorAt, at = (s) => was < s && doorAt >= s; doorAt += dt; // va con el tiempo del juego, para que la pausa lo frene
  if (at(1.15)) audio.bolt(); if (at(1.8)) audio.bolt(); if (at(2.75)) audio.click(); if (at(3)) { audio.hinge(); caption('[la puerta se abre]', 3000); }
  if (at(6.4)) { doorAt = -1; go('cut'); timer = setTimeout(() => { audio.carDoor(); audio.bolt(0.8); timer = setTimeout(enterHouse, 1500); }, 900); }
}

/* Adentro de la casa: se camina libre, se abren puertas y se leen cosas con la E */
let hint = '';
async function enterHouse() {
  go('cut'); stage.state.dark = 1;   driving = false; walking = true; torch = false; blocked = false; doorAt = -1; beats ??= createBeats({ stage, audio, talk, caption, light }); beats.reset(); chat.reset(); await stage.enterHouse(); hostChores(); if (!walking || view !== 'cut') return; stage.state.dark = 1; audio.hush(true); audio.indoors(true); body.toggleAttribute('data-inside', true); go('play'); if (!document.pointerLockElement) lock(); showKeys(7000);
  beats.later(2.2, () => say('¡Hola! Ya llegué.', 2600)); beats.later(6.5, () => { const t = 'Qué calentito que está acá. La lista tiene que estar en el comedor.'; chat.hold(t, 4.2) || say(t, 4200); });
}
// Los quehaceres le avisan a la pantalla qué se dijo, qué sonó y qué falta
// El listado aparece al leer la nota y queda. Lo que se completa se tacha y al ratito se va
let folded = false, taskTimers = []; const rows = new Map();
function hostChores() { hideTasks(true); stage.indoors.chores.host = { gust(on) { audio.draft(on); audio.creakDoor(); if (!on) setTimeout(() => audio.shut(), 750); }, sfx: audio.sfx, simmer: audio.simmer, caption, say: (text, ms) => chat.hold(text, ms / 1000) || say(text, ms), changed: drawTasks, dinner }; stage.indoors.chores.host = { yard: outside }; }
// Al salir al patio se oye el monte y no el reloj; y ahí hace falta la linterna
let lampTip = false;
function outside(on) { audio.hush(!on); audio.indoors(!on); if (on && !lampTip) { lampTip = true; caption('[F: linterna]', 4200); } }
function hideTasks(clean) { $('#tasks').classList.remove('on'); if (!clean) return; folded = false; taskTimers.forEach(clearTimeout); taskTimers = []; rows.clear(); $('#tasks ul').replaceChildren(); }
function drawTasks() {
  const c = stage.indoors.chores; if (!c.state.seen) return; const ul = $('#tasks ul'), list = c.tasks(); let prev = null;
  for (const q of list) {
    let li = rows.get(q.id); if (li === 'gone') continue;
    if (!li) { li = document.createElement('li'); for (const k of ['span', 'b', 'i']) li.append(document.createElement(k)); rows.set(q.id, li); prev ? prev.after(li) : ul.prepend(li); }
    prev = li; const [a, b, i] = li.children; a.textContent = q.t; if (b.textContent !== q.n) { b.textContent = q.n; if (b.dataset.n) { b.classList.remove('up'); void b.offsetWidth; b.classList.add('up'); } b.dataset.n = 1; } i.textContent = q.sub; li.classList.toggle('now', q.on);
    if (q.done && !li.classList.contains('done')) { li.classList.add('done'); const id = q.id; taskTimers.push(setTimeout(() => { li.style.height = li.offsetHeight + 'px'; void li.offsetWidth; li.classList.add('gone'); }, 3600), setTimeout(() => { li.remove(); rows.set(id, 'gone'); drawTasks(); }, 4400)); }
  }
  const left = list.some((q) => rows.get(q.id) !== 'gone'); $('#tasks').classList.toggle('on', left && !folded);
}
// Las charlas con los chicos: E para seguir, 1 y 2 para contestar
const chat = createChat({
  later: (s, fn) => beats.later(s, fn), show: (who, text, s) => beats.say(text, s * 1000, { who, urgent: true }), name: myName, girl,
  event(what) { if (what === 'knocks') { audio.knocks(); caption('[golpes en la puerta de entrada]', 4200); } },
  options(list, s) { const o = $('#choices'); o.classList.toggle('on', !!list); if (!list) return; o.style.setProperty('--wait', s + 's'); o.replaceChildren(...list.map((t, i) => { const li = document.createElement('li'), k = document.createElement('kbd'); k.textContent = i + 1; li.append(k, t); return li; })); },
});
function chatTick() {
  $('#talk').classList.toggle('chat', chat.on && !chat.choosing); if (!chat.who) return;
  const w = stage.walker.p, k = stage.indoors.kids.find((q) => q.id === chat.who).p; if (Math.hypot(w.x - k[0], w.z - k[2]) > 3.6 || Math.abs(w.y - k[1]) > 1.2) chat.leave();
}
// La cena, sentados los tres. Fundido a negro para sentarse y para levantarse
function dinner() {
  const I = stage.indoors, fade = (fn) => { go('cut'); timer = setTimeout(() => { if (!walking) return; fn(); stage.state.dark = 1; go('play'); if (!document.pointerLockElement) lock(); }, 1300); };
  chat.stop(); fade(() => { I.dine(true); beats.later(0.8, () => audio.sfx('eat')); beats.later(9, () => audio.sfx('eat')); chat.dinner(() => fade(() => { I.dine(false); beats.later(1.2, () => say('Comieron todo. Quedan los platos.', 3000)); })); });
}
const LOOK = { front: 'Mejor la dejo cerrada con llave.', tunnel: 'Está trabada del otro lado.', photos: 'Qué linda familia. Tienen fotos en todos lados.', phone: 'No tiene tono.', tally: 'Rayitas. Alguien estuvo contando algo.' };
function useInside() {
  if (chat.on) { const a = stage.indoors.aimed(); if (!a || a.id === chat.who) return chat.next(); chat.leave(); } // si agarrás otra cosa, la charla se corta
  const u = stage.indoors.use(); if (!u) return; $('#prompt').textContent = hint = '';
  if (u.id === 'front') audio.draft(u.what === 'open');
  if (u.what === 'open') { audio.click(); audio.creakDoor(); } else if (u.what === 'close') { audio.creakDoor(); setTimeout(() => audio.shut(), 750); } else if (u.what === 'read' || u.what === 'drop') { audio.rustle(); caption('[papel]', 1500); if (u.id === 'list') { stage.indoors.chores.state.seen = true; drawTasks(); } }
  else if (u.what === 'chore') { /* suena y habla sola */ } else if (u.what === 'call') chat.call(u.id);
  else if (u.what === 'nene' || u.what === 'nena') chat.talk(u.what, { after: stage.indoors.chores.state.fed === 'after' });
  else { if (u.what === 'front' || u.what === 'tunnel') audio.bolt(); if (u.what === 'phone') audio.click(); say(LOOK[u.what], 3400); }
}
function insideTick() {
  const u = stage.indoors.aimed(), text = u && !(chat.on && u.id === chat.who) ? u.text : '', p = $('#prompt'); body.toggleAttribute('data-note', stage.reading); if (text !== hint) { p.textContent = text; hint = text; }
}
canvas.addEventListener('click', () => { if ((view === 'play' || view === 'drive') && !document.pointerLockElement) lock(); });
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) { if (['play', 'drive', 'cut'].includes(view)) $('#prompt').textContent = ''; else document.exitPointerLock(); } else pause(); });
document.addEventListener('mousemove', (e) => { if (document.pointerLockElement && (view === 'play' || view === 'drive')) (driving || !stage.reading) && (driving ? stage.drive : stage.walker).look(...calm(e.movementX, e.movementY), settings.sensitivity / 100); });
// A veces el navegador manda un salto enorme de golpe: se descarta para que la vista no pegue tirones
let lastMove = 0; function calm(x, y) { const m = Math.hypot(x, y), jump = m > 260 && m > lastMove * 6 + 60; lastMove = m; return jump ? [0, 0] : [x, y]; }
addEventListener('blur', pause);
addEventListener('keyup', (e) => { if (walking) stage.walker.key(e, false); });
$('#resume').addEventListener('click', resume);
$('#pause-options').addEventListener('click', () => { audio.click(); go('options'); });
$('#to-menu').addEventListener('click', () => { audio.click(); leaveWalk(); go('menu'); });
items.forEach((b, i) => {
  b.addEventListener('pointermove', () => { if (focus !== i) b.focus({ preventScroll: true }); }); // move y no enter: el cartel se mueve solo
  b.addEventListener('focus', () => setFocus(i));
  b.addEventListener('click', () => { audio.click(); setFocus(i, false); if (order[i] === 'play') { playAfter = false; play(); } else { playAfter = false; if (order[i] === 'characters') pick(Math.max(0, CHARACTERS.findIndex((c) => c.id === player.character))); go(order[i]); } });
});
$$('[data-back]').forEach((b) => b.addEventListener('click', back));
function back() { audio.click(); if ((walking || driving) && view === 'options') return go('pause'); audio.hush(false); playAfter = false; go('menu'); }

/* Elegir personaje */
let chosen = 0;
$('#cards').innerHTML = CHARACTERS.map((c) => `<button type="button" role="radio" aria-checked="false">${c.label}</button>`).join('');
const cards = $$('#cards button');
function pick(i) {
  chosen = i; if (stage) stage.state.person = i;
  cards.forEach((c, n) => { c.setAttribute('aria-checked', n === i); c.tabIndex = n === i ? 0 : -1; });
  $('#bio').textContent = CHARACTERS[i].bio;
}
cards.forEach((c, i) => c.addEventListener('click', () => { audio.knock(); pick(i); }));
$('#who').addEventListener('submit', (e) => {
  e.preventDefault(); audio.click();
  player.character = CHARACTERS[chosen].id; save(); stage?.setPlayer(playerIndex());
  if (playAfter) { playAfter = false; play(); } else go('menu');
});

/* Opciones */
const ranges = ['brightness', 'volume', 'sensitivity', 'fov', 'shake'];
function showSettings() {
  $('#q-' + settings.quality).checked = true; $('#subtitles').checked = settings.subtitles;
  for (const r of ranges) { $('#' + r).value = settings[r]; $(`output[for=${r}]`).textContent = settings[r] + (r === 'fov' ? '°' : ' %'); }
}
function apply() { audio.setVolume(settings.volume); if (stage) { stage.setBrightness(settings.brightness / 100); Object.assign(stage.state, { sens: settings.sensitivity / 100, shake: settings.shake / 100, fov: settings.fov }); } }
$('#settings').addEventListener('submit', (e) => e.preventDefault());
$('#settings').addEventListener('input', (e) => {
  const t = e.target;
  if (t.name === 'quality') { settings.quality = t.value; settings.qualityChosen = true; stage?.setQuality(t.value); }
  else if (t.id === 'subtitles') settings.subtitles = t.checked;
  else settings[t.id] = +t.value;
  showSettings(); apply(); save();
});
$('#reset').addEventListener('click', () => { Object.assign(settings, DEFAULTS); stage?.setQuality(settings.quality); showSettings(); apply(); save(); });

const tabs = $$('#options [role=tab]');
function tab(i) {
  tabs.forEach((t, n) => { t.setAttribute('aria-selected', n === i); t.tabIndex = n === i ? 0 : -1; $('#' + t.getAttribute('aria-controls')).hidden = n !== i; });
}
tabs.forEach((t, i) => t.addEventListener('click', () => { audio.knock(); tab(i); }));
tab(0);

/* Salir: el navegador casi nunca deja cerrar la pestaña desde la página */
$('#leave').addEventListener('click', () => {
  audio.click(); audio.setVolume(0, 2); window.close();
  black('Hasta la próxima.', 'Ya podés cerrar la pestaña.');
  $('#black button').addEventListener('click', () => audio.setVolume(settings.volume, 1), { once: true });
});

/* Teclado */
addEventListener('keydown', (e) => {
  touch();
  if (view === 'cut') return e.preventDefault();
  if (view === 'drive') { if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) endDrive(); } else if (e.key === 'Escape') pause(); return; }
  if (view === 'play') {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') return pause();
    if (e.code === 'Tab' && stage.indoors) { e.preventDefault(); if (e.repeat) return; if (!stage.indoors.chores.state.seen) return say('Primero tendría que leer la lista. Está en el comedor.', 3000); folded = !folded; return drawTasks(); }
    if (e.code === 'KeyF' && !stage.armed && !stage.indoors) return; if (e.code === 'KeyF' && !e.repeat && blocked) audio.click(); else if (e.code === 'KeyF' && !e.repeat) { torch = stage.state.torchOn = !torch; audio.click(); $('#prompt').textContent = ''; }
    if (chat.choosing && /^(Digit|Numpad)[12]$/.test(e.code)) return chat.answer(e.code.at(-1) - 1);
    if (e.code === 'KeyE' && !e.repeat && stage.indoors) return useInside();
    if (e.code === 'KeyE' && !e.repeat && stage.using()) return useNote(stage.using());
    if (stage.reading) return e.preventDefault();
    if (stage.walker.key(e, true)) e.preventDefault();
    return;
  }
  if (view === 'pause' && e.key === 'Escape') return e.repeat ? undefined : resume();
  const step = { ArrowDown: 1, ArrowRight: 1, s: 1, ArrowUp: -1, ArrowLeft: -1, w: -1 }[e.key];
  if (e.key === 'Escape' && !['menu', 'intro'].includes(view)) { audio.setVolume(settings.volume, 1); return back(); }
  if (!step) return;
  if (view === 'menu') { e.preventDefault(); const n = (focus + step + items.length) % items.length; setFocus(n); items[n].focus({ preventScroll: true }); }
  if (view === 'options' && tabs.includes(document.activeElement)) { e.preventDefault(); const n = 1 - tabs.indexOf(document.activeElement); tab(n); tabs[n].focus(); }
  if (view === 'characters' && cards.includes(document.activeElement)) { e.preventDefault(); const n = (chosen + step + cards.length) % cards.length; audio.knock(); pick(n); cards[n].focus(); }
});
addEventListener('pointermove', (e) => { touch(); if (stage && e.pointerType === 'mouse') { stage.state.mx = (e.clientX / innerWidth) * 2 - 1; stage.state.my = (e.clientY / innerHeight) * 2 - 1; } });
addEventListener('pointerdown', touch);

/* Quedarse quieto tiene consecuencias */
function touch() {
  lastInput = performance.now();
  if (haunted) { haunted = false; stage.stranger(false); stage.state.flicker = 0.45; audio.click(); setTimeout(() => audio.hush(false), 1500); }
}
function haunt(now) {
  if (haunted || view !== 'menu' || now - lastInput < IDLE * 1000) return;
  haunted = true; audio.hush(true); stage.stranger(true); caption('[los grillos se callan]', 4000);
}
// Aullidos lejanos, cada tanto. Cuando los grillos se callan, los lobos también.
(function wolves(wait) {
  setTimeout(() => { if ((view === 'menu' || view === 'play') && !haunted && !document.hidden && (view === 'menu' || (beats.calm && !stage.indoors))) { audio.howl(); caption('[aullido, lejos]', 4000); } wolves(35000 + Math.random() * 40000); }, wait);
})(16000);

function place(list, rects) { rects.forEach((r, i) => { const s = list[i].style; s.transform = `translate(${r.x}px,${r.y}px)`; s.width = r.w + 'px'; s.height = r.h + 'px'; }); }

showSettings();
const enter = $('#enter'), straight = import.meta.env.DEV && new URLSearchParams(location.search).has('casa'); // con ?casa se entra directo a la casa, para probar
enter.addEventListener('click', () => { audio.startAudio(settings.volume); audio.click(); lastInput = performance.now(); if (straight) return enterHouse(); go('menu'); preload(girl(), audio.clipLength); });
try {
  const { createScene } = await import('./scene.js');
  stage = await createScene($('#scene'), reduced, audio.step);
  stage.setQuality(settings.quality); stage.setPlayer(playerIndex()); apply();
  addEventListener('resize', stage.layout);
  let prev = performance.now(), slow = 0, crawl = 0, seen = 0;
  if (import.meta.env.DEV) window.__game = { stage, get story() { return story; }, get beats() { return beats; }, chat }; // solo en desarrollo, para probar
  const loop = (now) => {
    requestAnimationFrame(loop); if (document.hidden) { prev = now; return; }
    const raw = (now - prev) / 1000, dt = Math.min(raw, 0.1); prev = now;
    stage.frame(now / 1000, dt); haunt(now);
    if (view === 'menu') place(items, stage.plankRects()); else if (view === 'characters') place(cards, stage.peopleRects());
    if (view === 'drive') driveTick();
    if (view === 'play') { walkTick(dt); stage.indoors ? (chatTick(), insideTick()) : doorTick(dt); }
    // Si la PC no llega a unos 28 cuadros por segundo, baja la calidad sola
    if (!settings.qualityChosen && view !== 'intro' && settings.quality !== 'low') { seen++; if (raw > 0.036) slow++; if (raw > 0.075) crawl++; if (seen === 90) { if (slow > 55) { settings.quality = crawl > 55 || settings.quality === 'mid' ? 'low' : 'mid'; stage.setQuality(settings.quality); showSettings(); } seen = slow = crawl = 0; } }
  };
  requestAnimationFrame(loop);
} catch (err) { console.error(err); stage = null; body.classList.add('flat'); } // sin WebGL: menú de botones comunes
enter.disabled = false; enter.textContent = 'Entrar'; enter.focus();
