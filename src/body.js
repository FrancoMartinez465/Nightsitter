// Cuerpos en 3D hechos por código: un esqueleto, la ropa y la piel armadas en anillos alrededor
// de los huesos, y las poses (parado, caminando, corriendo, agachado, manejando).
// Miran hacia +z. Los usa la pantalla de personajes, la caminata y el auto.
import * as THREE from 'three';
import { canvas, tex } from './textures.js';
import { pbr, upright } from './pbr.js';
import { handGeometry } from './hand.js';
import { armGeometry, skinMaps, BONES, POSES, PINCH, onRod, turn as curl, jointAt } from './arms.js';
import { woman } from './woman.js';

const PI = Math.PI, TAU = PI * 2, { sin, cos, abs, min, max, exp, hypot, floor } = Math;
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const bump = (x, w) => exp(-((x / w) ** 2));
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) { // ruido suave, para arrugas y mechones
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z), h = (i, j, k) => hash(X + i, Y + j, Z + k);
  return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), a), mix(h(0, 1, 0), h(1, 1, 0), a), b), mix(mix(h(0, 0, 1), h(1, 0, 1), a), mix(h(0, 1, 1), h(1, 1, 1), a), b), c) * 2 - 1;
}

const around = (th, k, y, seed) => noise(sin(th) * k + seed, y, cos(th) * k + seed * 1.7); // ruido que cierra al dar la vuelta

const LOOK = {
  pibe: { tall: 1.8, skin: [0.6, 0.36, 0.245], shoulder: 0.169, girth: 1, waist: 1, hip: 1, arm: 1, head: 1.03 },
  otro: { tall: 1.8, skin: [0.31, 0.298, 0.275], shoulder: 0.15, girth: 0.74, waist: 0.7, hip: 0.84, arm: 0.7, head: 0.96 },
  // Los chicos. head es más grande en proporción: la cabeza de un chico crece antes que el resto
  nena: { tall: 1.24, kid: true, skin: [0.6, 0.43, 0.34], shoulder: 0.121, girth: 0.8, waist: 0.8, hip: 0.86, arm: 0.72, head: 1.52 },
  nene: { tall: 1.08, kid: true, skin: [0.62, 0.43, 0.335], shoulder: 0.121, girth: 0.82, waist: 0.88, hip: 0.86, arm: 0.74, head: 1.58 },
  mina: { tall: 1.68, skin: [0.64, 0.385, 0.265], shoulder: 0.147, girth: 0.88, waist: 0.86, hip: 1.03, arm: 0.84, head: 1.02 },
};
const nenaTop = { nena: 1.842, nene: 1.857 }; // altura del modelo con esa cabeza
const UP = 0.285, FORE = 0.255, THIGH = 0.43, SHIN = 0.41, TILT = 0.15; // largos de los huesos y apertura de los brazos

const wristy = (y) => smooth(0.042, -0.014, y); // cuánto manda la mano a esa altura de la muñeca; y crece hacia el codo

/* Mallas con peso por hueso */
function bag() { return { pos: [], nor: [], uv: [], col: [], si: [], sw: [], idx: [] }; }
const NAMES = ['hips', 'spine', 'chest', 'neck', 'head', 'upL', 'foL', 'haL', 'upR', 'foR', 'haR', 'lamp', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'tuL', 'twL', 'tuR', 'twR', ...['L', 'R'].flatMap((s) => BONES.map((n) => n + s))], ID = Object.fromEntries(NAMES.map((n, i) => [n, i]));
function weigh(b, w) { const e = Object.entries(w).filter((x) => x[1] > 0.001).sort((p, q) => q[1] - p[1]).slice(0, 4), s = e.reduce((a, x) => a + x[1], 0); for (let i = 0; i < 4; i++) { b.si.push(e[i] ? ID[e[i][0]] : 0); b.sw.push(e[i] ? e[i][1] / s : 0); } }
// Superficie de nu x nv puntos: f(u, v) devuelve { p, w, c, uv }. closed une el primer y el último borde.
function grid(b, nu, nv, f, closed) {
  const P = [], at = b.pos.length / 3, a = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(); let flip = 0; const mid = new THREE.Vector3(), all = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); P.push(q.p); all.push(q); mid.set(mid.x + q.p[0], mid.y + q.p[1], mid.z + q.p[2]); }
  mid.divideScalar(P.length); const W = nu + 1, g = (i, j) => P[j * W + i], N = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const l = closed ? g(i ? i - 1 : nu - 1, j) : g(max(0, i - 1), j), r = closed ? g(i < nu ? i + 1 : 1, j) : g(min(nu, i + 1), j), d = g(i, max(0, j - 1)), u = g(i, min(nv, j + 1));
    n.crossVectors(a.set(r[0] - l[0], r[1] - l[1], r[2] - l[2]), c.set(u[0] - d[0], u[1] - d[1], u[2] - d[2])).normalize(); N.push(n.clone()); const p = g(i, j), q = all[j * W + i]; flip += closed ? n.dot(a.set(p[0] - q.o[0], p[1] - q.o[1], p[2] - q.o[2])) : n.z;
  }
  const s = flip < 0 ? -1 : 1;
  // En la axila los anillos se pisan y la tela queda mirando para adentro: al levantar el brazo se veía como una mancha oscura. Ahí la luz se calcula como si fuera un caño derecho
  all.forEach((q, i) => { if (!q.puff) return; a.set(q.p[0] - q.o[0], q.p[1] - q.o[1], q.p[2] - q.o[2]).normalize(); const t = smooth(0.96, 0.7, N[i].dot(a) * s); if (t > 0) N[i].multiplyScalar(1 - t).addScaledVector(a.setY(0).normalize(), s * t).normalize(); });
  all.forEach((q, i) => { b.pos.push(...q.p); b.nor.push(N[i].x * s, N[i].y * s, N[i].z * s); b.uv.push(...q.uv); const k = q.c ?? 1; Array.isArray(k) ? b.col.push(...k) : b.col.push(k, k, k); weigh(b, q.w); });
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = at + j * W + i; s > 0 ? b.idx.push(o, o + 1, o + W, o + 1, o + W + 1, o + W) : b.idx.push(o, o + W, o + 1, o + 1, o + W, o + W + 1); }
}
const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// Tubo que pasa por anillos { p, r: [ancho, fondo], e: qué tan cuadrado, d: eje, w: pesos, s: sombra }
function loft(b, keys, { n = 24, seg = 30, a0 = 0, a1 = TAU, t0 = 0, t1 = 1, off = 0, warp, uv = [4, 4], uvf, tint, drop, puff = 0 } = {}) {
  const K = keys.length - 1, X = new THREE.Vector3(), Z = new THREE.Vector3(), D = new THREE.Vector3(), full = a1 - a0 > 6.2;
  const len = [0]; for (let i = 1; i <= K; i++) len.push(len[i - 1] + hypot(...keys[i].p.map((v, k) => v - keys[i - 1].p[k])) + 0.0001);
  grid(b, seg, n, (u, v) => {
    const T = min(0.99999, mix(t0, t1, v)) * K, i = Math.floor(T), t = T - i, A = keys[max(0, i - 1)], B = keys[i], C = keys[i + 1], E = keys[min(K, i + 2)], s = (get) => spline(get(A), get(B), get(C), get(E), t);
    const o = [0, 1, 2].map((k) => s((q) => q.p[k])), rx = max(0.0005, s((q) => q.r[0])), rz = max(0.0005, s((q) => q.r[1])), e = 2 / mix(B.e || 2, C.e || 2, t), d = B.d && C.d ? B.d.map((x, k) => mix(x, C.d[k], t)) : B.d || C.d || [0, 1, 0];
    D.set(...d).normalize(); X.set(1, 0, 0); if (abs(D.x) > 0.9) X.set(0, -Math.sign(D.x), 0); X.addScaledVector(D, -X.dot(D)).normalize(); Z.crossVectors(X, D); if (Z.z < 0) Z.negate(); if (B.out) { Z.set(...B.out.map((x, k) => mix(x, C.out[k], t))); Z.addScaledVector(D, -Z.dot(D)).normalize(); X.crossVectors(D, Z); }
    const th = mix(a0, a1, u), sx = sin(th), cz = cos(th), x = Math.sign(sx) * abs(sx) ** e, z = Math.sign(cz) * abs(cz) ** e, L = mix(len[i], len[i + 1], t);
    const m = off + (warp ? warp(th, L, o) : 0), px = x * rx + sx * m, pz = z * rz + cz * m;
    const p = [0, 1, 2].map((k) => o[k] + X.getComponent(k) * px + Z.getComponent(k) * pz), w = {}; for (const [q, f] of [[B.w, 1 - t], [C.w, t]]) for (const k in q) w[k] = (w[k] || 0) + q[k] * f;
    const c = mix(B.s ?? 1, C.s ?? 1, t); if (drop) p[1] -= drop(th) * v ** 3; return { p, o, w, puff: L < puff, uv: uvf ? uvf(u, v) : [(th / TAU) * uv[0], L * uv[1]], c: tint ? tint(th, L, p, c) : c };
  }, full);
}
// Suma una malla con pesos propios: weights(x, y, z) dice qué huesos la mueven
function append(b, g, weights) {
  const at = b.pos.length / 3; for (const [k, a] of [['pos', 'position'], ['nor', 'normal'], ['uv', 'uv'], ['col', 'color']]) for (const v of g.attributes[a].array) b[k].push(v);
  const P = g.attributes.position; for (let i = 0; i < P.count; i++) weigh(b, weights(P.getX(i), P.getY(i), P.getZ(i))); for (const i of g.index.array) b.idx.push(at + i);
}
// Suma una pieza rígida (cápsulas, cajas) a un hueso
function solid(b, geo, m, bone, c = 1) {
  const g = geo.index ? geo : geo, at = b.pos.length / 3, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); b.pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); b.nor.push(v.x, v.y, v.z); b.uv.push(U.getX(i) * 0.4, U.getY(i) * 0.4); const K = g.attributes.color; K ? b.col.push(K.getX(i) * c, K.getY(i) * c, K.getZ(i) * c) : Array.isArray(c) ? b.col.push(...c) : b.col.push(c, c, c); weigh(b, typeof bone === 'function' ? bone(P.getX(i), P.getY(i), P.getZ(i)) : { [bone]: 1 }); }
  const n = g.index ? g.index.count : P.count; for (let i = 0; i < n; i++) b.idx.push(at + (g.index ? g.index.getX(i) : i));
}
function build(b) { const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); f('position', b.pos, 3); f('normal', b.nor, 3); f('uv', b.uv, 2); f('color', b.col, 3); f('skinWeight', b.sw, 4); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(b.si, 4)); g.setIndex(b.idx); return g; }

// Malla hecha en Blender, guardada en enteros para que pese poco
function unpack({ n, i, lo, hi, ul, uh, d }) {
  const raw = Uint8Array.from(atob(d), (c) => c.charCodeAt(0)).buffer; let at = 0; const take = (T, k) => { const a = new T(raw.slice(at, at + k * T.BYTES_PER_ELEMENT)); at += k * T.BYTES_PER_ELEMENT; return a; }, g = new THREE.BufferGeometry(), f = (name, a, s) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, s));
  f('position', Array.from(take(Uint16Array, n * 3), (v, k) => mix(lo[k % 3], hi[k % 3], v / 65535)), 3); f('uv', Array.from(take(Uint16Array, n * 2), (v, k) => mix(ul[k % 2], uh[k % 2], v / 65535)), 2); g.setIndex(new THREE.BufferAttribute(take(Uint16Array, i), 1));
  f('normal', Array.from(take(Int8Array, n * 3), (v) => v / 127), 3); f('color', Array.from(take(Uint8Array, n)).flatMap((v) => Array(3).fill((v / 255) * 1.5)), 3); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(take(Uint8Array, n * 4), 4)); f('skinWeight', Array.from(take(Uint8Array, n * 4), (v) => v / 255), 4); return g;
}

