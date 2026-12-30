// Piezas grandes hechas por código: el árbol caído que corta el camino y el auto visto de afuera.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tube, noise, around, hash, mix } from './body.js';

const { sin, cos, abs, max, PI } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);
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

// La linterna suelta, acostada en el piso: mira hacia +z
export function lampModel() {
  const cyl = (r0, r1, l, z) => new THREE.CylinderGeometry(r1, r0, l, 22).rotateX(PI / 2).translate(0, 0, z);
  return { body: join([cyl(0.0145, 0.0145, 0.15, 0.01), cyl(0.0155, 0.0155, 0.012, -0.066), cyl(0.0145, 0.0235, 0.026, 0.098), cyl(0.0235, 0.0235, 0.026, 0.124)]), lens: cyl(0.02, 0.02, 0.002, 0.1375) };
}

// Rama seca que se desprende: el quiebre claro, ramitas y un poco de pinocha
// Tronco parado: raíces que se abren al pie y un contorno irregular. Va de y = -0.6 a h.
export function trunkShape(low, high, h, seg = 18, turns = 2) {
  const rows = 14, g = new THREE.CylinderGeometry(1, 1, 1, seg, rows, true), p = g.attributes.position, u = g.attributes.uv, foot = low / 1.2;
  for (let i = 0; i < p.count; i++) { const k = (p.getY(i) + 0.5) ** 2.3, y = -0.6 + (h + 0.6) * k, th = Math.atan2(p.getX(i), p.getZ(i)), up = max(0, y) / foot, f = Math.exp(-up * 0.75), root = max(0, 0.5 + 0.5 * cos(th * 5 + 1.3 * sin(th * 2 + low * 9))) ** 1.6; const r = mix(low, high, max(0, y) / h) * (1 + f * (0.16 + 0.62 * root) + 0.035 * sin(th * 3 + y * 0.7) + 0.02 * sin(th * 7 - y * 1.9)); p.setXYZ(i, sin(th) * r, y, cos(th) * r); u.setXY(i, u.getX(i) * turns, max(0, y) / 2.1); }
  g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j <= rows; j++) { const a = j * (seg + 1), b = a + seg, v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); for (const k of [a, b]) N.setXYZ(k, v.x, v.y, v.z); } return g;
}

/* Una camioneta de campo de los cincuenta, abandonada hace décadas: chapa clara comida por el óxido, sin un faro,
   vidrios rotos, ruedas desinfladas y la caja llena de yuyos. Mira hacia -z. */
