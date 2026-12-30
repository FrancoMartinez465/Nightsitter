// Menú principal: conecta los botones con la escena, el sonido y lo guardado.
import { settings, player, save, DEFAULTS } from './settings.js';
import { CHARACTERS } from './characters.js';
import { GAME } from './title.js';
import * as audio from './audio.js';

const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
document.title = $('#intro h1').textContent = GAME;
const body = document.body, items = $$('#menu button'), order = ['play', 'characters', 'options', 'quit'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const IDLE = 20; // segundos quieto hasta que aparece la segunda sombra
let stage = null, view = 'intro', focus = 0, lastInput = performance.now(), haunted = false, playAfter = false, walking = false, timer, capTimer, keysTimer;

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
  if (stage) { Object.assign(stage.state, { view: next, darkTo: next === 'black' ? 1 : 0, torchOn: walking ? torch : !['black', 'intro', 'quit'].includes(next), paused: next !== 'play' }); if (next === 'pause' || (walking && next === 'options')) stage.state.darkTo = 0.45; if (next === 'menu') stage.state.houseLit = true; }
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
  walking = torch = true; stage.stranger(false); stage.startWalk(); stage.state.dark = 1;
  go('play'); lock(); showKeys(9000);
}

/* Caminar hasta la casa */
let torch = true;
const canvas = $('#scene');
function showKeys(ms) { $('#keys').classList.add('on'); clearTimeout(keysTimer); keysTimer = setTimeout(() => $('#keys').classList.remove('on'), ms); }
// El navegador puede negar la captura del mouse (por ejemplo, justo después de Esc): se pide de nuevo con un clic
function lock() {
  document.activeElement?.blur();
  const no = () => { if (view === 'play') $('#prompt').textContent = 'Hacé clic para mirar con el mouse'; };
  try { canvas.requestPointerLock()?.catch?.(no); } catch { no(); }
}
function pause() { if (view !== 'play') return; stage.walker.release(); $('#prompt').textContent = ''; $('#keys').classList.remove('on'); go('pause'); if (document.pointerLockElement) document.exitPointerLock(); }
function resume() { audio.click(); go('play'); lock(); showKeys(4000); }
function leaveWalk() { walking = false; stage.stopWalk(); $('#prompt').textContent = ''; $('#keys').classList.remove('on'); if (document.pointerLockElement) document.exitPointerLock(); }
function openDoor() {
  audio.knock(); audio.hush(true); stage.state.houseLit = false;
  black(player.name ? `${player.name}, la puerta estaba abierta.` : 'La puerta estaba abierta.', 'Hasta acá llega por ahora. Lo que pasa adentro de la casa todavía no está hecho.');
  setTimeout(leaveWalk, 1200);
}
canvas.addEventListener('click', () => { if (view === 'play' && !document.pointerLockElement) lock(); });
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) { if (view === 'play') $('#prompt').textContent = ''; else document.exitPointerLock(); } else pause(); });
document.addEventListener('mousemove', (e) => { if (view === 'play' && document.pointerLockElement) stage.walker.look(e.movementX, e.movementY, settings.sensitivity / 100); });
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
function back() { audio.click(); if (walking && view === 'options') return go('pause'); audio.hush(false); playAfter = false; go('menu'); }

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
$('#name').value = player.name;
$('#who').addEventListener('submit', (e) => {
  e.preventDefault(); audio.click();
  player.character = CHARACTERS[chosen].id; player.name = $('#name').value.trim(); save(); stage?.setPlayer(playerIndex());
  if (playAfter) { playAfter = false; play(); } else go('menu');
});

/* Opciones */
const ranges = ['brightness', 'volume', 'sensitivity'];
function showSettings() {
  $('#q-' + settings.quality).checked = true; $('#subtitles').checked = settings.subtitles;
  for (const r of ranges) { $('#' + r).value = settings[r]; $(`output[for=${r}]`).textContent = settings[r] + ' %'; }
}
function apply() { audio.setVolume(settings.volume); if (stage) { stage.setBrightness(settings.brightness / 100); stage.state.sens = settings.sensitivity / 100; } }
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
  if (view === 'play') {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') return pause();
    if (e.code === 'KeyF' && !e.repeat) { torch = stage.state.torchOn = !torch; audio.click(); }
    if (e.code === 'KeyE' && !e.repeat && stage.atDoor()) return openDoor();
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
enter.addEventListener('click', () => { audio.startAudio(settings.volume); audio.click(); lastInput = performance.now(); go('menu'); });
try {
  const { createScene } = await import('./scene.js');
  stage = await createScene($('#scene'), reduced, audio.step);
  stage.setQuality(settings.quality); stage.setPlayer(playerIndex()); apply();
  addEventListener('resize', stage.layout);
  let prev = performance.now(), slow = 0, seen = 0;
  const loop = (now) => {
    requestAnimationFrame(loop); if (document.hidden) { prev = now; return; }
    const raw = (now - prev) / 1000, dt = Math.min(raw, 0.1); prev = now;
    stage.frame(now / 1000, dt); haunt(now);
    if (view === 'menu') place(items, stage.plankRects()); else if (view === 'characters') place(cards, stage.peopleRects());
    if (view === 'play' && document.pointerLockElement) $('#prompt').textContent = stage.atDoor() ? 'E para abrir la puerta' : '';
    // Si la PC no llega a unos 28 cuadros por segundo, baja la calidad sola
    if (!settings.qualityChosen && view !== 'intro' && settings.quality !== 'low') { seen++; if (raw > 0.036) slow++; if (seen === 90) { if (slow > 55) { settings.quality = 'low'; stage.setQuality('low'); showSettings(); } seen = slow = 0; } }
  };
  requestAnimationFrame(loop);
} catch (err) { console.error(err); stage = null; body.classList.add('flat'); } // sin WebGL: menú de botones comunes
enter.disabled = false; enter.textContent = 'Entrar'; enter.focus();
