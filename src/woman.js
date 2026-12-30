// La señora del bosque: flaca, alta, con el camisón podrido y el pelo mojado sobre una cara que no cierra
// la boca. La piel se esculpe como las manos; el camisón y el pelo son telas y mechones sueltos.
import * as THREE from 'three';
import { surface, join, bone, away, noise, handGeometry } from './hand.js';

const { min, max, abs, sqrt, sin, cos, PI, hypot } = Math, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, bump = (x, w) => Math.exp(-((x / w) ** 2));
const hash = (x, y = 0, z = 0) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const egg = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = sqrt(a * a + b * b + c * c), q = sqrt((a / rx) ** 2 + (b / ry) ** 2 + (c / rz) ** 2); return q < 1e-6 ? -min(rx, ry, rz) : (k * (k - 1)) / q; };
const carve = (d, hole, k) => -join(-d, hole, k); // saca un volumen, con el borde blando
const HY = 1.66, box = (a, b) => ({ lo: V(...a), hi: V(...b) });
const occlude = (field, r) => (x, y, z, gx, gy, gz) => min(1, 0.3 + 0.7 * max(0, field(x + gx * r, y + gy * r, z + gz * r)) / r);

// La boca, desencajada: centro, medio ancho y medio alto. Y las comisuras rajadas hasta los pómulos
const MH = -0.09, MX = 0.022, MY = 0.047, SLIT = [[0.014, -0.066], [0.036, -0.053], [0.05, -0.036]];
const slit = (a, h) => { let d = 9; for (let i = 0; i < 2; i++) { const [x0, y0] = SLIT[i], [x1, y1] = SLIT[i + 1], X = x1 - x0, Y = y1 - y0, t = min(1, max(0, ((a - x0) * X + (h - y0) * Y) / (X * X + Y * Y))); d = min(d, hypot(a - x0 - X * t, h - y0 - Y * t) + 0.0022 * (i + t)); } return d; };
const crack = (x, y, z) => smooth(0.045, 0.0, abs(noise(x * 24 + 3, y * 21, z * 24 + 9) + 0.35 * noise(x * 75, y * 75, z * 75 + 2))) * smooth(-0.1, 0.35, noise(x * 13 + 5, y * 13, z * 13));
function head() {
  const bones = [bone(V(-0.043, HY + 0.028, 0.066), V(-0.013, HY + 0.021, 0.081), 0.0075, 0.0085), bone(V(0.043, HY + 0.028, 0.066), V(0.013, HY + 0.021, 0.081), 0.0075, 0.0085)], nose = bone(V(0, HY + 0.018, 0.08), V(0, HY - 0.024, 0.1), 0.0055, 0.0078);
  const throat = bone(V(0, 1.455, -0.022), V(0, HY - 0.05, -0.016), 0.036, 0.036), pipe = bone(V(0, 1.44, 0.024), V(0, HY - 0.085, 0.022), 0.009, 0.011), cords = [-1, 1].flatMap((k) => [bone(V(k * 0.014, 1.432, 0.043), V(k * 0.05, HY - 0.045, -0.004), 0.0065, 0.008), bone(V(k * 0.016, 1.434, 0.046), V(k * 0.142, 1.452, -0.006), 0.0078, 0.0085)]);
  const ribs = [-1, 1].flatMap((k) => [0, 1, 2, 3].map((i) => bone(V(k * 0.02, 1.4 - i * 0.03, 0.073 - i * 0.001), V(k * 0.098, 1.385 - i * 0.034, 0.042), 0.0052, 0.0058)));
  const field = (x, y, z) => {
    const h = y - HY, a = abs(x);
    let t = join(away(throat, x, y, z), away(pipe, x, y, z), 0.012); t = join(t, egg(x, y, z, 0, 1.325, -0.004, 0.122, 0.145, 0.074), 0.05); t = join(t, egg(a, y, z, 0.118, 1.41, -0.01, 0.034, 0.032, 0.032), 0.035);
    if (y < HY) for (const b of cords) t = join(t, away(b, x, y, z), 0.011); if (y < 1.45) for (const b of ribs) t = join(t, away(b, x, y, z), 0.012);
    if (h < -0.24) return t;
    let d = join(egg(x, h, z, 0, 0.036, -0.012, 0.0735, 0.083, 0.092), egg(x, h, z, 0, -0.03, 0.02, 0.055, 0.085, 0.062), 0.03);
    d = join(d, egg(x, h, z, 0, -0.085, 0.026, 0.044, 0.075, 0.046), 0.022); d = join(d, egg(x, h, z, 0, -0.147, 0.043, 0.027, 0.022, 0.03), 0.026); d = join(d, egg(a, h, z, 0.047, -0.014, 0.05, 0.017, 0.0105, 0.021), 0.014); // mentón caído y pómulos
    d = join(d, away(bones[x < 0 ? 0 : 1], x, y, z), 0.014); d = join(d, away(nose, x, y, z), 0.011); d = join(d, egg(a, h, z, 0.0085, -0.027, 0.088, 0.0062, 0.0058, 0.008), 0.006);
    d = carve(d, egg(a, h, z, 0.0315, 0.004, 0.086, 0.0215, 0.0185, 0.03), 0.011); d = carve(d, egg(a, h, z, 0.062, -0.062, 0.05, 0.02, 0.036, 0.034), 0.03); d = carve(d, egg(a, h, z, 0.083, 0.026, 0.045, 0.016, 0.03, 0.03), 0.02);
    d = carve(d, egg(x, h, z, 0, MH, 0.084, MX - 0.005 * smooth(-0.075, -0.045, h), MY, 0.042), 0.005); if (z > 0.02 && h < -0.02 && h > -0.09) d = max(d, 0.0036 - slit(a, h) - 0.6 * max(0, 0.04 - z)); d = carve(d, egg(a, h, z, 0.0055, -0.0315, 0.1, 0.003, 0.0024, 0.007), 0.003);
    return join(d, t, 0.018);
  };
  const lines = (x, y, z) => { const h = y - HY, a = abs(x), mouth = hypot(a / MX, (h - MH) / MY), eye = hypot((a - 0.031) / 0.02, (h - 0.005) / 0.017); return z < 0.02 ? 0 : 0.5 * bump(mouth - 1.35, 0.5) * (0.5 + 0.5 * sin(Math.atan2(h - MH, x) * 26 + noise(x * 90, y * 90, 1) * 3)) + 0.55 * bump(eye - 1.3, 0.35) * (0.5 + 0.5 * sin(eye * 26 + noise(x * 60, y * 60, 3) * 2)) + 0.6 * smooth(0.03, 0.06, h) * (0.5 + 0.5 * sin(h * 900 + noise(x * 40, h * 40, 5) * 3)); };
  const rough = (x, y, z) => field(x, y, z) + 0.00055 * lines(x, y, z) + 0.0013 * crack(x, y, z) + 0.0005 * noise(x * 110, y * 110, z * 110) + 0.00025 * noise(x * 420, y * 420, z * 420), dark = occlude(field, 0.013);
  return surface({ field, rough, ...box([-0.2, 1.24, -0.12], [0.2, HY + 0.13, 0.13]), step: 0.0031, paint: (x, y, z, ...g) => {
    const h = y - HY, a = abs(x), socket = z > 0.03 ? smooth(1.55, 0.75, hypot((a - 0.0315) / 0.0225, (h - 0.003) / 0.021)) : 0, m = z > 0.03 ? hypot(x / (MX - 0.005 * smooth(-0.075, -0.045, h)), (h - MH) / MY) : 9, cut = z > 0.02 ? slit(a, h) : 9, mouth = max(smooth(1.02, 0.88, m), smooth(0.0042, 0.0022, cut)), lip = max(bump(m - 1.08, 0.13), 0.9 * smooth(0.0095, 0.004, cut));
    // Lágrimas negras y grietas
    const run = (0.004 + 0.003 * noise(h * 60, x > 0 ? 3 : 8, 1)), tear = z > 0.02 && h < 0 ? max(...[[0.027, 0.0036, -0.13], [0.038, 0.0024, -0.075]].map(([c0, w, e]) => smooth(1.5, 0.5, abs(a - c0 - run * sin(h * 70 + c0 * 300)) / w) * smooth(e - 0.02, e + 0.02, h))) * (0.72 + 0.28 * noise(x * 200, h * 60, 4)) : 0, split = crack(x, y, z);
    const vein = smooth(0.86, 0.97, 1 - abs(noise(x * 42 + 7, y * 34, z * 42))) * 0.5 * (1 - mouth), c = dark(x, y, z, ...g) * (1 + 0.16 * noise(x * 60, y * 60, z * 60)) * (1 - 0.94 * socket) * (1 - 0.975 * mouth) * (1 - 0.88 * max(0, tear)) * (1 - 0.72 * split) * (1 - 0.25 * lines(x, y, z)), drip = z > 0 ? smooth(0.55, 0.8, noise(x * 130, y * 9, 2) * 0.5 + 0.5 + 0.35 * bump(x, 0.022)) * smooth(-0.12, -0.14, h) * smooth(-0.34, -0.15, h) * bump(x, 0.05) : 0;
    return [c * (1 - 0.5 * lip) * (1 - 0.22 * vein) * (1 - 0.7 * drip), c * (1 - 0.66 * lip) * (1 - 0.3 * vein) * (1 - 0.84 * drip), c * (1 - 0.6 * lip) * (1 - 0.12 * vein) * (1 - 0.86 * drip)];
  } });
}

