// El zorro del camino. El cuerpo es una sola superficie con huesos y pelo de verdad (capas finas que salen de la piel),
// y las patas pisan: cada una queda clavada donde apoyó hasta que le toca dar el paso siguiente.
import * as THREE from 'three';
import { patch } from './pbr.js';

const { sin, cos, abs, min, max, exp, hypot, PI, atan2, sqrt, acos } = Math, TAU = PI * 2;
const clamp = (x, a, b) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = (dt, k) => 1 - exp(-dt * k), near = (a) => atan2(sin(a), cos(a));
const SIZE = 1.2, EYE = [0.0275, 0.0195, 0.0595];

/* Esqueleto en reposo: mira a +z, parado. L es x positivo */
const MID = V(0, 0.4, -0.02), TAIL = 6, TSEG = 0.076;
const J = { pelvis: V(0, 0.388, -0.2), chest: V(0, 0.38, 0.13), neck: V(0, 0.382, 0.19), head: V(0, 0.515, 0.315), earL: V(0.0385, 0.557, 0.305), earR: V(-0.0385, 0.557, 0.305) };
const LEGS = [['bL', 1, 0], ['bR', -1, 0], ['fL', 1, 1], ['fR', -1, 1]].map(([id, k, front]) => ({ id, k, front, at: front // cadera u hombro, rodilla o codo, garrón o muñeca, pie, dedos
  ? [V(k * 0.05, 0.3, 0.195), V(k * 0.054, 0.215, 0.12), V(k * 0.047, 0.092, 0.14), V(k * 0.046, 0.02, 0.152), V(k * 0.046, 0.012, 0.192)]
  : [V(k * 0.045, 0.35, -0.2), V(k * 0.056, 0.235, -0.125), V(k * 0.049, 0.118, -0.25), V(k * 0.048, 0.02, -0.222), V(k * 0.048, 0.012, -0.182)] }));
const NAMES = ['pelvis', 'chest', 'neck', 'head', 'earL', 'earR', ...Array.from({ length: TAIL }, (_, i) => 't' + i), ...LEGS.flatMap((l) => [0, 1, 2, 3].map((i) => l.id + i))], ID = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const REST = NAMES.map((n) => J[n] || (n[0] === 't' ? V(0, 0.4, -0.262 - TSEG * n[1]) : LEGS.find((l) => n.startsWith(l.id)).at[+n[2]]));

/* La forma: palitos redondeados que se funden entre sí. [hueso, a, b, radio a, radio b, aplaste a los costados, fundido] */
function shape() {
  const S = [], add = (bone, a, b, ra, rb, sx = 1, k = 0.03) => S.push({ i: ID[bone], a, d: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ra, rb, sx, k }), h = (x, y, z) => [J.head.x + x, J.head.y + y, J.head.z + z];
  add('pelvis', [0, 0.375, -0.225], [0, 0.375, -0.1], 0.072, 0.066, 0.86); add('pelvis', [0, 0.378, -0.1], [0, 0.365, 0.02], 0.064, 0.078, 0.84);
  add('chest', [0, 0.365, 0.02], [0, 0.35, 0.13], 0.08, 0.092, 0.78); add('chest', [0, 0.335, 0.13], [0, 0.345, 0.205], 0.082, 0.06, 0.8); add('chest', [0, 0.41, 0.08], [0, 0.415, 0.16], 0.045, 0.045, 0.8);
  add('neck', [0, 0.37, 0.175], [0, 0.445, 0.25], 0.074, 0.058, 0.86); add('neck', [0, 0.445, 0.25], [0, 0.505, 0.3], 0.057, 0.05, 0.92);
  add('head', h(0, 0.012, -0.012), h(0, 0.016, 0.03), 0.049, 0.043, 1.06, 0.02); add('head', h(0, 0.003, 0.045), h(0, -0.014, 0.105), 0.032, 0.0185, 0.95, 0.02); add('head', h(0, -0.013, 0.1), h(0, -0.017, 0.16), 0.0185, 0.0125, 1, 0.012);
  add('head', h(0, -0.03, 0.03), h(0, -0.032, 0.135), 0.022, 0.0085, 1, 0.012);
  for (const k of [-1, 1]) { add('head', h(k * 0.032, -0.012, 0.03), h(k * 0.052, -0.02, -0.02), 0.026, 0.021, 1, 0.022); add('head', h(k * 0.021, 0.0345, 0.062), h(k * 0.034, 0.041, 0.038), 0.0095, 0.014, 1, 0.012); }
  for (let i = 0; i < TAIL; i++) { const r = [0.031, 0.043, 0.053, 0.059, 0.055, 0.038, 0.009], z = REST[ID['t' + i]].z; add('t' + i, [0, 0.4, z], [0, 0.4, z - TSEG], r[i], r[i + 1], 1, i ? 0.003 : 0.018); }
  for (const l of LEGS) { const p = l.at.map((v) => v.toArray()), b = (i) => l.id + i, c = l.k;
    if (l.front) { add('chest', [c * 0.034, 0.405, 0.145], p[0], 0.03, 0.04, 0.7, 0.025); add(b(0), p[0], p[1], 0.04, 0.03, 0.75, 0.025); add(b(1), p[1], [mix(p[1][0], p[2][0], 0.5), mix(p[1][1], p[2][1], 0.5), mix(p[1][2], p[2][2], 0.5)], 0.027, 0.0175, 0.85, 0.014); add(b(1), [mix(p[1][0], p[2][0], 0.5), mix(p[1][1], p[2][1], 0.5), mix(p[1][2], p[2][2], 0.5)], p[2], 0.0175, 0.0155, 0.9, 0.01); add(b(2), p[2], p[3], 0.0155, 0.0145, 1, 0.01); }
    else { add(b(0), [c * 0.036, 0.35, -0.2], p[1], 0.066, 0.036, 0.62, 0.03); add(b(0), [c * 0.036, 0.33, -0.24], [c * 0.05, 0.25, -0.17], 0.045, 0.036, 0.6, 0.03); add(b(1), p[1], [mix(p[1][0], p[2][0], 0.55), mix(p[1][1], p[2][1], 0.55), mix(p[1][2], p[2][2], 0.55)], 0.036, 0.021, 0.72, 0.018); add(b(1), [mix(p[1][0], p[2][0], 0.55), mix(p[1][1], p[2][1], 0.55), mix(p[1][2], p[2][2], 0.55)], [p[2][0], p[2][1] + 0.006, p[2][2] - 0.004], 0.021, 0.0135, 0.85, 0.01); add(b(2), p[2], p[3], 0.0145, 0.014, 1, 0.01); }
    add(b(3), [p[3][0], 0.018, p[3][2] - 0.002], [p[4][0], 0.0165, p[4][2] - 0.02], 0.0155, 0.0145, 1.15, 0.008); }
  return S;
}

