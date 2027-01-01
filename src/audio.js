// Las voces y los sonidos del camino son grabaciones (voces/ y sonidos/). El resto se genera por código.
let ctx, master, woods, crickets, windGain, engine, level = 0.7;

function noise(seconds) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

export function startAudio(volume) {
  if (ctx) return;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  ctx.resume?.();
  master = ctx.createGain();
  master.gain.value = 0;
  // Tope: los golpes fuertes se aprietan en vez de distorsionar. La ganancia del final descuenta lo que el compresor sube solo
  { const top = ctx.createDynamicsCompressor(), trim = ctx.createGain(); top.threshold.value = -3; top.knee.value = 0; top.ratio.value = 20; top.attack.value = 0.001; top.release.value = 0.12; trim.gain.value = 10 ** (-0.6 * 2.85 / 20); master.connect(top).connect(trim).connect(ctx.destination); }
  setVolume(volume, 3);

  // El eco del monte: lo que rebota en los troncos llega un poco después, desparejo y opaco
  { const len = 1.7 * ctx.sampleRate, b = ctx.createBuffer(2, len, ctx.sampleRate), back = ctx.createDelay(0.2), out = ctx.createGain(); woods = ctx.createConvolver(); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let v = 0; for (let i = 0; i < len; i++) { const t = i / len; v += (Math.random() * 2 - 1 - v) * (0.34 - 0.24 * t); d[i] = v * Math.exp(-5.5 * t); } } woods.buffer = b; back.delayTime.value = 0.05; out.gain.value = 0.8; woods.connect(back).connect(out).connect(master); }
  for (const url of Object.values(SOUNDS)) clipLength(url);

  // Viento: ruido filtrado que sube y baja despacio
  const wind = ctx.createBufferSource(), low = ctx.createBiquadFilter(), wg = ctx.createGain();
  wind.buffer = noise(6); wind.loop = true;
  low.type = 'lowpass'; low.frequency.value = 320; wg.gain.value = 0.16;
  const lfo = ctx.createOscillator(), depth = ctx.createGain();
  lfo.frequency.value = 0.07; depth.gain.value = 170;
  lfo.connect(depth).connect(low.frequency);
  windGain = wg; wind.connect(low).connect(wg).connect(master);
  wind.start(); lfo.start();

  // Grillos: dos tonos agudos que pulsan
  crickets = ctx.createGain(); crickets.gain.value = 1; crickets.connect(master);
  for (const [f, rate, slow, pan] of [[4300, 27, 1.1, -0.6], [4750, 31, 0.8, 0.5]]) {
    const o = ctx.createOscillator(), a = ctx.createGain(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.frequency.value = f; a.gain.value = 0.5; g.gain.value = 0.035; p.pan.value = pan;
    const m = ctx.createOscillator(), md = ctx.createGain(), s = ctx.createOscillator(), sd = ctx.createGain();
    m.type = 'square'; m.frequency.value = rate; md.gain.value = 0.5; m.connect(md).connect(a.gain);
    s.frequency.value = slow; sd.gain.value = 0.035; s.connect(sd).connect(g.gain);
    o.connect(a).connect(g).connect(p).connect(crickets);
    o.start(); m.start(); s.start();
  }
}

export function setVolume(v, ramp = 0.1) {
  level = v / 100;
  if (ctx) master.gain.setTargetAtTime(level, ctx.currentTime, ramp / 3);
}

export function hush(on) { if (crickets) crickets.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, on ? 0.05 : 1.5); }

function hit(freq, length, gain, q, when = 0, pan = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + when, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
  s.buffer = noise(length); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; p.pan.value = pan;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  s.connect(f).connect(g).connect(p).connect(master); s.start(t);
}