/* La cabeza. Medidas en metros desde el centro: el mentón está en -0.112 */
const HEAD = { x: 0.0765, y: 0.118, z: 0.094 };
function skull(kind, th, ph) { if (kind === 'nena' || kind === 'nene') return childSkull(th, ph); // th alrededor (0 = frente), ph de abajo (-1) a arriba (1)
  const girl = kind !== 'pibe', a = (ph * PI) / 2, cy = sin(a), r = cos(a), sx = sin(th), cz = cos(th); let x = HEAD.x * sx * r, y = HEAD.y * cy, z = HEAD.z * cz * r;
  const low = max(0, -cy); x *= 1 - (girl ? 0.26 : 0.15) * smooth(0.25, 0.95, low); // mandíbula
  if (cz > 0) { z += 0.012 * smooth(0.35, 0.85, low) * bump(x, 0.05); z *= 1 - 0.07 * smooth(0.3, 0.9, cy); y -= 0.004 * low; } else { z *= 1 - 0.42 * smooth(0.1, 0.85, low); z -= 0.008 * bump(cy - 0.25, 0.5); }
  if (cz <= 0) return [x, y, z];
  const f = smooth(0, 0.35, cz), ax = abs(x);
  z += f * 0.0055 * bump(y - 0.033, 0.011) * bump(ax - 0.028, 0.026); // cejas
  z -= f * 0.0105 * bump(ax - 0.032, 0.0165) * bump(y - 0.011, 0.0135); // cuencas
  z += f * 0.0062 * bump(ax - 0.0325, 0.0125) * bump(y - 0.0105, 0.0082); // el globo del ojo
  const ny = smooth(0.03, -0.031, y) * smooth(-0.051, -0.036, y), nw = 0.009 + 0.005 * smooth(0, -0.03, y); // nariz
  z += f * ((girl ? 0.0165 : 0.02) * ny * bump(x, nw) + 0.0066 * bump(ax - 0.0115, 0.0068) * bump(y + 0.034, 0.0072));
  z += f * 0.0045 * bump(ax - 0.047, 0.02) * bump(y + 0.022, 0.022); // pómulos
  const lip = girl ? 1.25 : 1; z += f * (0.0042 * lip * bump(y + 0.0605, 0.0066) + 0.005 * lip * bump(y + 0.0735, 0.0072)) * bump(x, 0.0205) - f * 0.0022 * bump(y + 0.0665, 0.0024) * bump(x, 0.024); // labios
  z -= f * 0.0035 * bump(y + 0.086, 0.007) * bump(x, 0.022); z += f * 0.006 * bump(y + 0.103, 0.013) * bump(x, 0.02); // mentón
  return [x, y, z];
}
// Cabeza de chico: frente grande, cachetes, nariz corta y mentón chico
function childSkull(th, ph) {
  const a = (ph * PI) / 2, cy = sin(a), r = cos(a), sx = sin(th), cz = cos(th), low = max(0, -cy); let x = HEAD.x * sx * r, y = HEAD.y * cy * (cy < 0 ? 0.93 : 1), z = HEAD.z * cz * r;
  x *= 1 + 0.03 * smooth(0, 0.6, cy) - 0.2 * smooth(0.35, 0.98, low); if (cz > 0) { z += 0.008 * smooth(0.35, 0.85, low) * bump(x, 0.05); } else { z *= 1 - 0.42 * smooth(0.1, 0.85, low); z -= 0.01 * bump(cy - 0.25, 0.5); }
  if (cz <= 0) return [x, y, z]; const f = smooth(0, 0.35, cz), ax = abs(x);
  z += f * 0.0022 * bump(y - 0.032, 0.012) * bump(ax - 0.028, 0.026) - f * 0.0085 * bump(ax - 0.032, 0.018) * bump(y - 0.008, 0.0155) + f * 0.0066 * bump(ax - 0.0325, 0.0135) * bump(y - 0.008, 0.0098);
  z += f * (0.0058 * smooth(0.02, -0.02, y) * bump(x, 0.008) * smooth(-0.05, -0.034, y) + 0.0066 * bump(x, 0.0095) * bump(y + 0.027, 0.009) + 0.0036 * bump(ax - 0.0098, 0.0062) * bump(y + 0.032, 0.0065));
  z += f * 0.0082 * bump(ax - 0.043, 0.024) * bump(y + 0.04, 0.027); z += f * (0.0044 * bump(y + 0.0585, 0.0064) + 0.0046 * bump(y + 0.07, 0.0068)) * bump(x, 0.0165) - f * 0.0022 * bump(y + 0.064, 0.0024) * bump(x, 0.02); z -= f * 0.003 * bump(y + 0.081, 0.006) * bump(x, 0.02); z += f * 0.0055 * bump(y + 0.095, 0.011) * bump(x, 0.017); return [x, y, z];
}
// Medidas de los ojos y la boca de los chicos. Las cabezas esculpidas en Blender usan las mismas.
const EYE = { x: 0.0312, y: 0.0015, r: 0.0148, z: 0.0668, nena: [0.0134, 0.0077, 0.0052], nene: [0.013, 0.0066, 0.005] };
const lidUp = (kind, e) => EYE.y + 0.0011 * e + EYE[kind][1] * max(0, 1 - abs(e + 0.1 * (1 - e * e)) ** 2.3) ** 0.72;
// Piel de los chicos, pintada sobre un mapa cilíndrico: rubor, ojeras, pecas, cejas y labios. Los ojos son globos aparte.
function childFace(kind) {
  const girl = kind === 'nena', W = 2048, H = 1024, [c, g] = canvas(W, H), X = (x) => W * (0.5 + (1.6 * Math.atan2(x, 0.086)) / TAU), Y = (y) => H * (0.5 - y / 0.27), S = (1.6 * W) / TAU / 0.086, V = H / 0.27; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const soft = (x, y, rx, ry, color, a) => { g.save(); g.translate(X(x), Y(y)); g.scale(rx * S, ry * V); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (let i = 0; i <= 8; i++) q.addColorStop(i / 8, `rgba(${color},${a * (0.5 + 0.5 * cos((i / 8) * PI))})`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
  for (let i = 0; i < 260; i++) { const q = 14 + hash(i, 1, 2) * 50, x = hash(i, 3, 1) * W, y = hash(i, 5, 4) * H, k = g.createRadialGradient(x, y, 0, x, y, q), m = hash(i, 7, 2) < 0.5 ? '196,96,76' : '255,246,226'; k.addColorStop(0, `rgba(${m},.05)`); k.addColorStop(1, `rgba(${m},0)`); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); } // piel despareja
  for (let i = 0; i < 9000; i++) { g.fillStyle = hash(i, 1, 2) < 0.5 ? 'rgba(140,66,48,.05)' : 'rgba(255,240,225,.06)'; g.fillRect(hash(i, 3, 1) * W, hash(i, 5, 4) * H, 2, 2); }
  soft(0, 0.075, 0.09, 0.05, '255,244,222', 0.25); soft(0, -0.028, 0.017, 0.015, '214,96,78', 0.2); soft(0, -0.092, 0.024, 0.016, '214,110,90', 0.16);
  for (const k of [-1, 1]) {
    soft(k * 0.043, -0.032, 0.032, 0.027, '214,100,82', girl ? 0.19 : 0.13); soft(k * 0.034, -0.026, 0.05, 0.02, '216,104,84', 0.07); g.fillStyle = 'rgba(214,96,80,.11)'; g.fillRect(0, 0, W, H * 0.05); // orejas
   
    soft(k * EYE.x, 0.0105, 0.021, 0.0095, '150,82,78', 0.17); soft(k * (EYE.x - 0.002), -0.0098, 0.0195, 0.0072, '112,66,88', 0.27); soft(k * 0.0165, -0.001, 0.008, 0.011, '150,74,70', 0.16); soft(k * 0.0052, -0.0368, 0.0036, 0.0024, '74,30,22', 0.8);
  }
  if (girl) for (let i = 0; i < 95; i++) { const x = (hash(i, 7, 7) + hash(i, 9, 1) - 1) * 0.062, y = -0.017 - hash(i, 8, 3) * 0.024 + abs(x) * 0.12; g.fillStyle = `rgba(138,74,40,${0.16 + 0.3 * hash(i, 4, 4)})`; g.beginPath(); g.ellipse(X(x), Y(y), 1.6 + hash(i, 2, 9) * 2.2, 1.3 + hash(i, 2, 9) * 1.4, 0, 0, 7); g.fill(); } // pecas
  for (const k of [-1, 1]) for (let i = 0; i < 9; i++) { const t = i / 8; soft(k * mix(0.017, 0.047, t), 0.0225 + 0.0058 * sin(t * PI * 0.72) - 0.0022 * t - (girl ? 0 : 0.0012), 0.0065, (girl ? 0.0032 : 0.0046) * (1 - 0.45 * t), '64,38,24', girl ? 0.17 : 0.24); }
  // Cejas: pelo por pelo, primero parado y después acostado hacia afuera
  g.lineCap = 'round'; for (const k of [-1, 1]) for (let i = 0; i < (girl ? 210 : 330); i++) {
    const t = hash(i, k, 9), body = sin(PI * min(1, t * 0.8 + 0.2)) ** 0.7, x = mix(0.0135, 0.0505, t), y = 0.0222 + 0.0058 * sin(t * PI * 0.72) - 0.0022 * t + (hash(i, k, 3) - 0.5) * (girl ? 0.0038 : 0.006) * body + (girl ? 0 : -0.0012), a = mix(0.62, -0.3, smooth(0, 0.45, t)) + (hash(i, k, 6) - 0.5) * 0.35, l = 0.0038 + 0.0022 * hash(i, k, 2);
    g.strokeStyle = girl ? `rgba(70,38,22,${0.13 + 0.2 * hash(i, k, 5)})` : `rgba(48,30,20,${0.13 + 0.22 * hash(i, k, 5)})`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(k * x), Y(y)); g.lineTo(X(k * (x + cos(a) * l)), Y(y + sin(a) * l)); g.stroke(); }
  // Labios: siguen la misma línea que la escultura
  const M = -0.06, w = girl ? 0.018 : 0.0184, line = (x) => { const s = min(1, abs(x) / w); return M - 0.0008 * s * s + 0.0007 * bump(abs(x) - 0.0045, 0.004) - (girl ? 0.0003 : 0.0006) * s ** 4; }, hu = (x) => (girl ? 0.0056 : 0.0045) * max(0, 1 - min(1, abs(x) / w) ** 1.9) ** 0.75 * (1 - 0.22 * bump(x, 0.0021)), hl = (x) => (girl ? 0.0066 : 0.0056) * max(0, 1 - min(1, abs(x) / w) ** 2.4) ** 0.8;
  const lip = (edge) => { g.beginPath(); for (let i = 0; i <= 60; i++) { const x = mix(-w, w, i / 60); g.lineTo(X(x), Y(line(x))); } for (let i = 60; i >= 0; i--) { const x = mix(-w, w, i / 60); g.lineTo(X(x), Y(line(x) + edge(x))); } g.closePath(); g.fill(); };
  g.filter = 'blur(2.5px)'; g.fillStyle = girl ? 'rgba(188,74,74,.5)' : 'rgba(176,82,72,.34)'; lip(hu); g.fillStyle = girl ? 'rgba(204,86,84,.46)' : 'rgba(190,92,80,.3)'; lip((x) => -hl(x)); g.filter = 'blur(1.2px)'; g.strokeStyle = 'rgba(84,26,26,.8)'; g.lineWidth = 2.6; g.beginPath(); for (let i = 0; i <= 60; i++) { const x = mix(-w, w, i / 60); g.lineTo(X(x), Y(line(x))); } g.stroke(); g.filter = 'none';
  for (let i = 0; i < 40; i++) { const x = (hash(i, 6, 6) - 0.5) * w * 1.6; g.strokeStyle = 'rgba(120,40,40,.13)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X(x), Y(line(x) - 0.0008)); g.lineTo(X(x * 1.05), Y(line(x) - hl(x) * 0.8)); g.stroke(); }
  const t = tex(c); t.anisotropy = 8; return t;
}
// El globo del ojo: blanco apenas rosado en los bordes, iris con fibras y aro oscuro. El centro del mapa mira al frente.
function eyeball(kind) {
  const N = 512, [c, g] = canvas(N, N), R = N * 0.2, m = N / 2, girl = kind === 'nena'; let q = g.createRadialGradient(m, m, R, m, m, m); q.addColorStop(0, '#e9e4dc'); q.addColorStop(0.55, '#dccfc4'); q.addColorStop(1, '#b98a7c'); g.fillStyle = q; g.fillRect(0, 0, N, N);
  g.save(); g.beginPath(); g.arc(m, m, R, 0, 7); g.clip(); q = g.createRadialGradient(m, m, R * 0.3, m, m, R); const I = girl ? ['#8a6a34', '#6d6a3e', '#3f4a34'] : ['#7a5228', '#54361c', '#2c1b10']; q.addColorStop(0, I[0]); q.addColorStop(0.55, I[1]); q.addColorStop(1, I[2]); g.fillStyle = q; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 260; i++) { const a = hash(i, 1, 1) * TAU, r0 = R * (0.42 + 0.1 * hash(i, 2, 1)), r1 = R * (0.62 + 0.36 * hash(i, 3, 1)); g.strokeStyle = hash(i, 4, 1) < 0.5 ? 'rgba(225,196,130,.22)' : 'rgba(20,12,6,.28)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(m + cos(a) * r0, m + sin(a) * r0); g.lineTo(m + cos(a + 0.05) * r1, m + sin(a + 0.05) * r1); g.stroke(); }
  g.filter = 'blur(3px)'; g.strokeStyle = 'rgba(14,9,6,.85)'; g.lineWidth = R * 0.13; g.beginPath(); g.arc(m, m, R * 0.98, 0, 7); g.stroke(); g.fillStyle = '#050403'; g.beginPath(); g.arc(m, m, R * 0.47, 0, 7); g.fill(); q = g.createLinearGradient(0, m - R, 0, m + R * 0.2); q.addColorStop(0, 'rgba(8,5,4,.72)'); q.addColorStop(1, 'rgba(8,5,4,0)'); g.fillStyle = q; g.fillRect(0, 0, N, N); g.restore();
  g.filter = 'blur(1.5px)'; g.fillStyle = 'rgba(255,252,244,.95)'; g.beginPath(); g.arc(m - R * 0.36, m - R * 0.4, R * 0.15, 0, 7); g.fill(); g.fillStyle = 'rgba(255,240,214,.3)'; g.beginPath(); g.arc(m + R * 0.34, m + R * 0.42, R * 0.2, 0, 7); g.fill(); g.filter = 'none'; return tex(c);
}
// Mechón: cuatro variantes de pelo fino, tupido en la raíz y deshilachado en la punta. Color y recorte van en mapas separados.
let locksMade = null; function locks() {
  if (locksMade) return locksMade; const W = 1024, H = 512, [c, g] = canvas(W, H), [m, k] = canvas(W, H); g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, W, H); k.fillStyle = '#000'; k.fillRect(0, 0, W, H);
  for (let v = 0; v < 4; v++) for (let i = 0; i < 150; i++) { const x0 = v * 256 + 128 + (hash(i, v, 1) - 0.5) * 226, edge = abs(x0 - v * 256 - 128) / 113, l = H * (1 - 0.62 * hash(i, v, 2) * (0.55 + 0.45 * edge) - 0.14 * edge), dx = (hash(i, v, 3) - 0.5) * 22, x1 = mix(x0, v * 256 + 128, 0.3) + dx, w = 2.2 + 3.2 * hash(i, v, 4), t = 92 + 150 * hash(i, v, 5); for (const [q, st, lw] of [[g, `rgb(${t},${t},${t})`, w], [k, '#fff', w * 1.15]]) { q.strokeStyle = st; for (let n = 0; n < 8; n++) { const a = n / 8, b = (n + 1.1) / 8, X = (u) => mix(x0, x1, u * u) + 4 * sin(u * 5 + i), Y = (u) => u * l; q.lineWidth = lw * (1 - 0.75 * a * a); q.beginPath(); q.moveTo(X(a), Y(a)); q.lineTo(X(b), Y(b)); q.stroke(); } } }
  const map = tex(c), cut = new THREE.CanvasTexture(m); map.anisotropy = cut.anisotropy = 8; return (locksMade = { map, alphaMap: cut });
}
// Tela del enterito
function printed() { const [c, g] = canvas(256, 256); g.fillStyle = '#33466b'; g.fillRect(0, 0, 256, 256); // lunas y puntitos
  for (let i = 0; i < 16; i++) { const x = (i % 4) * 64 + ((i >> 2) % 2) * 32 + 16, y = (i >> 2) * 64 + 26; g.save(); g.translate(x, y); g.rotate(hash(i, 2, 3) * 1.6 - 0.8); g.fillStyle = '#cfc6a4'; g.beginPath(); if (i % 2) { g.arc(0, 0, 11, 0.5, 5.6); g.arc(5, 0, 8.4, 5.2, 0.9, true); } else g.arc(0, 0, 3.4, 0, 7); g.fill(); g.restore(); }
  for (let i = 0; i < 5000; i++) { g.fillStyle = hash(i, 4, 1) < 0.5 ? 'rgba(40,28,16,.09)' : 'rgba(255,248,230,.09)'; g.fillRect(hash(i, 1, 1) * 256, hash(i, 2, 1) * 256, 2, 2); } const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
function faceMap(kind) { if (kind === 'nena' || kind === 'nene') return childFace(kind); // la cara pintada sobre un mapa cilíndrico
  const girl = kind !== 'pibe', W = 2048, H = 1024, [c, g] = canvas(W, H), X = (x) => W * (0.5 + Math.atan2(x, 0.086) / TAU), Y = (y) => H * (0.5 - y / 0.27), S = W / TAU / 0.086;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const soft = (x, y, rx, ry, color, a) => { g.save(); g.translate(X(x), Y(y)); g.scale(rx * S, (ry * H) / 0.27); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${color},${a})`); q.addColorStop(0.5, `rgba(${color},${a * 0.55})`); q.addColorStop(1, `rgba(${color},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
  for (let i = 0; i < 5200; i++) { const v = hash(i, 1, 2); g.fillStyle = v < 0.5 ? 'rgba(150,70,50,.05)' : 'rgba(255,240,220,.07)'; g.beginPath(); g.arc(hash(i, 3, 1) * W, hash(i, 5, 4) * H, 1 + v * 3, 0, 7); g.fill(); }
  for (const k of [-1, 1]) { soft(k * 0.043, -0.025, 0.03, 0.024, '214,92,72', girl ? 0.32 : 0.22); soft(k * 0.0325, 0.012, 0.027, 0.02, '120,62,52', 0.5); soft(k * 0.03, -0.004, 0.022, 0.008, '110,60,66', 0.28); soft(k * 0.0105, -0.039, 0.0042, 0.003, '60,20,14', 0.85); }
  soft(0, -0.03, 0.015, 0.014, '205,86,66', 0.26); soft(0, -0.086, 0.024, 0.006, '110,55,45', 0.34);
  if (!girl) { soft(0, -0.092, 0.075, 0.04, '92,84,86', 0.34); soft(0, -0.052, 0.03, 0.009, '92,84,86', 0.26); }
  for (const k of [-1, 1]) {
    g.save(); g.translate(X(k * 0.0325), Y(0.0105)); g.scale(k, 1); const e = 0.0138 * S, h = (0.0058 * H) / 0.27;
    const eye = () => { g.beginPath(); g.moveTo(-e, h * 0.3); g.bezierCurveTo(-e * 0.55, -h * 1.35, e * 0.35, -h * 1.5, e, -h * (girl ? 0.35 : 0.1)); g.bezierCurveTo(e * 0.5, h * 0.95, -e * 0.45, h * 1.1, -e, h * 0.3); g.closePath(); };
    g.save(); eye(); g.clip(); g.fillStyle = '#ddd5cc'; g.fillRect(-e, -h * 2, e * 2, h * 4); const r = 0.0058 * S; const q = g.createRadialGradient(0, -h * 0.15, r * 0.2, 0, -h * 0.15, r); q.addColorStop(0, '#120a07'); q.addColorStop(0.42, '#1a0f0a'); q.addColorStop(0.5, girl ? '#5a3719' : '#46291a'); q.addColorStop(0.86, girl ? '#6e4621' : '#4c2d1b'); q.addColorStop(1, '#190f0a'); g.fillStyle = q; g.beginPath(); g.arc(0, -h * 0.15, r, 0, 7); g.fill();
    g.fillStyle = 'rgba(30,14,10,.42)'; g.fillRect(-e, -h * 2, e * 2, h * 1.35); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(-r * 0.3 * k, -h * 0.5, r * 0.19, 0, 7); g.fill(); g.restore();
    g.strokeStyle = girl ? '#150c09' : '#2a1913'; g.lineCap = 'round'; g.lineWidth = girl ? 6 : 4.4; g.beginPath(); g.moveTo(-e, h * 0.3); g.bezierCurveTo(-e * 0.55, -h * 1.35, e * 0.35, -h * 1.5, e * (girl ? 1.12 : 1.02), -h * (girl ? 0.62 : 0.1)); g.stroke();
    g.strokeStyle = 'rgba(96,48,38,.55)'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-e, h * 0.3); g.bezierCurveTo(-e * 0.45, h * 1.1, e * 0.5, h * 0.95, e, -h * 0.1); g.stroke(); g.beginPath(); g.moveTo(-e * 0.8, -h * 1.15); g.bezierCurveTo(-e * 0.3, -h * 2.15, e * 0.5, -h * 2.05, e * 1.05, -h * 1.0); g.stroke();
    if (girl) for (let i = 0; i < 9; i++) { const t = i / 8, x = mix(-e * 0.4, e * 1.05, t), y = mix(-h * 1.05, -h * 0.6, t * t); g.strokeStyle = '#150c09'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2 + t * 6, y - 6 - t * 2); g.stroke(); }
    g.restore();
    for (let i = 0; i < 150; i++) { const t = hash(i, k, 9), w = (hash(i, k, 3) - 0.5) * (girl ? 0.0042 : 0.0074) * (1 - t * t * 0.6), x = k * mix(0.0125, 0.0515, t), y = (girl ? 0.0285 : 0.0275) + 0.0072 * sin(t * PI * 0.72) + w - 0.002 * t; g.strokeStyle = girl ? 'rgba(44,26,17,.62)' : 'rgba(18,14,13,.68)'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x + k * 0.0052), Y(y + mix(0.0036, -0.001, t))); g.stroke(); }
  }
  const lips = (up) => { g.beginPath(); g.moveTo(X(-0.0235), Y(-0.0665)); if (up) { g.bezierCurveTo(X(-0.013), Y(-0.0575), X(-0.006), Y(-0.0545), X(0), Y(-0.0572)); g.bezierCurveTo(X(0.006), Y(-0.0545), X(0.013), Y(-0.0575), X(0.0235), Y(-0.0665)); } else g.bezierCurveTo(X(-0.013), Y(-0.082), X(0.013), Y(-0.082), X(0.0235), Y(-0.0665)); g.quadraticCurveTo(X(0), Y(-0.0685), X(-0.0235), Y(-0.0665)); g.fill(); };
  g.filter = 'blur(2px)'; g.fillStyle = girl ? 'rgba(176,70,64,.55)' : 'rgba(170,92,82,.36)'; lips(true); g.fillStyle = girl ? 'rgba(196,92,84,.5)' : 'rgba(186,108,96,.32)'; lips(false); g.strokeStyle = 'rgba(66,18,16,.85)'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(-0.0245), Y(-0.066)); g.quadraticCurveTo(X(0), Y(-0.0692), X(0.0245), Y(-0.066)); g.stroke(); g.filter = 'none';
  const t = tex(c); t.anisotropy = 8; return t;
}