// De la forma a triángulos: una grilla que solo se calcula cerca de la superficie, y cada punto se acomoda justo encima
function skin() {
  const S = shape(), D = new Float32Array(S.length), H = 0.0104, lo = [-0.135, -0.012, -0.735], N = [27, 62, 121];
  const field = (x, y, z) => { let r = 9; for (let i = 0; i < S.length; i++) { const s = S[i], d = s.d, X = (x - s.a[0]) / s.sx, dx = d[0] / s.sx, Y = y - s.a[1], Z = z - s.a[2], t = clamp((X * dx + Y * d[1] + Z * d[2]) / (dx * dx + d[1] * d[1] + d[2] * d[2]), 0, 1), q = (hypot(X - dx * t, Y - d[1] * t, Z - d[2] * t) - s.ra - (s.rb - s.ra) * t) * (s.sx < 1 ? mix(s.sx, 1, 0.4) : 1); D[i] = q; const m = max(s.k - abs(r - q), 0) / s.k; r = min(r, q) - m * m * s.k * 0.25; } return r; };
  const [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz).fill(1), at = (i, j, k) => i + nx * (j + ny * k), B = 4;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { const c = field(lo[0] + (i + 1.5) * H, lo[1] + (j + 1.5) * H, lo[2] + (k + 1.5) * H); if (abs(c) > H * 5) { if (c < 0) for (let c2 = k; c2 < min(nz, k + B); c2++) for (let b = j; b < min(ny, j + B); b++) for (let a = i; a < min(nx, i + B); a++) F[at(a, b, c2)] = -1; continue; }
    for (let c2 = k; c2 < min(nz, k + B); c2++) for (let b = j; b < min(ny, j + B); b++) for (let a = i; a < min(nx, i + B); a++) F[at(a, b, c2)] = field(lo[0] + a * H, lo[1] + b * H, lo[2] + c2 * H); }
  const id = new Int32Array(F.length).fill(-1), pos = [], nor = [], si = [], sw = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, x = 0, y = 0, z = 0; const f = (a, b, c) => F[at(i + a, j + b, k + c)], cut = (a, b, c, a2, b2, c2) => { const p = f(a, b, c), q = f(a2, b2, c2); if (p < 0 === q < 0) return; const t = p / (p - q); n++; x += mix(a, a2, t); y += mix(b, b2, t); z += mix(c, c2, t); };
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { cut(0, a, b, 1, a, b); cut(a, 0, b, a, 1, b); cut(a, b, 0, a, b, 1); } if (!n) continue;
    let p = [lo[0] + (i + x / n) * H, lo[1] + (j + y / n) * H, lo[2] + (k + z / n) * H], g; const e = 0.002;
    for (let u = 0; u < 3; u++) { g = [field(p[0] + e, p[1], p[2]) - field(p[0] - e, p[1], p[2]), field(p[0], p[1] + e, p[2]) - field(p[0], p[1] - e, p[2]), field(p[0], p[1], p[2] + e) - field(p[0], p[1], p[2] - e)]; const l = hypot(...g) || 1; g = g.map((v) => v / l); if (u < 2) { const d = clamp(field(...p), -H, H); p = p.map((v, q) => v - g[q] * d); } }
    field(...p); const m = min(...D), w = new Map(); S.forEach((s, q) => { const v = exp(-(D[q] - m) / 0.011); if (v > 0.01) w.set(s.i, max(w.get(s.i) || 0, v)); }); if (p[2] < -0.262) { const s = (-0.262 - p[2]) / TSEG - 0.5, i = clamp(Math.floor(s), 0, TAIL - 1), k = clamp(s - i, 0, 1); let own = 0; for (const [b, v] of w) if (NAMES[b][0] === 't') own = max(own, v), w.delete(b); if (own) { w.set(ID['t' + i], own * (1 - k)); if (k) w.set(ID['t' + min(TAIL - 1, i + 1)], (w.get(ID['t' + min(TAIL - 1, i + 1)]) || 0) + own * k); } } // la cola se dobla pareja
    const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, v) => a + v[1], 0);
    for (let q = 0; q < 4; q++) { si.push(top[q]?.[0] ?? 0); sw.push(top[q] ? top[q][1] / sum : 0); } id[at(i, j, k)] = pos.length / 3; pos.push(...p); nor.push(...g);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const p = F[at(i, j, k)] < 0, q = (a, b, c, d, f) => { if (min(a, b, c, d) < 0) return; f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
    if (p !== F[at(i + 1, j, k)] < 0) q(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], p);
    if (p !== F[at(i, j + 1, k)] < 0) q(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], p);
    if (p !== F[at(i, j, k + 1)] < 0) q(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], p); }
  return { pos, nor, si, sw, idx };
}