// Un aullido lejano: sube, se sostiene y cae. A veces otro le contesta del otro lado.
function wolf(when, base, pan, gain) {
  const t = ctx.currentTime + when, len = 3.4 + Math.random() * 1.2;
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), vib = ctx.createOscillator(), vd = ctx.createGain(), h = ctx.createGain(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(), echo = ctx.createDelay(1), back = ctx.createGain();
  o.type = 'triangle'; o2.type = 'sine'; h.gain.value = 0.22; vib.frequency.value = 5.2; vd.gain.value = 5; f.type = 'lowpass'; f.frequency.value = 950; p.pan.value = pan; echo.delayTime.value = 0.31; back.gain.value = 0.42;
  for (const [osc, m] of [[o, 1], [o2, 2]]) {
    osc.frequency.setValueAtTime(base * 0.62 * m, t); osc.frequency.exponentialRampToValueAtTime(base * m, t + 0.7);
    osc.frequency.linearRampToValueAtTime(base * 0.96 * m, t + len * 0.65); osc.frequency.exponentialRampToValueAtTime(base * 0.58 * m, t + len);
    osc.start(t); osc.stop(t + len);
  }
  vib.connect(vd); vd.connect(o.frequency); vib.start(t); vib.stop(t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.8); g.gain.setValueAtTime(gain, t + len * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(f); o2.connect(h).connect(f); f.connect(g).connect(p).connect(master); p.connect(echo).connect(back); back.connect(echo); back.connect(master);
  setTimeout(() => { back.disconnect(); echo.disconnect(); }, (when + len + 4) * 1000);
}
export function howl() {
  if (!ctx) return;
  const side = Math.random() < 0.5 ? -0.7 : 0.7;
  wolf(0, 470 + Math.random() * 70, side, 0.045);
  if (Math.random() < 0.5) wolf(2.6 + Math.random(), 400 + Math.random() * 60, -side, 0.028);
}

export const knock = () => hit(210 + Math.random() * 40, 0.12, 0.7, 5);

/* Sonidos grabados. gain: volumen; rate: más grave o más agudo; cut: qué tan opaco llega; wet: cuánto rebota en el monte */
const SOUNDS = import.meta.glob('./sonidos/*.mp3', { eager: true, query: '?url', import: 'default' });
function sample(name, { gain = 1, rate = 1, pan = 0, cut = 0, wet = 0 } = {}) {
  const b = ctx && clips.get(SOUNDS[`./sonidos/${name}.mp3`]); if (!b) return null;
  const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), w = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; p.pan.value = Math.max(-1, Math.min(1, pan)); w.gain.value = wet;
  if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; s.connect(f).connect(g); } else s.connect(g);
  g.connect(p).connect(master); if (wet) p.connect(w).connect(woods); s.start(); return { s, g, p };
}
// Varias tomas del mismo sonido, sin repetir la última
const lastTake = {}; function pick(name, from, to) { let n; do n = from + Math.floor(Math.random() * (to - from + 1)); while (to > from && n === lastTake[name]); lastTake[name] = n; return `${name}-${n}`; }
// Pasos: tierra, corrida o madera; un pie cae apenas a cada lado
let foot = 1;
export function step(force, onWood) { foot = -foot; const run = force >= 1; sample(onWood ? pick('madera', 1, 6) : run ? pick('correr', 1, 8) : pick('tierra', 1, 6), { gain: (run ? 0.5 : 0.66) * force * (0.88 + Math.random() * 0.24), rate: (onWood && run ? 1.06 : 0.97) + Math.random() * 0.08, pan: foot * 0.09, cut: 2600 + 7000 * Math.min(1, force) }); }
export const click = () => { hit(2600, 0.03, 0.5, 2); hit(1500, 0.04, 0.35, 2, 0.05); };
// La hamaca: chirrido largo de ida y corto de vuelta. near: 0 lejos, 1 al lado; de lejos llega opaca y con más monte
export function swing(near, pan, back) { if (near > 0) sample(back ? pick('hamaca', 5, 7) : pick('hamaca', 1, 4), { gain: 1.2 * near ** 1.5, rate: 0.9 + Math.random() * 0.05, pan, cut: 1800 + 7500 * near, wet: 0.5 - 0.3 * near }); }

// Silbido humano, lejos y atrás: tres notas
export function whistle(pan = 0) {
  if (!ctx) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(), echo = ctx.createDelay(1), back = ctx.createGain(); p.pan.value = pan; echo.delayTime.value = 0.27; back.gain.value = 0.45; g.gain.value = 0;
  [[0, 1180, 0.42], [0.55, 1420, 0.36], [1.0, 1050, 0.95]].forEach(([at, f, len]) => { o.frequency.setValueAtTime(f * 0.96, t + at); o.frequency.linearRampToValueAtTime(f, t + at + 0.08); o.frequency.linearRampToValueAtTime(f * 0.97, t + at + len); g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(0.03, t + at + 0.07); g.gain.linearRampToValueAtTime(0, t + at + len); });
  o.connect(g).connect(p).connect(master); p.connect(echo).connect(back); back.connect(echo); back.connect(master); o.start(t); o.stop(t + 2.1); setTimeout(() => { back.disconnect(); echo.disconnect(); }, 6000);
}

