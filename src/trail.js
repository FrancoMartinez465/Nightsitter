// El camino a pie: de donde quedó el auto hasta la casa, por el monte. Se arma en tramos
// y solo se dibujan los que están cerca.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as T from './textures.js';
import { pbr, patch, upright, leafy, uvs } from './pbr.js';
import { fallenTree, limb, join, trunkShape, pickup } from './props.js';
import { tube } from './body.js';

const { rnd } = T;
export const START = 424, CREEK = 214, FIGURE_AT = 128, HIDE = 2.55, BRANCH_AT = 240.5, BRANCH_X = -2.75;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wave = (z) => 9 * Math.sin((z - 24) * 0.031) + 4 * Math.sin((z - 24) * 0.073 + 1) - 3.37;
export const bendX = (z) => (z > 24 ? smooth(24, 75, z) * wave(z) : 0);
export const rise = (z) => (z > 20 ? smooth(20, 80, z) * (2.4 * Math.sin(z * 0.027) + 1.3 * Math.sin(z * 0.061 + 2)) : 0);
// El arroyo cruza todo el monte haciendo curvas; en el puente va derecho
const BRIDGE_X = 0.5 + bendX(CREEK);
export const creekZ = (x) => { const d = x - BRIDGE_X; return CREEK + smooth(5, 22, Math.abs(d)) * (5 * Math.sin(d * 0.105) + 2.2 * Math.sin(d * 0.23 + 1)); };
export const creekBed = (x, z) => Math.exp(-(((z - creekZ(x)) / 3.4) ** 4)); // 1 en el agua, 0 afuera
export const valley = (x, z) => 1 - Math.exp(-(((z - creekZ(x)) / 11) ** 2)); // abre el monte a los costados del agua
export const BED = rise(CREEK) - 1.9;
const onDeck = (z) => Math.abs(z - CREEK) < 5.2;

const sheen = { value: new THREE.Vector3(0.03, 0.045, 0.055) };
// Piedra gastada: planos grandes con los filos comidos y la superficie irregular
function boulder() {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 3).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position, v = new THREE.Vector3(), uv = [], cuts = Array.from({ length: 11 }, (_, i) => [new THREE.Vector3(Math.sin(i * 2.4) * Math.sqrt(1 - ((i + 0.5) / 5.5 - 1) ** 2), (i + 0.5) / 5.5 - 1, Math.cos(i * 2.4) * Math.sqrt(1 - ((i + 0.5) / 5.5 - 1) ** 2)), 0.72 + 0.2 * Math.abs(Math.sin(i * 7.7))]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let r = 1.02; for (const [n, d] of cuts) { const c = v.dot(n); if (c > 0.2) r = Math.min(r, d / c + 0.02); } r *= 1 + 0.03 * Math.sin(v.x * 9 + v.y * 5) * Math.cos(v.z * 8) + 0.015 * Math.sin(v.y * 19 + v.x * 14); p.setXYZ(i, v.x * r, v.y * r * 0.72, v.z * r); uv.push((v.x + v.z * 0.6) * 0.7, (v.y - v.z * 0.5) * 0.7); }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

