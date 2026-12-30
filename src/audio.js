// Todo el sonido se genera por código: no hay archivos de audio.
let ctx, master, crickets, level = 0.7;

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
  master.connect(ctx.destination);
  setVolume(volume, 3);

  // Viento: ruido filtrado que sube y baja despacio
  const wind = ctx.createBufferSource(), low = ctx.createBiquadFilter(), wg = ctx.createGain();
  wind.buffer = noise(6); wind.loop = true;
  low.type = 'lowpass'; low.frequency.value = 320; wg.gain.value = 0.16;
  const lfo = ctx.createOscillator(), depth = ctx.createGain();
  lfo.frequency.value = 0.07; depth.gain.value = 170;
  lfo.connect(depth).connect(low.frequency);
  wind.connect(low).connect(wg).connect(master);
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
export const step = (force, onWood) => (onWood ? hit(130, 0.13, 0.9 * force, 3) : (hit(480 + Math.random() * 260, 0.11, 0.42 * force, 0.8), hit(1500, 0.07, 0.16 * force, 0.7, 0.035)));
export const click = () => { hit(2600, 0.03, 0.5, 2); hit(1500, 0.04, 0.35, 2, 0.05); };
export function chains() {
  const pan = Math.random() < 0.5 ? -0.8 : 0.8;
  for (let i = 0; i < 9; i++) hit(1700 + Math.random() * 1800, 0.16, 0.13, 26, i * 0.13 + Math.random() * 0.08, pan);
}