export function pickup() {
  const L = { shell: [], dark: [], rubber: [], chrome: [], glass: [], wood: [] }, box = (k, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => L[k].push(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z));
  const slab = (pts, w, bevel, x = 0, holes = []) => { const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))); for (const h of holes) s.holes.push(new THREE.Path(h.map(([z, y]) => new THREE.Vector2(z, y)))); return new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 10 }).translate(0, 0, -w / 2 + bevel).rotateY(-PI / 2).translate(x, 0, 0); };
  const arc = (z, y, rz, ry, a, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [z + cos(t) * rz, y + sin(t) * ry]; });
  // Trompa redondeada, cabina y caja
  L.shell.push(slab([[-0.62, 0.6], [-0.62, 1.2], ...arc(-1.55, 0.92, 0.62, 0.3, PI * 0.42, PI), [-2.17, 0.6]], 1.02, 0.09));
  const door = [[-0.5, 1.26], [-0.32, 1.66], [0.18, 1.68], [0.2, 1.26]]; for (const k of [-1, 1]) L.shell.push(slab([[-0.7, 0.58], [-0.7, 1.2], ...arc(-0.02, 1.52, 0.44, 0.3, PI * 0.86, PI * 0.5, 6), ...arc(0.12, 1.5, 0.28, 0.32, PI * 0.5, 0, 6), [0.4, 0.58]], 0.09, 0.03, k * 0.76, [door]));
  L.shell.push(slab([...arc(-0.02, 1.52, 0.46, 0.31, PI * 0.8, PI * 0.5, 6), ...arc(0.12, 1.5, 0.3, 0.33, PI * 0.5, PI * 0.12, 6), [0.2, 1.7], [-0.25, 1.72]], 1.5, 0.05)); box('shell', 1.5, 0.66, 0.06, 0, 0.94, 0.38); box('shell', 1.46, 0.2, 0.06, 0, 1.68, 0.36); box('dark', 1.44, 0.1, 1.05, 0, 0.62, -0.15); box('dark', 1.3, 0.42, 0.2, 0, 1.0, 0.2, -0.18); L.dark.push(new THREE.TorusGeometry(0.17, 0.015, 8, 22).rotateX(-0.9).translate(0.36, 1.22, -0.34));
  for (const x of [-0.72, 0.72]) box('shell', 0.07, 0.5, 0.05, x, 1.44, -0.56, 0.42);
  for (const k of [-1, 1]) box('shell', 0.06, 0.46, 1.95, k * 0.7, 1.0, 1.42, 0, 0, k * 0.03); box('shell', 1.4, 0.46, 0.05, 0, 1.0, 0.46); box('shell', 1.38, 0.05, 0.46, 0.02, 0.7, 2.62, 0.35, 0, 0.05); for (let i = 0; i < 7; i++) if (i !== 4) box('wood', 0.17, 0.035, 1.9, -0.57 + i * 0.19, 0.78, 1.42, 0, 0, hash(i, 2, 5) * 0.05);
  // Guardabarros inflados y ruedas en el piso
  for (const k of [-1, 1]) for (const [z, y, front] of [[-1.5, 0.5, 1], [1.5, 0.5, 0]]) {
    const n = 18, m = 10, g = new THREE.PlaneGeometry(1, 1, n, m), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, t = -0.12 + u * (PI + 0.24), w = v * PI * 0.5, r = 0.47 + 0.1 * sin(w); p.setXYZ(i, k * (0.56 + 0.4 * sin(w) ** 0.8), y - 0.06 + sin(t) * r * (0.92 + 0.08 * cos(w)) - 0.07 * (1 - cos(w * 2)) * 0.5, z + cos(t) * r * (front ? 1.12 : 1.05)); } if (k < 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const q = a[i]; a[i] = a[i + 1]; a[i + 1] = q; } } g.computeVertexNormals(); L.shell.push(g);
    const flat = new THREE.TorusGeometry(0.27, 0.105, 12, 28).rotateY(PI / 2); { const q = flat.attributes.position; for (let i = 0; i < q.count; i++) { const yy = q.getY(i); if (yy < -0.24) { q.setY(i, -0.24 + (yy + 0.24) * 0.25); q.setX(i, q.getX(i) * 1.35); } } flat.computeVertexNormals(); } L.rubber.push(flat.translate(k * 0.78, 0.27, z)); L.chrome.push(new THREE.SphereGeometry(0.2, 16, 8, 0, PI * 2, 0, PI / 2).scale(1, 0.35, 1).rotateZ(-k * PI / 2).translate(k * 0.8, 0.27, z));
  }
  // Parrilla, paragolpes torcido, un faro sano y el otro hueco
  for (let i = 0; i < 6; i++) box('chrome', 0.86 - i * 0.03, 0.028, 0.03, 0, 1.0 - i * 0.065, -2.19 - 0.012 * sin(i), 0, 0, (hash(i, 7, 3) - 0.5) * 0.07); box('dark', 0.84, 0.38, 0.03, 0, 0.84, -2.165); box('chrome', 1.7, 0.13, 0.05, 0.03, 0.47, -2.24, 0, 0.05, -0.07); box('chrome', 1.5, 0.1, 0.05, 0, 0.5, 2.55, 0, 0, 0.04);
  for (const k of [-1, 1]) { L.shell.push(new THREE.SphereGeometry(0.15, 18, 12).scale(1, 1, 1.25).translate(k * 0.62, 0.9, -1.95)); L.chrome.push(new THREE.TorusGeometry(0.125, 0.016, 8, 24).translate(k * 0.62, 0.9, -2.1)); L[k > 0 ? 'glass' : 'dark'].push(new THREE.SphereGeometry(0.118, 16, 8, 0, PI * 2, 0, PI / 2).scale(1, k > 0 ? 0.35 : 0.08, 1).rotateX(-PI / 2).translate(k * 0.62, 0.9, -2.1)); }
  // Astillas de vidrio que quedaron en los marcos
  for (let i = 0; i < 12; i++) { const s = 0.09 + 0.16 * hash(i, 3, 8), g = new THREE.BufferGeometry(), up = i % 3 === 0; g.setAttribute('position', new THREE.Float32BufferAttribute([-s * 0.7, 0, 0, s * 0.6, 0, 0, (hash(i, 5, 2) - 0.5) * s, (up ? -1 : 1) * s * 1.5, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); g.setIndex([0, 1, 2]); g.computeVertexNormals(); g.rotateX(0.42).translate(-0.6 + i * 0.11, up ? 1.63 : 1.23, up ? -0.46 : -0.64); L.glass.push(g); }
  const plain = (g) => { const q = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); return q; };
  return Object.fromEntries(Object.entries(L).map(([k, v]) => { const list = v.map(plain), g = new THREE.BufferGeometry(); for (const [n, s] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(list.flatMap((q) => [...q.attributes[n].array]), s)); if (k === 'shell') { const p = g.attributes.position, u = g.attributes.uv, N = g.attributes.normal; for (let i = 0; i < p.count; i++) abs(N.getX(i)) > 0.6 ? u.setXY(i, p.getZ(i) / 2.4, p.getY(i) / 2.4) : abs(N.getY(i)) > 0.6 ? u.setXY(i, p.getX(i) / 2.4 + 0.3, p.getZ(i) / 2.4) : u.setXY(i, p.getX(i) / 2.4 + 0.6, p.getY(i) / 2.4); } return [k, g]; }));
}

