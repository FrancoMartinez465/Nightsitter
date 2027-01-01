// Las dos notas de los padres: la del árbol caído, con la linterna, y la de la puerta, con la llave atrás de la hoja.
// Pasos en la puerta: 0 pegada, 1 leyendo, 2 dada vuelta, 3 con la llave en la mano, 4 abriendo.
// Pasos en el árbol: 0 clavada, 1 leyendo, 2 guardada, 3 agarrando la linterna.
import * as THREE from 'three';
import { PINCH, KNOB } from './arms.js';
import { canvas, tex } from './textures.js';
import { drawing } from './drawing.js';

const W = 0.21, FULLH = 0.292, PX = 1024, FULL = Math.round((PX * FULLH) / W), HAND = 'Mansalva, "Segoe Print", cursive';
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const LETTER = (name) => [
  [`${name || 'Hola'}:`, 88, 46],
  ['Perdón, se nos hizo re tarde', 66, 8], ['y tuvimos que salir.', 66, 52],
  ['Atrás de esta hoja te dejamos', 66, 8], ['la llave.', 66, 52],
  ['En el comedor tenés una lista', 66, 8], ['de quehaceres para mientras', 66, 8], ['no estamos.', 66, 58],
  ['¡Gracias por tu ayuda!', 72],
];
const TREE = (name) => [[`${name || 'Hola'}:`, 104, 66], ['Acá te dejamos una linterna.', 82, 44], ['Con la F la prendés.', 82]];