/* El auto por dentro: motor, ruedas y aire */
export function car(on) {
  if (!ctx) return;
  windGain.gain.setTargetAtTime(on ? 0.05 : 0.16, ctx.currentTime, 0.6);
  if (!on) { if (engine) { const e = engine; engine = null; e.out.gain.setTargetAtTime(0, ctx.currentTime, 0.35); setTimeout(() => { e.all.forEach((n) => n.stop()); e.out.disconnect(); }, 2500); } return; }
  if (engine) return;
  const out = ctx.createGain(), low = ctx.createBiquadFilter(), a = ctx.createOscillator(), b = ctx.createOscillator(), eg = ctx.createGain(), tyres = ctx.createBufferSource(), tf = ctx.createBiquadFilter(), tg = ctx.createGain(), bumps = ctx.createBufferSource(), bf = ctx.createBiquadFilter(), bg = ctx.createGain();
  out.gain.value = 0; out.gain.setTargetAtTime(1, ctx.currentTime, 0.7); low.type = 'lowpass'; low.frequency.value = 210; a.type = 'sawtooth'; b.type = 'triangle'; eg.gain.value = 0.1; a.connect(low); b.connect(low); low.connect(eg).connect(out);
  tyres.buffer = bumps.buffer = noise(5); tyres.loop = bumps.loop = true; tf.type = 'lowpass'; bf.type = 'bandpass'; bf.frequency.value = 900; bf.Q.value = 0.6; bg.gain.value = 0; tyres.connect(tf).connect(tg).connect(out); bumps.connect(bf).connect(bg).connect(out); out.connect(master);
  [a, b, tyres, bumps].forEach((n) => n.start()); engine = { out, a, b, tf, tg, bg, all: [a, b, tyres, bumps] };
}
export function carSpeed(v, gravel, paused) {
  if (!engine) return; const t = ctx.currentTime, e = engine, set = (p, x) => p.setTargetAtTime(x, t, 0.15);
  set(e.out.gain, paused ? 0 : 1); set(e.a.frequency, 34 + v * 1.9); set(e.b.frequency, (34 + v * 1.9) * 1.502); set(e.tf.frequency, 140 + v * 22); set(e.tg.gain, 0.02 + v * 0.011); set(e.bg.gain, gravel ? 0.012 * Math.min(v, 9) * (0.6 + Math.random() * 0.8) : 0);
}
export function ring() { if (ctx) for (const at of [0, 2.4]) for (const [f, k] of [[440, 0], [480, 0]]) { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.frequency.value = f + k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 0.04); g.gain.setValueAtTime(0.03, t + 1.2); g.gain.linearRampToValueAtTime(0, t + 1.3); o.connect(g).connect(master); o.start(t); o.stop(t + 1.4); } }
export function drop() { if (ctx) for (let i = 0; i < 3; i++) { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.38; o.frequency.value = 425; g.gain.setValueAtTime(0.035, t); g.gain.setValueAtTime(0, t + 0.2); o.connect(g).connect(master); o.start(t); o.stop(t + 0.25); } }
export const carDoor = () => { hit(300, 0.09, 0.6, 2); hit(95, 0.3, 1.6, 1.4, 0.55); hit(700, 0.1, 0.4, 1, 0.56); };

/* Cansancio: el corazón y el jadeo grabado de cada personaje. El jadeo se corta en respiraciones sueltas, para
   poder tocarlas de a una: corriendo van pegadas y fuertes, y al frenar bajan de volumen y se van espaciando.
   Se llama en cada cuadro. takes: las grabaciones, que se van turnando. */
let nextBeat = 0, nextGasp = 0, gasp = 0, take = 0, lastGasp = null; const cuts = new Map();
export function breaths(b) { // busca los picos de volumen y corta en el silencio entre uno y otro: [desde, cuánto dura, nivel]
  const d = b.getChannelData(0), w = Math.round(b.sampleRate * 0.02), raw = [], out = [], peaks = [];
  for (let i = 0; i + w <= d.length; i += w) { let q = 0; for (let k = i; k < i + w; k += 2) q += d[k] * d[k]; raw.push(Math.sqrt((q * 2) / w)); }
  const e = raw.map((_, i) => { const p = raw.slice(Math.max(0, i - 3), i + 4); return p.reduce((x, y) => x + y) / p.length; }), top = [...e].sort((x, y) => x - y)[Math.floor(e.length * 0.95)];
  e.forEach((v, i) => { if (v > 0.25 * top && v >= Math.max(...e.slice(Math.max(0, i - 14), i + 15))) peaks.push(i); });
  const low = (a, z) => { let m = a; for (let i = a; i <= z; i++) if (e[i] < e[m]) m = i; return m; };
  for (let i = 1; i < peaks.length - 1; i++) { const a = low(peaks[i - 1], peaks[i]), z = low(peaks[i], peaks[i + 1]); if (z - a > 12) out.push([a * 0.02, (z - a) * 0.02, e[peaks[i]] / top]); }
  return out;
}
export function effort(tired, takes = []) {
  if (!ctx) return; const t = ctx.currentTime, k = Math.min(1, Math.max(0, (tired - 0.22) / 0.6)), loud = Math.min(1, Math.max(0, (tired - 0.16) / 0.55));
  if (!k) nextBeat = 0; else if (t >= nextBeat) { thump(t + 0.01, 0.12 + 0.75 * k); nextBeat = t + 0.92 - 0.46 * k; }
  if (!tired && lastGasp) { lastGasp.gain.cancelScheduledValues(t); lastGasp.gain.setTargetAtTime(0, t, 0.05); lastGasp = null; } // pausa o menú
  if (!loud || t < nextGasp || !takes.length) return;
  take %= takes.length; const url = takes[take], b = clips.get(url); if (!b) { clipLength(url); nextGasp = t + 0.2; return; }
  if (!cuts.has(url)) cuts.set(url, breaths(b)); const list = cuts.get(url); if (gasp >= list.length) { gasp = 0; take++; return; }
  const [from, long, level] = list[gasp++], rate = 0.9 + 0.12 * loud, len = long / rate, s = ctx.createBufferSource(), g = ctx.createGain(), v = (0.08 + 0.5 * loud) * Math.min(1.7, 0.75 / level);
  s.buffer = b; s.playbackRate.value = rate; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.04); g.gain.setValueAtTime(v, t + len - 0.05); g.gain.linearRampToValueAtTime(0, t + len); s.connect(g).connect(master); s.start(t, from, long); lastGasp = g;
  nextGasp = t + len - 0.03 + (1 - loud) * (0.55 + Math.random() * 0.35);
}
function thump(at, gain) { for (const [d, k] of [[0, 1], [0.15, 0.7]]) { const o = ctx.createOscillator(), g = ctx.createGain(), t = at + d; o.frequency.setValueAtTime(74, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.12); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain * k, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.17); o.connect(g).connect(master); o.start(t); o.stop(t + 0.2); } }
export function heart(n) { if (ctx) for (let i = 0; i < n; i++) thump(ctx.currentTime + i * 0.72, 0.65); }

