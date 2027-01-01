// Brazos y manos articulados. La malla y el relieve se esculpieron en Blender (src/brazo); acá van el esqueleto de los
// dedos, las posturas y el cálculo de cada agarre: la palma se acerca hasta tocar y cada falange cierra hasta apoyar.
// Ejes de la mano: muñeca en el origen, dedos a -y, palma a +z y pulgar a +x (la izquierda; la derecha es su espejo).
import * as THREE from 'three';
import { JOINTS, NAILS, MESH } from './brazo/malla.js';
import skinURL from './brazo/piel.webp';
import reliefURL from './brazo/relieve.webp';

const V = (x, y, z) => new THREE.Vector3(x, y, z), { min, max, abs, hypot } = Math, clamp = (x) => min(1, max(0, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const BONES = Array.from({ length: 15 }, (_, i) => 'd' + i); // d0 a d2 es el pulgar; después índice, mayor, anular y meñique
const P = JOINTS.map((f) => f.map((p) => V(...p))), UP = NAILS.map((u) => V(...u));
// Bisagra de cada dedo: gira la punta hacia la palma
const HINGE = P.map((f, i) => { const d = f[3].clone().sub(f[1]).normalize(); return UP[i].clone().cross(d).normalize(); }), ACROSS = V(0, -1, 0.15).normalize(), SPREAD = V(0, 0, 1);
const R = [[0.0115, 0.0095, 0.0078], [0.0092, 0.0078, 0.0066], [0.0094, 0.008, 0.0067], [0.009, 0.0076, 0.0064], [0.0078, 0.0067, 0.0057]];

/* Una postura son 20 números: por dedo, tres flexiones y cuánto se abre. En el pulgar el cuarto lo lleva delante de la palma */
const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), v0 = V(0, 0, 0);
export const turn = (pose, i, j, out) => { out.setFromAxisAngle(HINGE[i], pose[i * 4 + j]); if (!j && pose[i * 4 + 3]) out.premultiply(q1.setFromAxisAngle(i ? SPREAD : ACROSS, pose[i * 4 + 3])); return out; };
const chain = (pose, i) => { const q = new THREE.Quaternion(), out = [P[i][0].clone()]; for (let j = 0; j < 3; j++) { q.multiply(turn(pose, i, j, q0)); out.push(v0.copy(P[i][j + 1]).sub(P[i][j]).applyQuaternion(q).add(out[j]).clone()); } return out; };
const open = (c = 0, t = 0, across = 0) => { const a = [t, t, t, across]; for (let i = 0; i < 4; i++) { const k = c * (0.9 + 0.12 * i); a.push(k * 0.8, k * 1.1, k * 0.6, [-0.05, 0, 0.04, 0.07][i] * (1 - c)); } return a; };
const PALM = []; for (const x of [-0.03, -0.015, 0, 0.015, 0.028]) for (const y of [-0.045, -0.06, -0.075, -0.088]) PALM.push(V(x, y, y < -0.07 ? 0.0125 : 0.0135 - 0.1 * max(0, 0.02 - abs(x)))); for (const y of [-0.02, -0.035, -0.05]) PALM.push(V(0.022, y, 0.0225), V(-0.024, y, 0.019));
/* El pulgar alrededor de algo ancho: se abre hacia afuera y va por delante, hasta apoyar del lado de enfrente de los dedos */
function around(pose, g, keep, far = () => 0) {
  const t = [...pose], q = V(0, 0, 0); let best = 9;
  for (let o = 0; o <= 1.5; o += 0.1) for (let u = -0.7; u <= 0.5; u += 0.1) for (const w of [0, 0.2, 0.4, 0.7]) for (const e of [0, 0.3, 0.7]) { t.splice(0, 4, u, w, e, o); const c = chain(t, 0); let deep = 0; for (let n = 0; n < 3; n++) for (const k of [0.3, 0.65, 1]) deep += max(0, R[0][n] - 0.0004 - g(q.copy(c[n]).lerp(c[n + 1], k))); const s = 1.5 * abs(g(c[3]) - R[0][2]) + 3 * deep + far(c[3]) + 0.0012 * (abs(u) + 0.5 * w + 0.4 * e) + 0.0006 * o; if (s < best) { best = s; keep = [u, w, e, o]; } }
  return keep;
}
/* Cierra la mano sobre una forma. f(p) es la distancia a la forma, en los ejes de la mano. Devuelve la postura y cuánto hay que
   correr la mano hacia la palma para que apoye. slide: false la deja donde está */
export function grasp(f, { slide = true, from = open(0.08, 0, 0), across = 1.05, limit = [1.45, 1.7, 1.05], gap = 0.0006, lead = 1 } = {}) {
  let z = 0; if (slide) { z = -0.12; const hit = () => PALM.some((p) => f(v0.copy(p).setZ(p.z + z)) < gap); while (z < 0.08 && !hit()) z += 0.001; if (z >= 0.08) z = 0; }
  const pose = [...from], g = (p) => f(v0.copy(p).setZ(p.z + z)), a = V(0, 0, 0), touch = (i, j) => { const c = chain(pose, i); for (let n = j; n < 3; n++) for (const t of [0.35, 0.7, 1]) { if (n === 2 && t === 1) { a.copy(c[3]); } else a.copy(c[n]).lerp(c[n + 1], t); if (g(a) < R[i][n] + gap) return true; } return false; };
  for (let i = 4; i >= 0; i--) {
    if (!i) { // El pulgar busca solo: que la yema apoye, sin atravesar nada y lo más enfrente de los dedos que pueda
      let best = 9, keep = [0, 0.1, 0.1, 0]; for (let o = 0; o <= across; o += 0.15) for (const u of [-0.25, 0, 0.25, 0.5]) for (const w of [0, 0.25, 0.5, 0.8]) for (const e of [0, 0.3, 0.7]) { pose.splice(0, 4, u, w, e, o); const c = chain(pose, 0), d = g(c[3]) - R[0][2]; if (d < -0.0005 || d - 0.012 * o > best) continue; let in0 = 0; for (const [n, t] of [[0, 0.6], [0, 1], [1, 0.5], [1, 1], [2, 0.5]]) in0 = min(in0, g(a.copy(c[n]).lerp(c[n + 1], t)) - R[0][n] * 0.9); if (in0 < -0.002) continue; const q = d - 0.012 * o + 0.003 * abs(u) + 0.002 * (w + e); if (q < best) { best = q; keep = [u, w, e, o]; } } if (best === 9) keep = around(pose, g, keep); pose.splice(0, 4, ...keep); continue; }
    const lock = [0, 0, 0], rate = [0.03 * lead, 0.036, 0.021], top = limit; for (let n = 0; n < 90; n++) for (let j = 0; j < 3; j++) { const k = i * 4 + j; if (lock[j]) continue; pose[k] += rate[j]; if (pose[k] > top[j] || touch(i, j)) { pose[k] -= rate[j]; lock[j] = 1; if (pose[k] + rate[j] <= top[j]) for (let m = 0; m < j; m++) lock[m] = 1; } }
  }
  return { pose, z };
}
// Formas para agarrar
export const rod = (r, y = -0.079, z = 0) => (p) => hypot(p.y - y, p.z - z) - r; // barra que cruza la palma
export const ball = (r, y = -0.083, x = 0.004) => (p) => hypot(p.x - x, p.y - y, p.z) - r;

const cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
// Barra (mangos, manija, linterna). at: por dónde pasa su eje, visto desde la muñeca
// slant: cuánto cruza en diagonal la palma (así se agarra un cuchillo: la hoja sigue la línea del antebrazo)
export const onRod = (r, slant = 0) => once('rod' + r + '/' + slant, () => { const s = Math.sin(slant), c = Math.cos(slant), { pose, z } = grasp(slant ? (p) => hypot(p.x * s + (p.y + 0.079) * c, p.z) - r : rod(r)); return { pose, at: V(0, -0.079, -z) }; });
/* Cubierto de mesa: el mango cruza en diagonal desde el talón de la palma y sale por la yema del índice, que lo empuja de arriba */
export const TABLE = once('table', () => { const r = 0.0042, index = [0.3, 0.34, 0.16, 0.02], t = [0.1, 0.2, 0.2, 0.3, ...index], c = chain(t, 1), a = V(-0.008, -0.05, 0.0165 + r), pad = c[3].clone().lerp(c[2], 0.4), along = pad.clone().sub(a).normalize(), down = V(0, 0, 1).addScaledVector(along, -along.z).normalize(); pad.addScaledVector(down, R[1][2] + r);
  const T = pad.clone().sub(a).normalize(), w = V(0, 0, 0), { pose } = grasp((p) => { w.copy(p).sub(a); const k = w.dot(T); return w.addScaledVector(T, -k).length() - r; }, { slide: false, from: open(0.12, 0, 0), limit: [1.25, 1.6, 1] }); pose.splice(4, 4, ...index);
  const O = V(-1, 0, 0).addScaledVector(T, T.x).normalize(), N = T.clone().cross(O); if (N.z < 0) N.negate(); return { pose, at: a.clone().lerp(pad, 0.38), f: [-T.y, -O.y, -N.y], p: [T.z, O.z, N.z] }; });
// Botella: más metida en la palma que un mango, para que los dedos den la vuelta
export const onBottle = (r) => once('bottle' + r, () => { const { pose, z } = grasp(rod(r, -0.066)); return { pose, at: V(0, -0.066, -z) }; });
/* Vaso: los dedos lo rodean por atrás y el pulgar cierra por adelante, con un poco de aire en la palma. Abajo es más angosto.
   size: tamaño de la mano, porque en la de un chico el mismo vaso es más grande. at: a GLASS de alto, en el eje */
export const GLASS = 0.06;
export const onGlass = (size) => once('glass' + size.toFixed(2), () => { const y = -0.09, rad = (x) => (0.0338 + max(-0.0035, min(0.003, x * size * 0.06))) / size, side = grasp((p) => hypot(p.y - y, p.z) - rad(p.x)).z - 0.0165, f = (p) => hypot(p.y - y, p.z + side) - rad(p.x);
  const { pose } = grasp(f, { slide: false, limit: [1.3, 1.6, 0.95] }); pose.splice(0, 4, ...around(pose, f, [0, 0.1, 0.1, 0], (p) => 0.25 * max(0, 0.02 - p.z - side) + 0.12 * max(0, p.x * size - 0.03))); return { pose, at: V(0, y, -side), open: pose.map((v, i) => (i % 4 === 3 ? v : i < 4 ? (i ? 0 : v) : v * 0.45)) }; });
export const onBall = (r) => once('ball' + r, () => { const { pose, z } = grasp(ball(r), { across: 0.9 }); return { pose, at: V(0.004, -0.083, -z) }; });
/* Pellizco: yema del pulgar contra el costado del índice. at: el punto entre las dos */
export const PINCH = once('pinch', () => { const pose = [...open(0.95, 0, 0)]; pose.splice(4, 4, 0.72, 1.12, 0.5, 0); let best = 9, keep = null; for (let o = 0; o <= 1.2; o += 0.06) for (let a = -0.2; a <= 0.5; a += 0.07) for (let b = 0; b <= 0.8; b += 0.1) { const t = [a, b, 0.25, o]; pose.splice(0, 4, ...t); const c = chain(pose, 0), d = chain(pose, 1), tip = c[3].clone().lerp(c[2], 0.15), side = d[3].clone().lerp(d[2], 0.45), e = abs(tip.distanceTo(side) - 0.0155) + 0.25 * max(0, side.x - tip.x + 0.006) + 0.0012 * abs(a) + 0.0008 * b; if (e < best) { best = e; keep = [t, tip.lerp(side, 0.5)]; } } pose.splice(0, 4, ...keep[0]); return { pose, at: keep[1] }; });
// Con las yemas: el pulgar de un lado, los otros dedos del otro, y la cosa entre medio (huevos, salero, papas)
export const onTips = (r) => once('tips' + r, () => { let best = 9, keep = null; for (let c = 0.45; c <= 1; c += 0.05) { const pose = open(c, 0, 0); for (let i = 1; i < 5; i++) { pose[i * 4 + 1] *= 0.8; pose[i * 4 + 3] = 0; } const tips = [1, 2, 3].map((i) => chain(pose, i)).map((f) => f[3].clone().lerp(f[2], 0.2)), M = tips[0].clone().multiplyScalar(0.4).addScaledVector(tips[1], 0.45).addScaledVector(tips[2], 0.15);
  for (let o = 0.3; o <= 1.3; o += 0.1) for (const u of [-0.2, 0, 0.2, 0.4]) for (const w of [0.15, 0.4, 0.7, 1]) { const t = [u, w, 0.25, o]; pose.splice(0, 4, ...t); const f = chain(pose, 0), T = f[3].clone().lerp(f[2], 0.2), d = T.distanceTo(M), at = T.clone().lerp(M, 0.5), e = abs(d - 2 * r - 0.0138) + 0.35 * abs(at.y - (T.y + M.y) / 2) + 0.1 * abs(T.x - M.x) + 0.02 * abs(c - 0.68) + 0.002 * abs(w - 0.5) + 0.35 * max(0, r + 0.014 - at.z); if (e < best) { best = e; keep = { pose: [...pose], at }; } } } return keep; });
export const KNOB = onBall(0.031);
export const POSES = { rest: open(0.42, 0.14, 0.25), wide: open(0.1, 0, 0.1), soft: open(0.26, 0.08, 0.35), fist: onRod(0.0155).pose, pinch: PINCH.pose, knob: KNOB.pose };

let made = null; function source() { if (made) return made; const { n, i, lo, hi, d } = MESH, raw = Uint8Array.from(atob(d), (c) => c.charCodeAt(0)).buffer; let at = 0; const take = (T, k) => { const a = new T(raw, at, k); at += k * T.BYTES_PER_ELEMENT; return a; }; const p = take(Uint16Array, n * 3), uv = take(Uint16Array, n * 2), idx = take(Uint16Array, i), nor = take(Int8Array, n * 3), si = take(Uint8Array, n * 4), sw = take(Uint8Array, n * 4);
  return (made = { n, idx, pos: Float32Array.from(p, (v, k) => lo[k % 3] + ((hi[k % 3] - lo[k % 3]) * v) / 65535), uv: Float32Array.from(uv, (v) => v / 65535), nor: Float32Array.from(nor, (v) => v / 127), si, sw: Float32Array.from(sw, (v) => v / 255) }); }
/* La malla puesta en un cuerpo. m pasa de los ejes de la mano a los del cuerpo; weigh(y) reparte entre los huesos del brazo;
   finger(i) es el hueso de cada falange; fore es el largo del antebrazo y top hasta dónde llega la piel */
export function armGeometry({ m, size = 1, fore = 0.255, top = 1, weigh, finger }) {
  const s = source(), flip = m.determinant() < 0, nm = new THREE.Matrix3().getNormalMatrix(m), pos = [], nor = [], si = [], sw = [], v = V(0, 0, 0), stretch = (y) => y + (fore / size - 0.262) * smooth(0.03, 0.262, y);
  for (let i = 0; i < s.n; i++) { const y = stretch(s.pos[i * 3 + 1]); v.set(s.pos[i * 3], y, s.pos[i * 3 + 2]).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromArray(s.nor, i * 3).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
    const w = {}; for (let k = 0; k < 4; k++) { const b = s.si[i * 4 + k], a = s.sw[i * 4 + k]; if (!a) continue; if (b) w[finger(b - 1)] = (w[finger(b - 1)] || 0) + a; else { const q = weigh(y * size); for (const n in q) w[n] = (w[n] || 0) + q[n] * a; } }
    const e = Object.entries(w).filter((x) => x[1] > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4), t = e.reduce((a, x) => a + x[1], 0); for (let k = 0; k < 4; k++) { si.push(e[k] ? +e[k][0] : 0); sw.push(e[k] ? e[k][1] / t : 0); } }
  const idx = []; for (let i = 0; i < s.idx.length; i += 3) { const [a, b, c] = [s.idx[i], s.idx[i + 1], s.idx[i + 2]]; if (max(s.pos[a * 3 + 1], s.pos[b * 3 + 1], s.pos[c * 3 + 1]) > top) continue; flip ? idx.push(a, c, b) : idx.push(a, b, c); }
  return { pos, nor, uv: [...s.uv], si, sw, idx };
}
export const jointAt = (i, j) => P[i][j];
let maps = null; export function skinMaps() { if (maps) return maps; const L = new THREE.TextureLoader(), map = L.load(skinURL), normalMap = L.load(reliefURL); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = normalMap.anisotropy = 8; return (maps = { map, normalMap, normalScale: new THREE.Vector2(1.25, 1.25) }); } // el mapa guarda el tono dividido 1,5
