// Piezas grandes hechas por código: el árbol caído que corta el camino y el auto visto de afuera.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tube, noise, around, hash, mix } from './body.js';

const { sin, cos, PI } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);
const lean = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g; };
export const join = (list) => mergeGeometries(list.map((g) => { const o = lean(g.index ? g : g); if (!o.attributes.color) o.setAttribute('color', new THREE.BufferAttribute(new Float32Array(o.attributes.position.count * 3).fill(1), 3)); if (!o.index) o.setIndex([...Array(o.attributes.position.count).keys()]); return o; }));

// Rama que se afina: pasa por los puntos dados
export function limb(points, r0, r1, seg = 8, n = 10, seed = 1, uv = [1, 1]) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : V(...p)))), k = Math.max(3, Math.ceil(n / 2));
  return tube(Array.from({ length: k + 1 }, (_, i) => { const t = i / k, r = mix(r0, r1, t); return { p: c.getPoint(t).toArray(), d: c.getTangent(t).toArray(), r: [r, r] }; }), { n, seg, uv, warp: (th, l) => r0 * 0.16 * around(th, 1.4, l * 3, seed) });
}

/* Un pino arrancado de raíz: corteza con nudos, raíces con tierra, la punta quebrada en astillas,
   ramas con su pinocha y musgo. Va de -x (raíces) a +x (quiebre). */
