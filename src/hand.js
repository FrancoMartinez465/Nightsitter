// Manos esculpidas: huesos con volumen que se funden entre sí, pasados a malla, con nudillos,
// tendones, uñas y pliegues. Se arman una sola vez por postura y después se reflejan y escalan.
import * as THREE from 'three';

const { min, max, abs, sqrt, floor, ceil, sin, cos, PI } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, bump = (x, w) => Math.exp(-((x / w) ** 2));
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
export function noise(x, y, z) { const X = floor(x), Y = floor(y), Z = floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z), h = (i, j, k) => hash(X + i, Y + j, Z + k); return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), a), mix(h(0, 1, 0), h(1, 1, 0), a), b), mix(mix(h(0, 0, 1), h(1, 0, 1), a), mix(h(0, 1, 1), h(1, 1, 1), a), b), c) * 2 - 1; }
export const join = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; }; // unión suave
export const bone = (a, b, ra, rb) => { const d = b.clone().sub(a); return [a.x, a.y, a.z, d.x, d.y, d.z, 1 / max(1e-9, d.lengthSq()), ra, rb - ra]; };
export const away = (B, x, y, z) => { const px = x - B[0], py = y - B[1], pz = z - B[2], h = min(1, max(0, (px * B[3] + py * B[4] + pz * B[5]) * B[6])), qx = px - B[3] * h, qy = py - B[4] * h, qz = pz - B[5] * h; return sqrt(qx * qx + qy * qy + qz * qz) - B[7] - B[8] * h; };

/* fingers: cinco cadenas de cuatro puntos (nudillo a punta), la última es el pulgar.
   wrist, across (hacia el índice), back (dorso) y arm (hacia el codo) ubican la palma. */