/* Sustos del camino */
export function creak() { // una rama con peso que se queja
  if (!ctx) return; for (let k = 0; k < 3; k++) { const t = ctx.currentTime + k * 1.05, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(), l = 0.6 + Math.random() * 0.4; o.type = 'sawtooth'; o.frequency.setValueAtTime(48 + k * 7, t); for (let i = 1; i <= 9; i++) o.frequency.linearRampToValueAtTime(44 + Math.random() * 46, t + (l * i) / 9); f.type = 'bandpass'; f.frequency.value = 780 + k * 130; f.Q.value = 5; p.pan.value = -0.3; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.12); g.gain.linearRampToValueAtTime(0, t + l); o.connect(f).connect(g).connect(p).connect(master); o.start(t); o.stop(t + l); }
}
// Alguien cruza corriendo: primero se oyen las pisadas que vienen, y el susto cae recién cuando entra en cuadro (seen).
// Se llama en cada cuadro con dónde está respecto del jugador; null cuando ya no está
let runner = null;
export function chase(at) {
  if (!ctx) return; const t = ctx.currentTime;
  if (!at) { if (runner) { runner.voice?.g.gain.setTargetAtTime(0, t, 0.25); runner.voice?.s.stop(t + 1.5); runner = null; } return; }
  const near = 1 / (1 + (Math.max(0, at.far - 5) / 11) ** 2);
  runner ??= { next: 0 }; if (at.seen && !runner.seen) { runner.seen = true; runner.voice = sample('bicho-pasa', { gain: 0, pan: at.pan, wet: 0.5 }); sample('bicho-aparece', { gain: 0.95, pan: at.pan * 0.4, wet: 0.3 }); thump(t, 0.8); }
  runner.voice?.g.gain.setTargetAtTime(1.5 * near, t, 0.08); runner.voice?.p.pan.setTargetAtTime(at.pan, t, 0.04);
  if (t < runner.next) return; runner.next = t + Math.PI / 12; // un pie cada 0,26 s, igual que las piernas
  sample(pick('correr', 1, 8), { gain: 1.25 * near, rate: 0.78 + Math.random() * 0.08, pan: at.pan, wet: 0.35 }); sample(pick('tierra', 1, 6), { gain: 0.8 * near, rate: 1.15 + Math.random() * 0.2, pan: at.pan, wet: 0.25 });
  if (Math.random() < 0.35) twig(at.pan);
}
// La rama: el quiebre arriba y el aire mientras baja (1,55 s, lo mismo que tarda en caer), y el golpe contra el piso, que retumba en el monte
export function crack() { sample('rama-quiebre', { pan: 0.1, wet: 0.45 }); }
export function crash() { sample('rama-golpe', { gain: 1.05, wet: 0.5 }); }
const R2 = () => Math.random() * 1.2 - 0.6;
export function twig(pan = 0) { hit(1700, 0.06, 0.7, 1.4, 0, pan); hit(800, 0.08, 0.5, 1.2, 0.04, pan); }
export function flock() { sample('pajaros', { gain: 0.9, wet: 0.35 }); } // aletazos que cruzan de derecha a izquierda y graznidos
// La nota y la llave
export function rustle(k = 1) { for (let i = 0; i < 9; i++) hit(2600 + Math.random() * 3200, 0.05 + Math.random() * 0.06, 0.32 * k * Math.sin(((i + 1) / 10) * Math.PI), 0.9, i * 0.045 + Math.random() * 0.03, -0.1); }
export function rip() { for (let i = 0; i < 16; i++) hit(1900 + i * 170, 0.035, 0.34, 1.6, i * 0.017, 0.1); }
export function jingle() { sample('llave', { gain: 0.8, rate: 0.97 + Math.random() * 0.06 }); } // una llave sola, sin llavero: no tiene que sonar a cadena
export function bolt(when = 0) { hit(2300, 0.03, 0.7, 3, when); hit(900, 0.05, 0.8, 3, when + 0.12); hit(240, 0.12, 1.5, 3, when + 0.3); hit(1700, 0.04, 0.6, 3, when + 0.31); }
export function hinge() { // la puerta se abre despacio y se queja
  if (!ctx) return; for (const [at, len, base] of [[0, 1.3, 210], [1.45, 1.7, 165]]) { const t = ctx.currentTime + at, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(base, t); for (let i = 1; i <= 14; i++) o.frequency.linearRampToValueAtTime(base * (0.8 + Math.random() * 0.55), t + (len * i) / 14); f.type = 'bandpass'; f.frequency.value = 1250; f.Q.value = 3.5; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.2); g.gain.linearRampToValueAtTime(0.09, t + len * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + len); o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + len); }
}
export function knocks() { [[0, 0.3, -0.8], [1.5, 0.65, 0.7], [2.9, 1.3, -0.25]].forEach(([at, k, pan]) => { for (let i = 0; i < 3; i++) { hit(230, 0.13, k, 5, at + i * 0.23, pan); hit(120, 0.16, k * 0.8, 3, at + i * 0.23, pan); hit(210, 0.3, k * 0.2, 2, at + i * 0.23 + 0.2, -pan); } }); }
export function sting() { if (ctx) thump(ctx.currentTime, 0.9); sample('susto', { wet: 0.25 }); } // el golpe, las cuerdas y el grito de ella
// La voz de mamá diciendo "ma, abrime", pero más grave y desde el monte: es el final de la línea 41
export async function mimic(url) {
  if (!ctx || !(await clipLength(url))) return; const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(), wet = ctx.createGain(); s.buffer = clips.get(url); s.playbackRate.value = 0.76; f.type = 'lowpass'; f.frequency.value = 1500; g.gain.value = 1.25; p.pan.value = 0.65; wet.gain.value = 0.5; s.connect(f).connect(g).connect(p).connect(master); g.connect(wet);
  const loops = [0.137, 0.211, 0.293].map((d, i) => { const e = ctx.createDelay(1), b = ctx.createGain(), q = ctx.createStereoPanner(); e.delayTime.value = d; b.gain.value = 0.55; q.pan.value = [-0.5, 0.8, 0.1][i]; wet.connect(e); e.connect(b).connect(e); e.connect(q).connect(master); return [e, b]; });
  s.start(t, 5.4, 1.45); setTimeout(() => loops.flat().forEach((n) => n.disconnect()), 8000);
}