/* Colores (lineales) y largo del pelo según el lugar del cuerpo */
const RUST = [0.2, 0.08, 0.032], BACK = [0.1, 0.046, 0.026], CREAM = [0.29, 0.262, 0.22], SOOT = [0.026, 0.02, 0.0165], SAND = [0.225, 0.124, 0.064], blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
function paint(x, y, z, nx, ny, nz, bone) {
  const name = NAMES[bone], hx = abs(x), wob = 0.012 * sin(x * 90 + z * 60) * cos(y * 80 + z * 45); let c = RUST, len = 0.017;
  if (name === 'head') { const X = hx, Y = y - J.head.y, Z = z - J.head.z; len = mix(0.012, 0.003, smooth(0.0, 0.07, Z)) + 0.02 * smooth(0.035, 0.06, X) * smooth(0.03, -0.01, Z); // cachetes largos, hocico pelado
    c = blend(RUST, BACK, 0.35 * smooth(0.03, 0.06, Y) + 0.3 * smooth(0.012, 0, X) * smooth(0.02, 0.09, Z)); c = blend(c, CREAM, smooth(-0.006, -0.018, Y + wob * 0.5 - 0.14 * max(0, X - 0.03) - 0.006 * smooth(0.05, 0.1, Z))); } // el contorno de los ojos, la lágrima y la boca los dibuja el shader, que tiene más detalle
  else if (name[0] === 't') { const s = (-0.262 - z) / (TSEG * TAIL); len = 0.016 + 0.042 * smooth(0, 0.35, s); c = blend(blend(RUST, BACK, 0.4 + 0.5 * ny), SOOT, 0.55 * smooth(0.6, 0.76, s + wob)); c = blend(c, CREAM, smooth(0.79, 0.83, s + wob)); }
  else if (/\d/.test(name)) { const front = name[0] === 'f'; len = 0.004 + 0.012 * smooth(0.14, 0.27, y); c = blend(blend(RUST, SAND, 0.5 * smooth(0.02, 0.05, hx) * smooth(0.3, 0.2, y)), SOOT, front ? smooth(0.215, 0.13, y + wob + 0.02 * nz) : smooth(0.16, 0.09, y + wob - 0.03 * nz)); if (hx < 0.05 && nx * x < 0) c = blend(c, CREAM, 0.55 * smooth(0.2, 0.27, y)); }
  else { // lomo oscuro, costados claros, panza y pecho color crema
    len = 0.022 + (name === 'neck' ? 0.013 : 0) + 0.008 * smooth(0.1, 0.2, z) + 0.006 * smooth(-0.3, -0.9, ny); c = blend(RUST, BACK, smooth(0.3, 0.92, ny + wob * 8)); c = blend(c, BACK, 0.6 * smooth(0.05, 0.02, abs(z - 0.12 + 0.3 * (0.43 - y))) * smooth(0.3, 0.38, y)); c = blend(c, SAND, 0.65 * smooth(0.15, -0.4, ny)); let white = smooth(-0.45, -0.75, ny + wob * 6);
    const s = (z - J.neck.z) * 0.68 + (y - J.neck.y) * 0.73, f = (z - J.neck.z) * 0.73 - (y - J.neck.y) * 0.68; if (z > 0.15) white = max(white, smooth(0.022, 0.042, f + wob - 0.35 * hx) * smooth(-0.16, -0.06, s)); c = blend(c, CREAM, white); }
  return [c, len];
}