function sculpt({ fingers, backs, wrist, across, back, arm, step, sleeve = arm }) {
  const R = [[0.0098, 0.0089, 0.0079, 0.0066], [0.0101, 0.0092, 0.0081, 0.0068], [0.0096, 0.0088, 0.0077, 0.0064], [0.0085, 0.0077, 0.0068, 0.0057], [0.0128, 0.0112, 0.0102, 0.0078]];
  const at = (u, b, l = 0) => wrist.clone().addScaledVector(across, u).addScaledVector(back, b).addScaledVector(arm, l);
  const root = [0.0135, 0.0045, -0.0045, -0.0125], palm = [], chains = [], joints = [], nails = [];
  root.forEach((u, i) => { palm.push(bone(at(u, 0), fingers[i][0], 0.0135, 0.0112)); if (i) palm.push(bone(at(u + 0.004, -0.004), fingers[i][0].clone().lerp(fingers[i - 1][0], 0.5).addScaledVector(back, -0.003), 0.0125, 0.0098)); });
  palm.push(bone(at(-0.013, -0.006, -0.012), fingers[3][0].clone().addScaledVector(back, -0.004).lerp(wrist, 0.25), 0.0135, 0.0108)); // canto de la mano
  const ball = fingers[4][0], web = fingers[4][1].clone().lerp(fingers[0][0], 0.42).lerp(ball, 0.3); palm.push(bone(ball, web, 0.0125, 0.007)); // base del pulgar y la piel que lo une
  for (const u of [-0.0095, 0.0095]) palm.push(bone(at(u, 0, -0.006), at(u, 0).addScaledVector(sleeve, 0.055), 0.0178, sleeve === arm ? 0.0192 : 0.0145));
  const cords = root.map((u, i) => bone(at(u * 0.8, 0.0125, -0.01), fingers[i][0].clone().addScaledVector(back, 0.0088), 0.0014, 0.002));
  fingers.forEach((p, i) => {
    const r = R[i], c = []; for (let j = 0; j < 3; j++) c.push(bone(p[j], p[j + 1], r[j], r[j + 1])); chains.push(c);
    for (let j = 0; j < 3; j++) joints.push({ p: p[j].clone().addScaledVector(j ? backs[i][j] : i < 4 ? back : backs[i][0], r[j] * 0.7), r: r[j], j });
    const d = p[3].clone().sub(p[2]), L = d.length(); d.normalize(); const b = backs[i][3].clone().addScaledVector(d, -backs[i][3].dot(d)).normalize(); nails.push({ o: p[2].clone().addScaledVector(d, L * 0.88), d, b, s: d.clone().cross(b), w: r[3] * 0.86, l: r[3] * 1.25, r: r[3] });
  });
  const knob = joints.map((q) => [q.p.x, q.p.y, q.p.z, q.r * (q.j ? 0.42 : 0.5)]);
  const field = (x, y, z) => {
    let d = 1; for (const b of palm) d = join(d, away(b, x, y, z), 0.011); for (const b of cords) d = join(d, away(b, x, y, z), 0.005);
    let f = 1; for (let i = 0; i < 5; i++) { const c = chains[i]; let e = join(join(away(c[0], x, y, z), away(c[1], x, y, z), 0.0035), away(c[2], x, y, z), 0.003); for (let j = 0; j < 3; j++) { const k = knob[i * 3 + j], q = sqrt((x - k[0]) ** 2 + (y - k[1]) ** 2 + (z - k[2]) ** 2) - k[3]; e = join(e, q, 0.006); } const near = join(d, e, i === 4 ? 0.013 : 0.009); f = min(f, near); }
    return f;
  };
  const nail = (x, y, z) => { let m = 0, edge = 0, moon = 0; for (const n of nails) { const px = x - n.o.x, py = y - n.o.y, pz = z - n.o.z, l = (px * n.d.x + py * n.d.y + pz * n.d.z) / n.l, s = (px * n.s.x + py * n.s.y + pz * n.s.z) / n.w, b = px * n.b.x + py * n.b.y + pz * n.b.z; if (b < n.r * 0.25 || b > n.r * 1.7) continue; const q = (abs(l) ** 3 + abs(s) ** 3) ** (1 / 3); m = max(m, smooth(1.02, 0.9, q)); edge = max(edge, bump(q - 1.04, 0.1)); moon = max(moon, smooth(1, 0.9, q) * smooth(-0.55, -0.8, l)); } return [m, edge, moon]; };
  // Pliegues sobre las articulaciones y grano fino: entran en el relieve, no en la forma
  const fine = (x, y, z) => { let c = 0; for (let k = 0; k < joints.length; k++) { const q = joints[k]; if (!q.j) continue; const f = fingers[(k / 3) | 0], a = f[q.j - 1], b = f[q.j + 1], l = ((x - q.p.x) * (b.x - a.x) + (y - q.p.y) * (b.y - a.y) + (z - q.p.z) * (b.z - a.z)) / a.distanceTo(b), r = sqrt((x - q.p.x) ** 2 + (y - q.p.y) ** 2 + (z - q.p.z) ** 2); if (r < q.r * 1.3) c += smooth(q.r * 1.3, q.r * 0.4, r) * (0.5 + 0.5 * cos(l * 2600 + noise(x * 300, y * 300, z * 300) * 1.6)); } return c; };
  const rough = (x, y, z) => { const [m, e] = nail(x, y, z); return field(x, y, z) + (1 - m) * (0.00022 * fine(x, y, z) + 0.00016 * noise(x * 520, y * 520, z * 520) + 0.0003 * noise(x * 130, y * 130, z * 130)) + 0.00025 * e - 0.0002 * m; };

  const lo = V(1, 1, 1), hi = V(-1, -1, -1), grow = (p, r) => { lo.min(p.clone().subScalar(r)); hi.max(p.clone().addScalar(r)); }; fingers.flat().forEach((p) => grow(p, 0.02)); grow(wrist, 0.032); grow(wrist.clone().addScaledVector(sleeve, 0.056), 0.034);
  // Color: sombra entre los dedos, nudillos y yemas más rojos, uñas claras
  return surface({ field, rough, lo, hi, step, paint: (x, y, z, gx, gy, gz) => {
    const shade = min(1, 0.42 + 0.58 * max(0, field(x + gx * 0.007, y + gy * 0.007, z + gz * 0.007)) / 0.007), [nl, edge, moon] = nail(x, y, z), spots = 1 + 0.07 * noise(x * 170, y * 170, z * 170) + 0.04 * noise(x * 700, y * 700, z * 700);
    let red = 0; for (const q of joints) red = max(red, bump(sqrt((x - q.p.x) ** 2 + (y - q.p.y) ** 2 + (z - q.p.z) ** 2), q.r * 1.15) * (q.j ? 0.8 : 0.65)); for (const p of fingers) red = max(red, 0.7 * bump(p[3].distanceTo(V(x, y, z)), 0.012));
    const c = shade * spots * (1 - 0.16 * min(1, fine(x, y, z))) * (1 - 0.22 * edge * (1 - nl));
    const skin = [c * (1 + 0.04 * red), c * (1 - 0.17 * red), c * (1 - 0.16 * red)], plate = [1.16, 1.12, 1.16].map((v) => v * shade * (1 + 0.14 * moon)); return skin.map((v, q) => mix(v, plate[q], nl));
  } });
}

