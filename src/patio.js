// El patio: lo que hay afuera de la casa cuando se sale a tirar la basura. Todo va en las medidas de la casa: x a los costados,
// z hacia el camino, y = 0 el piso de adentro. Así el interior y el monte comparten el mismo lugar.
import * as THREE from 'three';
import { pbr } from './pbr.js';
import { createPossum } from './bichos.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
const BOX = { x0: -10.6, x1: 5.9, z0: -5, z1: 6.4 }; // hasta dónde se puede ir con los chicos solos adentro
const W = 2.1, D = 1.1, BACK = 1.3, FRONT = 1.06; // el contenedor: ancho, fondo y altura atrás y adelante

export function createPatio({ house, height }) {
  const can = V(-8.5, 0, -2.6), root = new THREE.Group(); house.add(root); // al salir, a la derecha, contra el costado de la casa
  const ground = (x, z) => { const g = height(x, z); return Math.abs(x) < 6.5 && z > 0 && z < 3.3 && (z < 2.3 || Math.abs(x) < 1.7) ? Math.max(g, 0.045 - Math.max(0, z - 2.3) * 0.38) : g; };
  const walls = [[-6.4, 0.12, -6.4, 2.35], [6.7, 0.12, 6.7, 2.35], [-6.4, 2.35, -1.75, 2.35], [1.75, 2.35, 6.7, 2.35], [-6.32, 0, -6.32, -8.5, 0.05], [can.x - W / 2 + 0.5, can.z, can.x + W / 2 - 0.5, can.z, 0.52]];

  /* Contenedor de chapa con dos tapas de plástico, sobre una losa */
  const green = pbr('metal', { color: 0x4f6b55, metalness: 0.15 }), rust = pbr('metal', { color: 0x7a5034, metalness: 0.1 }), slab = pbr('plaster', { color: 0x8d8c84 }), plastic = new THREE.MeshStandardMaterial({ color: 0x23282a, roughness: 0.62 }), steel = new THREE.MeshStandardMaterial({ color: 0x3a3c3b, roughness: 0.5, metalness: 0.5 }), inside = new THREE.MeshStandardMaterial({ color: 0x1b201d, roughness: 0.95, side: THREE.DoubleSide }), sack = new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.32 });
  const put = (g, m, x = 0, y = 0, z = 0, to = root) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const box = (w, h, d, m, x, y, z, to) => { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)) > 0.7, b = Math.abs(n.getY(i)) > 0.7; uv.setXY(i, ((a ? p.getZ(i) : p.getX(i)) + x) / 1.1, ((b ? p.getZ(i) : p.getY(i)) + y) / 1.1); } return put(g, m, x, y, z, to); };
  box(W + 0.7, 0.5, D + 1.0, slab, 0, -0.21, 0.1);
  // Los costados son más altos atrás que adelante
  const side = new THREE.Shape([[-D / 2, 0.16], [D / 2, 0.16], [D / 2, FRONT], [-D / 2, BACK]].map(([a, b]) => new THREE.Vector2(a, b)));
  for (const k of [-1, 1]) { const g = new THREE.ExtrudeGeometry(side, { depth: 0.04, bevelEnabled: false }); g.rotateY(-Math.PI / 2); put(g, green, (k * W) / 2 + 0.02, 0, 0); for (const z of [-0.3, 0.02, 0.34]) box(0.05, 0.86, 0.07, green, k * (W / 2 + 0.03), 0.62, z); box(0.1, 0.13, 0.62, green, k * (W / 2 + 0.06), 0.78, 0); }
  box(W, FRONT - 0.16, 0.04, green, 0, (FRONT + 0.16) / 2, D / 2); box(W, BACK - 0.16, 0.04, green, 0, (BACK + 0.16) / 2, -D / 2); box(W - 0.02, 0.05, D, rust, 0, 0.18, 0);
  for (let i = 0; i < 6; i++) box(0.07, FRONT - 0.3, 0.05, green, mix(-W / 2 + 0.16, W / 2 - 0.16, i / 5), FRONT / 2 + 0.06, D / 2 + 0.035); box(W + 0.1, 0.075, 0.075, green, 0, FRONT - 0.02, D / 2 + 0.03); box(W + 0.02, 0.1, 0.06, rust, 0, 0.2, D / 2 + 0.03);
  for (const k of [-1, 1]) for (const z of [-0.4, 0.4]) { put(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 20).rotateZ(Math.PI / 2), plastic, k * (W / 2 - 0.2), 0.115, z); box(0.09, 0.08, 0.1, steel, k * (W / 2 - 0.2), 0.16, z); }
  box(W - 0.06, 0.02, D - 0.06, inside, 0, 0.24, 0); { const g = new THREE.BoxGeometry(W - 0.07, 0.9, D - 0.07); put(g, new THREE.MeshStandardMaterial({ color: 0x232a25, roughness: 0.95, side: THREE.BackSide }), 0, 0.68, 0).castShadow = false; }
  // Bolsas que ya estaban
  const bagG = new THREE.SphereGeometry(1, 30, 22), bp = bagG.attributes.position; for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), a = Math.atan2(z, x), up = Math.max(0, y), f = (1 + (0.03 + 0.08 * up) * Math.sin(a * 9 + y * 3) + 0.03 * Math.sin(a * 15 - y * 7)) * (1 - 0.8 * ease((y - 0.45) / 0.5)); bp.setXYZ(i, x * f, y, z * f); } bagG.computeVertexNormals();
  for (const [x, y, z, s, r] of [[-0.72, 0.42, 0.1, 0.28, 0.3], [-0.25, 0.4, -0.2, 0.3, 1.4], [0.72, 0.38, -0.25, 0.27, 2.2], [0.3, 0.36, 0.2, 0.25, 4], [-0.5, 0.58, -0.28, 0.24, 5]]) { const o = put(bagG, sack, x, y, z); o.scale.set(s, s * 1.05, s); o.rotation.set(0.25 * Math.sin(r * 3), r, 0.3 * Math.cos(r * 2)); }
  // Tapas: giran desde atrás. a: cuánto está abierta
  const slope = Math.atan2(BACK - FRONT, D), lids = [-1, 1].map((k) => {
    const g = new THREE.Group(), L = D / Math.cos(slope) + 0.09, w = W / 2 - 0.015; g.position.set((k * W) / 4, BACK + 0.03, -D / 2 - 0.01); root.add(g); const leaf = new THREE.Group(); g.add(leaf);
    box(w, 0.022, L, plastic, 0, 0, L / 2, leaf); for (const x of [-0.3, 0, 0.3]) box(0.07, 0.03, L - 0.16, plastic, x, 0.02, L / 2, leaf); box(w, 0.05, 0.03, plastic, 0, -0.016, L - 0.012, leaf); for (const x of [-0.32, 0.32]) { const c = put(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 12).rotateZ(Math.PI / 2), steel, x, 0, 0, leaf); c.castShadow = false; }
    return { g, a: 0, v: 0, to: 0, len: L, k };
  }), lid = lids[1];
  const spin = (l) => { l.g.rotation.x = slope - l.a; };

  /* Los bichos: la madre, con las crías en el lomo, y otra más atrás */
  const mum = createPossum({ size: 1.75, coat: 14, babies: 6 }), other = createPossum({ size: 1.5, coat: 10 }); for (const p of [mum, other]) { p.root.visible = false; root.add(p.root); } root.traverse((o) => { o.userData.yard = true; });
  let far = false, state = null, sfx = () => {}; const top = V(), edge = V(), face = V(), at = V(), back = V();
  // Una corrida por puntos del piso. s: metros desde el arranque
  const run = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z)), false, 'centripetal'); return { c, len: c.getLength() }; };
  // Salta hacia la izquierda de quien mira, pasa al lado y se pierde en el monte; la otra sale de atrás y cruza por delante
  const PATH = { mum: run([[0.05, 0.95], [-0.75, 1.35], [-1.9, 1.3], [-3.6, 0.2], [-6, -2.2], [-9.5, -5.5]]), other: run([[1.55, -0.9], [1.5, 0.2], [0.9, 1.05], [-0.6, 1.25], [-2.3, 1.7], [-4.6, 1.9], [-9, 0.6]]) };
  function along(p, path, s, t, v) { // la pone sobre el camino, mirando hacia donde va y siguiendo el terreno
    const k = clamp(s / path.len); path.c.getPointAt(k, at); path.c.getTangentAt(k, back); const y = (x, z) => ground(can.x + x, can.z + z) - can.y, slabY = Math.abs(at.x) < W / 2 + 0.35 && at.z > -0.95 && at.z < 1.15 ? 0.04 : -9, h = Math.max(slabY, y(at.x, at.z)); p.root.position.set(at.x, h, at.z); p.root.rotation.set(0, Math.atan2(back.x, back.z), 0); p.pose({ t, gait: 1, phase: s * 11, look: 0.15 * Math.sin(s * 2), eyes: 0 }); return k >= 1;
  }
  function scare(dt, t, eye) {
    const q = state; const was = q.t, T = (q.t += dt), hit = (s) => was < s && T >= s, H = FRONT + 0.05;
    face.copy(eye).sub(can); // de cara al que abrió
    if (hit(0.001)) { mum.root.visible = true; lid.to = 1.95; lid.v = 9; sfx('hiss'); }
    const J = 1.95; // salta
    if (T < J) { const up = ease(T / 0.16), x = 0.42, yaw = Math.atan2(face.x - x, face.z - D / 2); mum.root.position.set(x, mix(0.5, H - 0.1, up), mix(0.0, D / 2 - 0.13, up)); mum.root.rotation.set(0, yaw * 0.8, 0); mum.pose({ t, hiss: ease(T / 0.12) * (0.86 + 0.14 * Math.sin(T * 9)), rear: 0.62, look: 0.12 * Math.sin(T * 3.1), nod: 0.14 - 0.1 * Math.sin(T * 5), eyes: 0.95 * ease((T - 0.05) / 0.1) }); }
    if (hit(0.95)) sfx('hiss');
    if (hit(J)) sfx('scamper');
    if (T >= J && !q.gone) {
      const a = T - J, air = 0.42; if (a < air) { const k = a / air, e = ease(k); mum.root.position.set(mix(0.42, 0.05, e), mix(H - 0.1, 0.05, k * k) + 0.14 * Math.sin(k * Math.PI), mix(D / 2 - 0.13, 0.95, e)); mum.root.rotation.set(0.5 * Math.sin(k * Math.PI), mix(0, -0.95, e), 0); mum.pose({ t, gait: 0.8, phase: 1.2 + k, hiss: 0.5 * (1 - k), eyes: 0.9 * (1 - k) }); }
      else if (along(mum, PATH.mum, (a - air) * (3.1 + 0.5 * Math.min(1, a - air)), t)) { q.gone = true; mum.root.visible = false; }
    }
    if (hit(1.5)) { other.root.visible = true; sfx('scamper'); } if (T > 1.5 && !q.other && along(other, PATH.other, (T - 1.5) * 3.3, t)) { q.other = true; other.root.visible = false; }
    if (q.gone && q.other) state = { over: true };
  }
  const patio = {
    can, top, walls, ground, lid,
    out: (p) => p.y < 1.5 && p.y > -1.7 && (p.z > 0.03 || p.x < -6.2),
    wood: (p) => p.z < 3.2 && p.z > 0 && Math.abs(p.x) < 6.5,
    // No se aleja: los chicos están solos
    keep(p) { const x = clamp(p.x, BOX.x0, BOX.x1), z = clamp(p.z, BOX.z0, BOX.z1); far = Math.hypot(x - p.x, z - p.z) > 1e-4; p.x = x; p.z = z; },
    get far() { return far; }, get stir() { return !!state && !state.over || Math.abs(lid.a - lid.to) > 0.01; }, get mum() { return mum; }, get near() { return mum.root.visible || other.root.visible; }, get over() { return !!state?.over; },
    place() { can.y = height(can.x, can.z) - 0.02; root.position.copy(can); top.set(can.x + 0.5, can.y + FRONT + 0.06, can.z + D / 2); },
    hear(f) { sfx = f; },
    lookAt: () => face.copy(mum.root.position).add(can).add(V(0, 0.3, 0.15)),
    lift(a) { lid.to = a; }, rattle(n = 1) { lid.v += 1.6 * n; sfx('scratch'); }, burst() { state = { t: 0 }; },
    shut() { lid.to = 0; },
    reset() { state = null; for (const l of lids) { l.a = l.v = l.to = 0; spin(l); } mum.root.visible = other.root.visible = false; },
    quality(low) { for (const p of [mum, other]) p.quality(low ? 0.45 : 1); },
    // Para que la placa los tenga listos antes del susto
    warm(on) { mum.root.visible = other.root.visible = on; },
    tick(dt, t, eye) {
      if (!dt) return; const l = lid; // la tapa pesa: se abre con envión, cae y golpea
      if (l.to > l.a && l.v >= 0 && l.to > 1) { l.a += l.v * dt; if (l.a > l.to) { l.a = l.to; l.v = 0; } } else if (l.to > 0) { l.a += (l.to - l.a) * (1 - Math.exp(-dt * 9)); l.v = 0; } else if (l.a > 0 || l.v) { l.v -= 11 * Math.max(0.25, Math.cos(l.a - 0.3)) * dt; l.a += l.v * dt; if (l.a <= 0) { const v = -l.v; l.a = 0; l.v = v > 0.6 ? v * 0.22 : 0; if (v > 2.2) sfx('lid'); } }
      spin(l); if (state && !state.over) scare(dt, t, eye);
    },
  };
  patio.edge = () => /* dónde se agarra la tapa */ edge.set(can.x + W / 4 - 0.16, can.y + BACK + 0.03 - Math.sin(slope - lid.a) * lid.len, can.z - D / 2 + Math.cos(slope - lid.a) * lid.len);
  patio.place(); patio.reset(); return patio;
}