function paper(back, PY = FULL) {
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

function front(lines, mark, PY = FULL) {
  const [c, g, r] = paper(false, PY); g.strokeStyle = 'rgba(70,104,140,.24)'; g.lineWidth = 2; for (let y = 200; y < PY - 40; y += 84) { g.beginPath(); g.moveTo(0, y + r(-1, 1)); g.lineTo(PX, y + r(-1, 1)); g.stroke(); }
  g.fillStyle = '#17213f'; g.textBaseline = 'alphabetic'; let y = 184;
  for (const [text, size, gap = 0] of lines) {
    g.font = `${size}px ${HAND}`; const fit = Math.min(1, 868 / g.measureText(text).width); g.save(); g.translate(82 + r(-5, 6), y); g.rotate(r(-0.008, 0.004)); g.scale(fit, 1);
    let x = 0; for (const ch of text) { g.globalAlpha = r(0.8, 1); g.fillText(ch, x, r(-2, 2)); x += g.measureText(ch).width; } g.restore();
    if (mark && text.includes(mark)) { const a = 82 + g.measureText(text.split(mark)[0]).width * fit, b = 82 + g.measureText(text).width * fit; g.strokeStyle = '#17213f'; g.lineCap = 'round'; for (const k of [14, 22, 19]) { g.lineWidth = r(4, 7); g.beginPath(); g.moveTo(a + r(-6, 6), y + k + r(-3, 3)); g.quadraticCurveTo((a + b) / 2, y + k + r(-8, 6), b + r(-6, 8), y + k + r(-4, 4)); g.stroke(); } }
    y += 84 + gap;
  }
  return tex(c);
}

// Atrás está el dibujo de una de los chicos
function back() { const [c, g, r] = paper(true); g.translate(PX, 0); g.scale(-1, 1); drawing(g, r, PX, FULL, canvas); return tex(c); } // la hoja se ve de atrás: va espejado para que se lea al derecho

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
  const tree = !door, H = tree ? 0.138 : FULLH, PY = Math.round((PX * H) / W), // la del árbol es media hoja
    WAIT = tree ? [0, 1.3, 0.7, 99] : [0, 1.3, 1.1, 0.9, 99], WHAT = tree ? ['', 'grab', 'keep', 'lamp'] : ['', 'grab', 'flip', 'key', 'open'];
  const root = new THREE.Group(), geo = new THREE.PlaneGeometry(W, H, 14, 18), n = geo.attributes.position.count, flat = geo.attributes.position.array.slice(), light = new Float32Array(n * 3).fill(1); geo.setAttribute('color', new THREE.BufferAttribute(light, 3));
  const mats = [null, null].map((_, i) => new THREE.MeshBasicMaterial({ vertexColors: true, side: i ? THREE.BackSide : THREE.FrontSide })), sides = mats.map((m) => new THREE.Mesh(geo, m)); root.add(...sides); scene.add(root); root.visible = false; sides.forEach((m) => { m.frustumCulled = false; });
  const strip = tapeMap(), tapeMat = new THREE.MeshBasicMaterial({ map: strip, transparent: true, depthWrite: false, side: THREE.DoubleSide }), tape = (w, h, x, y, z, a, to) => { const t = new THREE.Mesh(new THREE.PlaneGeometry(w, h), tapeMat); t.position.set(x, y, z); t.rotation.z = a; to.add(t); return t; };
  const held = tape(0.075, 0.022, 0, H / 2 - 0.004, 0.0016, 0.03, root), key = keyModel(); scene.add(key); key.visible = false; const metal = key.children[0].material;
  const over = new THREE.Group(); root.add(over); tape(0.062, 0.017, 0, -0.006, -0.0068, 0.07, over); tape(0.056, 0.017, 0, -0.045, -0.0068, -0.1, over);

  const A = new THREE.Vector3(), B = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), e = new THREE.Euler(), tint = new THREE.Color(), WARM = new THREE.Color(1, 0.74, 0.46), COLD = new THREE.Color(1, 0.97, 0.86);
  const st = { step: 0, t: 0, take: 0, flip: 0, grab: 0, away: 0, put: 0, open: 0, on: false }, ease = (k, to, dt, v) => k + Math.sign(to - k) * Math.min(Math.abs(to - k), dt * v);
  const inHouse = (p, x, y, z, q, rx = 0, ry = 0, rz = 0) => { p.set(x, y, z); house.localToWorld(p); house.getWorldQuaternion(q); q.multiply(qb.setFromEuler(e.set(rx, ry, rz))); };
  const eye = new THREE.Vector3(), eq = new THREE.Quaternion(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), KP = new THREE.Vector3(), KQ = new THREE.Quaternion();

  const grab = new THREE.Vector3(), gq = new THREE.Quaternion(), HOLD = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2); // de la llave a la mano que la pellizca
  // Un punto de la puerta, aunque esté abriéndose
  const inDoor = (p, x, y, z, q) => { p.set(x, y, z).sub(door.position); door.updateWorldMatrix(true, false); door.localToWorld(p); door.getWorldQuaternion(q); };
  const gp = new THREE.Vector3(), knobAt = new THREE.Vector3(), knobQ = new THREE.Quaternion();
  return {
    st, root, key, gq, gp,
    get pinching() { return st.t < 2.42; }, get elbow() { return 0.45 - 0.5 * smooth(2.2, 2.68, st.t); },
    get turning() { return !tree && st.on && st.step > 3; },
    // Se escribe de nuevo en cada partida, con el nombre que eligió el jugador
    start(name) { for (const [i, t] of [tree ? front(TREE(name), 'F la', PY) : front(LETTER(name), ''), mats[1].map || (tree ? tex(paper(true, PY)[0]) : back())].entries()) { if (mats[i].map !== t) mats[i].map?.dispose(); mats[i].map = t; mats[i].needsUpdate = true; t.anisotropy = 8; renderer.initTexture(t); } Object.assign(st, { step: 0, t: 0, take: 0, flip: 0, grab: 0, away: 0, put: 0, open: 0, on: true }); root.visible = held.visible = true; over.visible = key.visible = !tree; if (door) door.rotation.y = 0; if (lamp) lamp.visible = true; },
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
      if (!st.on || !st.step) return 0; if (tree && st.step > 1 && st.away >= 1) return 0; if (!tree && st.step > 3) { out.copy(grab); return smooth(0, 0.22, st.put) * (1 - smooth(0.085, 0.2, st.open)); } // la cabeza de la llave: la muñeca sale de ahí
      out.set(-W * 0.36, -H * 0.5 - 0.075, 0).applyQuaternion(eq).add(root.position).addScaledVector(A.set(0, 0, -1).applyQuaternion(eq), 0.012); return smooth(0.1, 0.55, st.take) * (1 - smooth(0.3, 0.9, st.away));
    },
    // cuánto hay que bajar la linterna para poder leer
    get close() { return st.on ? smooth(0, 1, st.take) * (1 - st.away) : 0; },
    update(dt, camera, torch, lamp) {
      if (!st.on) return; st.t += dt; const { step } = st;
      st.take = ease(st.take, step > 0 ? 1 : 0, dt, 1.15); st.flip = ease(st.flip, step > 1 && !tree ? 1 : 0, dt, 1.25); if (tree) { if (step > 1) st.away = ease(st.away, 1, dt, 1.5); } else if (step > 2) { st.grab = ease(st.grab, 1, dt, 1.3); if (st.t > 2.3 || step > 3) st.away = ease(st.away, 1, dt, 1.3); }
      if (step > 3 && !tree) { st.put = ease(st.put, 1, dt, 1); if (st.t > 3) st.open = ease(st.open, 1, dt, 0.3); }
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
      const g = smooth(0, 1, st.grab); over.visible = st.grab < 0.12;
      // La saca de la cinta y la junta con el pulgar, abajo a la izquierda de la hoja. Baja con ella
      if (g > 0) { B.set(-W * 0.33, -H * 0.4, 0.007).applyQuaternion(eq).add(root.position).addScaledVector(A.set(0, 0.03, 0.035).applyQuaternion(eq), Math.sin(Math.PI * g)); qa.copy(eq).multiply(qb.setFromEuler(e.set(0.1, 0.25, -0.5))); KP.lerp(B, g); KQ.slerp(qa, g); }
      const swing = (o) => 1.15 * (1 - (1 - o) ** 2) * smooth(-0.02, 0.16, o); if (step > 3) door.rotation.y = swing(st.open);
      // A la cerradura con el paletón para abajo y dos medias vueltas con la muñeca. La llave queda puesta; la mano pasa al picaporte, lo gira y empuja
      if (step > 3) { const go = smooth(0, 0.9, st.put), out = 0.05 * (1 - smooth(0.8, 1, st.put)), turn = 1.2 * smooth(1.15, 1.5, st.t) + 0.85 * smooth(1.75, 2.1, st.t);
        inDoor(P, lock.x, lock.y, lock.z + 0.022 + out, Q); Q.multiply(qb.setFromAxisAngle(B.set(0, 0, 1), turn - Math.PI / 2)).multiply(qb.setFromAxisAngle(B.set(1, 0, 0), Math.PI / 2)); KP.set(-0.2, -0.42, -0.26).applyQuaternion(eq).add(eye).lerp(P, go); KQ.copy(Q);
        grab.set(0, 0.026, 0).applyQuaternion(KQ).add(KP); gq.copy(KQ).multiply(HOLD); gp.copy(PINCH.at);
        const h = smooth(2.2, 2.68, st.t); if (h > 0) { door.rotation.y = swing(Math.min(st.open, 0.085)); /* la mano acompaña el empujón y suelta; la puerta sigue sola */ inDoor(knobAt, lock.x, lock.y + 0.135, 0.182 + 0.07 * Math.sin(Math.PI * h), knobQ); knobQ.multiply(qb.setFromAxisAngle(B.set(0, 0, 1), -0.3 - 0.6 * smooth(2.7, 2.98, st.t))).multiply(qb.setFromAxisAngle(B.set(1, 0, 0), Math.PI)); grab.lerp(knobAt, h); gq.slerp(knobQ, h); gp.lerp(KNOB.at, h); door.rotation.y = swing(st.open); door.updateWorldMatrix(false, true); } }
      key.position.copy(KP); key.quaternion.copy(KQ); key.visible = step > 0 && !(step === 3 && away >= 1);
      if (step < 4) door.rotation.y = 0;
    },
  };
}