/* Malla de un volumen dado por su distancia: un punto por celda que cruza la superficie.
   field da la forma, rough le suma el relieve fino (solo para la luz) y paint el color de cada punto. */
export function surface({ field, rough = field, paint, lo, hi, step, B = 5 }) {
  const n = ['x', 'y', 'z'].map((a) => ceil((hi[a] - lo[a]) / step / B) * B + 1), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz).fill(1), I = (i, j, k) => i + nx * (j + ny * k), reach = step * B * 0.87 + 0.004;
  for (let c = 0; c < nz - 1; c += B) for (let b = 0; b < ny - 1; b += B) for (let a = 0; a < nx - 1; a += B) { const h = (B / 2) * step, d = field(lo.x + a * step + h, lo.y + b * step + h, lo.z + c * step + h), near = abs(d) < reach; for (let k = c; k <= c + B; k++) for (let j = b; j <= b + B; j++) for (let i = a; i <= a + B; i++) { const o = I(i, j, k); if (near) { if (F[o] === 1 || F[o] === -1) F[o] = field(lo.x + i * step, lo.y + j * step, lo.z + k * step); } else if (d < 0 && F[o] === 1) F[o] = -1; } }
  const id = new Int32Array(F.length).fill(-1), pos = [], nor = [], col = [], uv = [], idx = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], f = new Array(8), e = 0.00035;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let s = 0; for (let q = 0; q < 8; q++) { f[q] = F[I(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (f[q] < 0) s++; } if (!s || s === 8) continue;
    let x = 0, y = 0, z = 0, m = 0; for (const [a, b] of E) if (f[a] < 0 !== f[b] < 0) { const t = f[a] / (f[a] - f[b]); x += mix(a & 1, b & 1, t); y += mix((a >> 1) & 1, (b >> 1) & 1, t); z += mix(a >> 2, b >> 2, t); m++; }
    x = lo.x + (i + x / m) * step; y = lo.y + (j + y / m) * step; z = lo.z + (k + z / m) * step;
    let gx = rough(x + e, y, z) - rough(x - e, y, z), gy = rough(x, y + e, z) - rough(x, y - e, z), gz = rough(x, y, z + e) - rough(x, y, z - e), g = 1 / (sqrt(gx * gx + gy * gy + gz * gz) || 1); gx *= g; gy *= g; gz *= g;
    id[I(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(gx, gy, gz); uv.push(x * 8, y * 8);
    col.push(...paint(x, y, z, gx, gy, gz));
  }
  const quad = (a, b, c, d, turn) => { if (min(a, b, c, d) < 0) return; turn ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[I(i, j, k)] < 0;
    if (s !== F[I(i + 1, j, k)] < 0) quad(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j - 1, k)], id[I(i, j, k)], !s);
    if (s !== F[I(i, j + 1, k)] < 0) quad(id[I(i - 1, j, k - 1)], id[I(i, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], s);
    if (s !== F[I(i, j, k + 1)] < 0) quad(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i - 1, j, k)], id[I(i, j, k)], !s);
  }
  const G = new THREE.BufferGeometry(); for (const [name, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) G.setAttribute(name, new THREE.Float32BufferAttribute(a, s)); G.setIndex(idx); return G;
}