export function fallenTree(len, r0 = 0.46, r1 = 0.27) {
  const bark = [], wood = [], soil = [], leaf = [], h = (i, k = 1) => hash(i, k, 3), X = (t) => (t - 0.5) * len, Y = (t) => 0.1 * sin(t * 2.6) - 0.05, Z = (t) => 0.14 * sin(t * 3.4 + 0.6), R = (t) => mix(r0, r1, t) + 0.2 * Math.exp(-t * 16);
  const knots = Array.from({ length: 9 }, (_, i) => [0.12 + 0.095 * i + 0.03 * h(i), h(i, 2) * 6.28]);
  bark.push(tube(Array.from({ length: 15 }, (_, i) => { const t = i / 14; return { p: [X(t), Y(t), Z(t)], d: [1, 0, 0], r: [R(t), R(t) * 0.96] }; }), {
    n: 90, seg: 40, uv: [3, 0.8], warp: (th, l) => { const t = l / len; let k = 0; for (const [a, b] of knots) { const d = Math.atan2(sin(th - b), cos(th - b)); k += 0.055 * Math.exp(-(((t - a) * len / 0.13) ** 2) - (d / 0.34) ** 2); } return 0.045 * around(th, 1.5, l * 1.1, 5) + 0.022 * around(th, 4.5, l * 2.2, 9) + 0.012 * Math.abs(sin(th * 9 + 2.5 * around(th, 1, l * 0.8, 2))) + k; },
    tint: (th, l, p) => { const m = Math.max(0, p[1] - Y(l / len)) / r0, g = Math.min(1, Math.max(0, m * 1.5 - 0.35 + 0.6 * around(th, 2, l * 1.6, 4))); return [mix(1, 0.62, g), mix(0.94, 0.95, g), mix(0.88, 0.42, g)]; } }));
  // Quiebre: corazón claro y astillas largas
  const E = V(X(1), Y(1), Z(1)); wood.push(tube([[-0.02, r1 * 1.0], [0.04, r1 * 0.9], [0.1, r1 * 0.55], [0.13, 0.01]].map(([x, r]) => ({ p: [E.x + x, E.y, E.z], d: [1, 0, 0], r: [r, r] })), { n: 14, seg: 30, uv: [2, 1], warp: (th, l) => 0.05 * around(th, 5, l * 5, 3), tint: () => [1.5, 1.2, 0.85] }));
  for (let i = 0; i < 34; i++) { const a = h(i) * 6.28, q = Math.sqrt(h(i, 2)) * r1 * 0.98, l = 0.12 + 0.5 * h(i, 4) ** 2, w = 0.018 + 0.03 * h(i, 5), g = new THREE.ConeGeometry(w, l, 5, 2).scale(1, 1, 0.45).rotateX(a).rotateZ(-PI / 2 + (h(i, 6) - 0.5) * 0.35); g.translate(E.x + l * 0.38, E.y + cos(a) * q, E.z + sin(a) * q); const o = i % 4 ? wood : bark; g.setAttribute('color', new THREE.Float32BufferAttribute(Array(g.attributes.position.count).fill([0.6, 0.47, 0.33].map((v) => v * (0.7 + 0.5 * h(i, 7)))).flat(), 3)); o.push(g); }
  // Raíces abiertas en abanico, con el pan de tierra
  const B = V(X(0), Y(0), Z(0));
  for (let i = 0; i < 17; i++) { const a = (i / 17) * 6.28 + h(i) * 0.3, l = 0.75 + 0.85 * h(i, 2), y = cos(a), z = sin(a), k = (h(i, 3) - 0.5) * 0.7, y2 = Math.max(-0.42, y * (r0 + l * 0.9) - 0.12); bark.push(limb([B.clone().add(V(0.35, y * r0 * 0.62, z * r0 * 0.62)), B.clone().add(V(-0.08, y * (r0 + 0.12), z * (r0 + 0.12))), B.clone().add(V(-0.22 + k * 0.4, Math.max(-0.4, y * (r0 + l * 0.5)), z * (r0 + l * 0.55) + k * 0.2)), B.clone().add(V(-0.12 + k, y2, z * (r0 + l * 0.92) + k * 0.5))], 0.13 + 0.05 * h(i, 5), 0.018, 8, 14, i, [1, 0.6]));
    for (let j = 0; j < 2; j++) { const p = B.clone().add(V(-0.2 + k * 0.4, Math.max(-0.38, y * (r0 + l * 0.48)), z * (r0 + l * 0.5))); bark.push(limb([p, p.clone().add(V(-0.16 - 0.1 * h(i, j), 0.1 * (h(j, i) - 0.4) + y * 0.14, z * 0.22 + 0.16 * (j - 0.5))), p.clone().add(V(-0.2 - 0.3 * h(i, j + 7), y * 0.26 - 0.14, z * 0.36 + 0.4 * (j - 0.5)))], 0.035, 0.008, 5, 8, i + j)); } }
  soil.push(tube([[0.28, 0.4], [0.05, 0.62], [-0.12, 0.66], [-0.26, 0.44], [-0.3, 0.02]].map(([x, r]) => ({ p: [B.x + x, B.y - 0.02, B.z], d: [1, 0, 0], r: [r, r] })), { n: 22, seg: 34, uv: [2, 1], warp: (th, l) => 0.13 * around(th, 2.2, l * 4, 6) + 0.05 * around(th, 6, l * 9, 1) }));
  // Ramas: las de arriba enteras, algunas partidas, con pinocha
  const card = (p, dir, w, l, roll) => { const g = new THREE.PlaneGeometry(w, l, 1, 3).translate(0, l * 0.42, 0), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, -0.12 * (P.getY(i) / l) ** 2 * l); g.rotateY(roll).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize())).translate(p.x, p.y, p.z); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(P.count).fill([-0.45, 0.62, 0.64]).flat(), 3)); leaf.push(g); };
  knots.forEach(([t, th], i) => {
    const up = -cos(th) > -0.2 ? 1 : 0.35, dir = V((h(i, 3) - 0.25) * 2.2, Math.abs(cos(th)) * 0.34 * up + 0.05, (i % 2 ? 1 : -1) * (0.45 + 0.8 * h(i, 8))).normalize(), p = V(X(t), Y(t), Z(t)).addScaledVector(V(0, Math.max(0.1, Math.abs(cos(th))), (i % 2 ? 0.5 : -0.5)).normalize(), R(t) * 0.7), whole = i % 3 !== 1, l = whole ? 1.3 + 1.1 * h(i, 4) : 0.3 + 0.3 * h(i, 5), a = p.clone().addScaledVector(dir, l * 0.5).add(V(0, 0.12, 0)), b = p.clone().addScaledVector(dir, l).add(V(0.1, -0.25 - 0.4 * h(i, 6), 0));
    bark.push(limb([p, a, b], 0.065 + 0.03 * h(i, 7), whole ? 0.014 : 0.035, 8, 12, i, [1, 0.8])); if (!whole) return;
    for (let j = 0; j < 4; j++) { const q = p.clone().lerp(b, 0.38 + j * 0.17), s = dir.clone().add(V((j % 2 ? 1 : -1) * (0.7 + 0.5 * h(i, j)), -0.1 - 0.45 * h(j, i), (h(i, j + 2) - 0.5) * 1.1)).normalize(), e = q.clone().addScaledVector(s, 0.42 + 0.3 * h(i, j + 3)); bark.push(limb([q, q.clone().lerp(e, 0.5).add(V(0, 0.04, 0)), e], 0.02, 0.006, 5, 6, j)); card(q.clone().lerp(e, 0.25), s, 1.0, 1.35, h(j, i) * 3); card(q.clone().lerp(e, 0.4), s, 0.9, 1.15, h(j, i) * 3 + 1.5); }
    card(b.clone().lerp(a, 0.3), dir, 1.1, 1.5, 0.4);
  });
  return { bark: join(bark), wood: join(wood), soil: join(soil), leaf: join(leaf) };
}