export function brokenBranch() {
  const bark = [limb([[-1.7, 0, 0], [-0.7, 0.09, 0.05], [0.4, 0.02, -0.04], [1.7, 0.16, 0.06]], 0.115, 0.022, 12, 22, 4, [1, 1])], wood = [], leaf = [];
  for (let i = 0; i < 9; i++) { const g = new THREE.ConeGeometry(0.02 + 0.012 * hash(i, 1, 1), 0.16 + 0.2 * hash(i, 2, 1), 5).rotateZ(PI / 2 + (hash(i, 3, 1) - 0.5) * 0.3); const a = i * 2.4; g.translate(-1.76 - 0.05 * hash(i, 4, 1), cos(a) * 0.05, sin(a) * 0.05); wood.push(g); }
  for (let i = 0; i < 15; i++) {
    const x = -0.95 + i * 0.185, k = i % 2 ? 1 : -1, l = (0.4 + 0.45 * hash(i, 5, 1)) * (1.15 - i * 0.035), y = 0.05 + (hash(i, 6, 1) - 0.4) * 0.5, a = V(x, 0.05, 0), b = V(x + l * 0.3, y * 0.6 + 0.06, k * l * 0.45), e = V(x + l * 0.75, y + 0.04, k * l), dir = e.clone().sub(a).normalize(); bark.push(limb([a, b, e], 0.017, 0.004, 6, 8, i)); if (i % 5 === 3) continue;
    for (let n = 0; n < 5; n++) { const t = 0.3 + n * 0.17, side = n === 4 ? 0 : n % 2 ? 1 : -1, d = dir.clone().applyAxisAngle(V(0, 1, 0), side * 0.75), at = a.clone().lerp(e, t), size = 0.5 - n * 0.05; for (const r of [0.2 + n, 1.77 + n]) { const g = new THREE.PlaneGeometry(size * 0.55, size).translate(0, size * 0.42, 0).rotateY(r).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d)).translate(at.x, at.y, at.z); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(4).fill([0, 0.7, 0.7]).flat(), 3)); leaf.push(g); } }
  }
  return { bark: join(bark), wood: join(wood), leaf: join(leaf) };
}