const PALM = new THREE.Vector3(0, -0.088, 0.021);
export function createBody(kind, { hands = true } = {}) {
  const held = { size: 1, turn: new THREE.Quaternion() }, gap = new THREE.Vector3(), shoulder = new THREE.Vector3(), shoulderR = new THREE.Vector3();
  const L = LOOK[kind], other = kind === 'otro', girl = kind !== 'pibe', k0 = L.tall / 1.8, G = L.girth, S = L.shoulder;
  const group = new THREE.Group(), inner = new THREE.Group(); group.add(inner);
  const dir = (k) => [k * sin(TILT), -cos(TILT), 0], arm = (k, s, z = 0) => { const d = dir(k); return [k * S + d[0] * s, 1.435 + d[1] * s, z]; };
  // Huesos
  const at = { hips: [0, 0.93, 0], spine: [0, 1.06, 0], chest: [0, 1.24, 0], neck: [0, 1.49, -0.01], head: [0, 1.575, 0], thL: [0.09, 0.93, 0], thR: [-0.09, 0.93, 0] }, parent = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck' };
  // Del dibujo de la mano (arms.js) al cuerpo: el pulgar queda adelante y la palma mira al muslo. La derecha es la izquierda en espejo
  const size = girl ? 0.9 : 1.02, flip = new THREE.Vector3(), inHand = (k) => { const d = dir(k), m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-d[0], -d[1], -d[2]), new THREE.Vector3(-k, 0, 0).addScaledVector(new THREE.Vector3(...d), d[0] * k).normalize()); return m.scale(flip.setScalar(size)).setPosition(...arm(k, UP + FORE)); }, toArm = { L: inHand(1), R: inHand(-1) }, GRIP = onRod(0.0155).at;
  // De los ejes de la mano a los del hueso. El brazo en reposo cuelga un poco abierto: si se lo toma como vertical, la mano queda torcida respecto de lo que agarra
  const handTurn = (k) => { const d = new THREE.Vector3(...dir(k)), z = new THREE.Vector3(-k, 0, 0).addScaledVector(d, d.x * k).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, k), d.negate(), z)).invert(); };
  at.lamp = GRIP.clone().applyMatrix4(toArm.R).toArray(); parent.lamp = 'haR';
  for (const [s, k] of [['L', 1], ['R', -1]]) { at['up' + s] = arm(k, 0); at['fo' + s] = arm(k, UP); at['ha' + s] = arm(k, UP + FORE); at['sh' + s] = [k * 0.09, 0.93 - THIGH, 0]; at['ft' + s] = [k * 0.09, 0.93 - THIGH - SHIN, 0]; Object.assign(parent, { ['up' + s]: 'chest', ['fo' + s]: 'up' + s, ['ha' + s]: 'fo' + s, ['th' + s]: 'hips', ['sh' + s]: 'th' + s, ['ft' + s]: 'sh' + s }); }
  // tu y tw: el antebrazo gira con la mano, la mitad al medio y todo en la muñeca.
  for (const s of ['L', 'R']) for (const n of ['tu', 'tw']) { at[n + s] = at['ha' + s]; parent[n + s] = 'fo' + s; }
  for (const s of ['L', 'R']) BONES.forEach((n, i) => { at[n + s] = jointAt((i / 3) | 0, i % 3).clone().applyMatrix4(toArm[s]).toArray(); parent[n + s] = i % 3 ? BONES[i - 1] + s : 'ha' + s; });
  const J = {}; for (const n of NAMES) { const b = (J[n] = new THREE.Bone()); b.name = n; const p = parent[n]; b.position.set(...at[n].map((v, i) => v - (p ? at[p][i] : 0))); (p ? J[p] : inner).add(b); }
  const eyes = [];
  inner.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(NAMES.map((n) => J[n]));

  // Ropa y piel
  const mouth = new THREE.Vector3(), top = bag(), jean = bag(), skin = bag(), face = bag(), hair = bag(), shoe = bag(), rubber = bag(), trim = bag(), print = bag(), frame = bag(), metal = bag(), mane = bag(), flesh = bag();