function limbs({ arm, UP, FORE, THIGH, SHIN }) { // el brazo y la pierna del lado izquierdo (k = 1)
  const p = (q, z = 0) => V(...arm(1, q, z)), A = [bone(p(0.014, -0.004), p(UP * 0.5, 0.002), 0.028, 0.023), bone(p(UP * 0.5, 0.002), p(UP), 0.023, 0.0205), bone(p(UP - 0.004, -0.007), p(UP + 0.006, -0.008), 0.0215, 0.019), bone(p(UP), p(UP + FORE * 0.3, 0.002), 0.021, 0.024), bone(p(UP + FORE * 0.3, 0.002), p(UP + FORE - 0.035), 0.024, 0.0192), ...[-0.0092, 0.0092].map((z) => bone(p(UP + FORE - 0.05, z * 0.6), p(UP + FORE + 0.004, z), 0.0185, 0.0178))];
  const fa = (x, y, z) => { let d = 1; for (const b of A) d = join(d, away(b, x, y, z), 0.014); return d; }, kn = 0.93 - THIGH, an = kn - SHIN;
  const L = [bone(V(0.082, 0.93, -0.004), V(0.089, kn + 0.05, 0.004), 0.058, 0.035), bone(V(0.089, kn + 0.05, 0.004), V(0.09, kn, 0.004), 0.035, 0.033), bone(V(0.09, kn + 0.012, 0.014), V(0.09, kn - 0.008, 0.013), 0.026, 0.024), bone(V(0.09, kn - 0.03, -0.008), V(0.09, kn - 0.14, -0.018), 0.031, 0.034), bone(V(0.09, kn - 0.14, -0.018), V(0.09, an + 0.03, -0.006), 0.034, 0.0205), bone(V(0.09, kn - 0.02, 0.012), V(0.09, an + 0.03, 0.004), 0.02, 0.0175)];
  const F = [bone(V(0.09, an + 0.02, -0.012), V(0.09, 0.03, -0.034), 0.022, 0.0255), bone(V(0.09, an + 0.012, 0.004), V(0.094, 0.03, 0.09), 0.026, 0.0165), bone(V(0.078, 0.028, 0.03), V(0.077, 0.021, 0.115), 0.0165, 0.0145), bone(V(0.105, 0.024, 0.0), V(0.118, 0.018, 0.09), 0.0165, 0.0125)];
  [[0.075, 0.14, 0.0125], [0.094, 0.144, 0.0092], [0.106, 0.138, 0.0085], [0.1165, 0.128, 0.008], [0.127, 0.115, 0.0075]].forEach(([x, z, r]) => F.push(bone(V(x * 0.96 + 0.003, 0.02, z - 0.045), V(x, r + 0.001, z), r * 1.05, r)));
  for (const x of [-1, 1]) F.push(bone(V(0.09 + x * 0.021, an + 0.012, -0.012), V(0.09 + x * 0.022, an + 0.006, -0.01), 0.0105, 0.01)); // tobillos
  const fl = (x, y, z) => { let d = 1; for (const b of L) d = join(d, away(b, x, y, z), 0.02); if (y < 0.24) F.forEach((b, i) => { d = join(d, away(b, x, y, z), i > 3 ? 0.005 : 0.014); }); return d; };
  const skin = (field, dirt) => { const dark = occlude(field, 0.012), rough = (x, y, z) => field(x, y, z) + 0.0007 * noise(x * 90, y * 60, z * 90) + 0.0003 * noise(x * 380, y * 380, z * 380); return { field, rough, paint: (x, y, z, ...g) => { const mud = dirt(x, y, z) * (0.55 + 0.45 * smooth(-0.3, 0.35, noise(x * 34, y * 24, z * 34))), vein = 0.45 * smooth(0.85, 0.97, 1 - abs(noise(x * 38, y * 16, z * 38 + 4))), c = dark(x, y, z, ...g) * (1 + 0.14 * noise(x * 50, y * 50, z * 50)); return [c * mix(1 - 0.24 * vein, 0.24, mud), c * mix(1 - 0.28 * vein, 0.17, mud), c * mix(1 - 0.1 * vein, 0.11, mud)]; } }; };
  const e = arm(1, UP + FORE + 0.03);
  return [surface({ ...skin(fa, (x, y) => 0.75 * smooth(1.06, 0.86, y)), ...box([0.09, e[1] - 0.03, -0.05], [e[0] + 0.05, 1.49, 0.05]), step: 0.0044 }), surface({ ...skin(fl, (x, y) => smooth(0.42, 0.06, y)), ...box([0.0, -0.004, -0.09], [0.17, 0.96, 0.165]), step: 0.0047 })];
}
const flip = (g) => { const o = g.clone().applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1)), a = o.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } return o; };

