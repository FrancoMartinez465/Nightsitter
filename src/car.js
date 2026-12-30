// El auto por fuera: un sedán de principios de los noventa, con años y barro encima. Mira hacia -z.
// La carrocería sale de un contorno visto desde arriba y dos alturas; puertas, faros y molduras se apoyan en esa misma chapa.
import * as THREE from 'three';
import { join, limb } from './props.js';
import { noise } from './body.js';

const { min, max, abs, sqrt, sin, cos, sign, PI, hypot } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, bump = (x, w) => Math.exp(-((x / w) ** 2));
const WHEEL = [-1.36, 1.36], ARCH = 0.385, AXLE = 0.31;

// Media planta: del centro de la trompa al centro de la cola, por el costado derecho
const plan = new THREE.CatmullRomCurve3([[0, -2.27], [0.36, -2.25], [0.62, -2.175], [0.765, -2.03], [0.825, -1.8], [0.852, -1.3], [0.868, -0.4], [0.868, 0.6], [0.858, 1.4], [0.832, 1.9], [0.775, 2.12], [0.62, 2.21], [0.34, 2.25], [0, 2.26]].map(([x, z]) => V(x, 0, z)), false, 'centripetal');
const N = 420, rail = Array.from({ length: N + 1 }, (_, i) => { const p = plan.getPointAt(i / N), t = plan.getTangentAt(i / N); return [p.x, p.z, -t.z * -1, -t.x]; });
const at = (u) => { const f = min(0.99999, max(0, u)) * N, i = Math.floor(f), t = f - i; return [0, 1, 2, 3].map((k) => mix(rail[i][k], rail[i + 1][k], t)); };
const uz = (z) => { let i = 0; while (i < N && rail[i][1] < z) i++; return i / N; }, ux = (x, back) => { if (back) { let i = N; while (i > 0 && rail[i][0] < x) i--; return i / N; } let i = 0; while (i < N && rail[i][0] < x) i++; return i / N; };
const curve = (keys, z) => { let i = 0; while (i < keys.length - 2 && z > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1]; return mix(a[1], b[1], smooth(a[0], b[0], z) * 0.5 + 0.5 * min(1, max(0, (z - a[0]) / (b[0] - a[0])))); };
const top = (z) => curve([[-2.27, 0.725], [-1.9, 0.785], [-0.9, 0.875], [0.2, 0.9], [1.3, 0.925], [1.9, 0.94], [2.26, 0.925]], z);
const low = (x, z) => { let y = x > 0.7 ? 0.215 : 0.23; if (x > 0.75) for (const w of WHEEL) { const d = abs(z - w); if (d < ARCH) y = max(y, AXLE + sqrt(ARCH * ARCH - d * d)); } return y; };
// Un punto de la chapa: k lado, u por el contorno, y altura, off cuánto sobresale
function skin(k, u, y, off = 0) {
  const [x, z, nx, nz] = at(u), t = top(z), up = smooth(t - 0.13, t, y), o = off - 0.045 * up * up - 0.035 * smooth(0.36, 0.2, y) + 0.007 * bump(y - 0.7, 0.018) - 0.006 * bump(y - 0.655, 0.03);
  const flare = x > 0.75 ? 0.014 * max(...WHEEL.map((w) => bump(max(0, hypot(z - w, y - AXLE) - ARCH), 0.035))) : 0; return [k * (x + nx * (o + flare)), y, z + nz * (o + flare)];
}
const lid = (x, z, off = 0) => { const e = at(uz(z))[0] - 0.045, t = min(1, abs(x) / max(0.05, e)); return [x, top(z) + off + 0.052 * (1 - t ** 2.4) * smooth(-2.27, -1.9, z) + 0.009 * smooth(0.5, 0.42, abs(x)) * smooth(-2.1, -1.7, z) * smooth(-0.6, -0.8, z), z]; };
// La cabina
const EXP = 2 / 4.6; function cabin(a, h, off = 0) { const s = sin(a), c = -cos(a), q = 0.02 * sin(PI * h), round = 0.05 * smooth(0.86, 1, h) ** 2, hx = mix(0.765, 0.6, h) + q + off - round, hz = mix(1.19, 0.6, h) + q * 1.4 + off - round; return [sign(s) * abs(s) ** EXP * hx, 0.885 + 0.505 * h - 0.012 * round, mix(0.35, 0.45, h) + sign(c) * abs(c) ** EXP * hz]; }