/* Voces grabadas: un archivo por línea. La de mamá suena por el altavoz del teléfono. */
const clips = new Map(); let speaking = null;
export async function clipLength(url) {
  try { if (!clips.has(url)) clips.set(url, await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await (await fetch(url)).arrayBuffer())); return clips.get(url).duration; } catch { return 0; }
}
/* Mala señal: la voz se corta de a pedacitos, se traba repitiendo una sílaba y entra ruido digital */
let staticNodes = [];
export function badSignal(cut, seconds, voice) {
  if (!ctx || !cut) return;
  const now = ctx.currentTime; let t = now + 0.15 + Math.random() * 0.3;
  while (t < now + seconds) {
    const len = 0.05 + Math.random() * (0.08 + 0.2 * cut), end = t + len;
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = 0.012 + 0.035 * cut * Math.random(); n.buffer = noise(0.4); f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 1900; f.Q.value = 1.5;
    g.gain.setValueAtTime(0, t); for (let k = t; k < end; k += 0.012) g.gain.setValueAtTime(Math.random() < 0.55 ? p * 3 : 0, k); g.gain.setValueAtTime(0, end); n.connect(f).connect(g).connect(master); n.start(t); n.stop(end + 0.02); staticNodes.push(n);
    if (voice) {
      voice.gate.gain.setValueAtTime(1, t); voice.gate.gain.linearRampToValueAtTime(0.02, t + 0.006); voice.gate.gain.setValueAtTime(0.02, end); voice.gate.gain.linearRampToValueAtTime(1, end + 0.008);
      if (Math.random() < 0.35 + 0.4 * cut) for (let k = t; k + 0.045 < end; k += 0.055) { const r = ctx.createBufferSource(), rg = ctx.createGain(); r.buffer = voice.buffer; rg.gain.value = 0.7; r.connect(rg).connect(voice.out); r.start(k, Math.max(0, voice.from + t - now - 0.05), 0.045); staticNodes.push(r); }
    }
    t = end + 0.1 + Math.random() * (1.5 - 1.15 * cut);
  }
}

