// Las dos notas de los padres: la del árbol caído, con la linterna, y la de la puerta, con la llave atrás de la hoja.
// Pasos en la puerta: 0 pegada, 1 leyendo, 2 dada vuelta, 3 con la llave en la mano, 4 abriendo.
// Pasos en el árbol: 0 clavada, 1 leyendo, 2 guardada, 3 agarrando la linterna.
import * as THREE from 'three';
import { canvas, tex } from './textures.js';

const W = 0.21, H = 0.292, PX = 1024, PY = Math.round((PX * H) / W), HAND = 'Mansalva, "Segoe Print", cursive';
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const LETTER = (name) => [
  [name ? `Hola, ${name}:` : 'Hola:', 74, 40],
  ['Perdón, tuvimos que salir antes', 57], ['y no te pudimos esperar.', 57, 34],
  ['Emily y Noah ya cenaron y están', 57], ['durmiendo. No los despiertes.', 57, 34],
  ['El teléfono está en la cocina.', 57], ['Volvemos tarde.', 57, 46],
  ['Apenas entres, cerrá con llave.', 57], ['Si escuchás que uno de los chicos', 57], ['te llama desde afuera, NO ABRAS.', 57], ['Los dos están adentro.', 57, 52],
  ['La llave está atrás de esta hoja.', 57],
];

const TREE = (name) => [
  [name ? `${name}:` : 'Hola:', 74, 40],
  ['Se cayó un árbol y el auto no', 57], ['va a pasar. Seguí a pie.', 57, 40],
  ['Acá abajo te dejamos la linterna.', 57], ['Con la F la prendés y la apagás.', 57, 40],
  ['No te salgas del camino.', 57, 40],
  ['Si se apaga sola, quedate donde', 57], ['estás y esperá. Siempre vuelve.', 57, 40],
  ['Te esperamos en la casa.', 57],
];