function sheet(nu, nv, f, color, flip) { // malla de nu x nv puntos
  const p = [], c = [], uv = [], idx = [], size = color?.(0, 0, [0, 0, 0]).length || 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); p.push(...q); uv.push(i / nu, j / nv); c.push(...(color ? color(i / nu, j / nv, q) : [1, 1, 1])); if (i < nu && j < nv) { const o = j * (nu + 1) + i, a = [o, o + 1, o + nu + 1, o + 1, o + nu + 2, o + nu + 1]; idx.push(...(flip ? a.reverse() : a)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, size)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

let made = null;
// Materiales de cada parte. wrap: lo que haga falta sumarles (por ejemplo, la curva de la ruta)
export function carMaterials(color, wrap = (m) => m) {
  const twin = ({ roughness = 1, metalness = 0, ...o }) => { const full = new THREE.MeshStandardMaterial({ roughness, metalness, ...o }), simple = new THREE.MeshLambertMaterial(o); full.userData.simple = simple; simple.userData.full = full; return wrap(full); }, V = { vertexColors: true };
  return { paint: twin({ color, roughness: 0.4, metalness: 0.2, ...V }), glass: twin({ color: 0x10171b, roughness: 0.1, metalness: 0.2, ...V }), dark: twin({ color: 0x0e0f10, roughness: 0.75 }), chrome: twin({ color: 0xa4a9aa, roughness: 0.32, metalness: 0.45 }), light: wrap(new THREE.MeshBasicMaterial({ color: 0xfff2d2 })), red: wrap(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.035, 0.02) })), amber: twin({ color: 0xc46a14, roughness: 0.3 }), mud: twin({ color: 0x66543c, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, ...V }) };
}
export function sedan() {
  if (made) return made;
  const L = { paint: [], glass: [], dark: [], chrome: [], light: [], red: [], amber: [], mud: [] }, both = (f) => { for (const k of [1, -1]) f(k); };
  const patch = (key, k, u0, u1, y0, y1, off, nu = 14, nv = 5, puff = 0) => L[key].push(sheet(nu, nv, (u, v) => skin(k, mix(u0, u1, u), mix(y0, y1, v), off + puff * (1 - (2 * v - 1) ** 4) * (1 - max(u0 === 0 ? 0 : 1 - 2 * u, u1 === 1 ? 0 : 2 * u - 1, 0) ** 6)), null, k > 0));
  const box = (key, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => L[key].push(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z));
  const shade = (u, v, q) => { const c = 1 - 0.32 * smooth(0.45, 0.22, q[1]); return [c, c, c]; };
  both((k) => {
    // Costado, trompa y cola en una sola chapa; el borde de abajo sigue los guardabarros
    const wall = (off) => (u, v) => { const [x, z] = at(u); return skin(k, u, mix(low(x, z), top(z), v), off); };
    L.paint.push(sheet(150, 15, wall(0), shade, k > 0));
    L.mud.push(sheet(96, 9, wall(0.0025), (u, v, [x, y, z]) => { const w = min(...WHEEL.map((q) => abs(z - q - 0.22))), a = 1.25 * smooth(0.68, 0.26, y + 0.12 * smooth(0.2, 0.7, w) + 0.13 * noise(z * 5, y * 7, k)) * (0.55 + 0.45 * noise(z * 26, y * 26, k + 3)) + 0.5 * smooth(0.7, 0.95, noise(z * 60, y * 60, k + 9) * 0.5 + 0.5) * smooth(0.75, 0.4, y), d = 0.8 + 0.3 * noise(z * 14, y * 14, 5); return [d, d * 0.95, d * 0.86, min(0.92, max(0, a))]; }, k > 0));
    // Labio de los guardabarros, goma, llanta y pasarruedas
    for (const w of WHEEL) {
      L.paint.push(sheet(30, 5, (u, v) => { const a = mix(-0.24, PI + 0.24, u), r = ARCH + 0.017 - 0.03 * v, z = w - cos(a) * r, y = AXLE + sin(a) * r; return [k * (at(uz(z))[0] + 0.012 - 0.05 * v ** 2), max(0.215, y), z]; }, null, k > 0));
      const x = k * 0.745, tyre = new THREE.LatheGeometry([[0.196, -0.095], [0.235, -0.108], [0.285, -0.104], [0.306, -0.088], [0.31, -0.04], [0.31, 0.04], [0.306, 0.088], [0.285, 0.104], [0.235, 0.108], [0.196, 0.095]].map(([r, y]) => new THREE.Vector2(r, y)), 44).rotateZ(PI / 2).translate(x, AXLE, w); L.dark.push(tyre);
      for (let i = 0; i < 40; i++) L.dark.push(new THREE.BoxGeometry(0.15, 0.008, 0.02).translate(0, 0.311, 0).rotateX((i / 40) * PI * 2).rotateY((i % 2 ? 1 : -1) * 0).translate(x, AXLE, w));
      L.chrome.push(new THREE.LatheGeometry([[0.205, 0.086], [0.198, 0.1], [0.186, 0.094], [0.18, 0.05], [0.06, 0.056], [0.05, 0.078], [0.03, 0.084], [0, 0.085]].map(([r, y]) => new THREE.Vector2(r, y)), 40).rotateZ(-k * PI / 2).translate(x, AXLE, w));
      for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; L.chrome.push(new THREE.CapsuleGeometry(0.0195, 0.1, 3, 10).scale(1, 1, 0.55).translate(0, 0.118, 0).rotateZ(a).rotateY(k * PI / 2).translate(x + k * 0.079, AXLE, w)); const b = a + PI / 7; L.dark.push(new THREE.CylinderGeometry(0.026, 0.02, 0.004, 12).rotateX(PI / 2).translate(0, 0.142, 0).rotateZ(b).rotateY(k * PI / 2).translate(x + k * 0.056, AXLE, w)); }
      for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; L.dark.push(new THREE.SphereGeometry(0.006, 6, 5).translate(x + k * 0.08, AXLE + 0.036 * cos(a), w + 0.036 * sin(a))); }
    }
    // Uniones de la chapa: puertas, capó y baúl
    const seam = (f, n = 16, w = 0.0036) => L.dark.push(sheet(1, n, (u, v) => f(v, (u - 0.5) * 2 * w), null, k > 0));
    const line = (z) => seam((v, d) => { const y = mix(max(0.27, low(0.86, z)), top(z) - 0.004, v); return skin(k, uz(z) + d / 6.4, y, 0.0022); });
    for (const z of [-0.84, 0.3, 1.03]) line(z); L.dark.push(sheet(40, 1, (u, v) => skin(k, mix(uz(-0.84), uz(1.0), u), 0.27 + v * 0.006, 0.0022), null, k > 0));
    for (const [z0, z1, x0, x1] of [[-2.1, -0.82, 0.69, 0.745], [1.6, 2.2, 0.7, 0.62]]) L.dark.push(sheet(1, 18, (u, v) => { const z = mix(z0, z1, v); return lid(k * (mix(x0, x1, v) + (u - 0.5) * 0.008), z, 0.003); }, null, k > 0));
    // Moldura, picaportes, tapa de nafta y espejos
    patch('dark', k, uz(-0.82), uz(1.0), 0.455, 0.505, 0.004, 40, 5, 0.012); patch('chrome', k, uz(-0.82), uz(1.0), 0.476, 0.483, 0.0165, 40, 1); patch('dark', k, uz(-0.97), uz(0.98), 0.205, 0.25, 0.008, 30, 3, 0.012);
    for (const z of [0.2, 0.93]) { patch('dark', k, uz(z - 0.085), uz(z + 0.085), 0.742, 0.778, 0.003, 10, 4); patch('chrome', k, uz(z - 0.075), uz(z + 0.075), 0.752, 0.77, 0.008, 12, 5, 0.017); }
    if (k > 0) L.dark.push(new THREE.TorusGeometry(0.068, 0.0022, 5, 30).rotateY(PI / 2).translate(...skin(1, uz(1.66), 0.79, -0.003)));
    { const p = [k * 0.945, 0.965, -0.585]; L.paint.push(new THREE.SphereGeometry(1, 18, 12).scale(0.105, 0.068, 0.058).translate(...p)); L.dark.push(new THREE.SphereGeometry(1, 16, 8).scale(0.092, 0.057, 0.02).translate(p[0], p[1], p[2] + 0.045), new THREE.CapsuleGeometry(0.02, 0.1, 4, 10).rotateZ(PI / 2 - k * 0.3).translate(k * 0.84, 0.93, -0.585)); L.amber.push(new THREE.SphereGeometry(1, 10, 8).scale(0.012, 0.016, 0.028).translate(k * 0.86, 0.6, -0.98)); }
    // Faros: carcasa, dos ópticas y el guiño que da la vuelta a la esquina
    patch('dark', k, ux(0.3), uz(-1.97), 0.572, 0.708, 0.003, 26, 6); patch('chrome', k, ux(0.315), ux(0.7), 0.585, 0.695, 0.006, 20, 6, 0.012); patch('amber', k, ux(0.712), uz(-1.98), 0.585, 0.695, 0.006, 10, 6, 0.012);
    for (const [x, r] of [[0.4, 0.043], [0.565, 0.05]]) { const u = ux(x), [px, py, pz] = skin(k, u, 0.64, 0.006), [, , nx, nz] = at(u), a = Math.atan2(k * nx, nz); L.dark.push(new THREE.TorusGeometry(r + 0.004, 0.006, 8, 28).rotateY(a).translate(px, py, pz)); L.light.push(new THREE.SphereGeometry(r, 22, 12, 0, PI * 2, 0, PI / 2).scale(1, 0.4, 1).rotateX(PI / 2).rotateY(a).translate(px, py, pz)); }
    // Paragolpes adelante y atrás, con goma negra y antiniebla
    for (const [u0, u1] of [[0, uz(-1.74)], [uz(1.76), 1]]) { L.paint.push(sheet(30, 9, (u, v) => skin(k, mix(u0, u1, u), 0.235 + 0.285 * v, 0.066 * (1 - abs(2 * v - 1) ** 3.5) ** 0.6 * smooth(0, 0.1, u0 ? u : 1 - u) + 0.002), shade, k > 0)); patch('dark', k, u0, u1, 0.42, 0.462, 0.064, 40, 4, 0.01); }
    patch('dark', k, 0, ux(0.44), 0.268, 0.36, 0.062, 14, 3, 0.006); for (let i = 0; i < 3; i++) patch('chrome', k, 0, ux(0.42), 0.287 + i * 0.024, 0.291 + i * 0.024, 0.072, 12, 1);
    { const [x, y, z] = skin(k, ux(0.6), 0.325, 0.072); L.dark.push(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 22).rotateX(PI / 2).translate(x, y, z + 0.006)); L.chrome.push(new THREE.SphereGeometry(0.041, 18, 8, 0, PI * 2, 0, PI / 2).scale(1, 0.35, 1).rotateX(-PI / 2).translate(x, y, z - 0.004)); }
    // Parrilla
    patch('dark', k, 0, ux(0.285), 0.59, 0.7, 0.004, 12, 4); for (let i = 0; i < 5; i++) patch('chrome', k, 0, ux(0.275), 0.601 + i * 0.0205, 0.608 + i * 0.0205, 0.013, 12, 1); patch('chrome', k, 0, ux(0.295), 0.703, 0.714, 0.008, 12, 3, 0.006); for (let i = 1; i < 6; i++) { const [x, , z] = skin(k, ux(i * 0.048), 0.65, 0.008); box('dark', 0.005, 0.1, 0.008, x, 0.645, z - 0.004); }
    // Ópticas traseras: rojo, guiño y marcha atrás
    patch('dark', k, uz(1.98), ux(0.27, true), 0.655, 0.81, 0.003, 24, 5); patch('red', k, uz(1.99), ux(0.42, true), 0.735, 0.8, 0.006, 20, 5, 0.013); patch('red', k, ux(0.6, true), ux(0.42, true), 0.665, 0.728, 0.006, 10, 5, 0.011); patch('amber', k, uz(1.99), ux(0.61, true), 0.665, 0.728, 0.006, 12, 5, 0.011); patch('chrome', k, ux(0.41, true), ux(0.285, true), 0.665, 0.8, 0.006, 8, 5, 0.01);
    // Ventanillas: parantes, marcos y burletes
    const strip = (key, a0, a1, h0, h1, off, nu = 4, nv = 14) => L[key].push(sheet(nu, nv, (u, v) => cabin(k * mix(a0, a1, u), mix(h0, h1, v), off), null, k > 0));
    strip('paint', 0.66, 0.86, -0.04, 0.93, 0.008, 6); strip('paint', 2.12, 2.5, -0.04, 0.93, 0.008, 10); strip('dark', 1.5, 1.6, -0.02, 0.93, 0.006); strip('dark', 1.98, 2.02, 0, 0.92, 0.006, 2); strip('dark', 0.86, 0.89, 0, 0.93, 0.0075, 2); strip('dark', 2.09, 2.12, 0, 0.93, 0.0075, 2);
    strip('dark', 0.84, 2.14, -0.03, 0.03, 0.009, 40, 3); strip('chrome', 0.84, 2.14, 0.03, 0.042, 0.011, 40, 1); strip('dark', 0.84, 2.14, 0.885, 0.915, 0.008, 40, 2); strip('dark', 0, 0.68, -0.03, 0.025, 0.007, 20, 2); strip('dark', 2.48, PI, -0.03, 0.03, 0.007, 16, 2);
    // Limpiaparabrisas
    { const a = V(k * 0.12 - 0.22, 0.925, -0.83), b = V(k * 0.3 + 0.12, 0.965, -0.76); L.dark.push(limb([a, a.clone().lerp(b, 0.5).add(V(0, 0.02, -0.004)), b], 0.006, 0.004, 6, 6)); }
  });
  // Capó y baúl, vidrios y techo
  L.paint.push(sheet(22, 64, (u, v) => { const q = at(v), t = top(q[1]); let x = (u * 2 - 1) * max(0, q[0] - 0.045 * q[2]); return lid(x, q[1] - 0.045 * q[3], 0); }, null, true));
  L.glass.push(sheet(96, 16, (u, v) => cabin((u * 2 - 1) * PI, v * 0.94, 0), (u, v) => { const c = 0.7 + 0.6 * v; return [c, c, c]; }, true));
  L.paint.push(sheet(96, 6, (u, v) => cabin((u * 2 - 1) * PI, mix(0.905, 1, v), 0.007), null, true), sheet(96, 10, (u, v) => { const [x, y, z] = cabin((u * 2 - 1) * PI, 1, 0.007), r = 1 - v; return [x * r, y + 0.036 * (1 - r * r), 0.45 + (z - 0.45) * r]; }, null, true));
  for (const z of [1.6]) L.dark.push(sheet(30, 1, (u, v) => lid(mix(-0.7, 0.7, u), z + v * 0.007, 0.003), null, true)); L.dark.push(sheet(30, 1, (u, v) => lid(mix(-0.69, 0.69, u), -2.1 + v * 0.007, 0.003), null, true));
  // Desempañador de la luneta
  for (let i = 0; i < 8; i++) L.chrome.push(sheet(16, 1, (u, v) => cabin(PI + mix(-0.55, 0.55, u), 0.17 + i * 0.09 + v * 0.004, 0.002), null, true));
  // Patentes, insignia, antena, escape y bajos
  for (const [y, z, k] of [[0.565, 2.305, 1], [0.44, -2.352, -1]]) { box('dark', 0.325, 0.165, 0.01, 0, y, z); box('chrome', 0.3, 0.142, 0.01, 0, y, z + k * 0.003); box('dark', 0.26, 0.004, 0.003, 0, y + 0.045, z + k * 0.009);
    [[0, 1, 0, 1, 1, 0, 1], [1, 0, 0, 0, 1, 0, 1], [0, 0, 0, 0, 1, 0, 1], [1, 1, 1, 1, 1, 0, 1], [1, 0, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1]].forEach((seg, i) => { const cx = k * (-0.112 + i * 0.042 + (i > 2 ? 0.014 : 0)); [[0, 0.029, 1], [0, 0, 1], [0, -0.029, 1], [-0.011, 0.0145, 0], [0.011, 0.0145, 0], [-0.011, -0.0145, 0], [0.011, -0.0145, 0]].forEach(([x, dy, flat], n) => { if (seg[n]) box('dark', flat ? 0.026 : 0.0055, flat ? 0.0055 : 0.031, 0.003, cx + k * x, y - 0.012 + dy, z + k * 0.009); }); }); }
  L.chrome.push(new THREE.TorusGeometry(0.024, 0.005, 8, 26).scale(1.25, 1, 1).translate(0, 0.655, -2.296), new THREE.CylinderGeometry(0.0018, 0.003, 0.62, 6).rotateX(-0.32).translate(-0.66, 1.18, -0.66), new THREE.CylinderGeometry(0.026, 0.026, 0.16, 16, 1, true).rotateX(PI / 2).translate(0.5, 0.232, 2.2)); L.dark.push(new THREE.CylinderGeometry(0.023, 0.023, 0.1, 14).rotateX(PI / 2).translate(0.5, 0.232, 2.21));
  box('dark', 1.52, 0.5, 3.7, 0, 0.5, 0); box('dark', 1.3, 0.12, 4.2, 0, 0.26, 0);
  return (made = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, k === 'mud' ? merge4(v) : join(v)])));
}
// El capó como se ve desde adentro: la misma chapa de afuera, con más puntos y las uniones marcadas
export function bonnet() {
  const paint = [], dark = [], chrome = [], end = uz(-0.8), flat = (f, nu, nv) => sheet(nu, nv, f, null, true);
  paint.push(sheet(72, 110, (u, v) => { const q = at(v * end); return lid((u * 2 - 1) * max(0, q[0] - 0.045 * q[2]), q[1] - 0.045 * q[3]); }, (u, v, [x, , z]) => { const c = 0.94 + 0.09 * noise(x * 7, z * 5, 2) - 0.35 * bump(abs(x) - mix(0.69, 0.745, smooth(-2.1, -0.82, z)), 0.012); return [c, c, c]; }, true));
  for (const k of [1, -1]) {
    paint.push(sheet(60, 6, (u, v) => skin(k, u * end, mix(top(at(u * end)[1]) - 0.22, top(at(u * end)[1]), v)), () => [1, 1, 1], k > 0));
    dark.push(flat((u, v) => lid(k * mix(0.69, 0.745, 1 - v) + (u - 0.5) * 0.007, mix(-0.82, -2.1, 1 - v), 0.0025), 1, 40)); // unión con el guardabarros
    dark.push(new THREE.CylinderGeometry(0.011, 0.014, 0.012, 14).translate(...lid(k * 0.27, -0.98, 0.005))); chrome.push(new THREE.SphereGeometry(0.0035, 8, 6).translate(...lid(k * 0.27, -0.973, 0.011))); // lavaparabrisas
  }
  dark.push(flat((u, v) => lid(mix(-0.69, 0.69, u), -2.1 + v * 0.007, 0.0025), 40, 1));
  return { paint: join(paint), dark: join(dark), chrome: join(chrome) };
}
// El barro lleva transparencia en el cuarto canal del color: join() espera tres, así que se une aparte
function merge4(list) { const g = new THREE.BufferGeometry(), idx = []; let base = 0; for (const [n, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 4]]) g.setAttribute(n, new THREE.Float32BufferAttribute(list.flatMap((q) => [...q.attributes[n].array]), s)); for (const q of list) { for (const i of q.index.array) idx.push(i + base); base += q.attributes.position.count; } g.setIndex(idx); return g; }