export function createTrail({ scene, add, lambert, cross, windy, height, roadX, walls, trunk, post }) {
  const all = new THREE.Group(); scene.add(all);
  const LEN = 40, chunks = [], dirt = new THREE.Color(0xb3a08a), moss = new THREE.Color(0x74734c), leaf = new THREE.Color(0xa8794a), c = new THREE.Color();
  const land = pbr('dirt', { over: 'floor', vertexColors: true });
  const pine = windy(lambert({ map: T.pine(), alphaTest: 0.4, side: THREE.DoubleSide }), 0.24), bare = windy(lambert({ map: T.autumn(false), alphaTest: 0.35, side: THREE.DoubleSide }), 0.12), gold = windy(lambert({ map: T.autumn(true), alphaTest: 0.35, side: THREE.DoubleSide }), 0.14), weeds = windy(lambert({ color: 0x8d8c78, map: T.grass(), alphaTest: 0.45, side: THREE.DoubleSide }), 0.085);
  leafy(pine, 'cono'); leafy(bare, 'copa'); leafy(gold, 'copa'); leafy(weeds, 'pasto');
  // Sombra de apoyo: una mancha oscura al pie de cada cosa, para que no floten
  const blobM = new THREE.MeshBasicMaterial({ map: T.blob(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), blobG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), up = new THREE.Vector3(0, 1, 0), slope = new THREE.Vector3();
  const blob = (x, z, r, i, im, m4, q) => { const k = 0.6; slope.set(height(x - k, z) - height(x + k, z), 2 * k, height(x, z - k) - height(x, z + k)).normalize(); im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, height(x, z) + 0.035, z), q.setFromUnitVectors(up, slope), new THREE.Vector3(r, 1, r))); };
  const trunks = [[-6, 292, 1], [-3.9, 182, 1], [HIDE, FIGURE_AT, 1], [BRANCH_X, BRANCH_AT, 1], [-2.9, 292, 1], [5, 338, 1], [3.6, 341, 1]];
  // Lugares que tienen que quedar despejados: la hamaca, los muñecos y la rama que se quiebra. Ningún pino ni árbol se mete ahí
  const open = [[-2.9, 292, 3.4], [-3.4, 295, 2.6], [0, 183, 4.4], [-0.6, 243, 3.6], [-1, BRANCH_AT, 4], [5.2, 338, 3.3], [4, 341, 2]]; // los que ya están: ninguno puede nacer encima de otro
  const pineG = cross(5, 10), crownG = cross(8.5, 19, 3), leafG = cross(8, 8), weedG = cross(1.1, 0.55), trunkG = trunkShape(1.15, 0.45, 25.5, 14), rockG = boulder();
  const rockM = pbr('asphalt', { color: 0x9a978a, normal: 1.5 });
  const q2 = new THREE.Quaternion(), pebbleG = new THREE.IcosahedronGeometry(1, 1).scale(1, 0.62, 0.8), pebbleM = lambert({ color: 0xffffff, flatShading: true }), twigM = lambert({ color: 0x9a948c }), leafletM = lambert({ color: 0xffffff, side: THREE.DoubleSide }), coneM = lambert({ color: 0xffffff });
  { const p = pebbleG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = 0.86 + 0.24 * Math.sin(x * 4.1 + y * 6.3 + 1) * Math.cos(z * 5.2 - y * 3); p.setXYZ(i, x * s, y * s, z * s); } }
  const twigG = join([limb([[-0.2, 0, 0], [-0.05, 0.012, 0.018], [0.08, 0.006, -0.008], [0.21, 0.01, 0.02]], 0.0065, 0.0025, 5, 7, 1), limb([[0.0, 0.01, 0.005], [0.06, 0.02, 0.05], [0.09, 0.014, 0.085]], 0.004, 0.0015, 4, 4, 2)]);
  const rootG = join([limb([[-0.95, -0.1, 0.1], [-0.5, 0.005, 0.02], [0, 0.022, -0.07], [0.5, 0.002, 0.05], [0.95, -0.1, 0.02]], 0.05, 0.022, 8, 18, 4), limb([[-0.35, 0.005, -0.02], [-0.02, 0.018, 0.2], [0.3, -0.08, 0.46]], 0.028, 0.012, 7, 9, 6)]);
  const leafletG = new THREE.BufferGeometry(); { const rib = [[-1, 0], [-0.6, 0.34], [-0.15, 0.5], [0.3, 0.4], [0.7, 0.18], [1.05, 0]], P = [], I = []; rib.forEach(([x, w]) => { const y = 0.22 * x * x; P.push(x, y, 0, x, y + w * 0.35, w, x, y + w * 0.35, -w); }); for (let i = 0; i < 5; i++) { const a = i * 3; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a, a + 3, a + 2, a + 2, a + 3, a + 5); } leafletG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); leafletG.setIndex(I); leafletG.computeVertexNormals(); }
  const coneG = new THREE.SphereGeometry(1, 9, 9); { const p = coneG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), s = (0.75 - 0.25 * y) * (1 + 0.22 * ((Math.round((y + 1) * 9) + i) % 2)); p.setXYZ(i, p.getX(i) * s, y * 1.35, p.getZ(i) * s); } coneG.computeVertexNormals(); }
  const wide = [-68, -56, -46, -36, -28, -21, -15, -11, -8, -6, -4.6, -3.6, -2.8, -2.2, -1.7, -1.3, -0.95, -0.6, 0, 0.6, 0.95, 1.3, 1.7, 2.2, 2.8, 3.6, 4.6, 6, 8, 11, 15, 21, 28, 36, 46, 56, 68];
  const fine = [...new Set([...Array.from({ length: 77 }, (_, i) => -68 + i * 1.79), ...wide.filter((u) => Math.abs(u) < 5)])].sort((a, b) => a - b);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), planted = [];

  for (let z0 = 27; z0 < START + 60; z0 += LEN) {
    const g = new THREE.Group(); all.add(g); chunks.push({ g, z: z0 + LEN / 2 });
    const wet = z0 < CREEK && z0 + LEN > CREEK, us = wet ? fine : wide, step = wet ? 0.5 : 1, n = us.length, rows = LEN / step + 1, geo = new THREE.PlaneGeometry(1, 1, n - 1, rows - 1), p = geo.attributes.position, uv = geo.attributes.uv, col = [], blend = [];
    for (let i = 0; i < p.count; i++) {
      const u = us[i % n], z = z0 + Math.floor(i / n) * step, x = roadX(z) + u, a = Math.abs(u);
      p.setXYZ(i, x, height(x, z), z); uv.setXY(i, x / 2.5, z / 2.5);
      blend.push(smooth(1.2, 2.5, a));
      c.copy(dirt).lerp(moss, smooth(1.1, 2.3, a)).lerp(leaf, smooth(2.6, 7, a) * 0.8).multiplyScalar(1 - 0.22 * Math.exp(-(((a - 0.75) * 4) ** 2))).toArray(col, i * 3);
    }
    if (wet) for (let i = 0; i < p.count; i++) { const w = creekBed(p.getX(i), p.getZ(i)); if (w > 0.02) c.fromArray(col, i * 3).multiplyScalar(1 - 0.55 * w).toArray(col, i * 3); } // el fondo, mojado
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('blend', new THREE.Float32BufferAttribute(blend, 1)); geo.computeVertexNormals(); add(geo, land, 0, 0, 0, g).receiveShadow = true;
    const plant = (ge, mat, count, near, pow, lo, hi, far = 34, tilt = 0, hit = 0) => {
      const im = new THREE.InstancedMesh(ge, mat, count), foot = { trunk: 5.4, pine: 2.6, leaf: 1.5, rock: 2.7 }[ge === trunkG ? 'trunk' : ge === pineG ? 'pine' : ge === leafG ? 'leaf' : ge === rockG ? 'rock' : '']; im.userData.n = count; im.userData.solid = !!hit; const shade = foot && new THREE.InstancedMesh(blobG, blobM, count);
      for (let i = 0; i < count; i++) {
        let x, z, off, tries = 0; do { z = z0 + rnd(0, LEN); off = near + Math.pow(rnd(), pow) * (far - near); x = roadX(z) + (rnd() < 0.5 ? -1 : 1) * off; } while (Math.abs(z - creekZ(x)) < (ge === weedG ? 3.1 : ge === rockG ? 2.2 : 5) || (Math.abs(z - CREEK) < 7 && off < 4) || (z > START - 11 && z < START + 9 && off < (ge === weedG ? 2.4 : 7)) || ((ge === pineG || ge === leafG) && tries++ < 40 && open.some(([a, b, d]) => Math.hypot(a + roadX(b) - x, b - z) < d + (ge === leafG ? 1.5 : 0.6))) || (ge === trunkG && tries++ < 40 && trunks.some(([a, b, own]) => Math.hypot(a - x + (own ? roadX(b) : 0), b - z) < 2.6)));
        if (ge === trunkG) trunks.push([x, z]);
        const s = rnd(lo, hi), y = ge === trunkG || ge === rockG ? 1 : rnd(0.85, 1.2);
        im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, height(x, z) - 0.1, z), q.setFromEuler(e.set(rnd(-tilt, tilt), rnd(0, 6.3), rnd(-tilt, tilt))), ge === trunkG ? new THREE.Vector3(s, 1, s) : new THREE.Vector3(s, s * y, s)));
        if (foot) blob(x, z, foot * s, i, shade, m4, q);
        if (hit && off < 6) walls.push([x, z, x, z, s * hit]);
      }
      im.computeBoundingSphere(); g.add(im); planted.push(im); if (foot) { shade.userData = { n: count, solid: im.userData.solid }; shade.computeBoundingSphere(); shade.renderOrder = 1; g.add(shade); planted.push(shade); }
      if (ge === trunkG) { // la copa: sin esto los pinos grandes parecen postes
        const top = new THREE.InstancedMesh(crownG, pine, count), t = new THREE.Vector3(), r = new THREE.Vector3(); top.userData = { n: count, solid: true };
        for (let i = 0; i < count; i++) { im.getMatrixAt(i, m4); m4.decompose(t, q, r); const k = 0.6 + r.x * 1.35; t.y += 8.2; top.setMatrixAt(i, m4.compose(t, q, new THREE.Vector3(k, 1.06, k))); }
        top.computeBoundingSphere(); g.add(top); planted.push(top);
      }
      return im;
    };
    plant(pineG, pine, 62, 5.2, 1.35, 0.8, 1.7); plant(leafG, bare, 14, 6.4, 1.4, 0.8, 1.5); plant(leafG, gold, 17, 6.2, 1.3, 0.6, 1.25);
    plant(pineG, pine, 20, 3, 1.5, 0.16, 0.4, 15); // pinos chicos, entre el camino y los grandes
    plant(trunkG, trunk, 17, 2.9, 1.5, 0.2, 0.42, 22, 0.05, 1.05).castShadow = true; plant(weedG, weeds, 330, 1.7, 2.1, 0.45, 1.25, 20); plant(rockG, rockM, 9, 2.4, 1.6, 0.18, 0.75, 16, 0.3, 0.8);
    // Lo suelto que se pisa: piedritas, ramitas, hojas, piñas y raíces que cruzan la tierra
    const litter = (ge, mat, count, reach, lo, hi, sink, lay, tones) => { const im = new THREE.InstancedMesh(ge, mat, count), tone = new THREE.Color(); im.userData.n = count; im.receiveShadow = true;
      for (let i = 0; i < count; i++) { let x, z, off, n = 0; do { z = z0 + rnd(0, LEN); off = (rnd() < 0.5 ? -1 : 1) * Math.pow(rnd(), 0.75) * reach; x = roadX(z) + off; } while (n++ < 30 && (Math.abs(z - creekZ(x)) < 2.6 || Math.abs(z - CREEK) < 6.5)); const s = rnd(lo, hi) * (n > 30 ? 0.001 : 1); slope.set(height(x - 0.3, z) - height(x + 0.3, z), 0.6, height(x, z - 0.3) - height(x, z + 0.3)).normalize(); q.setFromUnitVectors(up, slope).multiply(q2.setFromEuler(e.set(rnd(-lay, lay), rnd(0, 6.3), rnd(-lay, lay))));
        im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, height(x, z) + sink * s, z), q, new THREE.Vector3(s * rnd(0.8, 1.25), s * rnd(0.7, 1.1), s))); im.setColorAt(i, tone.setHex(tones[Math.floor(rnd() * tones.length)]).multiplyScalar(rnd(0.7, 1.15))); }
      im.computeBoundingSphere(); g.add(im); planted.push(im); };
    litter(pebbleG, pebbleM, 150, 2.1, 0.014, 0.065, 0.05, 0.4, [0x55504a, 0x46433f, 0x5e5447, 0x3c3a37]); litter(twigG, twigM, 46, 2.8, 0.5, 1.5, 0.008, 0.05, [0x7a6552, 0x5d4b3c, 0x8b7863]); litter(leafletG, leafletM, 130, 3.2, 0.045, 0.085, 0.02, 0.14, [0x7a4a26, 0x5f371f, 0x86602c, 0x4d3523, 0x6e321d]); litter(coneG, coneM, 7, 2.6, 0.035, 0.055, 0.6, 1.5, [0x6b4c33, 0x553a27]); litter(rootG, trunk, 5, 1.7, 0.7, 1.35, -0.012, 0.03, [0xffffff]);
  }

  // Donde quedó el auto: el árbol cruzado, con lugar para pasar por la derecha
  const at = (x, z, dy = 0) => [roadX(z) + x, height(roadX(z) + x, z) + dy, z];
  let trunk0 = null; const LOG = START - 5; { const [x, y, z] = at(-3.4, LOG, 0.4), g = new THREE.Group(), parts = fallenTree(10.4), m = { bark: pbr('bark', { vertexColors: true, color: 0xa89c8e, normal: 1.6 }), wood: pbr('slats', { vertexColors: true }), soil: pbr('dirt', { color: 0x8a6f58 }), leaf: lambert({ map: T.pine(), alphaTest: 0.4, side: THREE.DoubleSide }) }; upright(m.leaf);
    g.position.set(x, y, z); g.rotation.set(0, 0.1, 0.012); all.add(g); for (const k in parts) { const o = add(parts[k], m[k], 0, 0, 0, g); o.castShadow = true; if (k === 'bark') trunk0 = o; } walls.push([x - 5.2, z + 0.5, x + 5.1, z - 0.5, 0.42]); }

  // Buzón torcido con el nombre del lugar
  const sign = (x, z, rows, w, h, ry, tilt) => { const g = new THREE.Group(); g.position.set(...at(x, z)); g.rotation.set(0, ry, tilt); all.add(g); add(new THREE.BoxGeometry(0.1, 1.9, 0.1), post, 0, 0.8, -0.06, g); add(new THREE.PlaneGeometry(w, h), lambert({ map: T.roadSign(rows, 512, Math.round((512 * h) / w), '#4a2f1c', '#d8cfb0'), color: 0xb9b4a4 }), 0, 1.45, 0, g); add(new THREE.PlaneGeometry(w, h).rotateY(Math.PI), post, 0, 1.45, -0.004, g); };
  sign(2.7, START - 24, [['HOLLOW CREEK', 66], ['PRIVATE ROAD', 50]], 1.15, 0.55, -0.35, 0.07);
  sign(-2.6, 262, [['BRIDGE', 92], ['1 PERSON', 70]], 0.75, 0.55, 0.3, -0.1);

  // Camioneta abandonada: le creció el monte encima
  { const g = new THREE.Group(), z = 338; g.position.set(...at(6.4, z, -0.1)); g.rotation.set(0.03, 0.7, 0.07); g.scale.setScalar(1.12); all.add(g); const M = { shell: lambert({ map: T.rust(), color: 0x767970, side: THREE.DoubleSide }), dark: lambert({ color: 0x0d0e0e }), rubber: lambert({ color: 0x17171a }), chrome: lambert({ color: 0x5d5148 }), glass: lambert({ color: 0x3c4947, transparent: true, opacity: 0.5, side: THREE.DoubleSide }), wood: pbr('slats', { color: 0x7d7263 }) }, parts = pickup();
    for (const k in parts) add(parts[k], M[k], 0, 0, 0, g).castShadow = k !== 'glass';
    const grow = (ge, mat, list) => { const im = new THREE.InstancedMesh(ge, mat, list.length); list.forEach(([x, y, zz, s], i) => im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, zz), q.setFromEuler(e.set(0, i * 2.1, 0)), new THREE.Vector3(s, s, s)))); im.frustumCulled = false; g.add(im); };
    grow(weedG, weeds, [[-0.4, 0.76, 0.9, 0.9], [0.35, 0.76, 1.3, 1.1], [-0.1, 0.76, 1.8, 1], [0.45, 0.74, 2.1, 0.8], [-0.5, 0.74, 2.2, 0.9], [-1.05, -0.12, -1.4, 1.2], [1.05, -0.12, -0.6, 1.3], [-1.0, -0.12, 0.3, 1.1], [1.05, -0.12, 1.4, 1.2], [0.3, -0.12, -2.5, 1.3], [-0.5, -0.12, -2.5, 1.1], [-1.0, -0.12, 1.9, 1.2], [0.2, 0.86, -0.1, 0.7]]);
    grow(pineG, pine, [[0.1, 0.7, 1.5, 0.3]]); walls.push([roadX(z) + 5, z - 1.5, roadX(z) + 7.6, z + 1.6, 0.9]); }

  // Hamaca colgada de una rama: se mueve sola
  const giant = (x, z, r, parent = all) => { const [gx, gy] = at(x, z), t = add(trunkShape(r * 1.2, r * 0.45, 25.5, 30, 2), trunk, gx, gy, z, parent); t.castShadow = true; walls.push([gx, z, gx, z, r]); const c = new THREE.InstancedMesh(crownG, pine, 1); c.setMatrixAt(0, m4.compose(new THREE.Vector3(gx, gy + 8.3, z), q.identity(), new THREE.Vector3(1.05, 1.05, 1.05))); c.frustumCulled = false; parent.add(c); return [gx, gy]; };
  const swing = new THREE.Group(); { const z = 292, [x, y] = giant(-6, z, 0.4), S = x + 3.1;
    add(join([limb([[x, y + 3.2, z], [x + 1.2, y + 3.62, z + 0.05], [S, y + 3.84, z], [x + 4.7, y + 4.3, z - 0.2]], 0.23, 0.05, 14, 28, 3, [1, 1.2]), limb([[x + 1.6, y + 3.8, z], [x + 2.2, y + 4.4, z + 0.5], [x + 2.5, y + 5, z + 1]], 0.05, 0.012, 7, 10, 5), limb([[S + 0.4, y + 4, z], [S + 1, y + 4.1, z - 0.7], [S + 1.7, y + 4.5, z - 1.1]], 0.04, 0.01, 7, 10, 8)]), trunk, 0, 0, 0, all).castShadow = true;
    swing.position.set(S, y + 3.86, z); all.add(swing); const rope = lambert({ color: 0x6d675e }), link = new THREE.TorusGeometry(0.021, 0.0058, 6, 12).scale(0.72, 1.35, 1), linkM = new THREE.Matrix4(), turn = new THREE.Matrix4().makeRotationY(Math.PI / 2), knot = new THREE.TorusGeometry(0.1, 0.022, 7, 14).rotateY(Math.PI / 2); for (const k of [-0.27, 0.27]) { { const N = 78, c = new THREE.InstancedMesh(link, rope, N); for (let i = 0; i < N; i++) { linkM.makeTranslation(k, -0.02 - i * 0.0411, 0); if (i % 2) linkM.multiply(turn); c.setMatrixAt(i, linkM); } c.castShadow = true; c.frustumCulled = false; swing.add(c); } add(knot, rope, k, 0.02, 0, swing); add(new THREE.SphereGeometry(0.035, 8, 6), rope, k, -3.24, 0, swing); } add(new THREE.BoxGeometry(0.7, 0.05, 0.26), post, 0, -3.2, 0, swing).castShadow = true; }

  const hammock = { x: swing.position.x, z: swing.position.z, turn: 0 };

  // El árbol de la rama que se quiebra
  { const [x, y] = giant(BRANCH_X, BRANCH_AT, 0.36); all.userData.snag = { x, y, z: BRANCH_AT, r: 0.36 }; }

  // El árbol donde se esconde
  giant(HIDE, FIGURE_AT, 0.36);

  // Cinco muñecos de ramas colgados sobre el camino: una familia de cuatro, y uno de más
  const dolls = []; { const z = 182, [x, y] = giant(-3.9, z, 0.32), end = x + 7.6;
    add(join([limb([[x, y + 3.9, z], [x + 2, y + 4.35, z], [x + 5, y + 4.4, z + 0.1], [end, y + 4.9, z - 0.2]], 0.15, 0.03, 10, 26, 2, [1, 1.2]), limb([[x + 3, y + 4.4, z], [x + 3.8, y + 4.9, z + 0.7], [x + 4.4, y + 5.6, z + 1.1]], 0.05, 0.01, 7, 10, 4)]), trunk, 0, 0, 0, all).castShadow = true;
    const twine = lambert({ color: 0x9c8b68 }), cloth = lambert({ color: 0x6b4a40, side: THREE.DoubleSide });
    [[1.7, 0.62, 1.75], [2.6, 0.58, 1.95], [3.4, 0.36, 2.1], [4.1, 0.32, 2.0], [5.3, 1.05, 1.55]].forEach(([dx, h, drop], i) => {
      const g = new THREE.Group(), long = i === 4 ? 1.7 : 1, l = (a, b, r) => limb([a, [(a[0] + b[0]) / 2 + 0.012, (a[1] + b[1]) / 2, 0.012], b], r, r * 0.6, 6, 6, i + r * 99); g.position.set(x + dx, y + 4.36, z); all.add(g); dolls.push(g); add(new THREE.CylinderGeometry(0.006, 0.006, drop, 5), twine, 0, -drop / 2, 0, g);
      const D = new THREE.Group(); D.position.y = -drop; D.scale.setScalar(h); g.add(D); g.userData.doll = D;
      add(join([l([0, 0, 0], [0, -0.56, 0], 0.032), l([-0.32 * long ** 0.4, -0.2 - 0.16 * (long - 1), 0], [0, -0.24, 0], 0.024), l([0, -0.24, 0], [0.32 * long ** 0.4, -0.2 - 0.16 * (long - 1), 0], 0.024), l([-0.32 * long ** 0.4, -0.2 - 0.16 * (long - 1), 0], [-0.36, -0.2 - 0.34 * long, 0], 0.018), l([0.32 * long ** 0.4, -0.2 - 0.16 * (long - 1), 0], [0.36, -0.2 - 0.34 * long, 0], 0.018), l([0, -0.55, 0], [-0.17, -1, 0.02], 0.027), l([0, -0.55, 0], [0.16, -1, -0.02], 0.027)]), trunk, 0, 0, 0, D).castShadow = true;
      const head = add(new THREE.TorusGeometry(0.095, 0.02, 6, 16), trunk, 0, -0.07, 0, D); head.scale.y = 1.25; add(new THREE.CylinderGeometry(0.04, 0.04, 0.07, 8), twine, 0, -0.24, 0, D); add(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 8), twine, 0, -0.55, 0, D);
      if (i < 4) add(new THREE.ConeGeometry(0.17, 0.4, 7, 1, true), cloth, 0, -0.52, 0, D);
    }); }

  // Puente de tablas sobre el arroyo
  const deckY = (z) => rise(z) + 0.1;
  { const w = pbr('boards', { color: 0xc4ab8c }), damp = pbr('boards', { color: 0x3b332b }), cx = roadX(CREEK);
    for (let z = CREEK - 5.2; z < CREEK + 5.2; z += 0.31) { const b = add(uvs(new THREE.BoxGeometry(2.3 + rnd(-0.12, 0.12), 0.07, 0.27), 1, 0.125), w, roadX(z), deckY(z) - 0.02, z, all); b.rotation.set(rnd(-0.03, 0.03), rnd(-0.03, 0.03), rnd(-0.02, 0.02)); }
    for (const k of [-1, 1]) for (let i = 0; i < 5; i++) { const z = CREEK - 5 + i * 2.5; add(new THREE.BoxGeometry(0.12, 1.25, 0.12), damp, roadX(z) + k * 1.2, deckY(z) + 0.5, z, all).rotation.z = rnd(-0.06, 0.06); if (i < 4 && !(k > 0 && i === 2)) { const a = new THREE.Vector3(roadX(z) + k * 1.2, deckY(z) + 1, z), b = new THREE.Vector3(roadX(z + 2.5) + k * 1.2, deckY(z + 2.5) + 1, z + 2.5), r = add(new THREE.BoxGeometry(0.07, 0.11, a.distanceTo(b) + 0.1), damp, 0, 0, 0, all); r.position.copy(a).add(b).multiplyScalar(0.5); r.lookAt(b); } }
    // El agua sigue el cauce y se pierde en el monte para los dos lados
    const wx = [], wp = [], wu = [], wi = []; for (let x = -76; x <= 76; x += 1.6) wx.push(cx + x); wx.forEach((x, i) => { for (const k of [-4.4, 4.4]) { wp.push(x, BED + 0.75, creekZ(x) + k); wu.push(x / 3, k / 3); } if (i) { const o = i * 2; wi.push(o - 2, o - 1, o, o - 1, o + 1, o); } });
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(wu, 2)); wg.setIndex(wi); wg.computeVertexNormals();
    const water = add(wg, new THREE.MeshPhongMaterial({ color: 0x0b1416, specular: 0x9fb2b8, shininess: 90, transparent: true, opacity: 0.94, bumpMap: T.ground(), bumpScale: 2.2 }), 0, 0, 0, all); all.userData.water = water; water.receiveShadow = true;
    patch(water.material, 'agua', (sh) => { sh.uniforms.sheen = sheen; sh.fragmentShader = 'uniform vec3 sheen;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight+=sheen*pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.5);\n#include <opaque_fragment>'); });
    const bank = new THREE.InstancedMesh(rockG, rockM, 190); for (let i = 0; i < 190; i++) { const x = cx + rnd(-46, 46), k = rnd() < 0.5 ? -1 : 1, z = creekZ(x) + k * rnd(2.1, 3.7), r = 0.1 + 0.42 * rnd() ** 2.2; bank.setMatrixAt(i, m4.compose(new THREE.Vector3(x, height(x, z) + r * 0.12, z), q.setFromEuler(e.set(rnd(-0.4, 0.4), rnd(0, 6), 0)), new THREE.Vector3(r * rnd(0.9, 1.6), r, r))); } bank.computeBoundingSphere(); bank.castShadow = bank.receiveShadow = true; all.add(bank);
    walls.push([roadX(CREEK - 5) - 1.35, CREEK - 5, roadX(CREEK + 5) - 1.35, CREEK + 5], [roadX(CREEK - 5) + 1.35, CREEK - 5, roadX(CREEK + 5) + 1.35, CREEK + 5]); }

  return {
    // El punto del tronco caído donde va clavada la nota: se busca la corteza de verdad
    log() {
      all.updateMatrixWorld(true); const x = roadX(LOG) + 0.55, ray = new THREE.Raycaster(), hit = (dx, dy) => { ray.set(new THREE.Vector3(x + dx, height(x, LOG) + 0.62 + dy, LOG + 3), new THREE.Vector3(0, 0, -1)); return ray.intersectObject(trunk0)[0]?.point; };
      const p = hit(0, 0) || new THREE.Vector3(x, height(x, LOG) + 0.6, LOG + 0.5), a = hit(-0.09, 0), b = hit(0.09, 0), c = hit(0, 0.1), d = hit(0, -0.1), n = new THREE.Vector3(0, 0, 1);
      if (a && b && c && d) { n.crossVectors(b.clone().sub(a), c.clone().sub(d)).normalize(); p.z = Math.max(p.z, (a.z + b.z) / 2, (c.z + d.z) / 2); } return { p, n };
    },
    group: all, trunks, snag: all.userData.snag, sheen: sheen.value, spot: (x, z) => at(x, z),
    ground: (x, z) => (onDeck(z) && Math.abs(x - roadX(z)) < 1.6 ? deckY(z) + 0.02 : null),
    wood: (z) => onDeck(z), hammock,
    inside(p) { if (Math.abs(p.z - CREEK) < 6.2) { const m = Math.abs(p.z - CREEK) < 5.4 ? 0.85 : 1.5, x = roadX(p.z); p.x = Math.min(x + m, Math.max(x - m, p.x)); } },
    quality(o) { for (const im of planted) { if ([pineG, leafG, crownG].includes(im.geometry)) im.castShadow = !!o.lamp; if (!im.userData.solid) im.count = Math.ceil(im.userData.n * (im.geometry === weedG ? o.grass : o.trees)); } },
    update(z, t, still) { for (const k of chunks) k.g.visible = Math.abs(k.z - z) < 88; // la niebla tapa el resto
      if (!still) { swing.rotation.x = Math.sin(t * 1.35) * 0.2; hammock.turn = Math.floor((t * 1.35) / Math.PI + 0.5); all.userData.water.material.bumpMap.offset.set(t * 0.05, Math.sin(t * 0.4) * 0.03); dolls.forEach((d, i) => { d.rotation.set(Math.sin(t * 0.9 + i * 1.7) * 0.05, 0, Math.sin(t * 0.7 + i) * 0.06); d.userData.doll.rotation.y = Math.sin(t * 0.35 + i * 2.1) * 1.3; }); } },
  };
}
