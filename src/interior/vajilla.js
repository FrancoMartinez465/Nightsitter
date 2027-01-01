// Lo que hace falta para comer y lavar: esponja, espuma, agua con jabón, restos en el plato y cubiertos sueltos.
import * as THREE from 'three';
import MESA from './mesa.js';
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

// Lo hecho en Blender (mesa.js): cada malla se abre una sola vez y la comparten todas las copias
const shapes = {};
function shape(name) {
  if (shapes[name]) return shapes[name]; const { n, i, lo, hi, ul, uh, c, d } = MESA[name], raw = Uint8Array.from(atob(d), (x) => x.charCodeAt(0)).buffer; let at = 0; const take = (T, k) => { const a = new T(raw.slice(at, at + k * T.BYTES_PER_ELEMENT)); at += k * T.BYTES_PER_ELEMENT; return a; }, g = new THREE.BufferGeometry(), set = (q, a, s) => g.setAttribute(q, new THREE.BufferAttribute(a, s));
  set('position', Float32Array.from(take(Uint16Array, n * 3), (v, k) => lo[k % 3] + ((hi[k % 3] - lo[k % 3]) * v) / 65535), 3); set('uv', Float32Array.from(take(Uint16Array, n * 2), (v, k) => ul[k % 2] + ((uh[k % 2] - ul[k % 2]) * v) / 65535), 2); g.setIndex(new THREE.BufferAttribute(take(Uint16Array, i), 1)); set('normal', Float32Array.from(take(Int8Array, n * 3), (v) => v / 127), 3);
  if (c) { const k = new THREE.Color(); const q = take(Uint8Array, n * 3), o = new Float32Array(n * 3); for (let j = 0; j < n; j++) { k.setRGB(q[j * 3] / 255, q[j * 3 + 1] / 255, q[j * 3 + 2] / 255, THREE.SRGBColorSpace); k.toArray(o, j * 3); } set('color', o, 3); } return (shapes[name] = g);
}
// Vidrio y agua: transparentes de frente, más densos en los bordes, y el brillo se ve entero
function crystal(o, a0, a1) { const m = std({ transparent: true, depthWrite: false, ...o }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float fr=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.4);vec3 sp=reflectedLight.directSpecular+reflectedLight.indirectSpecular;diffuseColor.a=clamp(mix(${a0.toFixed(3)},${a1.toFixed(3)},fr)+max(sp.r,max(sp.g,sp.b))*.8,0.,.95);\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'cristal' + a0 + a1; return m; }
const mats = {}, paints = {
  steel: () => std({ color: 0xbdbbb4, roughness: 0.34, metalness: 0.22, emissive: 0x26241f }), crust: () => std({ vertexColors: true, roughness: 0.82 }), straw: () => std({ vertexColors: true, roughness: 0.78 }), wax: () => std({ color: 0xe9ddbd, roughness: 0.42 }), liner: () => std({ map: gingham('#b8483a'), roughness: 0.95, side: THREE.DoubleSide }), napkin: () => std({ map: gingham('#4b6c86', '#f1ead8'), roughness: 0.95 }),
  plate: () => std({ map: plateArt(), roughness: 0.2 }), jug: () => std({ map: jugArt(), roughness: 0.22, side: THREE.DoubleSide }), glass: () => crystal({ color: 0xc4d8d4, roughness: 0.05, opacity: 0.34, side: THREE.DoubleSide }, 0.07, 0.62), water: () => crystal({ color: 0x9fc4cc, roughness: 0.03, opacity: 0.42 }, 0.2, 0.6),
};
export const paint = (n) => (mats[n] ??= paints[n]());
export function mesa(name, mat) { const m = new THREE.Mesh(shape(name), paint(mat)), clear = m.material.transparent; m.castShadow = !clear; m.receiveShadow = true; if (clear) m.renderOrder = 2; return m; }