if (other) woman({ top, skin, face, hair, frame }, { append, arm, UP, FORE, THIGH, SHIN });
  else {
  const kid = L.kid, nena = kind === 'nena';
  if (kid) dressKid(); else {
  const body = (y) => { const a = smooth(1.0, 1.12, y), b = smooth(1.16, 1.32, y); return { hips: 1 - a, spine: a * (1 - b), chest: b }; }, ring = (y, rx, rz, z = 0, e = 2.4, s = 1) => ({ p: [0, y, z], r: [rx, rz], e, w: body(y), s });
  const folds = (th, y) => 0.0046 * around(th, 1.3, y * 7 + sin(th) * 1.5, 3) + 0.0034 * around(th, 2.6, y * 13 + cos(th) * 2, 8);
  const W = L.waist, HP = L.hip, bust = girl ? 0.024 : 0.004, chestW = (th, l, o) => bust * bump(abs(sin(th)) - 0.5, 0.36) * max(0, cos(th)) * bump(o[1] - 1.3, 0.062) + (girl ? 0 : 0.006 * bump(abs(sin(th)) - 0.4, 0.35) * max(0, cos(th)) * bump(o[1] - 1.34, 0.05));
  const hem = girl ? 0.905 : 0.872, torso = [ring(hem + 0.03, 0.14 * HP, 0.098, 0, 2.3, 0.25), ring(hem + 0.002, 0.163 * HP, 0.117, 0, 2.4, 0.45), ring(hem - 0.004, 0.17 * HP, 0.123, 0, 2.4), ring(0.965, 0.169 * HP, 0.122, 0), ring(1.06, 0.158 * W, 0.112, 0.002), ring(1.16, 0.163 * (W + 0.03), 0.113, 0.004), ring(1.27, 0.18 * G, 0.12, 0.002), ring(1.36, 0.183 * G, 0.115, -0.004), ring(1.415, 0.176 * G, 0.098, -0.01, 2.25), ring(1.459, 0.138 * G, 0.081, -0.014, 2.1), ring(1.5, 0.083 * G, 0.066, -0.012, 2), ring(1.51, 0.07 * (girl ? 0.92 : 1), 0.064, -0.008, 2, 0.8), ring(1.503, 0.064 * (girl ? 0.9 : 1), 0.058, -0.008, 2, 0.4)];
  const seat = (th, y) => (cos(th) < 0 ? (girl ? 0.02 : 0.012) * bump(y - 0.885, 0.06) * bump(abs(sin(th)) - 0.5, 0.35) : 0);
  const tWarp = (th, l, o) => seat(th, o[1]) + folds(th, o[1]) * smooth(1.46, 1.36, o[1]) * (girl ? 0.8 : 1) + chestW(th, l, o) + 0.004 * bump(o[1] - 1.05, 0.05) * sin(o[1] * 130 + th * 2) * smooth(0.2, 0.9, abs(sin(th)));
  const shade = (th, l, p, c) => c * (1 - 0.45 * smooth(0.12, 0.17, abs(p[0])) * bump(p[1] - 1.27, 0.11));
  loft(top, torso, { n: 62, seg: 64, warp: tWarp, uv: [6, 6], tint: shade });
  if (!girl) loft(print, torso, { n: 10, seg: 26, a0: -0.92, a1: 0.92, t0: 6.3 / 12, t1: 6.98 / 12, off: 0.0016, warp: tWarp, uvf: (u, v) => [u, v] });
  else for (const [y, r, s] of [[1.505, 0.069, 1], [1.525, 0.0655, 0.9]]) loft(top, [0, 1, 2, 3].map((i) => ({ p: [0, y + [-0.014, 0, 0.012, 0.008][i], -0.008], r: [r + [0, 0.004, 0, -0.006][i], r - 0.004 + [0, 0.004, 0, -0.006][i]], w: { chest: 0.7, neck: 0.3 }, s: s * [0.7, 1, 1, 0.5][i] })), { n: 8, seg: 40, warp: (th) => 0.0009 * sin(th * 46), uv: [6, 6] });
  loft(skin, [{ y: 1.45, r: 0.06 }, { y: 1.5, r: 0.0555 }, { y: 1.545, r: 0.052 }, { y: 1.59, r: 0.054 }, { y: 1.64, r: 0.05 }].map(({ y, r }, i) => ({ p: [0, y, -0.012 + i * 0.0015], r: [r * (girl ? 0.84 : 0.98), r * (girl ? 0.88 : 1.02)], w: { chest: i < 1 ? 1 : 0, neck: i && i < 3 ? 1 : 0, head: i > 2 ? 1 : 0 }, s: [0.8, 0.85, 0.62, 0.45, 0.4][i] })), { n: 14, seg: 32, warp: (th, l) => 0.0022 * bump(abs(sin(th)) - 0.42, 0.16) * max(0, cos(th)) + (girl ? 0 : 0.0045 * bump(th > PI ? th - TAU : th, 0.2) * bump(l - 0.085, 0.014)) });
  for (const [s, k] of [['L', 1], ['R', -1]]) {
    const d = dir(k), limb = (q) => { const a = smooth(UP - 0.045, UP + 0.045, q), b = hands ? wristy(UP + FORE - q) : smooth(UP + FORE - 0.02, UP + FORE + 0.02, q), c = smooth(-0.05, 0.055, q), f = a * (1 - b), t = min(1, max(0, (q - UP - 0.02) / (FORE - 0.06))); return { chest: 1 - c, ['up' + s]: c * (1 - a), ['fo' + s]: f * max(0, 1 - 2 * t), ['tu' + s]: f * (1 - abs(1 - 2 * t)), ['tw' + s]: f * max(0, 2 * t - 1), ['ha' + s]: b }; };
    const A = (q, rx, rz, z = 0, sh = 1, e = 2) => ({ p: arm(k, q, z), r: [rx, rz], d, w: limb(q), s: sh, e }), g = L.arm, start = [{ p: [k * (S - 0.1), 1.398, -0.008], r: [0.048 * G, 0.07 * G], d: [k, -0.25, 0], w: { chest: 1 } }, { p: [k * (S - 0.036), 1.393, -0.007], r: [0.0515 * G, 0.07 * G], d: [k * 0.9, -0.62, 0], w: { chest: 0.85, ['up' + s]: 0.15 } }];
    // Arrugas de la manga: pliegues que cruzan en diagonal, apretados en el codo y juntos contra el puño
    const ridge = (x) => 1 - 2 * Math.sqrt(x * x + 0.012), wr = (th, l) => 0.003 * around(th, 1.3, l * 15, 5 + k) + 0.0034 * ridge(around(th, 0.9, l * 30 + 1.5 * sin(th + k), 9 + k)) * (0.35 + bump(l - 0.41, 0.07) + 0.9 * bump(l - 0.585, 0.05)) + 0.0022 * ridge(around(th, 1.6, l * 52 + 2.4 * cos(th), 21 + k)) * (bump(l - 0.41, 0.05) + bump(l - 0.6, 0.035));
    if (girl) { // manga larga de lana, con puño
      loft(top, [...start, A(0.05, 0.047, 0.06), A(0.12, 0.048, 0.057), A(0.22, 0.0475, 0.053), A(UP, 0.0455, 0.049, -0.002), A(0.36, 0.0425, 0.0455), A(0.43, 0.0375, 0.041), A(0.48, 0.034, 0.039), A(0.5, 0.0345, 0.0395), A(0.508, 0.0305, 0.0362), A(0.548, 0.0298, 0.0362), A(0.5515, 0.0268, 0.0332, 0, 0.6), A(0.53, 0.02, 0.0265, 0, 0.2)], { n: 110, seg: 44, puff: 0.2, warp: (th, l) => wr(th, l) * (1 - 0.8 * smooth(0.585, 0.63, l)) * smooth(0.66, 0.625, l) + (l > 0.605 ? 0.0009 * sin(th * 30) : 0), uv: [2, 6], tint: (th, l, p, c) => c * (1 - 0.12 * bump(l - 0.14, 0.09) * max(0, -sin(th) * k)) });
      if (!hands) loft(skin, [A(0.5, 0.024, 0.021), A(0.56, 0.0225, 0.0175)], { n: 4, seg: 18 });
    } else {
      loft(top, [...start, A(0.05, 0.0525, 0.065), A(0.1, 0.0545, 0.064), A(0.18, 0.057, 0.0635), A(0.198, 0.0575, 0.0638), A(0.2, 0.0565, 0.0628), A(0.217, 0.057, 0.0635), A(0.221, 0.0545, 0.061, 0, 0.5), A(0.19, 0.049, 0.053, 0, 0.2)], { n: 90, seg: 56, puff: 0.2, warp: (th, l) => 0.0042 * around(th, 1.3, l * 12, 5 + k) + (0.0042 * ridge(around(th, 0.8, l * 22 + 1.7 * sin(th + k), 9 + k)) + 0.0026 * ridge(around(th, 1.5, l * 38 + 2 * cos(th), 21 + k))) * smooth(0.02, 0.1, l) * (1 - 0.55 * smooth(0.26, 0.31, l)), uv: [3, 6], tint: (th, l, p, c) => c * (1 - 0.12 * bump(l - 0.14, 0.09) * max(0, -sin(th) * k)) });
      if (!hands) loft(skin, [A(0.12, 0.048 * g, 0.052 * g, 0, 0.35), A(0.2, 0.0445 * g, 0.05 * g, 0, 0.6), A(0.25, 0.0405, 0.044, 0, 0.95), A(UP, 0.0395, 0.0405, -0.003), A(0.34, 0.0415, 0.0425, 0.001), A(0.42, 0.0345, 0.0365), ...([A(0.5, 0.0272, 0.0242), A(0.527, 0.0255, 0.0212), A(0.545, 0.022, 0.0165), A(0.56, 0.0165, 0.0115), A(0.572, 0.009, 0.006)])], { n: 34, seg: 26, warp: (th, l) => 0.0018 * around(th, 1, l * 12, 9) });
      // Muñequera en la izquierda, dos pulseras finas en la derecha
      const slim = (q, o) => [max(0.0244, 0.0265 - 0.143 * (q - 0.47) + 0.0016) + o, max(0.0322, 0.0325 - 0.077 * (q - 0.47) + 0.0016) + o];
      for (const [a, b, c] of k > 0 ? [[0.487, 0.517, 0.075]] : [[0.489, 0.499, 0.09], [0.505, 0.516, 0.2]]) loft(rubber, [A(a, ...slim(a, -0.004), 0, c * 0.4), A(a + 0.001, ...slim(a, 0), 0, c), A((a + b) / 2, ...slim((a + b) / 2, 0.0002), 0, c * 1.2), A(b - 0.001, ...slim(b, -0.0004), 0, c), A(b, ...slim(b, -0.005), 0, c * 0.4)], { n: 12, seg: 40, warp: (th) => 0.0004 * sin(th * 44) });
    }
    if (hands) { const g = armGeometry({ m: toArm[s], size, fore: FORE, top: girl ? 0.075 : 1, weigh: (y) => Object.fromEntries(Object.entries(limb(UP + FORE - y)).map(([n, w]) => [ID[n], w])), finger: (i) => ID[BONES[i] + s] }), o = flesh.pos.length / 3; flesh.pos.push(...g.pos); flesh.nor.push(...g.nor); flesh.uv.push(...g.uv); flesh.si.push(...g.si); flesh.sw.push(...g.sw); for (const i of g.idx) flesh.idx.push(i + o); }
    // Pierna del jean
    const leg = (y) => { const a = smooth(0.93 - THIGH + 0.06, 0.93 - THIGH - 0.06, y), b = smooth(0.15, 0.09, y), c = smooth(0.95, 0.84, y); return { hips: 1 - c, ['th' + s]: c * (1 - a), ['sh' + s]: a * (1 - b * 0.35), ['ft' + s]: a * b * 0.35 }; }, th0 = girl ? 0.92 : 1, sl = girl ? 0.86 : 1;
    const P = (x, y, z, rx, rz, sh = 1) => ({ p: [k * x, y, z], r: [rx, rz], w: leg(y), s: sh, e: 2.1 });
    loft(jean, [P(0.075, 0.95, -0.004, 0.07, 0.09), P(0.083, 0.885, -0.004, 0.083 * th0, 0.104 * th0), P(0.087, 0.8, 0, 0.0845 * th0, 0.0985 * th0, 0.85), P(0.089, 0.67, 0.004, 0.076 * th0, 0.086 * th0), P(0.09, 0.55, 0.006, 0.063 * sl, 0.0685 * sl), P(0.09, 0.49, 0.006, 0.0585 * sl, 0.0635 * sl), P(0.09, 0.39, -0.006, 0.0605 * sl, 0.0655 * sl), P(0.09, 0.27, -0.008, 0.0545 * sl, 0.059 * sl), P(0.09, 0.15, -0.004, 0.0515 * sl, 0.056 * sl), P(0.09, girl ? 0.128 : 0.062, 0, 0.0535 * sl, 0.06 * sl), P(0.09, girl ? 0.124 : 0.058, 0, 0.05 * sl, 0.056 * sl, 0.5), P(0.09, girl ? 0.15 : 0.085, 0, 0.042 * sl, 0.046 * sl, 0.2)],
      { n: 74, seg: 38, uv: [3, 6], warp: (t, l) => 0.0046 * around(t, 1.5, l * 9, 1 + k * 3) + 0.0042 * sin(l * 85 + 2.6 * sin(t * 1.0 + k)) * bump(l - 0.45, 0.075) + (girl ? 0.0028 : 0.0055) * sin(l * 118 + 2.4 * sin(t + k * 2)) * smooth(0.68, 0.84, l) + 0.0035 * sin(l * 60 + 3 * cos(t)) * bump(l - 0.12, 0.08), tint: (t, l, p, c) => { const inn = max(0, -sin(t) * k); return c * (1 - 0.55 * inn * bump(l - 0.12, 0.16)) * (1 + 0.22 * max(0, cos(t)) * bump(l - 0.25, 0.14) + 0.18 * max(0, cos(t)) * bump(l - 0.46, 0.06)); } });
    // Zapatilla: suela, capellada, puntera, lengüeta y cordones
    const F = (z, y, rx, ry, e = 2.4) => ({ p: [k * (0.09 + max(0, z) * 0.1), y, z], r: [rx, ry], d: [0, 0, 1], e, w: { ['ft' + s]: 1 } }), q = girl ? 0.93 : 1.04, xz = (keys) => keys.map((o) => ({ ...o, p: [o.p[0], o.p[1], o.p[2] * q] }));
    loft(shoe, xz([F(-0.079, 0.045, 0.004, 0.004), F(-0.074, 0.05, 0.026, 0.03), F(-0.05, 0.056, 0.0365, 0.045), F(-0.01, 0.055, 0.039, 0.0465), F(0.04, 0.047, 0.0415, 0.0375), F(0.09, 0.039, 0.046, 0.0265), F(0.13, 0.034, 0.0455, 0.021), F(0.16, 0.031, 0.034, 0.015), F(0.173, 0.029, 0.005, 0.004)]), { n: 34, seg: 34, uv: [2, 5], warp: (t, l) => 0.0012 * around(t, 2, l * 40, k) });
    const sole = new THREE.Shape(); { const R = [[-0.082, 0.004], [-0.076, 0.029], [-0.045, 0.039], [0, 0.0405], [0.045, 0.0435], [0.09, 0.049], [0.13, 0.049], [0.163, 0.036], [0.178, 0.006]]; const pts = [...R.map(([z, x]) => new THREE.Vector2(x + max(0, z) * 0.1 * k, z * q)), ...R.slice().reverse().map(([z, x]) => new THREE.Vector2(-x + max(0, z) * 0.1 * k, z * q))]; sole.setFromPoints(new THREE.SplineCurve([...pts, pts[0]]).getPoints(60)); }
    const sg = new THREE.ExtrudeGeometry(sole, { depth: 0.021, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 4 }).rotateX(PI / 2); sg.translate(k * 0.09, 0.026, 0); solid(rubber, sg, new THREE.Matrix4(), 'ft' + s, girl ? [0.8, 0.77, 0.68] : [0.86, 0.84, 0.78]);
    loft(rubber, xz([F(0.102, 0.035, 0.0475, 0.0262), F(0.13, 0.0335, 0.0472, 0.0228), F(0.16, 0.031, 0.036, 0.017), F(0.176, 0.029, 0.005, 0.004)]), { n: 10, seg: 30 });
    if (girl) { loft(shoe, [[0.045, -0.02, 0.038, 0.047], [0.085, -0.02, 0.0395, 0.047], [0.125, -0.018, 0.041, 0.048], [0.152, -0.017, 0.043, 0.049], [0.156, -0.017, 0.041, 0.047], [0.13, -0.017, 0.036, 0.042]].map(([y, z, rx, rz], i) => ({ p: [k * 0.09, y, z], r: [rx, rz], w: { ['ft' + s]: 1 }, s: i > 4 ? 0.4 : 1 })), { n: 16, seg: 30, uv: [2, 5] }); }
    const rows = girl ? [[0.074, 0.064], [0.06, 0.074], [0.046, 0.084], [0.036, 0.098], [0.031, 0.113], [0.029, 0.128], [0.03, 0.142]] : [[0.082, 0.066], [0.066, 0.0735], [0.05, 0.083], [0.034, 0.093], [0.02, 0.1005]];
    rows.forEach(([z, y], i) => { const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.021, y - 0.007, z * q), new THREE.Vector3(0, y + 0.0045, z * q + 0.003), new THREE.Vector3(0.021, y - 0.007, z * q)); solid(trim, new THREE.TubeGeometry(c, 8, 0.0026, 6), new THREE.Matrix4().setPosition(k * (0.09 + max(0, z) * 0.1), 0, 0), 'ft' + s); if (i === rows.length - 1) for (const j of [-1, 1]) { const o = new THREE.TorusGeometry(0.0105, 0.002, 6, 14); solid(trim, o, new THREE.Matrix4().makeRotationZ(j * 0.5).setPosition(k * 0.09 + j * 0.012, y - 0.002, z * q + 0.007), 'ft' + s); } });
    if (!girl) for (const j of [-1, 1]) loft(print, [F(-0.03, 0.05, 0.0398, 0.044), F(0.02, 0.0475, 0.0415, 0.0405), F(0.06, 0.042, 0.044, 0.032)].map((o) => ({ ...o, p: [o.p[0], o.p[1], o.p[2] * q] })), { n: 6, seg: 6, a0: j * PI / 2 - 0.55, a1: j * PI / 2 + 0.25, off: 0.0012, uv: [0, 0], tint: () => [0.82, 0.5, 0.56] });
  }
  const pel = (y, rx, rz, z = 0, s = 1) => ({ p: [0, y, z], r: [rx * HP, rz], e: 2.5, w: { hips: 1 }, s });
  loft(jean, [pel(1.0, 0.13 * W, 0.092, 0, 0.4), pel(0.95, 0.15, 0.106, 0, 0.7), pel(0.9, 0.157, 0.111, -0.002, 0.8), pel(0.845, 0.158, 0.105, -0.004, 0.7), pel(0.805, 0.13, 0.078, -0.004, 0.5), pel(0.785, 0.06, 0.04, 0, 0.4), pel(0.782, 0.003, 0.003, 0, 0.4)], { n: 24, seg: 44, uv: [6, 6], warp: (th, l, o) => seat(th, o[1]) + (cos(th) > 0 ? 0.004 * bump(sin(th), 0.12) * bump(o[1] - 0.86, 0.06) : 0) + 0.003 * around(th, 2, o[1] * 14, 4) });

  }
  function dressKid() {
    const G = L.girth, chestW = (y) => { const a = smooth(1.0, 1.12, y), b = smooth(1.16, 1.32, y); return { hips: 1 - a, spine: a * (1 - b), chest: b }; };
    const R = (y, rx, rz, z = 0, s = 1, e = 2.2) => ({ p: [0, y, z], r: [rx, rz], w: chestW(y), s, e });
    const neck = [R(1.4, 0.156, 0.095, -0.006), R(1.438, 0.126, 0.082, -0.01), R(1.472, 0.078, 0.068, -0.011, 1, 2), R(1.488, 0.063, 0.061, -0.009, 0.7, 2), R(1.482, 0.055, 0.054, -0.009, 0.35, 2)];
    if (nena) { // pulóver de lana de un grande: le llega a medio muslo y le junta arrugas en la muñeca
      loft(top, [R(0.83, 0.15, 0.11, 0, 0.25), R(0.79, 0.178, 0.142, 0, 0.45), R(0.782, 0.187, 0.151, 0, 0.8), R(0.8, 0.189, 0.152), R(0.845, 0.184, 0.147, 0, 0.9), R(0.875, 0.203, 0.163, 0.002), R(0.96, 0.2, 0.158, 0.004), R(1.1, 0.186, 0.142, 0.004), R(1.24, 0.172, 0.124, 0.002), R(1.34, 0.172, 0.11, -0.003), R(1.4, 0.163, 0.098, -0.006), ...neck.slice(1)], { n: 96, seg: 96, uv: [7, 6], warp: (th, l, o) => { const rib = smooth(0.868, 0.85, o[1]); return rib * 0.003 * sin(th * 60) + (1 - rib) * (0.008 * around(th, 1.5, o[1] * 7 + sin(th), 3) + 0.0045 * around(th, 2.8, o[1] * 14, 8)) * smooth(1.45, 1.34, o[1]) - 0.006 * bump(o[1] - 0.94 - 0.03 * sin(th * 2 + 1), 0.018); } });
      loft(top, [[1.455, 0.09, 0.082], [1.474, 0.084, 0.079], [1.493, 0.076, 0.074], [1.499, 0.069, 0.068], [1.48, 0.058, 0.058]].map(([y, rx, rz], q) => ({ p: [0, y, -0.009], r: [rx, rz], w: { chest: 0.8, neck: 0.2 }, s: [0.7, 0.95, 1, 0.7, 0.35][q] })), { n: 14, seg: 84, uv: [6, 6], warp: (th) => 0.002 * sin(th * 42) });
      const PV = (y, rx, rz, s = 1) => ({ p: [0, y, 0], r: [rx, rz], e: 2.4, w: { hips: 1 }, s }); loft(jean, [PV(0.98, 0.13, 0.095), PV(0.9, 0.146, 0.106), PV(0.83, 0.146, 0.102), PV(0.79, 0.11, 0.075, 0.6), PV(0.775, 0.004, 0.004, 0.5)], { n: 18, seg: 40, uv: [6, 6] });
      const at0 = jean.pos.length / 3; loft(jean, [R(0.9, 0.15, 0.115, 0, 0.5), R(0.82, 0.172, 0.138, 0, 0.6), R(0.74, 0.186, 0.152), R(0.63, 0.206, 0.17), R(0.565, 0.216, 0.18), R(0.558, 0.211, 0.175, 0, 0.6), R(0.6, 0.195, 0.16, 0, 0.25)], { n: 40, seg: 150, uv: [7, 5], warp: (th, l, o) => 0.009 * smooth(0.86, 0.62, o[1]) * (abs(((th * 13) / PI) % 2 - 1) * 2 - 1) }); // pollera tableada
      jean.si.length = at0 * 4; jean.sw.length = at0 * 4; for (let i = at0; i < jean.pos.length / 3; i++) { const x = jean.pos[i * 3], y = jean.pos[i * 3 + 1], q = smooth(0.92, 0.6, y) * 0.75, sd = smooth(-0.12, 0.12, x); weigh(jean, { hips: 1 - q, thL: q * sd, thR: q * (1 - sd) }); }
      // Una llave vieja colgada del cuello con un cordón
      const cord = new THREE.CatmullRomCurve3([[0, 1.464, -0.087], [-0.07, 1.461, -0.066], [-0.101, 1.46, -0.006], [-0.08, 1.447, 0.056], [-0.057, 1.39, 0.094], [-0.03, 1.31, 0.118], [0, 1.235, 0.13], [0.03, 1.31, 0.118], [0.057, 1.39, 0.094], [0.08, 1.447, 0.056], [0.101, 1.46, -0.006], [0.07, 1.461, -0.066], [0, 1.464, -0.087]].map((q) => new THREE.Vector3(...q))), M4 = () => new THREE.Matrix4(); solid(frame, new THREE.TubeGeometry(cord, 60, 0.0026, 6), M4(), 'chest');
      solid(metal, new THREE.TorusGeometry(0.015, 0.0042, 8, 22), M4().makeTranslation(0, 1.219, 0.1335), 'chest'); solid(metal, new THREE.CylinderGeometry(0.004, 0.004, 0.06, 10), M4().makeTranslation(0, 1.174, 0.1365), 'chest'); for (const [y, w] of [[1.151, 0.02], [1.164, 0.014]]) solid(metal, new THREE.BoxGeometry(w, 0.008, 0.005), M4().makeTranslation(w / 2, y, 0.1365), 'chest');
    } else { // enterito de dormir con cierre y elástico en la cintura
      loft(top, [R(0.9, 0.13, 0.1, 0, 0.4), R(0.94, 0.148, 0.114, 0, 0.8), R(1.0, 0.166, 0.128, 0.004), R(1.14, 0.158, 0.122, 0.006), R(1.26, 0.15, 0.108, 0.003), R(1.34, 0.158, 0.1, -0.003), R(1.4, 0.156, 0.095, -0.006), R(1.438, 0.126, 0.085, -0.009), R(1.455, 0.085, 0.06, -0.01), R(1.462, 0.06, 0.05, -0.01, 0.6), R(1.45, 0.05, 0.045, -0.01, 0.4)], { n: 70, seg: 72, uv: [5, 5], warp: (th, l, o) => (0.0055 * around(th, 1.4, o[1] * 6 + sin(th), 3) + 0.0035 * around(th, 2.6, o[1] * 12, 8)) * smooth(1.46, 1.36, o[1]) + 0.004 * sin(th * 26) * bump(o[1] - 0.955, 0.03) });
      const PV = (y, rx, rz, z = 0, s = 1) => ({ p: [0, y, z], r: [rx, rz], e: 2.4, w: { hips: 1 }, s }); loft(jean, [PV(1.0, 0.13, 0.1, 0, 0.4), PV(0.965, 0.15, 0.115, 0, 0.7), PV(0.94, 0.151, 0.116), PV(0.9, 0.161, 0.124), PV(0.84, 0.158, 0.116), PV(0.79, 0.115, 0.08, 0, 0.6), PV(0.765, 0.004, 0.004, 0, 0.5)], { n: 30, seg: 60, uv: [5, 5], warp: (th, l, o) => 0.003 * sin(th * 34) * bump(o[1] - 0.948, 0.028) });
      const zip = new THREE.CatmullRomCurve3([[0, 0.965, 0.119], [0, 1.03, 0.132], [0, 1.14, 0.129], [0, 1.26, 0.1115], [0, 1.34, 0.098], [0, 1.4, 0.0885], [0, 1.428, 0.0785], [0, 1.442, 0.073], [0, 1.455, 0.06]].map((q) => new THREE.Vector3(...q))), g = new THREE.TubeGeometry(zip, 70, 0.005, 8); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); append(metal, g, (x, y) => chestW(y)); solid(metal, new THREE.BoxGeometry(0.01, 0.026, 0.004), new THREE.Matrix4().makeTranslation(0, 1.385, 0.0985), 'chest');
      loft(trim, [[1.434, 0.102, 0.0755], [1.46, 0.099, 0.0755], [1.484, 0.088, 0.0745], [1.499, 0.077, 0.071], [1.502, 0.07, 0.066], [1.482, 0.06, 0.058]].map(([y, rx, rz], q) => ({ p: [0, y, -0.009], r: [rx, rz], w: { chest: 0.9, neck: 0.1 }, s: [0.6, 0.9, 1, 1, 0.7, 0.4][q] })), { n: 12, seg: 72, uv: [6, 6], warp: (th) => 0.0013 * sin(th * 40) });
    }
    loft(skin, [{ y: 1.43, r: 0.05 }, { y: 1.48, r: 0.047 }, { y: 1.53, r: 0.045 }, { y: 1.6, r: 0.047 }].map(({ y, r }, i) => ({ p: [0, y, -0.012], r: [r, r * 1.02], w: { chest: i < 1 ? 1 : 0, neck: i === 1 || i === 2 ? 1 : 0, head: i > 2 ? 1 : 0 }, s: [0.6, 0.75, 0.6, 0.5][i] })), { n: 10, seg: 26 });
    for (const [s, k] of [['L', 1], ['R', -1]]) {
      const d = dir(k), limb = (q) => { const a = smooth(UP - 0.045, UP + 0.045, q), b = smooth(UP + FORE - 0.02, UP + FORE + 0.02, q), c = smooth(-0.05, 0.055, q); return { chest: 1 - c, ['up' + s]: c * (1 - a), ['fo' + s]: a * (1 - b), ['ha' + s]: b }; }, A = (q, rx, rz, sh = 1) => ({ p: arm(k, q), r: [rx, rz], d, w: limb(q), s: sh, e: 2 });
      const fat = nena ? 1.2 : 1, B = (q, rx, rz, sh = 1) => A(q, rx * fat, rz * fat, sh);
      loft(top, [{ p: [k * (S - 0.085), nena ? 1.378 : 1.388, -0.008], r: [0.042, 0.066], d: [k, -0.25, 0], w: { chest: 1 } }, { p: [k * (S - 0.03), nena ? 1.372 : 1.384, -0.006], r: [0.046, 0.066], d: [k * 0.9, -0.62, 0], w: { chest: 0.85, ['up' + s]: 0.15 } }, A(0.05, 0.045, 0.06), B(0.13, 0.044, 0.053), B(UP, 0.042, 0.047), B(0.4, 0.043, 0.047), ...(nena ? [B(0.455, 0.044, 0.049), B(0.485, 0.042, 0.046), B(0.5, 0.0245, 0.031, 0.85), B(0.53, 0.0215, 0.0275), B(0.534, 0.0195, 0.0255, 0.6), B(0.52, 0.018, 0.0235, 0.15), B(0.5, 0.004, 0.004, 0.05)] : [B(0.485, 0.042, 0.044), B(0.505, 0.03, 0.032, 0.8), B(0.51, 0.026, 0.027, 0.5)])], { n: nena ? 76 : 54, seg: 34, uv: [3, 5], warp: (th, l) => 0.0045 * around(th, 1.4, l * 15, 5 + k) + 0.005 * sin(l * 90 + 2.2 * sin(th + k)) * bump(l - 0.41, 0.075) + (nena ? 0.006 * sin(l * 105 + 1.8 * sin(th * 2)) * bump(l - 0.47, 0.06) + 0.0016 * sin(th * 22) * smooth(0.58, 0.62, l) : 0) });
      if (!nena) loft(trim, [A(0.498, 0.03, 0.032, 0.7), A(0.505, 0.0305, 0.0325), A(0.545, 0.028, 0.029), A(0.549, 0.024, 0.025, 0.5), A(0.53, 0.021, 0.021, 0.25)], { n: 10, seg: 44, uv: [3, 6], warp: (th) => 0.001 * sin(th * 24) });
      if (!nena) loft(skin, [A(0.46, 0.021, 0.021, 0.6), A(0.53, 0.0195, 0.0172), A(0.553, 0.0185, 0.0148)], { n: 6, seg: 18 });
      const hm = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-d[0], -d[1], -d[2]), new THREE.Vector3(-k, 0, 0)).setPosition(...arm(k, UP + FORE)), b0 = new THREE.Vector3(), b1 = new THREE.Vector3(), b2 = new THREE.Vector3(); hm.extractBasis(b0, b1, b2); if (b0.clone().cross(b1).dot(b2) < 0) hm.makeBasis(b0.negate(), b1, b2).setPosition(...arm(k, UP + FORE)); { const g = armGeometry({ m: toArm[s], size, fore: FORE, top: 0.07, weigh: (y) => Object.fromEntries(Object.entries(limb(UP + FORE - y)).map(([n, w]) => [ID[n], w])), finger: (i) => ID[BONES[i] + s] }), o = flesh.pos.length / 3; flesh.pos.push(...g.pos); flesh.nor.push(...g.nor); flesh.uv.push(...g.uv); flesh.si.push(...g.si); flesh.sw.push(...g.sw); for (const i of g.idx) flesh.idx.push(i + o); }
      const leg = (y) => { const a = smooth(0.93 - THIGH + 0.06, 0.93 - THIGH - 0.06, y), b = smooth(0.14, 0.08, y), c = smooth(0.95, 0.84, y); return { hips: 1 - c, ['th' + s]: c * (1 - a), ['sh' + s]: a * (1 - b * 0.4), ['ft' + s]: a * b * 0.4 }; }, P = (y, rx, rz, z = 0, sh = 1) => ({ p: [k * 0.09, y, z], r: [rx, rz], w: leg(y), s: sh, e: 2.05 });
      if (nena) { // calzas y medias de lana caídas
        loft(trim, [P(0.9, 0.074, 0.096), P(0.8, 0.072, 0.086), P(0.65, 0.06, 0.068), P(0.5, 0.05, 0.055, 0.004), P(0.36, 0.047, 0.051, -0.006), P(0.2, 0.038, 0.042, -0.004)], { n: 40, seg: 30, uv: [3, 4], warp: (t, l) => 0.003 * sin(l * 75 + 2.4 * sin(t + k)) * bump(l - 0.42, 0.1) });
        const up = k > 0 ? 0.05 : 0; loft(shoe, [P(0.27 + up, 0.045, 0.05, -0.005, 0.4), P(0.3 + up, 0.052, 0.057, -0.005, 0.8), P(0.29 + up, 0.056, 0.061, -0.005), P(0.25 + up, 0.053, 0.058, -0.005), P(0.16, 0.047, 0.052, -0.002), P(0.1, 0.045, 0.053), P(0.05, 0.043, 0.055, 0.004)], { n: 40, seg: 40, uv: [3, 6], warp: (t, l) => 0.0014 * sin(t * 26) * smooth(0.09, 0.05, l) + 0.005 * sin(l * 95 + 1.6 * sin(t + k)) * smooth(0.08, 0.13, l) });
      }
      else loft(jean, [P(0.9, 0.077, 0.1), P(0.8, 0.078, 0.092), P(0.65, 0.07, 0.078), P(0.5, 0.063, 0.068, 0.004), P(0.35, 0.062, 0.066, -0.004), P(0.2, 0.06, 0.064, -0.004), P(0.1, 0.055, 0.06), P(0.055, 0.044, 0.055, 0.004, 0.85), P(0.04, 0.034, 0.044, 0.004, 0.6)], { n: 56, seg: 34, uv: [3, 4], warp: (t, l) => 0.005 * around(t, 1.5, l * 8, 1 + k * 3) + 0.005 * sin(l * 75 + 2.4 * sin(t + k)) * smooth(0.6, 0.8, l) + 0.004 * sin(l * 80 + 2.6 * sin(t)) * bump(l - 0.42, 0.07) });
      const F = (z, y, rx, ry) => ({ p: [k * (0.09 + max(0, z) * 0.1), y, z], r: [rx, ry], d: [0, 0, 1], e: 2.3, w: { ['ft' + s]: 1 } }); loft(shoe, [F(-0.075, 0.035, 0.004, 0.004), F(-0.07, 0.04, 0.03, 0.03), F(-0.04, 0.046, 0.041, 0.043), F(0.02, 0.046, 0.045, 0.043), F(0.08, 0.041, 0.05, 0.037), F(0.125, 0.034, 0.047, 0.03), F(0.155, 0.028, 0.03, 0.019), F(0.163, 0.026, 0.004, 0.004)], { n: 26, seg: 28, uv: [2, 5], warp: (t, l) => 0.0022 * around(t, 3, l * 60, k) }); // pantuflas
    }
  }

  // Cabeza, orejas y pelo
  const HY = kid ? (nena ? 1.662 : 1.67) : girl ? 1.66 : 1.655, HZ = 0.012, hs = L.head, headAt = ([x, y, z]) => [x * hs, HY + y * hs, HZ + z * hs], hw = { head: 1 }; mouth.fromArray(headAt([0, -0.067, 0.0877])).sub(new THREE.Vector3(...at.head));
  grid(face, 120, 110, (u, v) => { const th = (u - 0.5) * TAU, p = skull(kind, th, v * 2 - 1), P = headAt(p); return { p: P, o: [0, HY, HZ], w: hw, uv: [0.5 + (abs(p[0]) + abs(p[2]) < 1e-5 ? 0 : Math.atan2(p[0], max(p[2], -9)) / TAU), 0.5 + p[1] / 0.27], c: 1 - 0.18 * smooth(-0.095, -0.118, p[1]) }; }, true);
  { const uv = face.uv; for (let i = 0; i < uv.length; i += 2) { const u = (i / 2) % 121; if (u === 0) uv[i] = 0; if (u === 120) uv[i] = 1; } }
  if (!kid) for (const k of [-1, 1]) { const g = new THREE.SphereGeometry(1, 18, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = hypot(y, z * 1.1); p.setXYZ(i, x * 0.0075 - (x > 0 ? 0.007 * bump(r, 0.5) : 0), y * 0.031 * (1 - 0.18 * max(0, -y)), z * 0.0185 * (1 + 0.25 * y)); } g.computeVertexNormals(); const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.12, k > 0 ? -0.42 : PI + 0.42, 0)).setPosition(...headAt([k * 0.0775, -0.002, -0.004])); solid(skin, g, e, 'head', [1, 0.86, 0.82]); }
  // Casco de pelo: la misma cabeza, inflada donde hay pelo y hundida donde no
  const line = (th) => { const a = abs(th); if (kind === 'nene') return 0.072 - 0.073 * smooth(0.5, 1.18, a) + 0.032 * bump(a - 1.6, 0.27) - 0.05 * smooth(1.85, 2.4, a); return nena ? mix(0.073, 0.03, smooth(0.25, 1.05, a)) - 0.105 * smooth(1.3, 1.85, a) : girl ? mix(0.083, 0.03, smooth(0.35, 0.95, a)) - 0.115 * smooth(0.95, 1.75, a) : 0.068 + 0.004 * sin(th * 5 + 1) - 0.052 * smooth(0.62, 1.12, a) - (a > 1.1 ? 0.028 * smooth(1.1, 1.22, a) * (a < 1.42 ? 1 : 0.3) : 0) - 0.075 * smooth(1.6, 2.2, a); };
  grid(hair, 130, 70, (u, v) => {
    const th = (u - 0.5) * TAU, p = skull(kid ? kind : 'cap', th, mix(nena ? -0.22 : kid ? -0.36 : -0.75, 1, v)), y = p[1], in0 = smooth(-0.006, 0.012, y - line(th)), l = hypot(...p) || 1, topk = smooth(0.03, 0.11, y), side = Math.sign(sin(th)) || 1;
    const comb = girl && !kid ? noise(p[0] * 26 + side * 9, abs(p[0]) * 14 + p[2] * 120, 2) * 0.0032 : noise(p[0] * 95 + p[2] * 34, y * 26, 6) * 0.0062 + noise(p[0] * 230 + p[2] * 60, y * 60, 6) * 0.0028;
    const part = girl && !kid ? -0.006 * bump(p[0], 0.004) * smooth(0.02, 0.07, y) : 0, thick = girl && kind !== 'nene' ? 0.0125 + 0.004 * topk : 0.0095 + 0.02 * topk * (0.75 + 0.5 * smooth(-0.04, 0.08, p[2])), m = in0 * (kid ? 0.0022 + (nena ? 0.0035 : 0.0015) * smooth(0.3, -0.4, cos(th)) : thick + comb + part) - (1 - in0) * (kid ? 0.016 + 0.018 * smooth(0, 0.3, cos(th)) * smooth(0.004, -0.02, y - line(th)) : 0.012);
    return { p: headAt(p.map((q) => q + (q / l) * m)), o: [0, HY, HZ], w: hw, uv: [u * 7, y * 9], c: girl && kind !== 'nene' ? [0.62, 0.55, 0.5].map((q) => q * (0.7 + 0.5 * in0)) : 0.75 + 0.35 * topk };
  }, true);
  const lock = (pts, r, flat, cols, ws) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n = 9; loft(hair, Array.from({ length: n }, (_, i) => { const t = i / (n - 1), p = c.getPoint(t), d = c.getTangent(t), w = r * (i === 0 ? 0.1 : i === n - 1 ? 0.12 : 0.55 + 0.75 * sin(PI * min(0.92, t * 0.75 + 0.18))); return { p: p.toArray(), d: d.toArray(), out: [p.x, max(0, (p.y - HY) * 1.3), p.z - HZ + 0.0001], r: [w, w * flat], w: ws(p.y), s: t }; }), { n: 18, seg: 10, uv: [0.45, 3], warp: (th, l, o) => r * 0.16 * noise(o[0] * 40, o[1] * 14, o[2] * 40), tint: (th, l, p, t) => cols(t) }); };
  if (kid) {
    // Mechones planos con textura de pelo. Cada uno sigue la cabeza desde la raíz y después cae.
    const lift = (d, o) => { const l = hypot(...d) || 1, x = d[0] / l, y = d[1] / l, z = d[2] / l, q = 1 / Math.sqrt((x / 0.0788) ** 2 + (y / 0.1185) ** 2 + (z / (z > 0 ? 0.0945 : nena ? 0.1035 : 0.1075)) ** 2) + o; return headAt([x * q, y * q, z * q]); };
    const card = (pts, wide, tone, ws, seed) => { // pts: [posición, hacia afuera]
      const n = pts.length, at = mane.pos.length / 3, T = new THREE.Vector3(), O = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Vector3(), c0 = floor(hash(seed, 5, 5) * 4) / 4, flip = hash(seed, 6, 5) < 0.5;
      pts.forEach(([p, o], i) => { const a = pts[max(0, i - 1)][0], b = pts[min(n - 1, i + 1)][0], v = i / (n - 1), w = wide * (0.75 + 0.25 * sin(PI * min(1, v * 1.6))); T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); O.set(...o).addScaledVector(T, -O.dot(T)).normalize(); S.crossVectors(T, O); for (const q of [-1, 0, 1]) { const dip = q ? -0.12 * w : 0; mane.pos.push(p[0] + S.x * q * w + O.x * dip, p[1] + S.y * q * w + O.y * dip, p[2] + S.z * q * w + O.z * dip); N.copy(O).addScaledVector(S, q * 0.22).normalize(); mane.nor.push(N.x, N.y, N.z); mane.uv.push(c0 + 0.25 * ((flip ? -q : q) * 0.48 + 0.5), 1 - v); const k = tone * (0.88 + 0.2 * v); mane.col.push(k, k, k); weigh(mane, ws(p[1])); } });
      for (let i = 0; i < n - 1; i++) for (let q = 0; q < 2; q++) { const a = at + i * 3 + q, b = a + 1, c = a + 3, d = a + 4; mane.idx.push(a, b, c, b, d, c); }
    };
    if (nena) { // pelo largo y ondulado, con raya al costado y vincha
      const bones = (y) => { const h = smooth(1.44, 1.56, y); return { head: h, chest: 1 - h }; }, NN = 420;
      for (let i = 0; i < NN; i++) {
        const k = i % 2 ? 1 : -1, h = hash(i, 3, 5), j = hash(i, 8, 2) - 0.5, h2 = hash(i, 4, 7), f = ((i * 0.618034) % 1), beta = mix(0.62, 2.5, f) + 0.05 * j, layer = i / NN, d0 = [0.17 + k * 0.012 - 0.1 * smooth(1.2, 2.4, beta), sin(beta), cos(beta) * 0.86], A = k * (mix(1.2, 3.12, f ** 0.85) + 0.16 * j), d1 = [sin(A), -0.3 - 0.12 * h, cos(A)], ahead = abs(A) < 1.72 ? 1 : 0, o = 0.004 + 0.006 * layer + 0.0015 * h, pts = [];
        const l0 = hypot(...d0), l1 = hypot(...d1), u0 = d0.map((v) => v / l0), u1 = d1.map((v) => v / l1), w = Math.acos(max(-0.98, min(0.98, u0[0] * u1[0] + u0[1] * u1[1] + u0[2] * u1[2]))), H1 = 12, H2 = 13; let last;
        for (let u = 0; u <= H1; u++) { const t = u / H1, a = sin((1 - t) * w) / sin(w), b = sin(t * w) / sin(w), d = u0.map((v, q) => v * a + u1[q] * b); last = lift(d, o * smooth(-0.15, 0.25, t) + 0.0012 + 0.004 * t); pts.push([last, [d[0] / 0.7, d[1] * 0.8, d[2]]]); }
        const front = ahead > 0.5, yEnd = (front ? 1.225 : 1.19) + 0.075 * h, ex = front ? k * mix(0.138, 0.08, h2) : last[0] * 0.92 + 0.008 * j, ez = front ? 0.1 + 0.012 * layer + 0.012 * h : -0.116 - 0.012 * layer - 0.006 * h, ph = floor(abs(A) * 7) * 1.7 + k + 0.5 * j;
        for (let u = 1; u <= H2; u++) { const t = u / H2, y = mix(last[1], yEnd, t), e = smooth(0, 0.42, t), wv = 0.011 * smooth(0, 0.3, t) * (1 + 0.4 * t), c = ph + t * 10.5, X = mix(last[0], ex, e) + wv * cos(c), Z = mix(last[2], ez, e) + wv * 0.5 * sin(c); pts.push([[X, y, Z], front ? [X * 0.8 + k * 0.02, 0.12 * (1 - t), max(0.02, mix(last[2], 0.09, e))] : [X * 0.9, 0.1 * (1 - t), mix(last[2] - 0.01, -0.12, e)]]); }
        for (let g = 0; g < 4; g++) for (let u = 5; u < pts.length - 1; u++) for (let q = 0; q < 3; q++) pts[u][0][q] = 0.5 * pts[u][0][q] + 0.25 * (pts[u - 1][0][q] + pts[u + 1][0][q]);
        card(pts, 0.0125 + 0.006 * h, 0.8 + 0.34 * h2, bones, i);
      }
      for (let i = 0; i < 46; i++) { const a = mix(-1.05, 1.05, i / 45), h = hash(i, 7, 3), k = a > 0.17 ? 1 : -1, y = line(a) - 0.001 - 0.002 * h, R = Math.sqrt(1 - (y / 0.1185) ** 2), pts = []; for (let u = 0; u <= 5; u++) { const t = u / 5, A = a + k * t * (0.3 + 0.12 * h), Y = y + 0.022 * t - 0.012 * t * t - 0.03 * t * smooth(0.5, 1, abs(a)), q = Math.sqrt(max(0.01, 1 - (Y / 0.1185) ** 2)); const d = [sin(A) * 0.0788 * q, Y, cos(A) * 0.0945 * q]; pts.push([lift(d, 0.001 + 0.0045 * t), d]); } card(pts, 0.0065, 0.8 + 0.3 * h, () => hw, i + 900); } // nacimiento, peinado para atrás
      loft(shoe, Array.from({ length: 33 }, (_, u) => { const t = mix(-1.82, 1.82, u / 32), d = [sin(t), cos(t), 0.2 - 0.1 * abs(t)], e = [cos(t), -sin(t), -0.1 * Math.sign(t)]; return { p: lift(d, 0.0074 + 0.0048 * smooth(0.1, 0.85, abs(t))), r: [0.0155, 0.0064], d: e, out: d, w: hw }; }), { n: 70, seg: 16, uv: [3, 6] }); // vincha
    } else for (let i = 0; i < 1800; i++) { // pelo corto: nace en el remolino, va hacia adelante y al costado, y baja a los lados
      const h = hash(i, 2, 4), j = hash(i, 5, 8) - 0.5, sy = mix(-0.42, 0.995, ((i * 0.7548777) % 1)), a = (((i * 0.5698403) % 1) - 0.5) * TAU, R = Math.sqrt(1 - sy * sy), d = [sin(a) * R * 0.0788, sy * 0.1185, cos(a) * R * 0.0945]; if (d[1] < line(a) + 0.001) continue;
      const top = smooth(0.062, 0.1, d[1]), fr = smooth(0.0, 0.05, d[2]), len = mix(0.026, 0.047, top) * (0.85 + 0.35 * h) * (1 + 0.15 * fr * top), swirl = 1 - 0.72 * smooth(0.0, -0.045, d[2]) * smooth(0.045, 0.075, d[1]), pts = []; let q = [...d];
      for (let u = 0; u <= 4; u++) { const t = u / 4, l = hypot(...q); pts.push([lift(q, 0.0014 + mix(0.004, 0.0125, top) * sin(PI * min(1, t * 0.72 + 0.04)) * (0.8 + 0.5 * h) * swirl), [q[0] / 0.0062, q[1] / 0.014, q[2] / 0.0089].map((v) => v * 0.01)]); const flow = [mix(0.12 * Math.sign(q[0]), 0.5 + 0.55 * j, top), mix(-0.9, -0.1 - 0.75 * smooth(0.055, 0.085, q[2]), top), mix(-0.42 + 0.3 * j, 0.85, top)], N = [q[0] / 0.0062, q[1] / 0.014, q[2] / 0.0089], nl = hypot(...N), dt = (flow[0] * N[0] + flow[1] * N[1] + flow[2] * N[2]) / nl; q = q.map((v, k) => v + ((flow[k] - (N[k] / nl) * dt) * len) / 4); }
      card(pts, mix(0.0044, 0.0064, top) + 0.002 * h, 0.84 + 0.3 * hash(i, 9, 9), () => hw, i);
    }
  } else if (girl) { // pelo largo, con raya al medio y puntas claras
    const cols = (h) => (t) => { const k = smooth(0.15, 0.95, t), v = 0.8 + 0.45 * h; return [mix(0.72, 1.75, k) * v, mix(0.66, 1.45, k) * v, mix(0.6, 1.15, k) * v]; }, ws = (y) => { const h = smooth(1.45, 1.6, y); return { head: h, chest: 1 - h }; };
    for (const k of [-1, 1]) for (let i = 0; i < 34; i++) { const f = i / 33, h = hash(i, k, 4), j = hash(i, k, 7) - 0.5, a = mix(0.8, 3.05, f), front = smooth(0.35, 0.0, f), R = 0.094 + 0.012 * h, x = sin(a) * R, z = cos(a) * R * 1.08; const y1 = 1.245 + 0.05 * h + 0.03 * j - (f > 0.4 ? 0.02 : 0), cz = front > 0 ? mix(-0.03, 0.125, front) : -0.1 - 0.01 * h, cx = front > 0 ? mix(0.115, 0.075, front) + 0.012 * j : mix(0.118, 0.012, (f - 0.35) / 0.65);
      lock([headAt([k * 0.012, 0.108, 0.03 - f * 0.1]), headAt([k * x * 0.72, 0.088 + 0.008 * h, z * 0.72]), headAt([k * x * 0.98, 0.025, z * 0.9]), headAt([k * x * 1.02, -0.05, z * 0.86]), [k * mix(x, cx, 0.6), 1.5, mix(z, cz, 0.6) + 0.004 * j], [k * cx * 1.02, 1.39, cz * 1.02], [k * (cx * 0.96 + 0.008 * j), y1, cz * 0.98 + 0.01 * j]], 0.019 + 0.008 * h, 0.34, cols(h), ws); }
  } else for (let i = 0; i < 150; i++) { // mechones cortos peinados para atrás y al costado
    const h = hash(i, 2, 4), j = hash(i, 5, 8) - 0.5, a = (hash(i, 6, 1) - 0.5) * 2.9, f = hash(i, 9, 2), y = mix(0.07, 0.118, f), r = mix(0.094, 0.03, f), x = sin(a) * r * 0.86, z = cos(a) * r, up = 0.017 + 0.012 * h * smooth(-0.05, 0.05, z);
    lock([headAt([x, y - 0.004, z]), headAt([x + 0.004, y + up * 0.75, z + 0.004 * h]), headAt([x + 0.013 + 0.008 * j, y + up, z - 0.008]), headAt([x + 0.026 + 0.01 * j, y + up * 0.72, z - 0.02 + 0.012 * j])], 0.0042 + 0.0022 * h, 0.6, () => 0.7 + 0.8 * h, () => hw);
  }
  // Ojos de los chicos: dos globos que giran dentro de los párpados, y el borde de pestañas
  if (kid) {
    const ball = new THREE.SphereGeometry(EYE.r * L.head, 32, 24), P = ball.attributes.position, U = ball.attributes.uv; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(hypot(x, y), z) / PI, l = hypot(x, y) || 1; U.setXY(i, 0.5 + (x / l) * min(0.5, a), 0.5 + (y / l) * min(0.5, a)); }
    const mat = twin({ map: eyeball(kind), roughness: 0.16 }); for (const k of [-1, 1]) { const m = new THREE.Mesh(ball, mat), q = headAt([k * EYE.x, EYE.y, EYE.z]); m.position.set(...q.map((v, i) => v - at.head[i])); J.head.add(m); eyes.push(m); m.frustumCulled = false; }
  }
  if (kid) for (const k of [-1, 1]) { // pestañas
    const w = EYE[kind][0], on = (e, up, out) => { const x = e * w, y = lidUp(kind, e) + up; return headAt([k * (EYE.x + x), y, EYE.z + Math.sqrt(max(0, (EYE.r + 0.0019) ** 2 - x * x - (y - EYE.y) ** 2)) + out]); }, T = nena ? 1 : 0.62;
    loft(rubber, Array.from({ length: 15 }, (_, i) => { const e = mix(-0.93, 1, i / 14); return { p: on(e, 0.0001, 0.0002), d: [k, 0, 0], r: [0.0011 * T, 0.0007 * T].map((v) => v * hs * (0.35 + 0.65 * smooth(-1, 0.3, e)) * (i === 14 ? 0.3 : 1)), w: hw }; }), { n: 28, seg: 6 });
    for (let i = 0; i < (nena ? 30 : 0); i++) { const e = mix(-0.6, 0.99, (i + 0.5 * hash(i, 1, k)) / 30), l = 0.0036 * (0.75 + 0.5 * hash(i, 2, k)) * (0.6 + 0.5 * smooth(-0.4, 0.8, e)), a = on(e, 0, 0.0002), b = on(e + 0.05 * e, l * 0.35, l * 0.75), c = on(e + 0.1 + 0.16 * e, l * 0.85, l * 0.95); loft(rubber, [a, b, c].map((p, q) => ({ p, d: [0, 0.6, 0.6], r: [1, 1].map(() => [0.00026, 0.0002, 0.00004][q] * hs), w: hw })), { n: 5, seg: 4 }); }
  }
  if (!girl && !kid) { // anteojos y linterna
    const z0 = 0.0985, rr = []; for (let i = 0; i < 40; i++) { const t = (i / 40) * TAU, c = cos(t), s = sin(t); rr.push(new THREE.Vector3(Math.sign(c) * abs(c) ** 0.72 * 0.0262, Math.sign(s) * abs(s) ** 0.72 * 0.0195 - (s < 0 ? 0.0015 : 0), -0.18 * (c * 0.0262) ** 2 * 10)); }
    for (const k of [-1, 1]) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.06, k * 0.13, 0)).setPosition(...headAt([k * 0.0335, 0.0085, z0])); solid(frame, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rr, true), 60, 0.0022, 7, true), m, 'head'); const side = new THREE.CatmullRomCurve3([[k * 0.06, 0.014, z0 - 0.007], [k * 0.0745, 0.0155, z0 - 0.022], [k * 0.0815, 0.014, 0.03], [k * 0.0835, 0.012, -0.006], [k * 0.081, -0.008, -0.018]].map((p) => new THREE.Vector3(...headAt(p)))); solid(frame, new THREE.TubeGeometry(side, 26, 0.002, 6), new THREE.Matrix4(), 'head'); }
    solid(frame, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(...headAt([-0.0085, 0.013, z0])), new THREE.Vector3(...headAt([0, 0.019, z0 + 0.005])), new THREE.Vector3(...headAt([0.0085, 0.013, z0]))), 10, 0.002, 6), new THREE.Matrix4(), 'head');
  }
  // La linterna, en la mano derecha: el cuerpo sale hacia adelante del puño
  if (!kid) { const [x, y, z] = at.lamp, m = new THREE.Matrix4(), cyl = (r0, r1, l, a, c, b = metal) => solid(b, new THREE.CylinderGeometry(r1, r0, l, 22).rotateX(PI / 2), m.makeTranslation(x, y, z + a), 'lamp', c); cyl(0.0145, 0.0145, 0.15, 0.01, 0.9); cyl(0.0155, 0.0155, 0.012, -0.066, 0.6); cyl(0.0145, 0.0235, 0.026, 0.098, 0.9); cyl(0.0235, 0.0235, 0.026, 0.124, 1); cyl(0.02, 0.02, 0.002, 0.1375, [2.6, 2.6, 2.4]); }

  }

  const V = { vertexColors: true }, skinC = new THREE.Color(...L.skin), mats = {
    top: other ? pbr('cotton', { color: new THREE.Color(0.25, 0.245, 0.225), side: THREE.DoubleSide, normal: 0.7, ...V }) : girl ? pbr('knit', { color: new THREE.Color(0.52, 0.1, 0.045), side: THREE.DoubleSide, ...V }) : pbr('cotton', { color: new THREE.Color(1.02, 0.5, 0.56), ...V }), jean: pbr('denim', { color: girl ? new THREE.Color(0.42, 0.55, 0.85) : new THREE.Color(0.7, 0.92, 1.3), ...V }),
    skin: twin({ color: skinC, roughness: 0.62, ...V }), face: twin({ map: other ? null : faceMap(kind), color: skinC, roughness: 0.56, ...V }), hair: pbr('hair', { color: other ? new THREE.Color(0.036, 0.037, 0.04) : girl ? new THREE.Color(0.2, 0.105, 0.052) : new THREE.Color(0.05, 0.045, 0.045), ...V }), shoe: pbr('cotton', { color: girl ? new THREE.Color(0.055, 0.057, 0.065) : new THREE.Color(1.45, 1.4, 1.28), ...V }),
    rubber: twin({ color: 0xffffff, roughness: 0.7, ...V }), trim: twin({ color: girl ? 0xe9e4d4 : 0xf6f3ea, roughness: 0.9 }), print: twin({ map: girl ? null : label(), transparent: !girl, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, ...V }), frame: other ? new THREE.MeshBasicMaterial({ color: 0xb9bdb2, ...V }) : twin({ color: 0x0b0b0d, roughness: 0.32 }), metal: twin({ color: 0x191b1d, roughness: 0.4, ...V }),
  };
  if (L.kid) mats.mane = lit({ ...locks(), alphaTest: 0.42, color: kind === 'nena' ? new THREE.Color(0.3, 0.135, 0.062) : new THREE.Color(0.2, 0.118, 0.066), roughness: 0.58, side: THREE.DoubleSide, ...V });
  if (L.kid && kind === 'nena') Object.assign(mats, { rubber: twin({ color: 0x24140e, roughness: 0.8, ...V }), top: pbr('knit', { color: new THREE.Color(0.72, 0.62, 0.45), side: THREE.DoubleSide, ...V }), jean: pbr('cotton', { color: new THREE.Color(0.36, 0.12, 0.13), side: THREE.DoubleSide, ...V }), trim: pbr('cotton', { color: new THREE.Color(0.24, 0.2, 0.22), ...V }), shoe: pbr('knit', { color: new THREE.Color(0.95, 0.52, 0.16), side: THREE.DoubleSide, ...V }), hair: pbr('hair', { color: new THREE.Color(0.16, 0.074, 0.035), ...V }), frame: twin({ color: 0x4a3524, roughness: 0.9 }), metal: twin({ color: 0x9a7a3c, roughness: 0.38, metalness: 0.7, ...V }) });
  if (kind === 'nene') { const cloth = twin({ map: printed(), roughness: 0.96, side: THREE.DoubleSide, ...V }); Object.assign(mats, { rubber: twin({ color: 0x20140d, roughness: 0.8, ...V }), top: cloth, jean: cloth, shoe: pbr('cotton', { color: new THREE.Color(0.12, 0.16, 0.27), ...V }), trim: pbr('cotton', { color: new THREE.Color(0.75, 0.33, 0.14), side: THREE.DoubleSide, ...V }), hair: pbr('hair', { color: new THREE.Color(0.13, 0.078, 0.045), ...V }), metal: twin({ color: 0x8c8a80, roughness: 0.45, ...V }) }); }
  if (flesh.idx.length) { const w = L.skin.map((v) => v * 1.5), m = skinMaps(); mats.flesh = twin({ ...m, color: new THREE.Color(...w), roughness: 0.52 }); flesh.col = new Array(flesh.pos.length).fill(1); }
  const meshes = {}; for (const [n, b] of Object.entries({ top, jean, skin, face, hair, shoe, rubber, trim, print, frame, metal, mane, flesh })) { if (!b.idx.length || (other && ['jean', 'shoe', 'rubber', 'trim', 'metal'].includes(n))) continue; const m = (meshes[n] = new THREE.SkinnedMesh(build(b), mats[n])); m.frustumCulled = false; m.castShadow = n !== 'print' && n !== 'trim'; m.receiveShadow = false; inner.add(m); m.bind(skeleton, new THREE.Matrix4()); }

  if (L.kid) inner.scale.setScalar(L.tall / (nenaTop[kind])); // recién acá: el esqueleto se arma en tamaño grande
  if (other) { inner.scale.setScalar(1.13); for (const s of ['L', 'R']) { J['fo' + s].scale.y = 1.2; J['ha' + s].scale.set(0.98, 1.16, 0.98); } }

  // Primera persona: la cabeza no se ve, pero sigue haciendo sombra
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); let first = false; const kept = {};
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), q4 = new THREE.Quaternion(), turnR = handTurn(-1), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), rest = { L: new THREE.Vector3(...dir(1)), R: new THREE.Vector3(...dir(-1)) };
  // Los dedos van de una postura a la otra, no saltan. want: a dónde van; flex los mueve
  const want = { L: POSES.rest, R: L.kid ? POSES.rest : POSES.fist }, have = { L: [...POSES.rest], R: [...want.R] }, pace = { L: 9, R: 9 }, mirror = {}; for (const s of ['L', 'R']) { const r = new THREE.Matrix3().setFromMatrix4(toArm[s]); mirror[s] = { m: r.multiplyScalar(1 / size), k: Math.sign(r.determinant()) }; } let clock = null;
  const flex = (dt, snap) => { for (const s of ['L', 'R']) { const a = have[s], b = want[s], { m, k } = mirror[s]; for (let i = 0; i < 20; i++) { const late = 1 - 0.07 * ((i / 4) | 0) - 0.06 * (i % 4); a[i] += (b[i] - a[i]) * (snap ? 1 : 1 - Math.exp(-dt * pace[s] * late)); } for (let i = 0; i < 15; i++) { const q = curl(a, (i / 3) | 0, i % 3, q0); v0.set(q.x, q.y, q.z).applyMatrix3(m).multiplyScalar(k); J[BONES[i] + s].quaternion.set(v0.x, v0.y, v0.z, q.w); } } };
  // El giro de la mano sobre el eje del brazo se reparte por el antebrazo, como cuando el radio cruza sobre el cúbito
  const twist = () => { for (const s of ['L', 'R']) { const q = J['ha' + s].quaternion, a = 2 * Math.atan2(q.x * rest[s].x + q.y * rest[s].y + q.z * rest[s].z, q.w), t = Math.atan2(sin(a), cos(a)); J['tw' + s].quaternion.setFromAxisAngle(rest[s], t); J['tu' + s].quaternion.setFromAxisAngle(rest[s], t / 2); } };
  const BEND = 0.5, q5 = new THREE.Quaternion(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3();
  const now = { gait: 0, run: 0, down: 0, light: 0 };
  // El pulóver venía con las mangas tapando las manos: se juntan en la muñeca, así puede agarrar cosas
  const cuffs = (g) => {
    const p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    for (const [s, k] of [['L', 1], ['R', -1]]) { const d = dir(k), o = arm(k, 0); for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) - o[0], y = p.getY(i) - o[1], z = p.getZ(i) - o[2], q = x * d[0] + y * d[1]; let w = 0; for (let j = 0; j < 4; j++) if ([ID['fo' + s], ID['ha' + s]].includes(si.getComponent(i, j))) w += sw.getComponent(i, j); if (w < 0.6 || q < 0.42 || Math.hypot(x - d[0] * q, y - d[1] * q, z) > 0.085) continue;
      const q2 = q < 0.6 ? mix(0.42, 0.502, (q - 0.42) / 0.18) : mix(0.502, 0.536, min(1, (q - 0.6) / 0.078)), r = 1 - 0.3 * smooth(0.54, 0.6, q);
      p.setXYZ(i, o[0] + d[0] * q2 + (x - d[0] * q) * r, o[1] + d[1] * q2 + (y - d[1] * q) * r, o[2] + z * r); si.setXYZW(i, ID['fo' + s], 0, 0, 0); sw.setXYZW(i, 1, 0, 0, 0);
    } } p.needsUpdate = si.needsUpdate = sw.needsUpdate = true;
  };
  const api = {
    group, joints: J, meshes, scale: k0, mouth, // entre los labios, visto desde la cabeza
   
    gaze(yaw, pitch) { for (const m of eyes) m.rotation.set(max(-0.3, min(0.3, pitch)), max(-0.5, min(0.5, yaw)), 0); },
    // Cambia la ropa y la cabeza por la versión hecha en Blender
    wear(pieces) { for (const n in pieces) { meshes[n].geometry.dispose(); meshes[n].geometry = unpack(pieces[n]); } if (kind === 'nena' && pieces.top) cuffs(meshes.top.geometry); },
    handSize: size,
    relax() { want.L = want.R = POSES.rest; },
    settle() { flex(0, true); }, // los dedos en su lugar, sin esperar el movimiento
    firstPerson(on) { if (first === on) return; first = on; for (const n of ['face', 'hair', 'frame']) if (meshes[n]) { if (on) { kept[n] = meshes[n].material; meshes[n].material = ghost; } else meshes[n].material = kept[n]; } },
    // Saca el cuello de la ropa: sentado, la cámara queda justo ahí adentro
    open() { for (const n of ['top', 'skin', 'hair']) { const g = meshes[n]?.geometry; if (!g) continue; const p = g.attributes.position, near = (i) => p.getY(i) > 1.4 && abs(p.getX(i)) < 0.135, a = g.index.array, keep = []; for (let i = 0; i < a.length; i += 3) if (!(near(a[i]) || near(a[i + 1]) || near(a[i + 2]))) keep.push(a[i], a[i + 1], a[i + 2]); g.setIndex(keep); } },
    /* o: { gait 0..1 cuánto camina, run 0..1, down 0..1 agachado, light 0..1 linterna en alto, phase, t, tired 0..1, pitch, nod, turn } */
    pose(o) {
      const { gait = 0, run = 0, down = 0, light = 0, phase = 0, t = 0, tired = 0, pitch = 0, nod = 0, turn = 0, back = 0 } = o, breath = sin(t * mix(1.5, 6, tired)) * mix(0.012, 0.055, tired), idle = 1 - gait;
      const A = mix(0.4, 0.78, run) * gait, bias = mix(0.04, 0.3, run) * gait, K = mix(0.85, 1.75, run) * gait, k1 = mix(0.05, 0.28, run); let low = 9;
      for (const [s, k, p] of [['L', 1, phase], ['R', -1, phase + PI]]) {
        const th = -A * sin(p) * (back ? -1 : 1) - bias - down * 1.28 - 0.01 * idle, kn = k1 + K * max(0, cos(p + 0.35)) ** 1.4 + down * (1.95 - 0.35 * gait), sum = th + kn;
        J['th' + s].rotation.set(th, idle * k * -0.05, k * (0.035 * idle + 0.12 * down)); J['sh' + s].rotation.x = kn; const toe = 0.55 * gait * max(0, -sin(p - 0.5)) * mix(0.8, 1.2, run) * (cos(p) < 0.2 ? 1 : 0.5); J['ft' + s].rotation.set(-sum * mix(0.92, 0.7, run) + toe * 0.8 + (down ? down * 0.35 : 0), idle * k * 0.16, 0);
        const foot = -THIGH * cos(th) - SHIN * cos(sum) - 0.09 * cos(sum + J['ft' + s].rotation.x) - 0.1 * max(0, sin(sum + J['ft' + s].rotation.x)); low = min(low, foot);
        const sw = sin(p) * (back ? -1 : 1), ar = mix(0.36, 0.72, run) * gait, l = k < 0 ? light : 0, up = J['up' + s], fo = J['fo' + s];
        up.rotation.set(mix(ar * sw + mix(0.04, 0.16, run) - 0.1 * down - breath * 0.4, -0.98 - pitch * 0.55 + 0.05 * sw * gait, l), mix(0, -0.12, l) + k * -0.05, mix(k * (-0.1 + 0.05 * run + 0.06 * tired), -0.16, l)); fo.rotation.set(mix(-mix(0.2 + 0.18 * gait, 1.72 + 0.28 * sw, run) - 0.5 * down * idle, -0.62 - pitch * 0.35, l), k * mix(0, -0.35, run * (1 - l)), 0); J['ha' + s].rotation.set(l * (0.05 - pitch * 0.1), 0, 0);
      }
      if (hands) { const dt = clock === null ? 0 : min(0.1, max(0, t - clock)); clock = t; flex(dt); }
      J.lamp.rotation.x = mix(run * 0.75, 1.42, light);
      const lean = mix(0.03, 0.2, run) * gait + tired * idle * 0.16 + down * 0.42; J.hips.position.y = -low + run * gait * 0.035 * max(0, sin(phase * 2 + 0.8)); J.hips.position.x = 0.012 * cos(phase) * gait + 0.006 * sin(t * 0.6) * idle;
      J.hips.rotation.set(lean * 0.25, 0.1 * sin(phase) * gait, 0.03 * cos(phase) * gait); J.spine.rotation.set(lean * 0.4 + breath * 0.2, -0.08 * sin(phase) * gait, 0); J.chest.rotation.set(lean * 0.35 - breath * 0.5, -0.12 * sin(phase) * gait * mix(1, 1.5, run) + turn * 0.25, 0); J.neck.rotation.set(-lean * 0.35 + breath * 0.2, turn * 0.3, 0); J.head.rotation.set(-lean * 0.4 + nod, turn * 0.45, 0.012 * sin(t * 0.5) * idle);
      if (other) { // Parada rota: brazos separados y colgando, un hombro caído, la cabeza floja, y tirones secos cada tanto
        const n = t * 2.3, i = floor(n), f = n - i, on = hash(i, 5, 2) > 0.62 ? 1 : 0, snap = on * (f < 0.12 ? f / 0.12 : Math.exp(-(f - 0.12) * 5)) * (1 + 0.35 * sin(t * 70)), dir = hash(i, 1, 9) - 0.5;
        for (const [s, k] of [['L', 1], ['R', -1]]) { J['up' + s].rotation.z += k * (0.3 + (k < 0 ? 0.08 : 0)) * idle; J['up' + s].rotation.x -= 0.06 * idle; J['fo' + s].rotation.x -= (0.22 + (k < 0 ? 0.2 : 0)) * idle + snap * 0.35 * (k < 0 ? 1 : 0.3); J['fo' + s].rotation.z -= k * 0.12 * idle; J['ha' + s].rotation.x = (0.35 + 0.12 * sin(t * 1.3 + k)) * idle - snap * 0.5; }
        J.chest.rotation.z += -0.07 * idle; J.neck.rotation.z = 0.1 * idle + dir * snap * 0.5; J.neck.rotation.x += 0.16 * idle; J.head.rotation.z += 0.2 * idle + dir * snap * 0.9; J.head.rotation.y += dir * snap * 0.7; J.head.rotation.x -= 0.1 * idle - snap * 0.12;
      }
      const c = 1 + breath * 0.35; J.chest.scale.set(1, 1, 1); if (meshes.top) J.spine.scale.set(1, 1, c); J.chest.scale.z = 1; twist(); return now;
    },
    // Sentado en el piso, con las piernas cruzadas y las manos adelante
    floor() { J.hips.position.y = 0.105; J.hips.rotation.set(0, 0, 0); J.spine.rotation.x = 0.2; J.chest.rotation.x = 0.16; const D = v1.set(0, -1, 0); for (const [s, k] of [['L', 1], ['R', -1]]) { J['th' + s].quaternion.setFromUnitVectors(D, v2.set(k * 0.66, -0.03, 0.75).normalize()); J['sh' + s].quaternion.setFromUnitVectors(D, v3.set(k * -0.95, -0.1, k > 0 ? -0.08 : -0.42).normalize().applyQuaternion(q0.copy(J['th' + s].quaternion).invert())); J['ft' + s].rotation.set(0.5, 0, 0); J['up' + s].rotation.set(-0.5, 0, k * 0.02); J['fo' + s].rotation.set(-0.8, k * -0.4, 0); J['ha' + s].rotation.set(0.1, 0, 0); } },
    // Sentado a la mesa: las piernas cuelgan y las manos quedan al borde
    chair() { J.hips.position.y = 0.1; J.hips.rotation.set(0, 0, 0); J.spine.rotation.x = 0.08; J.chest.rotation.x = 0.06; for (const [s, k] of [['L', 1], ['R', -1]]) { J['th' + s].rotation.set(-1.5, k * 0.02, k * 0.08); J['sh' + s].rotation.x = 1.42; J['ft' + s].rotation.set(0.25, 0, 0); J['up' + s].rotation.set(-0.72, 0, k * 0.12); J['fo' + s].rotation.set(-0.95, k * -0.35, 0); J['ha' + s].rotation.set(0.1, 0, 0); } },
    // Sentado al volante: piernas hacia los pedales
    sit() { J.hips.position.y = 0.09; J.hips.rotation.x = -0.24; J.spine.rotation.x = 0.06; J.chest.rotation.x = 0.08; for (const [s, k] of [['L', 1], ['R', -1]]) { J['th' + s].rotation.set(-1.22, k * -0.06, k * 0.1); J['sh' + s].rotation.x = 0.82; J['ft' + s].rotation.x = 0.1; } },
    // Mano izquierda con la llave: on elige qué mano se ve. grip(p, q): dónde está la cabeza de la llave y cómo gira la mano (x pulgar, y muñeca, z palma)
    pinch(on, knob) { want.L = on ? (knob ? POSES.knob : POSES.pinch) : POSES.rest; pace.L = 9; },
    // Las dos manos ocupadas. h: { L, R }, cada una { p: muñeca, q: hacia dónde mira la mano, k: cuánto manda }. En la derecha, x va al revés del pulgar
    hold(h) {
const free = 1 - Math.min(1, h.R.k * 4); for (const s of ['L', 'R']) { const on = h[s].k > 0.02; want[s] = on ? h[s].pose || POSES.soft : s === 'R' ? POSES.fist : POSES.rest; pace[s] = on ? h[s].pace || 13 : 7; } J.lamp.scale.setScalar(free > 0.5 ? 1 : 1e-4);
      for (const s of ['L', 'R']) { const { p, q, k } = h[s], up = J['up' + s], home = s === 'L' ? shoulder : shoulderR; if (k <= 0) { up.position.copy(home); continue; } const fo = J['fo' + s], a = q2.copy(up.quaternion), b = q3.copy(fo.quaternion); 
        // La muñeca dobla hasta donde dobla una de verdad: de ahí en más gira el brazo entero, sin que la mano se despegue de lo que agarra
        const w = q5.copy(q), c = h[s].c || PALM, palm = v4.copy(c).applyQuaternion(q).add(p), at = v5.copy(p); for (let i = 0; i < 4; i++) { api.reach(s, at, h.out ?? 0.7, 0.34); fo.updateWorldMatrix(true, false); v0.copy(rest[s]).applyQuaternion(fo.getWorldQuaternion(q0)).normalize(); v1.set(0, -1, 0).applyQuaternion(w); const bent = v1.angleTo(v0); const most = h[s].bend || BEND; if (bent < most + 0.02) break; q0.setFromUnitVectors(v1, v0); w.premultiply(q1.identity().slerp(q0, 1 - most / bent)); at.copy(c).negate().applyQuaternion(w).add(palm); }
        up.position.lerp(home, 1 - k); up.quaternion.slerpQuaternions(a, q4.copy(up.quaternion), k); fo.quaternion.slerpQuaternions(b, q4.copy(fo.quaternion), k); fo.updateWorldMatrix(true, false); fo.getWorldQuaternion(q0).invert(); J['ha' + s].quaternion.slerp(q0.multiply(q1.copy(w).multiply(s === 'L' ? held.turn : turnR)), k); }
      twist();
    },
    // La mano pivotea sobre la llave para quedar en línea con el brazo
    wristFor(p, q, out, at = PINCH.at) { J.upL.getWorldPosition(v0); v0.y -= 0.12; v0.sub(p).negate(); v1.set(1, 0, 0).applyQuaternion(q); v0.addScaledVector(v1, -v0.dot(v1)).normalize(); v2.set(0, -1, 0).applyQuaternion(q); const a = v2.angleTo(v0); if (a > 0.6) v0.lerpVectors(v2, v0, 0.6 / a).normalize(); q.premultiply(q0.setFromUnitVectors(v2, v0)); return out.copy(at).multiplyScalar(-held.size).applyQuaternion(q).add(p); },
    turnHand(q, k = 1) { J.foL.updateWorldMatrix(true, false); J.foL.getWorldQuaternion(q0).invert(); q1.copy(q).multiply(held.turn); J.haL.quaternion.slerp(q0.multiply(q1), k); twist(); },
    // Lleva la muñeca a un punto del mundo, con el codo hacia abajo y afuera
    // `lean`: si el brazo no llega, adelanta el hombro
    reach(s, target, out = 0.5, lean = false) {
      const up = J['up' + s], fo = J['fo' + s], k = s === 'L' ? 1 : -1, P = J.chest; P.updateWorldMatrix(true, false); const T = P.worldToLocal(v0.copy(target)).sub(s === 'L' ? shoulder : shoulderR), F = FORE * fo.scale.y; { up.position.copy(s === 'L' ? shoulder : shoulderR); if (lean) { up.position.y -= 0.07; T.y += 0.07; } const far = T.length() - UP - F + 0.004; if (lean && far > 0) { up.position.addScaledVector(gap.copy(T).normalize(), min(far, lean === true ? 0.15 : lean)); T.sub(gap.multiplyScalar(min(far, lean === true ? 0.15 : lean))); } } const D = min(T.length(), UP + F - 0.002); T.normalize();
      const a = Math.acos(min(1, max(-1, (UP * UP + D * D - F * F) / (2 * UP * D)))), pole = v1.set(k * out, -1, -0.25); pole.addScaledVector(T, -pole.dot(T)).normalize();
      const d1 = v2.copy(T).multiplyScalar(cos(a)).addScaledVector(pole, sin(a)), d2 = v3.copy(T).multiplyScalar(D).addScaledVector(d1, -UP).normalize(); up.quaternion.copy(q0.setFromUnitVectors(rest[s], d1)); fo.quaternion.setFromUnitVectors(rest[s], d2.applyQuaternion(q1.copy(q0).invert()));
    },
  };
  shoulder.copy(J.upL.position); shoulderR.copy(J.upR.position); held.size = size; held.turn.copy(handTurn(1)); if (hands) flex(0, true);
  api.pinch(false); api.pose({}); return api;
}
function twin(o) { const { roughness, ...p } = o, full = new THREE.MeshStandardMaterial(o), simple = new THREE.MeshLambertMaterial(p); full.userData.simple = simple; simple.userData.full = full; return full; }
const lit = (o) => { const m = twin(o); upright(m); upright(m.userData.simple); return m; }; // el pelo se ilumina igual de los dos lados
// Las mismas herramientas, para piezas sin esqueleto (el auto, los troncos)
const bare = (b) => { const g = build(b); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); return g; };
export const tube = (keys, o) => { const b = bag(); loft(b, keys.map((k) => ({ w: { hips: 1 }, ...k })), o); return bare(b); };
export const sheet = (nu, nv, f) => { const b = bag(); grid(b, nu, nv, (u, v) => ({ w: { hips: 1 }, uv: [u, v], ...f(u, v) })); return bare(b); };
export { noise, around, smooth, mix, hash };
function label() { const [c, g] = canvas(1024, 256); g.fillStyle = '#f4f1ea'; g.font = '800 150px "Trebuchet MS", Arial, sans-serif'; g.textAlign = 'center'; g.fillText('NOCTURNO', 512, 160, 960); g.beginPath(); g.moveTo(40, 190); g.lineTo(984, 178); g.lineTo(930, 214); g.lineTo(60, 224); g.fill(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${hash(i, 1, 1) * 0.4})`; g.fillRect(hash(i, 2, 1) * 1024, hash(i, 3, 1) * 256, 2 + hash(i, 4, 1) * 9, 1.6); } const t = tex(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
