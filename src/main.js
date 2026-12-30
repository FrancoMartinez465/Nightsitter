// Menú principal: conecta los botones con la escena, el sonido y lo guardado.
import { settings, player, save, DEFAULTS } from './settings.js';
import { CHARACTERS } from './characters.js';
import { GAME } from './title.js';
import * as audio from './audio.js';
import { schedule, preload, voiceFor } from './story.js';

const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
document.title = $('#intro h1').textContent = GAME;
const body = document.body, items = $$('#menu button'), order = ['play', 'characters', 'options', 'quit'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const IDLE = 20; // segundos quieto hasta que aparece la segunda sombra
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
  p.classList.toggle('mama', line.who === 'mama'); p.classList.toggle('cut', line.cut > 0.5); p.children[0].textContent = line.who === 'mama' ? 'Mamá' : myName(); p.children[1].textContent = line.text;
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
let beats = new Set(), still = 0;
function startWalk() {
  driving = false; walking = true; torch = false; beats = new Set(); still = 0;
  stage.startWalk(myName()); stage.state.dark = 1; audio.hush(false); go('play'); if (!document.pointerLockElement) lock(); showKeys(9000);
}
let blocked = false; // la linterna no responde
const say = (text, ms) => { talk({ who: 'vos', text }); setTimeout(() => { if (walking) talk(null); }, ms); };
function walkTick(dt) {
  const p = stage.walker.p, once = (id, when, what) => { if (when && !beats.has(id)) { beats.add(id); what(); } };
  once('torch', p.z < 300 && !torch, () => { $('#prompt').textContent = F_HINT; });
  once('birds', p.z < 272, () => { stage.scares.birds(p); audio.flock(); caption('[pájaros que salen volando]', 2600); });
  once('branch', p.z < 246, () => { audio.crack(); stage.scares.branch(p, () => { audio.crash(); if (walking) audio.heart(5); setTimeout(() => { if (walking) say('La puta madre. Una rama.', 2800); }, 1500); }); });
  once('hush', p.z < 190, () => audio.hush(true));
  once('quiet', p.z < 197, () => say('Qué silencio. Recién se escuchaban los grillos.', 4200));
  audio.effort(p.tired, pants());
  once('creak', p.z < 187, () => { audio.creak(); caption('[madera que cruje, arriba]', 3500); });
  once('dolls', p.z < 178, () => say('Son cinco. Me dijeron que eran cuatro en la familia.', 4600));
  once('figure', p.z < 166, () => { stage.haunt('peek'); audio.twig(0.35); caption('[algo se mueve, adelante]', 3000); });
  once('gone', p.z < stage.figureAt + 8.5, () => { stage.haunt('leave'); setTimeout(() => { if (walking) audio.twig(0.35); }, 900); });
  once('knocks', p.z < 137, () => { audio.knocks(); caption('[golpes contra un árbol, cada vez más cerca]', 4200); });
  once('mama', p.z < 121, () => { audio.mimic(voiceFor('41')); caption('[la voz de tu mamá, entre los árboles] «Ma, abrime»', 4600); });
  once('mama2', p.z < 109, () => say('¿Ma?', 2400));
  once('cross', p.z < 101, () => { stage.haunt('cross'); audio.rush(); });
  // Se apaga la linterna. Cuando vuelve, está adelante tuyo.
  once('dark', p.z < 63, () => {
    const had = torch; torch = stage.state.torchOn = false; audio.click(); audio.hush(true); $('#prompt').textContent = ''; blocked = true;
    setTimeout(() => { if (walking) audio.heart(3); }, 500);
    setTimeout(() => { blocked = false; if (!walking) return; torch = stage.state.torchOn = true; stage.state.flicker = 0.75; stage.haunt('face'); audio.sting(); }, 2700);
    setTimeout(() => { if (walking && !had) { torch = stage.state.torchOn = false; } }, 4300);
  });
  once('eyes', p.z < 84, () => { const [x, , z] = stage.spot(-5.6, p.z - 13); stage.scares.eyes(x, z); });
  once('whistle', p.z < 88, () => { audio.whistle(0.5); caption('[un silbido, atrás tuyo]', 4000); });
  once('back', p.z < 40, () => audio.hush(false));
  // Un paso de más: cuando frenás, algo atrás tuyo da uno más
  if (p.moving) still = 0; else { const was = still; still += dt; if (was < 0.42 && still >= 0.42 && p.z < 165 && p.z > 45 && beats.size && (beats.steps = (beats.steps || 0) + 1) <= 3) audio.step(0.45, false); }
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
function pause() { if (view !== 'play' && view !== 'drive') return; stage.walker.release(); if (driving) { audio.hushVoice(); audio.carSpeed(0, false, true); talk(null); said = -2; } audio.effort(0); $('#prompt').textContent = ''; $('#keys').classList.remove('on'); go('pause'); if (document.pointerLockElement) document.exitPointerLock(); }
function resume() { audio.click(); go(mode()); lock(); if (walking) showKeys(4000); }
function leaveWalk() { walking = driving = false; doorAt = -1; body.removeAttribute('data-note'); clearTimeout(timer); talk(null); audio.hushVoice(); audio.car(false); audio.hush(false); audio.effort(0); blocked = false; stage.stopWalk(); $('#prompt').textContent = ''; $('#keys').classList.remove('on'); if (document.pointerLockElement) document.exitPointerLock(); }
// Las notas del árbol y de la puerta. Cada paso es una E: agarrar, leer, guardar o dar vuelta, y usar lo que había.
const STEPS = { tree: ['E para agarrar la nota', 'E para guardar la nota', 'E para agarrar la linterna'], door: ['E para agarrar la nota', 'E para dar vuelta la hoja', 'E para agarrar la llave', 'E para abrir con la llave'] };
const stepText = (n) => STEPS[n === stage.first ? 'tree' : 'door'][n.st.step], F_HINT = 'F para prender la linterna';
let doorAt = -1, warned = 0; // segundos desde que puso la llave; cuándo avisó que falta la linterna
function useNote(n) {
  const what = n.next(); if (!what) return; $('#prompt').textContent = '';
  if (what === 'grab') { stage.walker.release(); audio.rustle(); if (n === stage.note) audio.hush(true); caption('[papel]', 1500); }
  if (what === 'keep') { audio.rustle(); say('¿Cómo que se apaga sola?', 3000); }
  if (what === 'lamp') { stage.walker.release(); setTimeout(() => { if (walking) { audio.click(); $('#prompt').textContent = F_HINT; } }, 1500); }
  if (what === 'flip') { audio.rustle(1.2); setTimeout(() => { if (walking) say('Se fueron. No esperaron ni a que llegara.', 3600); }, 900); }
  if (what === 'key') { audio.rip(); caption('[cinta que se despega]', 1800); setTimeout(() => { if (walking) say('Dibujaron cinco. Otra vez cinco.', 3400); }, 700); }
  if (what === 'open') { stage.walker.release(); audio.jingle(); doorAt = 0; }
}
function doorTick(dt) {
  const n = stage.using(), p = $('#prompt'), text = n?.ready && stepText(n); body.toggleAttribute('data-note', !!n && stage.reading && n.st.step > 0 && n.st.step < 3);
  if (text) p.textContent = text; else if (Object.values(STEPS).flat().includes(p.textContent)) p.textContent = '';
  if (!stage.armed && stage.walker.p.z < stage.gate + 0.6 && performance.now() - warned > 9000) { warned = performance.now(); say('Se está haciendo de noche. En el tronco hay algo pegado, mejor me fijo.', 4600); }
  if (doorAt < 0) return; const was = doorAt, at = (s) => was < s && doorAt >= s; doorAt += dt; // va con el tiempo del juego, para que la pausa lo frene
  if (at(1.15)) audio.bolt(); if (at(1.8)) audio.bolt(); if (at(2.6)) { audio.hinge(); caption('[la puerta se abre]', 3000); } if (at(3.4)) { stage.state.houseLit = false; audio.click(); }
  if (at(6.4)) { doorAt = -1; black('Cerraste con llave.', 'Hasta acá llega por ahora. Lo que pasa adentro de la casa todavía no está hecho.'); setTimeout(() => { audio.carDoor(); audio.bolt(0.8); }, 900); setTimeout(leaveWalk, 1200); }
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
    if (e.code === 'KeyF' && !stage.armed) return; if (e.code === 'KeyF' && !e.repeat && blocked) audio.click(); else if (e.code === 'KeyF' && !e.repeat) { torch = stage.state.torchOn = !torch; audio.click(); $('#prompt').textContent = ''; }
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
setInterval(() => { if ((view === 'menu' || view === 'play') && !haunted && !document.hidden && Math.random() < 0.3) { audio.chains(); caption('[cadenas, a lo lejos]'); } }, 17000);

// Aullidos lejanos, cada tanto. Cuando los grillos se callan, los lobos también.
(function wolves(wait) {
  setTimeout(() => { if ((view === 'menu' || view === 'play') && !haunted && !document.hidden) { audio.howl(); caption('[aullido, lejos]', 4000); } wolves(35000 + Math.random() * 40000); }, wait);
})(16000);

function place(list, rects) { rects.forEach((r, i) => { const s = list[i].style; s.transform = `translate(${r.x}px,${r.y}px)`; s.width = r.w + 'px'; s.height = r.h + 'px'; }); }

showSettings();
const enter = $('#enter');
enter.addEventListener('click', () => { audio.startAudio(settings.volume); audio.click(); lastInput = performance.now(); go('menu'); preload(girl(), audio.clipLength); });
try {
  const { createScene } = await import('./scene.js');
  stage = await createScene($('#scene'), reduced, audio.step);
  stage.setQuality(settings.quality); stage.setPlayer(playerIndex()); apply();
  addEventListener('resize', stage.layout);
  let prev = performance.now(), slow = 0, seen = 0;
  if (import.meta.env.DEV) window.__game = { stage, get story() { return story; } }; // solo en desarrollo, para probar
  const loop = (now) => {
    requestAnimationFrame(loop); if (document.hidden) { prev = now; return; }
    const raw = (now - prev) / 1000, dt = Math.min(raw, 0.1); prev = now;
    stage.frame(now / 1000, dt); haunt(now);
    if (view === 'menu') place(items, stage.plankRects()); else if (view === 'characters') place(cards, stage.peopleRects());
    if (view === 'drive') driveTick();
    if (view === 'play') { walkTick(dt); doorTick(dt); }
    // Si la PC no llega a unos 28 cuadros por segundo, baja la calidad sola
    if (!settings.qualityChosen && view !== 'intro' && settings.quality !== 'low') { seen++; if (raw > 0.036) slow++; if (seen === 90) { if (slow > 55) { settings.quality = 'low'; stage.setQuality('low'); showSettings(); } seen = slow = 0; } }
  };
  requestAnimationFrame(loop);
} catch (err) { console.error(err); stage = null; body.classList.add('flat'); } // sin WebGL: menú de botones comunes
enter.disabled = false; enter.textContent = 'Entrar'; enter.focus();