/* Un sedán de los noventa, de afuera. Mira hacia -z. Devuelve geometrías por material. */
export function sedan() {
  const Z = (z, y, rx, ry, e = 3.6) => ({ p: [0, y, z], d: [0, 0, 1], r: [rx, ry], e });
  const paint = [tube([Z(-2.26, 0.6, 0.6, 0.08), Z(-2.22, 0.6, 0.76, 0.17), Z(-2.05, 0.61, 0.84, 0.23), Z(-1.4, 0.63, 0.88, 0.28), Z(-0.9, 0.65, 0.89, 0.305), Z(0.6, 0.66, 0.89, 0.31), Z(1.5, 0.66, 0.88, 0.31), Z(2.0, 0.65, 0.84, 0.28), Z(2.2, 0.64, 0.78, 0.2), Z(2.24, 0.63, 0.6, 0.1)], { n: 60, seg: 52, warp: (th, l, o) => { const x = Math.abs(sin(th)), a = Math.min(Math.abs(o[2] + 1.35), Math.abs(o[2] - 1.35)); return -0.04 * Math.exp(-((a / 0.34) ** 4)) * x * (cos(th) < 0 ? 0 : 1) + 0.012 * Math.exp(-(((cos(th) - 0.1) / 0.09) ** 2)) * x; } })];
  const Y = (y, z, rx, rz) => ({ p: [0, y, z], r: [rx, rz], e: 3.2 });
  const glass = [tube([Y(0.86, 0.32, 0.8, 1.42), Y(0.95, 0.3, 0.785, 1.3), Y(1.18, 0.26, 0.7, 1.0), Y(1.36, 0.24, 0.62, 0.78)], { n: 16, seg: 56 })];
  paint.push(tube([Y(1.34, 0.24, 0.635, 0.8), Y(1.375, 0.24, 0.62, 0.78), Y(1.41, 0.24, 0.5, 0.62), Y(1.425, 0.24, 0.02, 0.02)], { n: 14, seg: 56 }));
  const bar = (a, b, w) => { const p = V(...a), q = V(...b), g = new THREE.BoxGeometry(w, p.distanceTo(q), 0.05); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize())); const m = p.add(q).multiplyScalar(0.5); return g.translate(m.x, m.y, m.z); };
  const dark = [], chrome = [], light = [], red = [];
  for (const k of [-1, 1]) {
    paint.push(bar([k * 0.71, 0.9, -0.93], [k * 0.565, 1.37, -0.42], 0.07), bar([k * 0.795, 0.9, 0.32], [k * 0.63, 1.37, 0.3], 0.08), bar([k * 0.7, 0.9, 1.55], [k * 0.56, 1.37, 0.9], 0.11));
    paint.push(tube([[-0.86, 0.02], [-0.82, 0.07], [-0.74, 0.075], [-0.7, 0.05]].map(([z, r]) => ({ p: [k * 0.99, 0.98, z], d: [0, 0, 1], r: [r * 1.35, r], e: 2.6 })), { n: 8, seg: 16 }));
    for (const z of [-1.35, 1.35]) { dark.push(new THREE.TorusGeometry(0.235, 0.085, 12, 30).scale(1, 1, 1.25).rotateY(PI / 2).translate(k * 0.79, 0.315, z)); chrome.push(new THREE.CylinderGeometry(0.17, 0.19, 0.05, 24).rotateZ(PI / 2).translate(k * 0.85, 0.315, z)); for (let i = 0; i < 5; i++) dark.push(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 8).rotateZ(PI / 2).translate(k * 0.855, 0.315 + 0.1 * cos(i * 1.257), z + 0.1 * sin(i * 1.257))); }
    light.push(new THREE.SphereGeometry(1, 16, 10).scale(0.15, 0.075, 0.06).translate(k * 0.62, 0.68, -2.17)); red.push(new THREE.SphereGeometry(1, 14, 8).scale(0.17, 0.07, 0.05).translate(k * 0.6, 0.74, 2.2)); chrome.push(new THREE.BoxGeometry(0.02, 0.02, 0.16).translate(k * 0.9, 0.8, 0.12));
  }
  for (const z of [-2.22, 2.2]) dark.push(tube([[-0.86, 0.03], [-0.8, 0.075], [0, 0.085], [0.8, 0.075], [0.86, 0.03]].map(([x, r]) => ({ p: [x, 0.42, z + Math.sign(z) * -0.12 * (x / 0.86) ** 4 * 1.6], d: [1, 0, 0], r: [r, r] })), { n: 24, seg: 14 }));
  dark.push(new THREE.BoxGeometry(0.82, 0.11, 0.05).translate(0, 0.67, -2.235)); for (let i = 0; i < 4; i++) chrome.push(new THREE.BoxGeometry(0.8, 0.007, 0.02).translate(0, 0.63 + i * 0.027, -2.265)); chrome.push(new THREE.BoxGeometry(0.32, 0.12, 0.012).translate(0, 0.56, 2.25));
  dark.push(new THREE.BoxGeometry(1.62, 0.2, 3.9).translate(0, 0.34, 0));
  return { paint: join(paint), glass: join(glass), dark: join(dark), chrome: join(chrome), light: join(light), red: join(red) };
}