const cache = {}, once = (key, f) => (cache[key] ??= f());
// Pellizco para la llave: puño a medio cerrar y el pulgar estirado contra el costado del índice. PINCH es dónde queda la cabeza de la llave
export const PINCH = V(0.0385, -0.098, 0.021), PALM = V(0.006, -0.088, 0.043); // PALM: el centro de un picaporte agarrado con la mano suelta
export function pinchGeometry(size = 1, side = 1) {
  return placed(once('pinch', () => {
    const q = new THREE.Quaternion(), fingers = [], backs = [], axis = V(-1, 0, 0); [[0.0275, 0.04, 0.78], [0.0098, 0.044, 0.86], [-0.0092, 0.041, 0.92], [-0.0268, 0.032, 0.96]].forEach(([x, l, c], i) => { const p = V(x, -0.088 + [0.001, -0.002, 0.001, 0.007][i], 0), d = V(x * 0.5, -1, 0).normalize(), out = [p.clone()], b = [d.clone().cross(axis).multiplyScalar(-1).normalize()]; [l, l * 0.62, l * 0.46].forEach((s, j) => { d.applyQuaternion(q.setFromAxisAngle(axis, c * [1.35, 1.55, 0.9][j])); out.push(p.addScaledVector(d, s).clone()); b.push(d.clone().cross(axis).multiplyScalar(-1).normalize()); }); fingers.push(out); backs.push(b); });
    fingers.push([V(0.019, -0.022, 0.006), V(0.0385, -0.05, 0.017), V(0.0475, -0.077, 0.022), V(0.0485, -0.1, 0.0215)]); backs.push([0, 1, 2, 3].map(() => V(1, 0.1, 0.1).normalize()));
    return sculpt({ fingers, backs, wrist: V(0, 0, 0), across: V(1, 0, 0), back: V(0, 0, -1), arm: V(0, 1, 0), step: 0.0023 });
  }), new THREE.Matrix4().makeScale(side * size, size, size));
}

// Copia movida; si la matriz refleja, da vuelta los triángulos
function placed(g, m) { const o = g.clone().applyMatrix4(m); if (m.determinant() < 0) { const a = o.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } } return o; }

/* Mano suelta. curl va de 0 (abierta) a 1 (puño). El origen es la muñeca, los dedos apuntan a -y
   y la palma mira a +z. side 1 pone el pulgar en +x. */
export function handGeometry(curl, side = 1, size = 1, thumb = curl, long = 1) { // long estira los dedos; las puntas quedan en userData.tips
  const g = once(`${curl},${thumb},${long}`, () => {
    const q = new THREE.Quaternion(), walk = (p, d, axis, lens, bends) => { const out = [p.clone()], dirs = [d.clone()]; lens.forEach((l, i) => { d.applyQuaternion(q.setFromAxisAngle(axis, bends[i])); dirs.push(d.clone()); out.push(p.addScaledVector(d, l).clone()); }); return [out, dirs]; };
    const fingers = [], backs = [];
    [[0.0285, 0.04], [0.0098, 0.044], [-0.0092, 0.041], [-0.0268, 0.032]].forEach(([x, l], i) => { const c = curl * (1 + 0.1 * i) + 0.02 * i, axis = V(-1, 0, 0), [p, d] = walk(V(x, -0.088 + [0.001, -0.002, 0.001, 0.007][i], 0), V(x * 0.9, -1, 0).normalize(), axis, [l * long, l * 0.62 * long, l * 0.46 * long], [c * 1.35, c * 1.55, c * 0.9]); fingers.push(p); backs.push(d.map((e) => e.clone().cross(axis).multiplyScalar(-1).normalize())); });
    const axis = V(-1, -0.5, 0).normalize(), [p, d] = walk(V(0.019, -0.022, 0.006), V(0.55, -0.76, 0.3).normalize(), axis, [0.036 * long, 0.028 * long, 0.021 * long], [thumb * 0.35, thumb * 0.7 + 0.1, thumb * 0.6 + 0.08]); fingers.push(p); backs.push(d.map((e) => e.clone().cross(axis).multiplyScalar(-1).normalize()));
    for (const b of backs) for (const v of b) if (v.z > 0 && curl < 0.3) v.negate();
    const made = sculpt({ fingers, backs, wrist: V(0, 0, 0), across: V(1, 0, 0), back: V(0, 0, -1), arm: V(0, 1, 0), step: 0.0023 }); made.userData.tips = fingers.map((f, i) => [f.at(-1).clone(), f.at(-1).clone().sub(f.at(-2)).normalize(), backs[i].at(-1).clone()]); return made;
  });
  return placed(g, new THREE.Matrix4().makeScale(side * size, size, size));
}