// Piezas finas que la grilla no alcanza a dibujar: orejas con espesor y dedos. Se suman a la misma malla, así tienen el mismo pelo
function details(m) {
  const sheet = (nu, nv, bone, f) => { const at = m.pos.length / 3, P = [], A = V(), C = V(), N = V(); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv)); const g = (i, j) => P[j * (nu + 1) + i];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = g(i, j), l = g(i ? i - 1 : nu - 1, j), r = g(i < nu ? i + 1 : 1, j), d = g(i, max(0, j - 1)), u = g(i, min(nv, j + 1)); N.crossVectors(A.subVectors(r.p, l.p), C.subVectors(u.p, d.p)); if (N.lengthSq() < 1e-14) N.copy(q.p).sub(q.o); N.normalize(); m.pos.push(q.p.x, q.p.y, q.p.z); m.nor.push(N.x, N.y, N.z); m.si.push(ID[bone], 0, 0, 0); m.sw.push(1, 0, 0, 0); m.own.set(at + j * (nu + 1) + i, q); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = at + j * (nu + 1) + i, W = nu + 1; m.idx.push(o, o + 1, o + W, o + 1, o + W + 1, o + W); } };
  for (const k of [-1, 1]) { const b = k > 0 ? 'earL' : 'earR', J0 = J[b];
    // Corte en medialuna: la espalda redonda y negra, el hueco claro y con pelos largos en el borde de adentro
    sheet(20, 12, b, (u, v) => { const th = u * TAU, x = cos(th), back = sin(th) > 0, t = v * v * (3 - 2 * v) * 0.35 + v * 0.65, w = 0.0335 * (1 - t ** 2.1) * (1 + 0.3 * t) + 0.0012, dep = 1 - 0.78 * t, z = back ? -0.021 * dep * sin(th) : -0.0095 * dep * abs(sin(th)) * (1 - t * 0.5), p = V(J0.x + x * w + k * 0.006 * t, J0.y - 0.014 + 0.097 * t, J0.z + z - 0.01 * t * t), o = V(J0.x + k * 0.006 * t, J0.y - 0.02 + 0.097 * t, J0.z - 0.012 * dep - 0.01 * t * t), edge = smooth(0.62, 0.98, abs(x));
      const c = back ? blend(RUST, SOOT, smooth(0.1, 0.42, t)) : blend(blend([0.075, 0.042, 0.032], CREAM, 0.25 + 0.6 * edge * (1 - t)), SOOT, 0.75 * smooth(0.72, 1, t)); return { p, o, c, l: back ? 0.006 * (1 - 0.6 * t) : 0.003 + 0.012 * smooth(0.3, 0.8, abs(x)) * (1 - t) , d: back ? [0, 1, -0.2] : [-Math.sign(x) * 0.7, 0.9, 0.35] }; }); }
  for (const l of LEGS) { const q = l.at[3], z = l.at[4].z, paw = (x, y, zz, rx, ry, rz, c, len) => sheet(9, 6, l.id + 3, (u, v) => { const th = u * TAU, ph = v * PI, o = V(q.x + x, y, zz); return { p: V(o.x + cos(th) * sin(ph) * rx, o.y + sin(th) * sin(ph) * ry, o.z - cos(ph) * rz), o, c, l: len, d: [0, -0.2, 0.3] }; });
    for (const [x, back] of [[-0.0135, 0.009], [-0.0048, 0], [0.0048, 0], [0.0135, 0.009]]) { paw(x, 0.0115, z - 0.001 - back, 0.0062, 0.0088, 0.0135, SOOT, 0.0025); paw(x * 1.05, 0.0065, z + 0.0125 - back, 0.0016, 0.0022, 0.0058, [0.05, 0.043, 0.036], 0); } }
}
const SHELLS = 11;
function furry() {
  const m = skin(); m.own = new Map(); details(m); const n = m.pos.length / 3, col = [], len = [], comb = [], base = new THREE.BufferGeometry(), hair = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { const p = m.pos.slice(i * 3, i * 3 + 3), q = m.nor.slice(i * 3, i * 3 + 3), b = m.si[i * 4], own = m.own.get(i), [c, l] = own ? [own.c, own.l] : paint(...p, ...q, b); col.push(...c); len.push(l); const leg = /\d/.test(NAMES[b]) && NAMES[b][0] !== 't', d = own ? own.d : leg ? [0, -1, -0.2] : [0, -0.35, -1], k = d[0] * q[0] + d[1] * q[1] + d[2] * q[2]; comb.push(d[0] - k * q[0], d[1] - k * q[1], d[2] - k * q[2]); }
  const set = (g, k) => { const f = (a, s, T = THREE.Float32BufferAttribute) => { const A = k === 1 ? a : [].concat(...Array.from({ length: k }, () => a)); return new T(A, s); };
    g.setAttribute('position', f(m.pos, 3)); g.setAttribute('normal', f(m.nor, 3)); g.setAttribute('color', f(col, 3)); g.setAttribute('comb', f(comb, 3)); g.setAttribute('furLen', f(len, 1)); g.setAttribute('skinIndex', f(m.si, 4, THREE.Uint16BufferAttribute)); g.setAttribute('skinWeight', f(m.sw, 4));
    const sh = new Float32Array(n * k), ix = new Uint32Array(m.idx.length * k); for (let s = 0; s < k; s++) { sh.fill(k === 1 ? 0 : (s + 1) / k, s * n, (s + 1) * n); for (let i = 0; i < m.idx.length; i++) ix[s * m.idx.length + i] = m.idx[i] + s * n; } g.setAttribute('shell', new THREE.BufferAttribute(sh, 1)); g.setIndex(new THREE.BufferAttribute(ix, 1)); };
  set(base, 1); set(hair, SHELLS); return { base, hair };
}
// El pelo: cada capa está un poco más afuera, peinada hacia la cola, y solo deja ver los mechones que llegan hasta ahí.
// En calidad baja no hay capas: la piel se infla hasta más o menos la mitad del pelo
function coat(o = {}) {
  const make = (T, p, flat) => { const m = new T({ vertexColors: true, ...p }); return patch(m, flat ? 'pelo-liso' : 'pelo', (sh) => {
    sh.vertexShader = 'attribute float shell,furLen;attribute vec3 comb;varying float vShell;varying vec3 vRest,vComb;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat up=${flat ? '.6' : 'shell'};vShell=up;vRest=position;vComb=comb;transformed+=(normal*up*.8+comb*up*up*.75)*furLen;`);
    sh.fragmentShader = `varying float vShell;varying vec3 vRest,vComb;
      float fh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      float fn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);return mix(mix(mix(fh(i),fh(i+e.yxx),f.x),mix(fh(i+e.xyx),fh(i+e.yyx),f.x),f.y),mix(mix(fh(i+e.xxy),fh(i+e.yxy),f.x),mix(fh(i+e.xyy),fh(i+e.yyy),f.x),f.y),f.z);}
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {vec3 q=vRest-vComb*dot(vRest,vComb)*.82;float tuft=fn(q*105.),fine=fn(q*390.),lump=fn(vRest*34.);${flat ? '' : 'if(vShell>0.&&tuft*.55+fine*.6<.12+vShell*.72)discard;'}
      
      // Puntas oscuras sueltas en el lomo, y manchas apenas más claras y más oscuras: así no es un naranja parejo
      float guard=smoothstep(.55,.95,vShell)*smoothstep(.52,.68,fine)*smoothstep(.36,.43,vRest.y)*smoothstep(.24,.12,vRest.z);diffuseColor.rgb*=1.-.6*guard;diffuseColor.rgb*=mix(vec3(.8,.76,.74),vec3(1.16,1.14,1.1),lump);
      vec3 f=vec3(abs(vRest.x),vRest.y-HEADY,vRest.z-HEADZ);if(f.z>.03&&f.y>-.05&&f.y<.06){vec3 dark=vec3(.011,.009,.008);
        vec2 e=f.xy-vec2(EYEX,EYEY);e=mat2(.93,-.37,.37,.93)*e;float rim=smoothstep(1.,.72,length(vec3(e*vec2(50.,78.),(f.z-EYEZ)*26.)));
        float tear=smoothstep(.0055,.002,abs(f.x-mix(.0145,.0215,smoothstep(.1,.065,f.z))))*smoothstep(.06,.068,f.z)*smoothstep(.108,.088,f.z)*smoothstep(-.018,-.002,f.y);
        float mouth=smoothstep(.0026,.0008,abs(f.y+.0258+.007*smoothstep(.112,.08,f.z)))*smoothstep(.078,.09,f.z)*step(f.z,.163);
        float pale=smoothstep(.006,.0015,length((f.xy-vec2(.0165,.0345))*vec2(.6,1.)))*smoothstep(.05,.056,f.z);
        diffuseColor.rgb=mix(diffuseColor.rgb,dark,max(max(rim,tear*.7),mouth*.92));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+.02,pale*.6);diffuseColor.rgb=mix(diffuseColor.rgb,dark,smoothstep(.16,.168,f.z));}
      diffuseColor.rgb*=mix(.46,1.2,vShell)*(.62+.46*fine+.32*tuft);}`.replace(/HEADY|HEADZ|EYE[XYZ]/g, (k) => ({ HEADY: J.head.y, HEADZ: J.head.z, EYEX: EYE[0], EYEY: EYE[1], EYEZ: EYE[2] })[k].toFixed(4)))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+.55*normalize(vViewPosition));')
      .replace('#include <opaque_fragment>', 'outgoingLight*=1.+.9*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.5)*(.3+.7*vShell);\n#include <opaque_fragment>'); }); };
  const full = make(THREE.MeshStandardMaterial, { roughness: 0.86, ...o }), simple = make(THREE.MeshLambertMaterial, o, true); full.userData.simple = simple; simple.userData.full = full; return full;
}
const plain = (color, roughness = 0.8, o = {}) => { const full = new THREE.MeshStandardMaterial({ color, roughness, ...o }), simple = new THREE.MeshLambertMaterial({ color, ...o }); full.userData.simple = simple; simple.userData.full = full; return full; };
export function createFox({ height, trunks, den }) {
  const group = new THREE.Group(), fur = coat(), { base, hair } = furry(), bones = NAMES.map((n, i) => { const b = new THREE.Bone(); b.name = n; b.position.copy(REST[i]); return b; }), skeleton = new THREE.Skeleton(bones, REST.map((r) => new THREE.Matrix4().makeTranslation(-r.x, -r.y, -r.z))), B = Object.fromEntries(bones.map((b) => [b.name, b]));
  const body = new THREE.SkinnedMesh(base, fur), wool = new THREE.SkinnedMesh(hair, fur); group.add(...bones); for (const m of [body, wool]) { m.bind(skeleton, new THREE.Matrix4()); m.frustumCulled = false; group.add(m); } body.castShadow = true; group.scale.setScalar(SIZE);
  const ears = [B.earL, B.earR], shine = [], balls = [], qEar = new THREE.Quaternion(); { const nose = plain(0x0b0908, 0.3), wet = plain(0xffffff, 0.08, { vertexColors: true }), put = (g, m, to, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); to.add(o); return o; };
    put(new THREE.SphereGeometry(1, 14, 10).scale(0.0098, 0.0076, 0.008), nose, B.head, 0, -0.0105, 0.1695); for (const k of [-1, 1]) put(new THREE.SphereGeometry(1, 10, 8).scale(0.0042, 0.0046, 0.0055), nose, B.head, k * 0.0055, -0.0125, 0.1715);
    // Ojo almendrado: ámbar, con la pupila en raya y el borde oscuro
    const eye = new THREE.SphereGeometry(1, 28, 20), ep = eye.attributes.position, ec = []; for (let i = 0; i < ep.count; i++) { const x = ep.getX(i), y = ep.getY(i), d = hypot(x, y); ec.push(...(ep.getZ(i) < 0 ? [0.01, 0.008, 0.006] : blend(blend([0.34, 0.15, 0.02], [0.12, 0.045, 0.01], smooth(0.3, 0.8, d)), [0.004, 0.003, 0.003], max(smooth(0.24, 0.12, abs(x) + 0.12 * y * y), smooth(0.78, 0.92, d))))); } eye.setAttribute('color', new THREE.Float32BufferAttribute(ec, 3));
    for (const k of [-1, 1]) { const at = new THREE.Group(); at.position.set(k * EYE[0], EYE[1], EYE[2]); at.rotation.set(-0.12, k * 0.62, k * 0.38, 'YXZ'); B.head.add(at); const o = put(eye, wet, at, 0, 0, 0), m = put(new THREE.SphereGeometry(0.72, 16, 12), new THREE.MeshBasicMaterial({ fog: false, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), at, 0, 0, 0.0042); balls.push(o); shine.push(m); } }

  /* Pose */
  const X = V(1, 0, 0), Y = V(0, 1, 0), v1 = V(), v2 = V(), v3 = V(), hip = V(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), qB = new THREE.Quaternion(), qP = new THREE.Quaternion(), qC = new THREE.Quaternion(), qN = new THREE.Quaternion(), e0 = new THREE.Euler(), mid = V(), turnTo = (q, x, y, z = 0) => q.setFromEuler(e0.set(x, y, z, 'YXZ'));
  const seg = LEGS.map((l) => [0, 1, 2, 3].map((i) => { const d = l.at[i + 1].clone().sub(l.at[i]), n = d.length(); return { n, d: d.divideScalar(n) }; }));
  const aim = (bone, from, to, rest) => { bone.position.copy(from); bone.quaternion.setFromUnitVectors(rest, v3.subVectors(to, from).normalize()); };
  const follow = (bone, pivot, restPivot, q, rest) => { bone.quaternion.copy(q); bone.position.copy(rest).sub(restPivot).applyQuaternion(q).add(pivot); };
  const kneeP = V(), hockP = V(), pawP = V(), toeP = V();
  // Pata: el pie va donde apoya; el garrón (o la muñeca) sale de cuánto se dobla, y la rodilla se resuelve sola.
  // Al estirarse frena de a poco, sin golpe
  function leg(i, foot, fold, floor) {
    const l = LEGS[i], s = seg[i], front = l.front; v1.copy(l.at[0]); follow(B[front ? 'chest' : 'pelvis'], mid, MID, front ? qC : qP, REST[ID[front ? 'chest' : 'pelvis']]); hip.copy(v1).sub(MID).applyQuaternion(front ? qC : qP).add(mid);
    const lean = foot.z - hip.z - (l.at[3].z - l.at[0].z); if (front) { hip.z += clamp(lean * 0.24, -0.045, 0.045); hip.y += abs(lean) * 0.05; }
    const a = front ? -0.42 * lean / 0.16 * 0.5 + fold * 1.5 : -0.75 * clamp(lean / 0.16, -1.2, 0.8) * 0.55 + fold * 0.55; v1.copy(s[2].d).negate().applyAxisAngle(X, a); hockP.copy(foot).addScaledVector(v1, s[2].n);
    v2.subVectors(hockP, hip); let d = v2.length(); const L1 = s[0].n, L2 = s[1].n, top = (L1 + L2) * 0.998, soft = top * 0.93; if (d > soft) { const m = soft + (top - soft) * (1 - exp(-(d - soft) / (top - soft))); v2.multiplyScalar(m / d); d = m; hockP.copy(hip).add(v2); }
    v2.normalize(); const least = front ? 0.125 : 0.19; if (d < least) { hockP.copy(hip).addScaledVector(v2, least); hockP.y = max(hockP.y, floor + v1.y * s[2].n); v2.subVectors(hockP, hip); d = max(v2.length(), 0.09); v2.normalize(); } // no se pliega más de lo que da la rodilla
    const bend = acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)); kneeP.copy(v2).applyAxisAngle(X, front ? bend : -bend).multiplyScalar(L1).add(hip); pawP.copy(hockP).addScaledVector(v1, -s[2].n);
    toeP.copy(s[3].d).applyAxisAngle(X, fold * (front ? 1.7 : 1.3)).add(pawP); aim(B[l.id + 0], hip, kneeP, s[0].d); aim(B[l.id + 1], kneeP, hockP, s[1].d); aim(B[l.id + 2], hockP, pawP, s[2].d); aim(B[l.id + 3], pawP, toeP, s[3].d);
  }
  const feet = LEGS.map(() => ({ p: V(), from: V(), now: V(), u: -1, last: -1, fold: 0, bent: 0 }));
  // Fases de cada pata: caminando van de a una; a la carrera, primero las de atrás y después las de adelante
  const WALK = [0, 0.5, 0.25, 0.75], RUN = [0, 0.11, 0.56, 0.45]; const tailY = Array(TAIL).fill(0), tailP = Array(TAIL).fill(-0.8);
  const toLocal = (g, p, out) => { const x = p.x - g.x, z = p.z - g.z, s = sin(g.yaw), c = cos(g.yaw); return out.set((x * c - z * s) / SIZE, (p.y - g.y) / SIZE, (x * s + z * c) / SIZE); }, toWorld = (g, p, out) => { const s = sin(g.yaw), c = cos(g.yaw); return out.set(g.x + (p.x * c + p.z * s) * SIZE, g.y + p.y * SIZE, g.z + (p.z * c - p.x * s) * SIZE); };
  const ground = (g, p) => { toWorld(g, p, v3); return (height(v3.x, v3.z) + 0.012 - g.y) / SIZE; };
  function plant(g) { LEGS.forEach((l, i) => { const f = feet[i]; f.now.copy(l.at[3]); f.now.y = l.at[3].y + ground(g, f.now); toWorld(g, f.now, f.p); f.u = -1; }); tailY.fill(g.yaw); }

  function pose(g, dt) {
    const t = g.t, go = smooth(1.2, 4.5, g.v), fx = sin(g.yaw) * 0.24, fz = cos(g.yaw) * 0.24, hf = height(g.x + fx, g.z + fz), hb = height(g.x - fx, g.z - fz), y = (hf + hb) / 2; g.y = g.y == null ? y : g.y + (y - g.y) * ease(dt, 18); g.slope += (atan2(hb - hf, 0.48) - g.slope) * ease(dt, 10);
    if (!g.set) { g.set = true; plant(g); }
    // Pasos
    const stride = mix(0.46, 1.62, smooth(0.8, 6, g.v)), duty = mix(0.64, 0.22, go); let far = 0; LEGS.forEach((l, i) => { if (feet[i].u < 0) { toLocal(g, feet[i].p, v1); far = max(far, hypot(v1.x - l.at[3].x, v1.z - l.at[3].z)); } }); g.shuffle = g.v < 0.08 && (far > 0.07 || (g.shuffle && far > 0.03));
    const rate = max(g.v / SIZE / stride, g.shuffle ? 1.5 : 0); g.cycle = (g.cycle + rate * dt) % 1; const c = g.cycle, live = rate > 0.02;
    LEGS.forEach((l, i) => { const f = feet[i], home = l.at[3], ph = (c - mix(WALK[i], RUN[i], go) + 2) % 1, lift = i === 2 ? g.paw : 0; toLocal(g, f.p, v1);
      const late = hypot(v1.x - home.x, v1.z - home.z) > 0.25; if (f.u < 0 && ((live && ph > duty && f.last <= duty) || late || lift > 0.02)) { f.u = 0; f.from.copy(v1); } f.last = live ? ph : 0;
      if (f.u >= 0) { f.u = lift > 0.02 ? 0.5 : f.u + (dt * max(rate, 1.5)) / (1 - duty); const u = min(1, f.u), k = smooth(0, 1, u), ahead = (g.v / SIZE / max(rate, 0.6)) * duty * 0.5; v2.set(mix(home.x, home.x * 0.72, go), home.y, home.z + ahead * (l.front ? 1 : 1.05)); f.now.lerpVectors(f.from, v2, k); f.now.z += go * (0.075 * exp(-(((u - 0.76) / 0.2) ** 2)) - 0.055 * exp(-(((u - 0.2) / 0.16) ** 2))) * smooth(0, 0.1, u) * smooth(1, 0.9, u); f.now.y = 0; // a la carrera se estiran atrás al despegar y adelante antes de caer
        f.now.y = home.y + ground(g, f.now) + sin(PI * u) * mix(0.042, l.front ? 0.07 : 0.055, go); f.fold = sin(PI * min(1, u * 1.15)) * mix(0.5, 0.95, go);
        if (lift > 0.02) { f.now.lerpVectors(v2.set(home.x, home.y + ground(g, home), home.z), v3.set(home.x * 0.8, 0.125, home.z + 0.035), lift); f.fold = lift * 0.85; if (g.pawTo === 0 && lift < 0.06) f.u = 1; } if (f.u >= 1) { f.u = -1; f.now.y = home.y + ground(g, f.now); toWorld(g, f.now, f.p); f.fold = 0; } }
      else { f.now.copy(v1); f.fold = 0; if (l.front ? false : go > 0.2) f.fold = -0.25 * smooth(0.02, -0.14, v1.z - home.z) * go; } });
    // Tronco: a la carrera el lomo se junta y se estira en cada salto; caminando se hamaca
    const w = TAU * c, walk = smooth(0.05, 0.4, g.v) * (1 - go), flex = go * cos(w - TAU * 0.84), breath = sin(t * (2.2 + 4 * g.fear)) * (1 - go), sway = 0.03 * walk * sin(w + 0.6), sniffing = g.down * (1 - go);
    mid.copy(MID); mid.y += -0.012 - 0.03 * sniffing - 0.062 * g.crouch + go * (-0.03 + 0.026 * cos(w - TAU * 0.36) + 0.012 * cos(2 * w - TAU * 0.7)) + 0.006 * walk * cos(2 * w); mid.z += -0.028 * g.crouch - 0.014 * g.paw; mid.x += -0.012 * g.paw + 0.008 * walk * sin(w);
    turnTo(qB, g.slope - go * 0.11 * cos(w - TAU * 0.2) + 0.07 * sniffing - 0.05 * g.crouch, 0, g.lean); qP.copy(qB).multiply(turnTo(q0, -0.05 - 0.36 * flex * (flex > 0 ? 1 : 0.55) + 0.06 * g.crouch, -g.bend + sway, 0.03 * walk * sin(w))); qC.copy(qB).multiply(turnTo(q0, 0.2 * flex * (flex > 0 ? 1 : 0.6) + 0.16 * sniffing, g.bend - sway, -0.03 * walk * sin(w)));
    const puff = 1 + 0.013 * breath; follow(B.pelvis, mid, MID, qP, J.pelvis); follow(B.chest, mid, MID, qC, J.chest); LEGS.forEach((l, i) => { const f = feet[i]; f.bent += (f.fold - f.bent) * ease(dt, mix(18, 34, go)); leg(i, f.now, f.bent, l.at[3].y + ground(g, f.now)); }); B.chest.scale.set(puff, 1 + 0.008 * breath, 1);
    // Cuello y cabeza. La cabeza se mantiene firme aunque el cuerpo salte
    const nod = 0.05 * walk * sin(2 * w + 1), sn = g.sniff * sniffing; qN.copy(qC).multiply(turnTo(q0, g.neck + nod + 0.05 * sn * sin(t * 2.1), g.look * 0.5, 0)); follow(B.neck, v1.copy(J.neck).sub(MID).applyQuaternion(qC).add(mid), J.neck, qN, J.neck); follow(B.head, B.neck.position, J.neck, qN, J.head); B.head.quaternion.copy(turnTo(q0, g.nod + 0.6 * g.slope + 0.045 * sn * sin(t * 19) - 0.05 * flex, g.look, g.tilt));
    // Orejas: cada una se mueve por su cuenta; para adelante cuando escucha, aplastadas cuando huye
    ears.forEach((e, i) => { const k = i ? -1 : 1, flick = g.flick[i] > 0 ? sin(g.flick[i] * 40) * 0.35 : 0; g.flick[i] -= dt; follow(e, B.head.position, J.head, B.head.quaternion, i ? J.earR : J.earL); e.quaternion.multiply(turnTo(qEar, -0.12 - 0.95 * g.pin + 0.14 * g.alert, k * (0.5 - 0.35 * g.alert + 0.9 * g.pin * 0.6) + flick, -k * (0.2 + 0.32 * g.pin - 0.05 * g.alert) + flick * 0.4)); });
    // Cola: cada tramo sigue al anterior con atraso, así se arrastra en las curvas y ondula
    let p = v2.set(0, 0.4, -0.262).sub(MID).applyQuaternion(qP).add(mid).clone(), yaw = g.yaw + g.bend * -1 + sway; for (let i = 0; i < TAIL; i++) {
      const calm = [-0.75, -1.02, -1, -0.78, -0.45, -0.2][i], stiff = [-0.42, -0.62, -0.6, -0.45, -0.25, -0.08][i], fast = 0.02 - 0.03 * i + (0.1 + 0.035 * i) * sin(w - 0.75 * i - 0.6), want = mix(mix(calm, stiff, g.alert * (1 - go)), fast, go) - 0.2 * g.crouch * (1 - go); tailP[i] += (want - tailP[i]) * ease(dt, 16 - i * 1.4);
      const wag = (1 - go) * (0.05 + 0.03 * i) * (sin(t * 1.15 - i * 0.5) * (1 - 0.8 * g.alert) + g.alert * smooth(2, 5, i) * sin(t * 5.2 - i * 0.5) * 0.9); tailY[i] += near(yaw - tailY[i]) * ease(dt, 17 - i * 1.8); yaw = tailY[i]; const b = B['t' + i]; turnTo(b.quaternion, tailP[i], near(yaw - g.yaw) + wag, 0); b.position.copy(p); p.add(v3.set(0, 0, -TSEG).applyQuaternion(b.quaternion)); }
    group.position.set(g.x, g.y, g.z); group.rotation.y = g.yaw; wool.visible = body.material === fur; if (body.material !== wool.material) wool.material = body.material;
  }

  /* Lo que hace. Viene olfateando de a tramos; te escucha y se queda duro, con una mano en el aire; se agacha y sale disparado.
     Si lo seguís mirando, frena entre los árboles, te mira una vez más y se pierde. */
  const GLOW = new THREE.Color(0xc4d69a), eye3 = V(), fwd = V(), YAW = -0.95; let me = null, gone = false;
  // ¿Se ve ese lugar desde donde estás, sin un árbol en el medio?
  const open = (x, z, w) => { const X = w.x - x, Z = w.z - z, l = X * X + Z * Z; return trunks.every(([a, b]) => { const t = clamp(((a - x) * X + (b - z) * Z) / l, 0, 1); return hypot(x + X * t - a, z + Z * t - b) > 0.5 + 0.9 * min(1, t * 8); }); };
  const api = {
    group, body, get state() { return me; },
    reset() { me = null; gone = false; group.visible = false; },
    startle(bolt) { if (me) { me.heard = true; me.bolt = bolt; } },
    update(dt, w, light) {
      if (!me) { if (gone || w.z > den[2] + 62 || w.z < den[2] + 8) return; me = { t: 0, x: den[0] + 1.3 - sin(YAW) * 1.5, z: den[2] - cos(YAW) * 1.5, y: null, yaw: YAW, slope: 0, v: 0, cycle: 0, look: 0, tilt: 0, neck: 1.5, nod: 0.75, down: 1, sniff: 1, crouch: 0, paw: 0, pawTo: 0, alert: 0, pin: 0, fear: 0, lean: 0, bend: 0, spin: 0, flick: [0, 0], next: 1, went: 0, mode: 'sniff', at: 0, seen: 0 }; group.visible = true; } // aparece a 60 metros, donde todavía no se ve nada
      if (!dt) return; const g = me, dx = w.x - g.x, dz = w.z - g.z, d = hypot(dx, dz), front = (sin(w.yaw) * dx + cos(w.yaw) * dz) / d, to = near(atan2(dx, dz) - g.yaw), go = (m) => { g.mode = m; g.at = 0; }; g.t += dt; g.at += dt;
      let v = 0, acc = 4, look = 0, neck = 0, nod = 0, down = 0, tilt = 0, crouch = 0, alert = 0, pin = 0, turn = g.yaw, snap = 6, agile = 3; g.pawTo = 0;
      if ((g.next -= dt) < 0) { g.next = 0.7 + Math.random() * 2.2; g.flick[Math.random() < 0.5 ? 0 : 1] = 0.16; }
      if (g.mode === 'sniff') { const u = g.at % 4.6; v = u > 2.9 && g.went < 1.5 ? 0.42 : 0; g.went += g.v * dt; down = 1; const peek = smooth(1.7, 2, u) * (1 - smooth(2.6, 2.9, u)) * (sin(g.at * 0.7) > 0 ? 1 : 0); // cada tanto levanta la vista un segundo
        neck = mix(1.62, 0.75, peek); nod = mix(0.78, 0.15, peek); look = mix(0.38 * sin(g.at * 0.9) + 0.12 * sin(g.at * 2.3), -0.2, peek); alert = peek * 0.6; snap = 4.5; if (d < 9.5) g.heard = true; if (g.heard) go('alert'); }
      if (g.mode === 'alert') { alert = 1; look = clamp(to, -1.3, 1.3); neck = g.at < 0.28 ? -0.16 : 0; nod = -0.02; snap = g.at < 0.5 ? 13 : 7; tilt = 0.2 * smooth(1.1, 1.3, g.at) * (1 - smooth(2, 2.2, g.at)); g.pawTo = g.at > 0.35 ? 1 : 0; if (abs(to) > 1.25) turn = g.yaw + to - Math.sign(to) * 1.1;
        if (front > 0.9 && g.at > 0.5) g.seen += dt; if (g.seen > 3.2 || d < 4.8 || g.at > 14) go('brace'); }
      if (g.mode === 'brace') { alert = 0.3; pin = 0.8; crouch = 1; look = clamp(to, -1.3, 1.3); neck = 0.35; snap = 16; if (g.at > 0.24) { go('run'); g.bolt?.(); g.legs = 0; } }
      if (g.mode === 'run' || g.mode === 'last') { pin = 1; neck = 0.62; nod = 0.06; v = 7; acc = 4.2; snap = 9; look = clamp(g.spin * 0.12, -0.5, 0.5); crouch = 0.5 * (1 - smooth(0, 0.25, g.at)); g.legs += g.v * dt; // se mete en el monte esquivando los troncos
        let hx = -0.92, hz = -0.4; for (const [a, b] of trunks) { const ox = g.x - a, oz = g.z - b, q = hypot(ox, oz); if (q < 2) { const k = ((2 - q) * 1.3) / q; hx += ox * k; hz += oz * k; } } turn = atan2(hx, hz); agile = 8.5;
        if (g.mode === 'run' && g.legs > 2.5 && g.legs < 14 && front > 0.75 && d < 26 && open(g.x + sin(g.yaw) * 1.6, g.z + cos(g.yaw) * 1.6, w)) go('stop'); if (g.at > 1 && (front < 0.35 || d > 60)) { me = null; gone = true; group.visible = false; return; } }
      if (g.mode === 'stop') { acc = 6.5; alert = smooth(0.2, 0.5, g.at); look = clamp(to, -1.45, 1.45); neck = 0.05; snap = 9; crouch = 0.35 * (1 - smooth(0.2, 0.6, g.at)); if (g.v < 0.3 && abs(to) > 1.2) { turn = g.yaw + to - Math.sign(to) * 1.1; agile = 2.5; } if (g.at > 2.1 || (g.at > 0.6 && d < 8)) go('last'); }
      const k = ease(dt, snap); g.v += (v - g.v) * ease(dt, acc); if (v === 0 && g.v < 0.03) g.v = 0; const was = g.yaw, side = near(turn - g.yaw); g.spin += (clamp(side * agile, -8.5, 8.5) - g.spin) * ease(dt, 14); if (abs(side) < 0.02 && g.v < 0.05) g.spin = 0; g.yaw += g.spin * dt; g.x += sin(g.yaw) * g.v * dt; g.z += cos(g.yaw) * g.v * dt;
      g.look += (look - near(g.yaw - was) - g.look) * k; g.neck += (neck - g.neck) * k; g.nod += (nod - g.nod) * k; g.down += (down - g.down) * k; g.tilt += (tilt - g.tilt) * ease(dt, 9); g.crouch += (crouch - g.crouch) * ease(dt, 15); g.alert += (alert - g.alert) * ease(dt, 10); g.pin += (pin - g.pin) * ease(dt, 12); g.fear += ((g.mode === 'sniff' ? 0 : 1) - g.fear) * ease(dt, 2); g.paw += (g.pawTo - g.paw) * ease(dt, g.pawTo ? 6 : 16); const f = smooth(0.8, 4, g.v); g.lean += (clamp(-g.spin * 0.07, -0.38, 0.38) * f - g.lean) * ease(dt, 10); g.bend += (clamp(g.spin * 0.06, -0.3, 0.3) - g.bend) * ease(dt, 10);
      pose(g, dt);
      // El brillo depende de hacia dónde mira: cuando da vuelta la cara, se apaga solo
      B.head.updateWorldMatrix(true, false); fwd.set(0, 0, 1).transformDirection(B.head.matrixWorld); eye3.setFromMatrixPosition(B.head.matrixWorld); const ex = w.x - eye3.x, ey = w.y + 1.6 - eye3.y, ez = w.z - eye3.z, face = smooth(0.55, 0.93, (fwd.x * ex + fwd.y * ey + fwd.z * ez) / hypot(ex, ey, ez)), blink = g.t % 3.1 < 0.13 && g.mode !== 'stop' ? 0.1 : 1;
      for (const m of shine) { m.material.color.copy(GLOW).multiplyScalar(2.6 * face * (0.2 + 0.8 * light)); m.visible = face > 0.02; const big = 1 + 0.075 * min(d, 24); m.scale.set(0.0118 * big, 0.0082 * big * blink, 0.0095); } for (const m of balls) m.scale.set(0.0128, 0.0088 * blink, 0.0108);
    },
    pose, get feet() { return feet; }, bones: B,
  };
  api.reset(); return api;
}