export function say(url, phone, from = 0, cut = 0) {
  hushVoice(); if (!ctx || !clips.has(url)) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = clips.get(url); g.gain.value = phone ? 1.1 : 0.95; let last = s, first = null;
  if (phone) for (const [type, f] of [['highpass', 380], ['lowpass', 3300]]) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (first) last.connect(b); else first = b; last = b; }
  const gate = ctx.createGain(); s.connect(gate); if (last === s) last = gate; else { s.disconnect(); s.connect(gate); gate.connect(first); }
  last.connect(g).connect(master); s.start(0, Math.min(from, s.buffer.duration)); speaking = s;
  if (cut) badSignal(cut, s.buffer.duration - from, { gate, out: first || g, buffer: s.buffer, from });
}
export function hushVoice() { try { speaking?.stop(); } catch { /* ya terminó */ } speaking = null; for (const n of staticNodes) try { n.stop(); } catch { /* ya terminó */ } staticNodes = []; }

/* Adentro de la casa: el viento queda del otro lado de la pared y se oye el reloj */
let ticking = 0;
export function indoors(on) { if (!ctx) return; windGain.gain.setTargetAtTime(on ? 0.045 : 0.16, ctx.currentTime, 0.8); clearInterval(ticking); if (on) { let n = 0; ticking = setInterval(() => { if (!document.hidden) hit(n++ % 2 ? 2100 : 2500, 0.02, 0.05, 6, 0, 0.3); }, 1000); } }
// Con la puerta de entrada abierta se mete el viento
export function draft(on) { if (ctx) windGain.gain.setTargetAtTime(on ? 0.17 : 0.045, ctx.currentTime, 0.35); }
export function creakDoor() { if (!ctx) return; const t = ctx.currentTime, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), b = 190 + Math.random() * 90; o.type = 'sawtooth'; o.frequency.setValueAtTime(b, t); for (let i = 1; i <= 9; i++) o.frequency.linearRampToValueAtTime(b * (0.8 + Math.random() * 0.5), t + i * 0.09); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 3; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.1); g.gain.linearRampToValueAtTime(0, t + 0.85); o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + 0.9); }
export function shut() { hit(120, 0.16, 1.1, 1.6); hit(900, 0.05, 0.4, 2, 0.02); }