function paper(back) {
  let s = back ? 91 : 17; const r = (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (b - a) * (s / 2147483647); };
  const [c, g] = canvas(PX, PY); g.fillStyle = '#d9cfb4'; g.fillRect(0, 0, PX, PY);
  for (let i = 0; i < 5200; i++) { g.fillStyle = r() < 0.5 ? `rgba(120,96,58,${r(0.02, 0.09)})` : `rgba(255,250,232,${r(0.02, 0.1)})`; g.fillRect(r(0, PX), r(0, PY), r(1, 9), r(1, 3)); }
  for (let i = 0; i < 9; i++) { const x = r(0, PX), y = r(0, PY), q = r(60, 260), k = g.createRadialGradient(x, y, 0, x, y, q); k.addColorStop(0, `rgba(122,92,48,${r(0.05, 0.16)})`); k.addColorStop(0.8, 'rgba(122,92,48,.05)'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(0, 0, PX, PY); }
  for (const e of [[0, 0, 60, 0], [PX, 0, PX - 60, 0], [0, 0, 0, 70], [0, PY, 0, PY - 90]]) { const k = g.createLinearGradient(...e); k.addColorStop(0, 'rgba(96,68,32,.42)'); k.addColorStop(1, 'rgba(96,68,32,0)'); g.fillStyle = k; g.fillRect(0, 0, PX, PY); }
  // La hoja estuvo doblada en cuatro
  const fold = (x0, y0, x1, y1, dx, dy) => { for (const [o, col, w] of [[-2, 'rgba(70,50,24,.3)', 5], [2, 'rgba(255,250,235,.5)', 4]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 24; i++) g.lineTo(x0 + ((x1 - x0) * i) / 24 + dx * (o + r(-2, 2)), y0 + ((y1 - y0) * i) / 24 + dy * (o + r(-2, 2))); g.stroke(); } };
  fold(0, PY * 0.5, PX, PY * 0.503, 0, 1); fold(PX * 0.5, 0, PX * 0.497, PY, 1, 0);
  return [c, g, r];
}

function front(lines, mark) {
  const [c, g, r] = paper(false); g.strokeStyle = 'rgba(70,104,140,.24)'; g.lineWidth = 2; for (let y = 200; y < PY - 40; y += 84) { g.beginPath(); g.moveTo(0, y + r(-1, 1)); g.lineTo(PX, y + r(-1, 1)); g.stroke(); }
  g.fillStyle = '#17213f'; g.textBaseline = 'alphabetic'; let y = 184;
  for (const [text, size, gap = 0] of lines) {
    g.font = `${size}px ${HAND}`; const fit = Math.min(1, 868 / g.measureText(text).width); g.save(); g.translate(82 + r(-5, 6), y); g.rotate(r(-0.008, 0.004)); g.scale(fit, 1);
    let x = 0; for (const ch of text) { g.globalAlpha = r(0.8, 1); g.fillText(ch, x, r(-2, 2)); x += g.measureText(ch).width; } g.restore();
    if (mark && text.includes(mark)) { const a = 82 + g.measureText(text.split(mark)[0]).width * fit, b = 82 + g.measureText(text).width * fit; g.strokeStyle = '#17213f'; g.lineCap = 'round'; for (const k of [14, 22, 19]) { g.lineWidth = r(4, 7); g.beginPath(); g.moveTo(a + r(-6, 6), y + k + r(-3, 3)); g.quadraticCurveTo((a + b) / 2, y + k + r(-8, 6), b + r(-6, 8), y + k + r(-4, 4)); g.stroke(); } }
    y += 84 + gap;
  }
  return tex(c);
}

// Atrás dibujó uno de los chicos: la casa, la familia y alguien más, tapado por la llave
function back() {
  const [c, g, r] = paper(true); g.lineCap = g.lineJoin = 'round';
  const wax = (col, w, pts, times = 3) => { for (let n = 0; n < times; n++) { g.strokeStyle = col; g.globalAlpha = 0.5; g.lineWidth = w * r(0.6, 1); g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x + r(-4, 4), y + r(-4, 4))); g.stroke(); } g.globalAlpha = 1; };
  const ring = (x, y, q) => Array.from({ length: 19 }, (_, i) => [x + Math.cos(i / 3) * q, y + Math.sin(i / 3) * q]);
  wax('#8a4a22', 9, [[110, 560], [110, 300], [300, 150], [490, 300], [490, 560], [110, 560]]); wax('#a3281e', 11, [[80, 318], [300, 140], [520, 318]], 4); wax('#8a4a22', 8, [[260, 560], [260, 430], [345, 430], [345, 560]]); wax('#d49a1c', 12, [[150, 370], [215, 370], [215, 430], [150, 430], [150, 370], [215, 430]], 4);
  for (let i = 0; i < 46; i++) { const x = 40 + i * 20.5; wax('#3c6b2c', 6, [[x, 1190 + r(-10, 10)], [x + r(-8, 12), 1140 + r(-22, 10)]], 2); }
  const kid = (x, foot, size, col, hair) => { const top = foot - size, q = size * 0.13; wax('#2a221c', 7, ring(x, top + q, q)); wax(col, 9, [[x, top + q * 2], [x, foot - size * 0.36]], 4); wax(col, 7, [[x - size * 0.19, top + size * 0.5], [x, top + size * 0.36], [x + size * 0.19, top + size * 0.5]]); wax('#2b4a86', 8, [[x - size * 0.12, foot], [x, foot - size * 0.36], [x + size * 0.12, foot]]); for (const k of [-1, 1]) { g.fillStyle = '#2a221c'; g.beginPath(); g.arc(x + k * q * 0.38, top + q * 0.9, 5, 0, 7); g.fill(); } wax('#a3281e', 4, [[x - q * 0.45, top + q * 1.35], [x, top + q * 1.62], [x + q * 0.45, top + q * 1.35]], 2); wax(hair, 7, [[x - q, top + q * 0.6], [x - q * 0.5, top - 4], [x, top + 10], [x + q * 0.5, top - 6], [x + q, top + q * 0.6]]); };
  kid(130, 1160, 330, '#2f6d4f', '#5b3a1c'); kid(290, 1165, 305, '#a3281e', '#b98a2a'); kid(720, 1160, 225, '#b0467c', '#b98a2a'); kid(860, 1165, 190, '#2f6fa8', '#5b3a1c');
  // La quinta: más alta que todos, con el pelo hasta el piso
  { const x = 510, top = 655, foot = 1165; wax('#17130f', 9, ring(x, top + 48, 46), 4); for (let i = 0; i < 26; i++) { const k = r(-1, 1); wax('#17130f', 6, [[x + k * 30, top + r(-6, 14)], [x + k * 66, top + 130], [x + k * 74 + r(-12, 12), top + r(250, 370)]], 2); } wax('#6d675c', 9, [[x - 26, top + 110], [x - 88, foot - 90], [x + 88, foot - 90], [x + 26, top + 110]], 4); for (const k of [-1, 1]) { wax('#17130f', 7, [[x + k * 34, top + 140], [x + k * 128, top + 330], [x + k * 140, top + 372]]); wax('#17130f', 7, [[x + k * 30, foot - 90], [x + k * 32, foot]]); g.fillStyle = '#e8e2cc'; g.beginPath(); g.arc(x + k * 17, top + 46, 13, 0, 7); g.fill(); g.fillStyle = '#0c0a08'; g.beginPath(); g.arc(x + k * 17, top + 46, 4, 0, 7); g.fill(); } g.fillStyle = '#0c0a08'; g.beginPath(); g.ellipse(x, top + 80, 13, 20, 0, 0, 7); g.fill(); }
  return tex(c);
}