// La linterna suelta, acostada en el piso: mira hacia +z
export function lampModel() {
  const cyl = (r0, r1, l, z) => new THREE.CylinderGeometry(r1, r0, l, 22).rotateX(PI / 2).translate(0, 0, z);
  return { body: join([cyl(0.0145, 0.0145, 0.15, 0.01), cyl(0.0155, 0.0155, 0.012, -0.066), cyl(0.0145, 0.0235, 0.026, 0.098), cyl(0.0235, 0.0235, 0.026, 0.124)]), lens: cyl(0.02, 0.02, 0.002, 0.1375) };
}

// Rama seca que se desprende: el quiebre claro, ramitas y un poco de pinocha
export function brokenBranch() {
  const bark = [limb([[-1.7, 0, 0], [-0.7, 0.09, 0.05], [0.4, 0.02, -0.04], [1.7, 0.16, 0.06]], 0.1, 0.03, 12, 22, 4, [1, 1])], wood = [], leaf = [];
  for (let i = 0; i < 9; i++) { const g = new THREE.ConeGeometry(0.02 + 0.012 * hash(i, 1, 1), 0.16 + 0.2 * hash(i, 2, 1), 5).rotateZ(PI / 2 + (hash(i, 3, 1) - 0.5) * 0.3); const a = i * 2.4; g.translate(-1.76 - 0.05 * hash(i, 4, 1), cos(a) * 0.05, sin(a) * 0.05); wood.push(g); }
  for (let i = 0; i < 11; i++) { const x = -0.9 + i * 0.25, k = i % 2 ? 1 : -1, l = 0.35 + 0.5 * hash(i, 5, 1), y = 0.05 + (hash(i, 6, 1) - 0.35) * 0.5, e = [x + l * 0.7, y + 0.1, k * l]; bark.push(limb([[x, 0.05, 0], [x + l * 0.3, y * 0.6 + 0.06, k * l * 0.45], e], 0.026, 0.006, 6, 8, i)); if (i % 3 !== 1) for (const r of [0.3, 1.8]) { const g = new THREE.PlaneGeometry(0.55, 0.85).translate(0, 0.3, 0).rotateY(r).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(0.7, 0.1, k).normalize())).translate((x + e[0]) / 2, e[1] * 0.8, e[2] * 0.6); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(4).fill([0, 0.7, 0.7]).flat(), 3)); leaf.push(g); } }
  return { bark: join(bark), wood: join(wood), leaf: join(leaf) };
}
