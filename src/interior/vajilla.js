// Lo que hace falta para comer y lavar: esponja, espuma, agua con jabón, restos en el plato y cubiertos sueltos.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
let seed = 4211; const R = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
const clamp = (x) => Math.min(1, Math.max(0, x)), sm = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); }, V = (x, y, z) => new THREE.Vector3(x, y, z);
const std = (o) => new THREE.MeshStandardMaterial(o), draw = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// Esponja amarilla con el lado verde de fregar
export function sponge() {
  const pores = (base, dark, light, n) => draw(256, 256, (g) => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); for (let i = 0; i < n; i++) { g.fillStyle = i % 3 ? dark : light; g.globalAlpha = R(0.15, 0.6); g.beginPath(); g.ellipse(R(0, 256), R(0, 256), R(1, 6), R(1, 4.5), R(0, 3), 0, 7); g.fill(); } g.globalAlpha = 1; });
  const y = pores('#d9b04a', '#a67c22', '#f0d27c', 620), v = pores('#4f6f3c', '#2f4a26', '#7c9a5c', 900), g = new THREE.Group();
  const a = new THREE.Mesh(new RoundedBoxGeometry(0.105, 0.024, 0.066, 4, 0.008), std({ map: y, bumpMap: y, bumpScale: 1.5, roughness: 0.95 })), b = new THREE.Mesh(new RoundedBoxGeometry(0.105, 0.009, 0.066, 3, 0.004), std({ map: v, bumpMap: v, bumpScale: 2, roughness: 1 })); a.position.y = 0.021; b.position.y = 0.0055; for (const m of [a, b]) { m.castShadow = m.receiveShadow = true; g.add(m); } return g;
}

// Espuma: globitos amontonados que nacen por donde pasó la esponja y se escurren con el agua
export function foam(n = 260) {
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), std({ color: 0xe9edf0, roughness: 0.18, transparent: true, opacity: 0.9 }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), list = []; m.frustumCulled = false; m.visible = false; m.receiveShadow = true;
  return { mesh: m, on(kind) { list.length = 0; for (let i = 0; i < n; i++) { const c = (i * 7) % 11, a = c * 2.4 + R(-0.5, 0.5), d = kind === 'plate' ? 0.02 + 0.088 * Math.sqrt((c + R()) / 11) : 1, s = (0.003 + 0.013 * R() ** 2) * (kind === 'plate' ? 1 : 0.6); list.push(kind === 'plate' ? { p: V(Math.cos(a) * d, 0.006 + 0.012 * sm(0.07, 0.125, d), Math.sin(a) * d), s, o: R(0, 0.85) } : kind === 'glass' ? { p: V(Math.cos(a) * 0.036, R(0.012, 0.106), Math.sin(a) * 0.036), s, o: R(0, 0.85) } : { p: V(R(-0.035, 0.035), 0.016, R(-0.07, 0.07)), s, o: R(0, 0.85) }); } },
    // k: cuánto se enjabonó; off: cuánto se enjuagó; down: para dónde cae, en los ejes de la cosa
    set(k, off = 0, down = null) { m.visible = k > 0.01 && off < 0.99; if (!m.visible) return; list.forEach((b, i) => { const on = sm(b.o, b.o + 0.15, k), go = clamp(off * 1.7 - b.o * 0.75), s = b.s * on * (1 - go * go); const p = V(b.p.x, b.p.y, b.p.z); if (down && go) p.addScaledVector(down, go * 0.1); M.compose(p, q, V(s, s * 0.75, s)); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; } };
}

// El agua de la pileta, con islas de espuma
export function suds(w, d) {
  const g = new THREE.Group(), water = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), std({ color: 0x8fa39a, roughness: 0.05, transparent: true, opacity: 0.5, depthWrite: false })), n = 420, b = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 6), std({ color: 0xf4f2ea, roughness: 0.3, transparent: true, opacity: 0.9, emissive: 0x1c1b18 }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), isle = Array.from({ length: 9 }, (_, i) => [[-0.38, -0.3], [-0.36, 0.36], [0.4, -0.38], [0.38, 0.3], [0.05, 0.42], [-0.05, -0.43], [0.42, 0], [-0.42, 0.02], [0.2, 0.4]][i].map((v, k) => v * (k ? d : w)));
  for (let i = 0; i < n; i++) { const [x, z] = isle[i % 9], a = R(0, 6.3), l = 0.085 * R() ** 0.7, s = R(0.003, 0.0115) * (1.15 - l * 6); M.compose(V(Math.max(-w / 2 + 0.006, Math.min(w / 2 - 0.006, x + Math.cos(a) * l)), s * 0.3, Math.max(-d / 2 + 0.006, Math.min(d / 2 - 0.006, z + Math.sin(a) * l * 1.3))), q, V(s, s * 0.8, s)); b.setMatrixAt(i, M); }
  b.receiveShadow = water.receiveShadow = true; b.frustumCulled = false; g.add(water, b); return g;
}