/* Mano cerrada sobre el aro de un volante. T sigue el aro hacia arriba, N sale del centro y A mira al conductor.
   elbow es hacia dónde sale el antebrazo, en esos mismos ejes. Devuelve la malla con la muñeca en el origen y dónde va esa muñeca respecto del aro. */
export function gripGeometry(T, N, A, rim, radius, size = 1, elbow = null, open = 0) {
  const r = rim / size, big = radius / size, sag = (t) => (-t * t) / (2 * big), wrist = V(-0.038, 0.049, 0.079);
  const g = once(`aro ${r.toFixed(4)} ${elbow} ${open}`, () => {
    const o = r - 0.0155, fingers = [], backs = [], ring = (t, n, a) => { const l = Math.hypot(n, a); return V(t, (n * (l + o)) / l + sag(t), (a * (l + o)) / l); };
    [[0.0315, 1], [0.0108, 1.03], [-0.0098, 1], [-0.0285, 0.9]].forEach(([t, s], i) => { const c = [ring(t, 0.0345, 0.013), ring(t - 0.001, 0.0142 * s, -0.0262 * s), ring(t - 0.003, -0.0115 * s, -0.0232), ring(t - 0.005, mix(-0.0195, -0.0238, (s - 0.9) * 10), -0.0088)]; if (i === 3) c[1].z += 0.001; if (open) { c[2].lerp(c[1].clone().add(V(-0.002, -0.004, -0.0235)), open); c[3].lerp(c[2].clone().add(V(-0.002, -0.012, -0.0125)), open); } fingers.push(c); backs.push(c.map((p) => V(0, p.y - sag(t), p.z).normalize())); });
    const th = [V(-0.02, 0.036, 0.062), ring(0.017, 0.007, 0.0335), ring(0.043, -0.0075, 0.0258), ring(0.0625, -0.0135, 0.0215)]; if (open) [[0, 0.004, 0.006], [0, 0.014, 0.012], [0, 0.026, 0.018]].forEach((o, i) => th[i + 1].addScaledVector(V(...o), open)); fingers.push(th); backs.push(th.map((p) => V(0, p.y * 0.4, p.z).normalize()));
    const mid = fingers[1][0].clone().lerp(fingers[2][0], 0.5), arm = wrist.clone().sub(mid).normalize(), across = V(1, 0, 0).addScaledVector(arm, -arm.x).normalize(), back = across.clone().cross(arm).normalize(); if (back.y < 0) back.negate();
    const made = sculpt({ fingers, backs, wrist, across, back, arm: arm.clone(), sleeve: elbow ? V(...elbow).normalize() : arm, step: open ? 0.0023 : 0.0017 }).translate(-wrist.x, -wrist.y, -wrist.z); made.userData.frame = [across, arm, back]; return made;
  });
  const m = new THREE.Matrix4().makeBasis(T, N, A), at = wrist.clone().multiplyScalar(size); return { geometry: placed(g, m.clone().scale(V(size, size, size))), at: at.applyMatrix4(m) };
}

/* La misma mano cerrada, sobre una barra recta (la manija de la heladera), con el origen y los ejes de handGeometry: muñeca en el
   origen, dedos a -y, palma a +z. side 1 es la izquierda. barFrame pasa de los ejes de la barra (hacia el índice, hacia la palma, hacia el codo) a los de la mano. */
const RIM = 0.0125, X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), basis = (a, b, c) => new THREE.Matrix4().makeBasis(a, b, c);
const toHand = (side, size, open) => { const { geometry, at } = gripGeometry(X, Y, Z, RIM, 1e4, size, null, open), [across, arm, back] = geometry.userData.frame; return [basis(X.clone().multiplyScalar(side), Y, Z.clone().negate()).multiply(basis(across, arm, back).transpose()), at, geometry]; };
export const barGeometry = (side, size, open = 0) => { const [m, , g] = toHand(side, size, open); return placed(g, m); };
export const barFrame = (side, size) => { const [m, at] = toHand(side, size, 0); return { turn: m.transpose(), at }; }; // turn: de los ejes de la mano a los de la barra; at: la muñeca vista desde la barra