function brass() { // reflejo de metal viejo dibujado en una esfera
  const [c, g] = canvas(256, 256), q = g.createLinearGradient(0, 0, 60, 256); for (const [k, v] of [[0, '#5d4a26'], [0.2, '#f6e2a6'], [0.34, '#a8843e'], [0.52, '#3a2b14'], [0.7, '#86662c'], [0.8, '#c9a45a'], [1, '#1c1409']]) q.addColorStop(k, v); g.fillStyle = q; g.fillRect(0, 0, 256, 256); return tex(c);
}
function keyModel() {
  const g = new THREE.Group(), m = new THREE.MeshMatcapMaterial({ matcap: brass(), fog: false }), put = (q, x, y, z = 0) => { const o = new THREE.Mesh(q, m); o.position.set(x, y, z); g.add(o); return o; };
  put(new THREE.TorusGeometry(0.0125, 0.0026, 12, 36), 0, 0.026).scale.y = 0.86; for (const k of [-1, 1]) put(new THREE.TorusGeometry(0.0052, 0.0017, 10, 24), k * 0.0052, 0.0235); put(new THREE.SphereGeometry(0.0038, 14, 10), 0, 0.0385);
  put(new THREE.CylinderGeometry(0.0026, 0.003, 0.055, 16), 0, -0.012); for (const [y, r] of [[0.0135, 0.0052], [0.0095, 0.0042], [-0.022, 0.0038]]) put(new THREE.CylinderGeometry(r, r, 0.0028, 18), 0, y);
  put(new THREE.BoxGeometry(0.012, 0.0135, 0.0024), 0.008, -0.0325); put(new THREE.BoxGeometry(0.0045, 0.0045, 0.0026), 0.0163, -0.028); put(new THREE.BoxGeometry(0.0045, 0.0035, 0.0026), 0.0163, -0.0375); return g;
}
function tapeMap() { const [c, g] = canvas(256, 64); g.fillStyle = 'rgba(214,190,120,.72)'; g.fillRect(4, 0, 248, 64); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${i % 2 ? '255,244,200' : '110,84,36'},${0.04 + 0.1 * Math.abs(Math.sin(i * 7))})`; g.fillRect((i * 37) % 256, 0, 2 + (i % 5), 64); } for (const e of [0, 246]) for (let y = 0; y < 64; y += 7) g.clearRect(e, y, 3 + ((y * 5) % 8), 4); return tex(c); }

/* mount(p, q): dónde está pegada, en el mundo. Con door es la nota de la puerta; con lamp, la del árbol. */
export function createNote({ scene, house, door, lock, lamp, mount, renderer }) {
  const tree = !door, WAIT = tree ? [0, 1.3, 0.7, 99] : [0, 1.3, 1.1, 0.9, 99], WHAT = tree ? ['', 'grab', 'keep', 'lamp'] : ['', 'grab', 'flip', 'key', 'open'];
  const root = new THREE.Group(), geo = new THREE.PlaneGeometry(W, H, 14, 18), n = geo.attributes.position.count, flat = geo.attributes.position.array.slice(), light = new Float32Array(n * 3).fill(1); geo.setAttribute('color', new THREE.BufferAttribute(light, 3));
  const mats = [null, null].map((_, i) => new THREE.MeshBasicMaterial({ vertexColors: true, side: i ? THREE.BackSide : THREE.FrontSide })), sides = mats.map((m) => new THREE.Mesh(geo, m)); root.add(...sides); scene.add(root); root.visible = false; sides.forEach((m) => { m.frustumCulled = false; });
  const strip = tapeMap(), tapeMat = new THREE.MeshBasicMaterial({ map: strip, transparent: true, depthWrite: false, side: THREE.DoubleSide }), tape = (w, h, x, y, z, a, to) => { const t = new THREE.Mesh(new THREE.PlaneGeometry(w, h), tapeMat); t.position.set(x, y, z); t.rotation.z = a; to.add(t); return t; };
  const held = tape(0.075, 0.022, 0, H / 2 - 0.004, 0.0016, 0.03, root), key = keyModel(); scene.add(key); key.visible = false; const metal = key.children[0].material;
  const over = new THREE.Group(); root.add(over); tape(0.062, 0.017, 0, -0.006, -0.0068, 0.07, over); tape(0.056, 0.017, 0, -0.045, -0.0068, -0.1, over);

  const A = new THREE.Vector3(), B = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), e = new THREE.Euler(), tint = new THREE.Color(), WARM = new THREE.Color(1, 0.74, 0.46), COLD = new THREE.Color(1, 0.97, 0.86);
  const st = { step: 0, t: 0, take: 0, flip: 0, grab: 0, away: 0, put: 0, open: 0, on: false }, ease = (k, to, dt, v) => k + Math.sign(to - k) * Math.min(Math.abs(to - k), dt * v);
  const inHouse = (p, x, y, z, q, rx = 0, ry = 0, rz = 0) => { p.set(x, y, z); house.localToWorld(p); house.getWorldQuaternion(q); q.multiply(qb.setFromEuler(e.set(rx, ry, rz))); };
  const eye = new THREE.Vector3(), eq = new THREE.Quaternion(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), KP = new THREE.Vector3(), KQ = new THREE.Quaternion();

  return {
    st, root, key,
    // Se escribe de nuevo en cada partida, con el nombre que eligió el jugador
    start(name) { for (const [i, t] of [tree ? front(TREE(name), 'Siempre vuelve') : front(LETTER(name), 'NO ABRAS'), mats[1].map || (tree ? tex(paper(true)[0]) : back())].entries()) { if (mats[i].map !== t) mats[i].map?.dispose(); mats[i].map = t; mats[i].needsUpdate = true; t.anisotropy = 8; renderer.initTexture(t); } Object.assign(st, { step: 0, t: 0, take: 0, flip: 0, grab: 0, away: 0, put: 0, open: 0, on: true }); root.visible = held.visible = true; over.visible = key.visible = !tree; if (door) door.rotation.y = 0; if (lamp) lamp.visible = true; },
    stop() { st.on = false; root.visible = key.visible = false; if (door) door.rotation.y = 0; if (lamp) lamp.visible = false; },
    // Tecla E. Devuelve qué pasó, para el sonido y lo que dice el personaje.
    next() {
      if (st.t < WAIT[st.step]) return null; st.t = 0; st.step++; return WHAT[st.step];
    },
    get done() { return st.step >= (tree ? 3 : 4); },
    get busy() { if (tree) return st.on && (st.step === 1 || (st.step === 3 && st.t < 1.5)); return st.on && (st.step === 1 || st.step === 2 || st.step === 4 || (st.step === 3 && st.t < 0.9)); },
    get ready() { return st.t >= WAIT[st.step]; },
    // Dónde va la muñeca izquierda y cuánto manda: sostiene la hoja y después lleva la llave
    hand(out) {
      if (!st.on || !st.step) return 0; if (tree && st.step > 1 && st.away >= 1) return 0; if (!tree && st.step > 3) { out.set(-0.06, -0.1, 0.09).applyQuaternion(eq).add(key.position); return smooth(0, 0.6, st.put) * (1 - smooth(0, 0.15, st.open)); }
      out.set(-W * 0.36, -H * 0.5 - 0.075, 0).applyQuaternion(eq).add(root.position).addScaledVector(A.set(0, 0, -1).applyQuaternion(eq), 0.012); return smooth(0.1, 0.55, st.take) * (1 - smooth(0.3, 0.9, st.away));
    },
    // cuánto hay que bajar la linterna para poder leer
    get close() { return st.on ? smooth(0, 1, st.take) * (1 - st.away) : 0; },
    update(dt, camera, torch, lamp) {
      if (!st.on) return; st.t += dt; const { step } = st;
      st.take = ease(st.take, step > 0 ? 1 : 0, dt, 1.15); st.flip = ease(st.flip, step > 1 && !tree ? 1 : 0, dt, 1.25); if (tree) { if (step > 1) st.away = ease(st.away, 1, dt, 1.5); } else if (step > 2) { st.grab = ease(st.grab, 1, dt, 1.3); if (st.t > 2.3 || step > 3) st.away = ease(st.away, 1, dt, 1.3); }
      if (step > 3 && !tree) { st.put = ease(st.put, 1, dt, 1); if (st.t > 2.7) st.open = ease(st.open, 1, dt, 0.3); }
      const k = smooth(0, 1, st.take), f = smooth(0, 1, st.flip), away = smooth(0, 1, st.away), wide = Math.tan((camera.fov * Math.PI) / 360), far = 0.188 / wide;
      camera.getWorldPosition(eye); camera.getWorldQuaternion(eq);
      mount(P, Q, inHouse); A.set(-0.02 - 0.1 * away, -0.012 - 0.5 * away, -far).applyQuaternion(eq).add(eye); qa.copy(eq).multiply(qb.setFromEuler(e.set(-0.06 - away * 0.7 + 0.012 * Math.sin(st.t * 1.3), Math.PI * f + 0.05 * Math.sin(st.t * 0.9), 0.012 * Math.sin(st.t * 0.7)))); 
      root.position.lerpVectors(P, A, k); root.quaternion.slerpQuaternions(Q, qa, k); root.visible = away < 1; held.visible = step === 0 || k < 0.06; root.updateMatrixWorld(true);
      // El papel se arquea mientras se mueve; la luz cambia con la curva
      const bend = 0.12 + 1.5 * Math.sin(Math.PI * k) * (step === 1) + 2.2 * Math.sin(Math.PI * f), p = geo.attributes.position.array, night = 0.5 * torch + 0.42 * lamp + 0.045, side = f > 0.5 ? -1 : 1; tint.copy(WARM).lerp(COLD, Math.min(1, torch * 0.75)).multiplyScalar(night * (1 - 0.14 * k));
      for (let i = 0; i < n; i++) { const x = flat[i * 3], y = flat[i * 3 + 1], u = x / W, v = y / H, lift = (bend * u * u + (1 - k) * 0.55 * Math.max(0, -v) ** 2 * (0.6 + 0.4 * Math.sin(st.t * 1.7))) * 0.05, slope = 2 * bend * u * 0.05 / W; p[i * 3 + 2] = lift; const l = (1 - 0.55 * slope * side - 0.3 * Math.abs(u) ** 3 - 0.1 * v * 0) * (0.95 + 0.07 * v); light[i * 3] = l * tint.r; light[i * 3 + 1] = l * tint.g; light[i * 3 + 2] = l * tint.b; } geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
      tapeMat.color.copy(tint); metal.color.copy(tint).multiplyScalar(1.5);
      if (tree) return;
      // La llave: pegada a la hoja, en la mano y después en la cerradura
      A.set(0, -0.012, -0.0045); root.localToWorld(A); KP.copy(A); KQ.copy(root.quaternion).multiply(qb.setFromEuler(e.set(0, Math.PI, 0.1)));
      const g = smooth(0, 1, st.grab), rest = st.step > 2 ? smooth(1.4, 2.6, st.t) : 0; over.visible = st.grab < 0.12;
      if (g > 0) { B.set(0.055 * (1 - rest) + 0.1 * rest, -0.035 - 0.3 * rest * (step === 3), -far * 0.72).applyQuaternion(eq).add(eye); qa.copy(eq).multiply(qb.setFromEuler(e.set(0.1, 0.45 + 0.5 * Math.sin(st.t * 1.6) * (1 - rest), -0.35))); KP.lerp(B, g); KQ.slerp(qa, g); }
      if (step > 3) { const go = smooth(0, 0.85, st.put), turn = -Math.PI * (smooth(1.15, 1.5, st.t) + smooth(1.8, 2.15, st.t)); inHouse(P, lock.x, lock.y, lock.z + 0.034 - 0.012 * smooth(0.85, 1, st.put), Q, Math.PI / 2); Q.premultiply(qb.identity()); B.set(0, 0, 1); KP.lerp(P, go); KQ.slerp(Q, go); if (turn) { house.getWorldQuaternion(qa); B.applyQuaternion(qa); KQ.premultiply(qb.setFromAxisAngle(B, turn)); } }
      key.position.copy(KP); key.quaternion.copy(KQ); key.visible = step > 0 && !(step === 3 && rest >= 1); if (step > 3 && st.open > 0) key.visible = false;
      door.rotation.y = 1.15 * smooth(0, 1, st.open) ** 1.3;
    },
  };
}