// Tela: nu x nv puntos de una función que da posición y color; las normales salen de los vecinos
function cloth(nu, nv, f, hole) {
  const pos = [], col = [], uv = [], idx = [], out = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); pos.push(...q.p); col.push(...q.c); uv.push(...q.uv); out.push(hole?.(i / nu, j / nv)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = j * (nu + 1) + i, q = [o, o + 1, o + nu + 1, o + nu + 2]; if (q.some((k) => out[k])) continue; idx.push(o, o + nu + 1, o + 1, o + 1, o + nu + 1, o + nu + 2); }
  const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = hypot(x, y, z) || 1; for (const k of [a, b]) N.setXYZ(k, x / l, y / l, z / l); } return g;
}
const ring = (keys, y) => { let i = 0; while (i < keys.length - 2 && y < keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], t = min(1, max(0, (a[0] - y) / (a[0] - b[0]))), s = t * t * (3 - 2 * t) * 0.5 + t * 0.5; return [mix(a[1], b[1], s), mix(a[2], b[2], s)]; };
const loop = (th, k, y, seed) => noise(sin(th) * k + seed, y, cos(th) * k + seed * 1.7);
function gown() {
  const keys = [[1.47, 0.122, 0.066], [1.44, 0.15, 0.078], [1.39, 0.158, 0.091], [1.31, 0.148, 0.098], [1.2, 0.138, 0.093], [1.08, 0.138, 0.095], [0.94, 0.162, 0.12], [0.75, 0.185, 0.145], [0.5, 0.215, 0.175], [0.2, 0.245, 0.205]];
  return cloth(190, 120, (u, v) => {
    const th = (u - 0.5) * TAU, f = cos(th), sd = abs(sin(th)), neck = 1.462 - 0.098 * max(0, f) ** 1.6 * smooth(0.96, 0.35, sd) - 0.05 * max(0, -f) ** 1.5 - 0.012 * noise(th * 6, 1, 1), hem = 0.27 + 0.1 * loop(th, 1.6, 0, 3) + 0.075 * loop(th, 9, 0, 5) + 0.05 * abs(loop(th, 22, 0, 8)), y = mix(neck, hem, v), [rx, rz] = ring(keys, y), low = smooth(1.15, 0.45, y);
    const fold = (0.004 + 0.03 * low) * sin(th * 11 + 2.2 * loop(th, 1.3, y * 1.4, 2)) + 0.012 * low * sin(th * 23 + 3 * loop(th, 2, y * 2, 6)) + 0.007 * loop(th, 3, y * 9, 4) + 0.004 * loop(th, 7, y * 22, 9), sag = 0.006 * sin(y * 70 + 5 * loop(th, 1.5, y * 3, 1)) * bump(y - 1.06, 0.09), edge = -0.007 * bump(v, 0.012), e = 0.86, m = fold + sag + edge;
    const X = Math.sign(sin(th)) * abs(sin(th)) ** e, Z = Math.sign(f) * abs(f) ** e, p = [X * (rx + m), y, Z * (rz + m * 1.1) - 0.004];
    // Manchas: barro que sube desde el ruedo, moho y un chorreado oscuro en el pecho
    const mud = smooth(0.95, 0.28, y + 0.14 * loop(th, 4, y * 6, 3)) * (0.55 + 0.45 * smooth(-0.4, 0.5, loop(th, 9, y * 16, 7))), mould = 0.55 * smooth(0.0, 0.6, loop(th, 5, y * 9, 12)), blood = f > 0 ? smooth(0.42, 0.62, 0.62 * bump(p[0] - 0.012, 0.055) + 0.3 * noise(p[0] * 70, y * 7, 4)) * smooth(0.86, 1.12, y) : 0, cave = 1 - 0.42 * low * smooth(0.2, -1, sin(th * 11 + 2.2 * loop(th, 1.3, y * 1.4, 2)));
    const c = [0.86, 0.82, 0.74].map((k, i) => cave * (0.8 + 0.35 * loop(th, 12, y * 30, 31)) * mix(mix(mix(k, [0.4, 0.43, 0.34][i], mould), [0.2, 0.15, 0.1][i], mud), [0.13, 0.035, 0.025][i], blood * 0.92)); return { p, c, uv: [u * 6, y * 4.5] };
  }, (u, v) => { const th = (u - 0.5) * TAU; return (v > 0.5 && loop(th, 6, v * 11, 21) > 0.9 - 0.62 * v) || (v > 0.72 && abs(loop(th, 9, v * 1.2, 40)) < 0.16 * (v - 0.72) / 0.28 + 0.01) || (v > 0.09 && v < 0.5 && loop(th, 5, v * 14, 55) > 0.62); });
}
function sleeve({ arm, UP }) {
  return cloth(44, 34, (u, v) => {
    const th = u * TAU, end = UP * (1.02 + 0.32 * noise(sin(th) * 3 + 4, 0, cos(th) * 3) + 0.18 * noise(sin(th) * 9, 2, cos(th) * 9)), S0 = arm(1, 0), T = min(1, v / 0.3), bend = smooth(0.1, 1, T), q = mix(0.045, end, max(0, (v - 0.3) / 0.7)), tilt = mix(0.18, 1.42, bend); // sale del costado del pecho y dobla en el hombro
    const o = T < 1 ? [mix(S0[0] - 0.085, arm(1, 0.045)[0], T ** 0.8), mix(1.41, arm(1, 0.045)[1], T ** 2), -0.004] : arm(1, q), r = mix(0.067, 0.053, min(1, v * 2)) + 0.014 * smooth(0.5, 1, v) + (0.006 * noise(sin(th) * 2.4, q * 26, cos(th) * 2.4) + 0.003 * sin(q * 120 + 2 * sin(th))) * smooth(0.1, 0.4, v);
    const X = [sin(tilt), cos(tilt)], p = [o[0] + X[0] * cos(th) * r, o[1] + X[1] * cos(th) * r, o[2] + sin(th) * r * 1.14];
    const mud = 0.7 * smooth(0.55, 1.05, v + 0.3 * noise(sin(th) * 4, q * 18, cos(th) * 4)), c = [1, 0.97, 0.9].map((k, i) => mix(k, [0.24, 0.18, 0.12][i], mud) * (1 - 0.3 * smooth(0.3, 1, -cos(th)))); return { p, c, uv: [u * 2, q * 4.5] };
  });
}