/* Quehaceres: ruiditos de la casa */
function ping(f, len, gain, when = 0) { if (!ctx) return; const t = ctx.currentTime + when; for (const [m, k] of [[1, 1], [2.76, 0.4], [5.4, 0.18]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(gain * k, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len / (0.6 + m * 0.4)); o.connect(g).connect(master); o.start(t); o.stop(t + len); } }
const R = (a, b) => a + Math.random() * (b - a);
const SFX = {
  toy() { hit(R(280, 420), 0.09, 0.6, 3); hit(R(900, 1400), 0.04, 0.25, 3, 0.03); }, chest() { hit(R(150, 200), 0.16, 1, 2.5); hit(R(700, 1000), 0.06, 0.35, 2, 0.07); hit(R(400, 600), 0.07, 0.3, 3, 0.15); },
  cloth() { for (let i = 0; i < 12; i++) hit(R(700, 2200), R(0.08, 0.16), 0.2 * Math.sin(((i + 1) / 13) * 3.14), 0.7, i * 0.075); },
  china() { ping(R(1150, 1350), 0.3, 0.035); hit(1900, 0.03, 0.35, 4); }, stack() { for (let i = 0; i < 3; i++) ping(R(1050, 1450), 0.22, 0.028, i * 0.07); }, glass() { ping(R(2100, 2500), 0.55, 0.03); }, silver() { for (let i = 0; i < 4; i++) ping(R(3000, 4600), 0.14, 0.016, i * 0.05); },
  slice() { hit(1500, 0.035, 0.6, 2, 0); hit(230, 0.07, 0.9, 3, 0.01); },
  chop() { for (const w of [0, 0.2, 0.4]) { hit(1500, 0.035, 0.6, 2, w); hit(230, 0.07, 0.9, 3, w + 0.01); } }, plop() { for (let i = 0; i < 4; i++) { hit(R(380, 700), 0.12, 0.6, 5, i * 0.09); hit(2600, 0.07, 0.12, 0.8, i * 0.09 + 0.03); } },
  egg() { hit(3200, 0.025, 0.55, 2); hit(2100, 0.05, 0.4, 2, 0.05); hit(420, 0.14, 0.4, 4, 0.32); }, whisk() { for (let i = 0; i < 10; i++) { hit(2400 + (i % 2) * 700, 0.05, 0.2, 3, i * 0.12); hit(600, 0.08, 0.16, 2, i * 0.12); } }, crumbs() { for (let i = 0; i < 7; i++) hit(R(2800, 5200), 0.09, 0.15, 0.8, 0.3 + i * 0.09); hit(360, 0.09, 0.4, 3, 0.1); },
  peel() { for (let i = 0; i < 9; i++) { hit(R(2400, 3800), 0.13, 0.22, 1.2, i * 0.17); hit(R(700, 1000), 0.05, 0.12, 2, i * 0.17); } }, milk() { for (let i = 0; i < 16; i++) hit(420 + i * 32 + R(-30, 30), 0.12, 0.3, 6, i * 0.075); },
  bag() { for (let i = 0; i < 14; i++) hit(R(1800, 6000), R(0.03, 0.09), 0.3 * Math.sin(((i + 1) / 15) * 3.14), 0.8, i * 0.045 + R(0, 0.02)); hit(190, 0.12, 0.4, 2, 0.1); }, can() { for (const [f, w] of [[310, 0], [420, 0.02], [285, 0.13], [510, 0.17]]) ping(f, 0.7, 0.05, w); hit(800, 0.08, 0.9, 1.5); hit(1500, 0.05, 0.4, 2, 0.13); },
  drain() { if (ctx) for (let i = 0; i < 16; i++) hit(R(900, 2600), 0.16, 0.24 * (1 - i / 18), 0.8, i * 0.07); }, mash() { hit(R(260, 340), 0.16, 0.7, 3); hit(R(800, 1100), 0.12, 0.25, 2, 0.08); }, fridge() { hit(420, 0.06, 0.7, 2); hit(150, 0.2, 0.7, 2, 0.05); for (let i = 0; i < 3; i++) ping(R(1700, 2300), 0.12, 0.012, 0.14 + i * 0.06); }, fridgeShut() { hit(130, 0.16, 0.9, 1.6); hit(700, 0.05, 0.3, 2, 0.02); },
  fry() { for (let i = 0; i < 14; i++) hit(R(3500, 7000), 0.14, 0.32 * (1 - i / 16), 0.7, i * 0.05); }, log() { hit(170, 0.14, 1.1, 2.5); hit(620, 0.08, 0.6, 3, 0.05); for (let i = 0; i < 8; i++) hit(R(1800, 5200), 0.02, 0.4, 3, 0.25 + Math.random() * 0.8); },
  sip() { for (let i = 0; i < 3; i++) { hit(R(300, 420), 0.09, 0.15, 3, 0.1 + i * 0.3); hit(R(900, 1300), 0.05, 0.04, 4, 0.16 + i * 0.3); } ping(1900, 0.12, 0.01, 1.3); }, bite() { ping(R(2400, 3200), 0.1, 0.012); for (let i = 0; i < 5; i++) { hit(R(500, 900), 0.06, 0.13, 2, 0.25 + i * 0.34); hit(R(1800, 2600), 0.04, 0.07, 1.5, 0.28 + i * 0.34); } }, tick() { ping(880, 0.5, 0.022); ping(1318, 0.7, 0.02, 0.12); }, page() { rustle(0.7); }, eat() { for (let i = 0; i < 9; i++) { ping(R(1700, 3600), 0.12, 0.016, i * 0.24 + Math.random() * 0.1); if (i % 3 === 0) hit(1900, 0.03, 0.2, 4, i * 0.24); } },
};
Object.assign(SFX, { match() { for (let i = 0; i < 5; i++) hit(R(2600, 4200), 0.05, 0.3 - i * 0.04, 0.9, i * 0.03); hit(1500, 0.5, 0.22, 0.6, 0.16); } }); // el fósforo
// El contenedor y los bichos de la basura: rasguños, el chillido con la boca abierta, las uñas en la losa y la tapa que cae
Object.assign(SFX, {
  scratch() { for (let i = 0; i < 9; i++) hit(R(1700, 3600), R(0.03, 0.07), R(0.15, 0.34), 1.6, i * R(0.045, 0.075), 0.1); hit(R(180, 260), 0.14, 0.7, 3, 0.05, 0.1); ping(R(260, 330), 0.35, 0.02, 0.2); },
  lidUp() { for (let i = 0; i < 7; i++) hit(R(500, 900) + i * 60, 0.09, 0.28, 7, i * 0.06); hit(240, 0.12, 0.6, 2); },
  hiss() { if (!ctx) return; const t = ctx.currentTime, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), c = ctx.createBiquadFilter(), g = ctx.createGain(), am = ctx.createOscillator(), ag = ctx.createGain(); s.buffer = noise(1.4); b.type = 'bandpass'; b.Q.value = 1.1; b.frequency.setValueAtTime(1500, t); b.frequency.linearRampToValueAtTime(3600, t + 0.12); b.frequency.exponentialRampToValueAtTime(1900, t + 0.9); c.type = 'highpass'; c.frequency.value = 700; am.type = 'sawtooth'; am.frequency.setValueAtTime(64, t); am.frequency.linearRampToValueAtTime(38, t + 0.9); ag.gain.value = 0.5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.15, t + 0.03); g.gain.setValueAtTime(1, t + 0.45); g.gain.exponentialRampToValueAtTime(0.001, t + 1); const v = ctx.createGain(); v.gain.value = 0.75; am.connect(ag).connect(v.gain); s.connect(b).connect(c).connect(v).connect(g).connect(master); s.start(t); am.start(t); s.stop(t + 1.1); am.stop(t + 1.1);
    const o = ctx.createOscillator(), h = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 2; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(760, t + 0.1); o.frequency.exponentialRampToValueAtTime(240, t + 0.6); h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(0.32, t + 0.03); h.gain.exponentialRampToValueAtTime(0.001, t + 0.65); am.connect(ag); o.connect(f).connect(h).connect(master); o.start(t); o.stop(t + 0.7); },
  scamper() { for (let i = 0; i < 22; i++) { hit(R(2300, 4200), 0.022, 0.42 * (1 - i / 24), 2.5, i * 0.062 + R(0, 0.015), -i / 24); if (i % 2) hit(R(260, 420), 0.05, 0.3 * (1 - i / 24), 2, i * 0.062, -i / 24); } for (let i = 0; i < 10; i++) hit(R(2500, 6000), 0.11, 0.13, 0.7, 0.8 + i * 0.08, -0.7); },
  lid() { hit(140, 0.2, 1.1, 1.8); hit(520, 0.11, 0.8, 2, 0.01); ping(205, 0.6, 0.05, 0.01); hit(330, 0.08, 0.4, 3, 0.16); },
});
// Lavar los platos, todo grabado: el agua, la esponja según la pieza y cómo apoya cada cosa en el escurridor
const near1 = () => 0.96 + Math.random() * 0.08;
Object.assign(SFX, {
  sinkFill() { sample('canilla-llenar', { gain: 0.8 }); }, sinkDrain() { sample('desagote', { gain: 0.85 }); }, slosh() { sample(pick('pileta', 1, 2), { gain: 0.8, rate: near1() }); },
  sinkPlate() { sample(pick('escurre-plato', 1, 3), { gain: 0.55, rate: 0.88 * near1(), cut: 4200 }); }, sinkGlass() { sample(pick('escurre-vaso', 1, 3), { gain: 0.5, rate: 0.92 * near1(), cut: 5200 }); }, sinkSilver() { sample('escurre-cubiertos', { gain: 0.3, rate: 0.9, cut: 5000 }); },
  scrubPlate() { sample(pick('esponja-plato', 1, 2), { gain: 0.85, rate: near1() }); }, scrubGlass() { sample(pick('esponja-vaso', 1, 2), { gain: 0.7, rate: near1() }); }, scrubSilver() { sample('esponja-cubiertos', { gain: 0.8 }); },
  rinsePlate() { sample('enjuague-plato', { gain: 0.8 }); }, rinseGlass() { sample('enjuague-corto', { gain: 0.75, rate: 1.1 }); }, rinseSilver() { sample('enjuague-corto', { gain: 0.75 }); },
  rackPlate() { sample(pick('escurre-plato', 1, 3), { gain: 0.8, rate: near1() }); }, rackGlass() { sample(pick('escurre-vaso', 1, 3), { gain: 0.8, rate: near1() }); }, rackSilver() { sample('escurre-cubiertos', { gain: 0.75 }); SFX.silver(); },
});
export const sfx = (name) => SFX[name]?.();
// La olla y la sartén, mientras están al fuego. k: 0 apagado, 1 al lado
const LOOPS = { boil: [420, 1.2, 0.3], fry: [5200, 0.5, 0.1] }, loops = {};
export function simmer(name, k) { if (!ctx) return; let l = loops[name]; if (!l) { if (k <= 0) return; const [f, q, g] = LOOPS[name], s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain(), w = ctx.createOscillator(), d = ctx.createGain(); s.buffer = noise(3); s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; w.frequency.value = name === 'boil' ? 5.3 : 9.1; d.gain.value = f * 0.35; w.connect(d).connect(b.frequency); v.gain.value = 0; s.connect(b).connect(v).connect(master); s.start(); w.start(); l = loops[name] = { v, g }; } l.v.gain.setTargetAtTime(l.g * Math.max(0, k), ctx.currentTime, 0.15); }