// Lo que queda en el plato después de comer: rastros de puré, aceite y miguitas
export function leftovers(i) {
  const map = draw(256, 256, (g) => { for (let k = 0; k < 9; k++) { const a = R(0, 6.3), d = R(0, 62), x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d; g.strokeStyle = k % 3 ? `rgba(236,214,150,${R(0.35, 0.75)})` : `rgba(150,96,38,${R(0.3, 0.55)})`; g.lineCap = 'round'; g.lineWidth = R(4, 17); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + R(-30, 30), y + R(-30, 30), x + R(-46, 46), y + R(-46, 46)); g.stroke(); } for (let k = 0; k < 70; k++) { const a = R(0, 6.3), d = R(0, 92); g.fillStyle = `rgba(${150 + R(0, 50) | 0},${96 + R(0, 40) | 0},44,.95)`; g.beginPath(); g.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, R(0.8, 3), 0, 7); g.fill(); } });
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.086, 32).rotateX(-Math.PI / 2), std({ map, transparent: true, roughness: 0.35, depthWrite: false })); m.rotation.y = i * 2; m.position.y = 0.0078; m.receiveShadow = true; m.visible = false; return m;
}

// Tenedor y cuchillo de mesa. La punta mira a -z y el mango a +z
export function cutlery(knife, mat) {
  const g = new THREE.Group(), add = (geo, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; }, handle = new THREE.Shape(); handle.moveTo(-0.0035, -0.02); handle.lineTo(0.0035, -0.02); handle.quadraticCurveTo(0.004, 0.05, 0.0068, 0.088); handle.quadraticCurveTo(0.005, 0.1, 0, 0.1); handle.quadraticCurveTo(-0.005, 0.1, -0.0068, 0.088); handle.quadraticCurveTo(-0.004, 0.05, -0.0035, -0.02);
  const ex = (s, t) => new THREE.ExtrudeGeometry(s, { depth: t, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 2, curveSegments: 14 }).rotateX(Math.PI / 2); add(ex(handle, 0.0016), 0, 0.001, 0);
  if (knife) { const b = new THREE.Shape(); b.moveTo(-0.005, 0.018); b.lineTo(-0.006, -0.075); b.quadraticCurveTo(-0.004, -0.096, 0.004, -0.098); b.quadraticCurveTo(0.0075, -0.06, 0.0065, 0.018); const m = add(ex(b, 0.0009), 0, 0.0006, -0.02); m.rotation.z = Math.PI / 2; m.position.set(0, 0, -0.02); return g; }
  const p = new THREE.Shape(); p.moveTo(-0.0035, 0.005); p.quadraticCurveTo(-0.011, -0.012, -0.0105, -0.03); p.lineTo(0.0105, -0.03); p.quadraticCurveTo(0.011, -0.012, 0.0035, 0.005); add(ex(p, 0.0013), 0, 0.001, -0.02); for (const x of [-0.009, -0.003, 0.003, 0.009]) { const t = new THREE.CylinderGeometry(0.0011, 0.0005, 0.046, 6).rotateX(-Math.PI / 2); add(t, x, 0.0004, -0.071); } return g;
}