function mane() { // mechones mojados: caen pegados a la cabeza y tapan media cara
  const list = [], strand = (pts, w, tone) => {
    const c = new THREE.CatmullRomCurve3(pts), n = 16, pos = [], nor = [], col = [], uv = [], idx = [], out = V(0, 0, 0), t = V(0, 0, 0), sd = V(0, 0, 0);
    for (let i = 0; i <= n; i++) { const k = i / n, p = c.getPoint(k), r = w * (i === n ? 0.06 : (0.5 + 0.6 * sin(PI * min(1, k * 0.7 + 0.15))) * (1 - 0.55 * k * k)); c.getTangent(k, t); out.set(p.x, max(0, p.y - HY) * 1.2, p.z + 0.01).normalize(); sd.crossVectors(t, out).normalize(); out.crossVectors(sd, t);
      for (let j = 0; j <= 4; j++) { const s = (j / 4) * 2 - 1, b = 1 - s * s; pos.push(p.x + sd.x * s * r + out.x * b * r * 0.42, p.y + sd.y * s * r + out.y * b * r * 0.42, p.z + sd.z * s * r + out.z * b * r * 0.42); const m = out.clone().addScaledVector(sd, s * 0.95).normalize(); nor.push(m.x, m.y, m.z); const q = tone * (0.72 + 0.5 * b) * (1 - 0.25 * k); col.push(q, q * 0.985, q * 0.96); uv.push(j / 4 * 0.6, k * 5); if (i < n && j < 4) { const o = i * 5 + j; idx.push(o, o + 1, o + 5, o + 1, o + 6, o + 5); } } }
    list.push({ pos, nor, col, uv, idx });
  };
  for (let i = 0; i < 190; i++) {
    const h = hash(i, 4), j = hash(i, 7) - 0.5, h2 = hash(i, 11), k = i % 2 ? 1 : -1, f = Math.floor(i / 2) / 94, a = k * mix(0.1, 3.1, f ** 0.85) + j * 0.12, face = smooth(0.95, 0.4, abs(a));
    if (k > 0 ? face > 0.05 && h2 > 0.03 : face > 0.12 && h2 > 0.1) continue; // del lado derecho se le ve más la cara
    const R = 0.082 + 0.012 * h2, x = sin(a) * R, z = cos(a) * R * 1.12, len = mix(0.38, 0.62, h) * mix(1, 0.82, face), yb = HY + 0.02 - len, sh = smooth(0.9, 1.6, abs(a)), front = cos(a) > -0.1, bx = x * (1 + 0.55 * sh) + 0.02 * j, bz = front ? mix(0.112, 0.098, face) * (0.55 + 0.45 * cos(a)) + 0.01 * h : -0.1 - 0.012 * h;
    strand([V(k * 0.008 + 0.01 * j, HY + 0.119, 0.02 - f * 0.09), V(x * 0.62, HY + 0.1 + 0.006 * h, z * 0.62), V(x * 0.98, HY + 0.045, z * 0.98 + 0.004), V(x * 1.06, HY - 0.03, z * (1.02 + 0.05 * face) + 0.006 * face), V(mix(x * 1.08, bx, 0.5) + 0.008 * j, HY - 0.13, mix(z, bz, 0.6) + 0.006 * h), V(bx, mix(HY - 0.13, yb, 0.55), bz), V(bx * 0.97 + 0.022 * j, yb, bz * 1.02 + 0.012 * j)], (0.0085 + 0.0075 * h2) * (1 - 0.55 * face), hash(i, 21) > 0.86 ? 2.8 : 0.4 + 0.7 * h);
  }
  // Pelos finos sueltos, electrizados, y algunos pegados a la cara
  for (let i = 0; i < 70; i++) { const a = hash(i, 31) * TAU, h = hash(i, 32), j = hash(i, 33) - 0.5, R = 0.088 + 0.02 * h, x = sin(a) * R, z = cos(a) * R * 1.1, near = cos(a) > 0.6, len = mix(0.2, 0.5, h), out = near ? 1 : 1.25 + 0.5 * h; if (near && i % 3) continue; strand([V(x * 0.3, HY + 0.121, z * 0.3 - 0.01), V(x * 0.85, HY + 0.085, z * 0.85), V(x * (near ? 1 : 1.12), HY + 0.01, z * 1.04), V(x * out + 0.03 * j, HY - len * 0.45, z * (near ? 0.98 : 1.1) + 0.01), V(x * out * 1.05 - 0.05 * j, HY - len, z * 0.95 + 0.03 * j)], 0.0016 + 0.0012 * h, 0.8); }
  // Cuero cabelludo, para que no haya huecos entre los mechones
  { const n = 26, m = 14, pos = [], nor = [], col = [], uv = [], idx = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, b = (j / m) * (1.12 + 0.75 * smooth(0.6, -0.4, cos(a))), x = sin(b) * sin(a), y = cos(b), z = sin(b) * cos(a); pos.push(x * 0.0775, HY + 0.034 + y * 0.0875, -0.012 + z * 0.0965); nor.push(x, y, z); col.push(0.45, 0.44, 0.43); uv.push(i / 3, j / 3); if (i < n && j < m) { const o = j * (n + 1) + i; idx.push(o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2); } } list.push({ pos, nor, col, uv, idx }); }
  return list.map((q) => { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', q.pos, 3], ['normal', q.nor, 3], ['uv', q.uv, 2], ['color', q.col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(q.idx); return g; });
}

let made = null;
export function woman(bags, { append, arm, UP, FORE, THIGH, SHIN }) {
  const M = (made ??= (() => { const [a, l] = limbs({ arm, UP, FORE, THIGH, SHIN }), s = sleeve({ arm, UP }); return { head: head(), arms: [a, flip(a)], legs: [l, flip(l)], sleeves: [s, flip(s)], gown: gown(), mane: mane() }; })());
  const chest = (y) => { const a = smooth(1.0, 1.12, y), b = smooth(1.16, 1.32, y); return { hips: 1 - a, spine: a * (1 - b), chest: b }; };
  append(bags.face, M.head, (x, y) => { const h = smooth(1.53, 1.6, y), n = smooth(1.45, 1.51, y); return { chest: 1 - n, neck: n * (1 - h), head: h }; });
  [['L', 1], ['R', -1]].forEach(([s, k], i) => {
    const along = (x, y) => (1.435 - y) * 0.9888 + (abs(x) - arm(1, 0)[0]) * 0.1494, bend = (x, y) => { const q = along(x, y), a = smooth(UP - 0.04, UP + 0.04, q), c = smooth(-0.04, 0.05, q); return { chest: 1 - c, ['up' + s]: c * (1 - a), ['fo' + s]: a }; };
    append(bags.skin, M.arms[i], bend); append(bags.top, M.sleeves[i], bend);
    append(bags.skin, M.legs[i], (x, y) => { const c = smooth(0.95, 0.84, y), a = smooth(0.56, 0.44, y), b = smooth(0.13, 0.07, y); return { hips: 1 - c, ['th' + s]: c * (1 - a), ['sh' + s]: a * (1 - b), ['ft' + s]: a * b }; });
    // Las manos van en el sistema del brazo: dedos hacia abajo, palma hacia el cuerpo
    const d = arm(1, 1).map((v, n) => v - arm(1, 0)[n]), down = V(k * d[0], d[1], 0).normalize(), Y = down.clone().negate(), Z = V(-k, 0, 0).addScaledVector(Y, k * Y.x).normalize(), X = Y.clone().cross(Z), hand = handGeometry(0.2, X.z > 0 ? 1 : -1, 0.98, 0.14, 1.62), turnHand = new THREE.Matrix4().makeScale((X.z > 0 ? 1 : -1) * 0.98, 0.98, 0.98), m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(...arm(k, UP + FORE)); hand.applyMatrix4(m);
    const C = hand.attributes.color, P = hand.attributes.position; for (let n = 0; n < C.count; n++) { const t = smooth(0.06, 0.2, hypot(P.getX(n) - m.elements[12], P.getY(n) - m.elements[13], P.getZ(n) - m.elements[14])), g = 1 - 0.68 * t; C.setXYZ(n, C.getX(n) * g, C.getY(n) * g * 0.95, C.getZ(n) * g * 0.88); }
    append(bags.skin, hand, () => ({ ['ha' + s]: 1 }));
    // Uñas largas, partidas y negras
    hand.userData.tips.forEach(([p, dir, back], n) => { const L = 0.021 + 0.013 * hash(n, k + 5), g = new THREE.ConeGeometry(0.0046, L, 7, 3), P2 = g.attributes.position, c = []; for (let v = 0; v < P2.count; v++) { const t = (P2.getY(v) + L / 2) / L; P2.setZ(v, P2.getZ(v) * 0.45 - 0.006 * t * t); const q = 0.05 + 0.05 * (1 - t); c.push(q, q * 0.85, q * 0.65); } g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.translate(0, L / 2 - 0.004, 0); const zb = back.clone().addScaledVector(dir, -back.dot(dir)).normalize(), xb = dir.clone().cross(zb); g.applyMatrix4(new THREE.Matrix4().makeBasis(xb, dir, zb).setPosition(p.clone().addScaledVector(zb, 0.002))); g.applyMatrix4(turnHand).applyMatrix4(m); append(bags.skin, g, () => ({ ['ha' + s]: 1 })); });
  });
  append(bags.top, M.gown, (x, y, z) => { if (y > 0.98) return chest(y); const r = hypot(x, z) || 1, sd = 0.5 + 0.5 * Math.sign(x) * min(1, (abs(x) / r) * 1.6), k = smooth(0.98, 0.72, y) * 0.86, low = smooth(0.6, 0.3, y) * 0.55; return { hips: 1 - k, thL: k * sd * (1 - low), thR: k * (1 - sd) * (1 - low), shL: k * sd * low, shR: k * (1 - sd) * low }; });
  for (const g of M.mane) append(bags.hair, g, (x, y) => { const h = smooth(1.36, 1.56, y); return { head: h, chest: 1 - h }; });
  // Ojos hundidos, blancos y nublados, con la pupila hecha un punto. El derecho está ido para arriba
  for (const k of [-1, 1]) { const R = 0.0108, g = new THREE.SphereGeometry(R, 24, 18), P = g.attributes.position, c = [], px = k > 0 ? -0.0012 : 0.001, py = k > 0 ? -0.0008 : 0.0034; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), r = hypot(x, y) / R, pin = hypot(x - px, y - py) / R, red = 0.5 * smooth(0.55, 1, r), v = (P.getZ(i) > 0 ? smooth(1.05, 0.6, r) : 0) * (0.86 + 0.14 * noise(x * 500, y * 500, k)) * (1 - 0.3 * smooth(0.52, 0.4, pin) * smooth(0.25, 0.4, pin)) * (1 - 0.96 * smooth(0.2, 0.1, pin)) * 0.95; c.push(v, v * (0.97 - red * 0.6), v * (0.9 - red * 0.6)); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); append(bags.frame, g.translate(k * 0.0315, HY + 0.003, 0.061), () => ({ head: 1 })); }
  // Dientes: muchos, largos, finos y torcidos; arriba y abajo, y unos chicos asomando por las rajaduras
  const tooth = (x, y, z, L, r, down, lean, turn, id) => { const g = new THREE.ConeGeometry(r, L, 7, 3), P = g.attributes.position, c = []; for (let n = 0; n < P.count; n++) { const t = (P.getY(n) + L / 2) / L; P.setZ(n, P.getZ(n) - 0.18 * L * t * t); const v = (0.2 + 0.13 * hash(id, 9)) * (0.35 + 0.65 * smooth(0, 0.45, t)); c.push(v, v * 0.86, v * 0.6); } g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); if (down) g.rotateX(PI).scale(1, 1, 1); append(bags.frame, g.rotateZ(lean).rotateY(turn).translate(x, y, z), () => ({ head: 1 })); };
  for (let i = 0; i < 11; i++) { const a = (i - 5) * 0.235, L = 0.017 + 0.013 * hash(i, 3); if (i !== 7) tooth(sin(a) * 0.0165, HY - 0.05 - 0.004 * a * a - L / 2 + 0.004, 0.066 + cos(a) * 0.0125, L, 0.0021 + 0.0006 * hash(i, 5), true, (hash(i, 8) - 0.5) * 0.35, a, i); }
  for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.27, L = 0.013 + 0.012 * hash(i, 13); if (i !== 2) tooth(sin(a) * 0.0155, HY - 0.131 + 0.004 * a * a + L / 2 - 0.004, 0.062 + cos(a) * 0.012, L, 0.0021 + 0.0006 * hash(i, 15), false, (hash(i, 18) - 0.5) * 0.4, a, i + 20); }
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const t = i / 3; tooth(k * mix(0.021, 0.041, t), HY - mix(0.057, 0.046, t), mix(0.0665, 0.049, t), 0.0085, 0.0017, i % 2, (hash(i, k + 28) - 0.5) * 0.4, k * mix(0.6, 1, t), i + 40); }
  // Un collar de piolín con cinco muñequitos de ramas, como los que cuelgan en el camino
  { const at = (t) => { const a = (t - 0.5) * 2.5; return V(sin(a) * 0.088, 1.447 - 0.115 * cos(a) ** 1.3 * (abs(a) < PI / 2 ? 1 : 0), 0.03 + 0.078 * cos(a)); }, tint = (g, r, gr, b) => { const c = []; for (let i = 0; i < g.attributes.position.count; i++) c.push(r, gr, b); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; }, stick = (a, b, r) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r * 0.7, r, d.length(), 6, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }, hang = () => ({ chest: 1 });
    append(bags.frame, tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(i / 12))), 40, 0.0017, 5), 0.07, 0.052, 0.032), hang);
    [0.22, 0.36, 0.5, 0.64, 0.78].forEach((t, i) => { const p = at(t), H = [0.026, 0.03, 0.05, 0.023, 0.028][i], q = (x, y) => V(p.x + x * H, p.y - 0.006 - y * H, p.z + 0.006); for (const [a, b] of [[q(0, 0.2), q(0, 0.75)], [q(-0.42, 0.42), q(0.42, 0.3)], [q(0, 0.72), q(-0.26, 1.35)], [q(0, 0.72), q(0.26, 1.3)]]) append(bags.frame, tint(stick(a, b, 0.0017), 0.055, 0.036, 0.022), hang); append(bags.frame, tint(new THREE.SphereGeometry(H * 0.12, 8, 6).translate(p.x, p.y - 0.006 - 0.08 * H, p.z + 0.006), i === 2 ? 0.012 : 0.07, i === 2 ? 0.01 : 0.046, i === 2 ? 0.009 : 0.028), hang); }); }
}