// Tela a cuadritos, con la trama del hilo
function gingham(a, b = '#f3ecdc') { const t = draw(512, 512, (g, W) => { g.fillStyle = b; g.fillRect(0, 0, W, W); const q = W / 8; g.fillStyle = a; g.globalAlpha = 0.52; for (let i = 0; i < 8; i += 2) { g.fillRect(i * q, 0, q, W); g.fillRect(0, i * q, W, q); } for (let i = 0; i < W; i += 2) { g.globalAlpha = R(0.02, 0.1); g.fillStyle = i % 4 ? '#fff' : '#3a2a1c'; g.fillRect(i, 0, 1, W); g.fillRect(0, i, W, 1); } g.globalAlpha = 1; }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
// Una ramita de flores azules pintada a mano
function sprigs(g, n, at, k = 1) { for (let i = 0; i < n; i++) { g.save(); at(i); g.scale(k, k); g.strokeStyle = g.fillStyle = '#48698a'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-34, 4); g.bezierCurveTo(-16, -12, 14, 14, 34, -3); g.stroke(); for (const [x, y, r] of [[-25, -6, 0.9], [-15, 7, -0.7], [13, -5, -0.8], [24, 8, 0.8], [33, -8, 0.5]]) { g.save(); g.translate(x, y); g.rotate(r); g.beginPath(); g.ellipse(0, 0, 7.5, 3, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#6d8fae'; for (let j = 0; j < 5; j++) { g.beginPath(); g.ellipse(Math.cos(j * 1.257) * 6.5, Math.sin(j * 1.257) * 6.5, 5.2, 4.2, j * 1.257, 0, 7); g.fill(); } g.fillStyle = '#d6a54a'; g.beginPath(); g.arc(0, 0, 3.4, 0, 7); g.fill(); g.restore(); } }
function plateArt() { return draw(1024, 1024, (g, W) => { const c = W / 2, m = W / 0.27; g.fillStyle = '#efe9da'; g.fillRect(0, 0, W, W); const ring = (r, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(c, c, r * m, 0, 7); g.stroke(); }; for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(120,100,70,${R(0.02, 0.07)})`; g.beginPath(); g.arc(R(0, W), R(0, W), R(0.5, 2), 0, 7); g.fill(); } ring(0.1262, 32, '#35567c'); ring(0.1187, 3, '#3f5f80'); ring(0.0905, 2.4, '#3f5f80'); ring(0.0745, 5, 'rgba(110,100,84,.16)'); sprigs(g, 12, (i) => { const a = (i * Math.PI) / 6; g.translate(c + Math.cos(a) * 0.1045 * m, c + Math.sin(a) * 0.1045 * m); g.rotate(a + Math.PI / 2); }, 1.16); }); }
function jugArt() { const t = draw(1024, 512, (g, W, H) => { g.fillStyle = '#ece5d3'; g.fillRect(0, 0, W, H); g.fillStyle = '#3f5f80'; g.fillRect(0, 0, W, 26); g.fillRect(0, 118, W, 5); g.fillRect(0, 400, W, 5); g.fillRect(0, 478, W, 34); sprigs(g, 6, (i) => { g.translate((i + 0.5) * (W / 6), 262 + (i % 2 ? 22 : -22)); g.rotate(i % 2 ? 0.25 : -0.25); }, 2); for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(120,100,70,${R(0.03, 0.09)})`; g.beginPath(); g.arc(R(0, W), R(0, H), R(0.5, 2.2), 0, 7); g.fill(); } }); return t; }

// El agua del vaso. level: 0 vacío, 1 servido
export function drink() { const H = 0.066, g = new THREE.Group(), side = new THREE.Mesh(new THREE.CylinderGeometry(0.0322, 0.0268, H, 36, 1, true).translate(0, H / 2, 0), paint('water')), top = new THREE.Mesh(new THREE.CircleGeometry(0.0322, 36).rotateX(-Math.PI / 2), paint('water')); side.renderOrder = top.renderOrder = 1; g.add(side, top); g.position.y = 0.0135; g.visible = false; return { group: g, get level() { return g.visible ? side.scale.y : 0; }, set level(k) { g.visible = k > 0.01; side.scale.y = Math.max(0.01, k); top.position.y = H * k; const r = (0.0268 + 0.0054 * k) / 0.0322; top.scale.setScalar(r); side.scale.x = side.scale.z = 1; } }; }

// Panera: el pan entero atrás, tres rebanadas apoyadas y el repasador
export function panera() { const g = new THREE.Group(), put = (m, x, y, z, rx, ry, rz, k = 1) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.setScalar(k); g.add(m); return m; }; put(mesa('basket', 'straw'), 0, 0, 0, 0, 0, 0); put(mesa('liner', 'liner'), 0, 0.001, 0, 0, 0, 0); put(mesa('loaf', 'crust'), -0.028, 0.02, -0.004, 0.05, 0.12, 0.06, 0.95); const cut = [0, 1, 2].map((i) => put(mesa('slice', 'crust'), 0.056 + i * 0.016, 0.022 - i * 0.003, 0.004 - i * 0.003, 0.06 * i, 0.1 - i * 0.12, -0.42 - i * 0.16)); return { group: g, cut }; }

// Botella de leche: vidrio, la leche adentro hasta el cuello y la marca impresa
export function milkBottle() {
  const g = new THREE.Group(), lathe = (pts, mat) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 48), mat); g.add(m); return m; };
  const body = [[0, 0.004], [0.03, 0.002], [0.036, 0.005], [0.038, 0.012], [0.038, 0.108], [0.0365, 0.12], [0.031, 0.135], [0.023, 0.15], [0.0178, 0.162], [0.0168, 0.178], [0.0172, 0.184], [0.02, 0.187], [0.0203, 0.193], [0.018, 0.196], [0.0158, 0.194]];
  const art = draw(1024, 512, (c, W, H) => { c.fillStyle = '#d8cfba'; c.fillRect(0, 0, W, H); for (let k = 0; k < 2; k++) { c.save(); c.translate(W * (0.25 + k * 0.5), H * 0.5); c.strokeStyle = c.fillStyle = '#9c3a2c'; c.lineWidth = 7; c.beginPath(); c.ellipse(0, 0, 176, 138, 0, 0, 7); c.stroke(); c.lineWidth = 2.5; c.beginPath(); c.ellipse(0, 0, 162, 124, 0, 0, 7); c.stroke(); c.textAlign = 'center'; c.font = 'bold 82px Georgia, serif'; c.fillText('LECHE', 0, 18); c.font = 'italic 34px Georgia, serif'; c.fillText('La Loma', 0, -62); c.font = '25px Georgia, serif'; c.fillText('ENTERA · 1 LITRO', 0, 66); c.restore(); } });
  const milk = lathe(body.slice(0, 10).map(([x, y]) => [Math.max(0, x - 0.0016), y + 0.001]).concat([[0, 0.179]]), std({ color: 0xbdb5a2, roughness: 0.5 })); milk.castShadow = milk.receiveShadow = true; milk.userData.milk = true;
  const mark = new THREE.Mesh(new THREE.CylinderGeometry(0.0376, 0.0376, 0.088, 48, 1, true).translate(0, 0.06, 0), std({ map: art, color: 0xdad6cc, roughness: 0.5 })); mark.receiveShadow = true; g.add(mark);
  const glass = lathe(body, paint('glass')); glass.renderOrder = 2; return g;
}
