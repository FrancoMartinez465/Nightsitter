// La cinemática: manejás al atardecer por la montaña. Solo se mueve la cámara.
// El auto está quieto en el origen; la ruta pasa por debajo y las curvas las hace el shader.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as T from './textures.js';
import { createSky } from './sky.js';
import { pbr, patch, upright, leafy, pick, uvs } from './pbr.js';
import { gripGeometry } from './hand.js';
import { createMirrors } from './mirror.js';
import { createBody, tube, sheet, noise, mix } from './body.js';
import { fallenTree, sedan, limb, join } from './props.js';

const { rnd } = T, SEG = 50, COUNT = 6, LANE = 1.75;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Curvas (x) y lomas (y) de la ruta según la distancia recorrida
const WAVES = { x: [[24, 0.0068], [8, 0.0171]], y: [[4.5, 0.0083], [1.6, 0.021]] };
const der = (w, s, n) => w.reduce((v, [a, k]) => v + (n === 1 ? a * k * Math.cos(k * s) : -a * k * k * Math.sin(k * s)), 0);

export function createDrive({ renderer, cross, glow }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.05, 420);
  scene.fog = new THREE.FogExp2(0x4a3a35, 0.0085);
  const heaven = createSky(renderer), { sky } = heaven, NIGHT = new THREE.Color(0.03, 0.035, 0.045); sky.scale.setScalar(3.5); scene.add(sky);
  const dist = { value: 0 }, glsl = (w) => w.map(([a, k]) => `${a.toFixed(3)}*(sin(${k.toFixed(5)}*s)-sin(${k.toFixed(5)}*D)-${k.toFixed(5)}*cos(${k.toFixed(5)}*D)*(s-D))`).join('+');
  const bend = (m) => { if (m.userData.simple) bend(m.userData.simple); return patch(m, 'bend', (sh) => {
      sh.uniforms.D = dist;
      sh.vertexShader = 'uniform float D;\n' + sh.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        mvPosition=instanceMatrix*mvPosition;
        #endif
        mvPosition=modelMatrix*mvPosition;{float s=D-mvPosition.z;mvPosition.x+=${glsl(WAVES.x)};mvPosition.y+=${glsl(WAVES.y)};}
        mvPosition=viewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`);
    }); };
  const lam = (o) => bend(new THREE.MeshLambertMaterial(o)), flat = (o) => bend(new THREE.MeshBasicMaterial(o));
  const mesh = (g, m, x, y, z, parent) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.frustumCulled = false; parent.add(o); return o; };

  /* Afuera */
  const world = new THREE.Group(); world.position.x = -LANE; scene.add(world);
  const strip = (us, ys, size, m, colors) => { // franja de SEG metros con el perfil dado
    const g = new THREE.PlaneGeometry(1, SEG, us.length - 1, 20).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv, c = [], k = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const j = i % us.length; p.setX(i, us[j]); p.setY(i, ys[j]); uv.setXY(i, us[j] / size, p.getZ(i) / size); k.set(colors?.[j] ?? 0xffffff); c.push(k.r, k.g, k.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); m.vertexColors = m.userData.simple.vertexColors = true; return g;
  };
  const dirt = 0xa3937a, moss = 0x7a7648, leaf = 0xa87846;
  const asphalt = bend(pbr('asphalt', { color: 0xb9c2d0 })), gravel = bend(pbr('dirt', { color: 0xc9b496 })), land = bend(pbr('floor')), paint = flat({ color: 0xa8842c }), edge = flat({ color: 0x8f8d86 });
  const roadG = strip([-3.7, -1.85, 0, 1.85, 3.7], [0, 0.05, 0.07, 0.05, 0], 2.5, asphalt), ruts = strip([-3.3, -2.4, -1.75, -1, 0, 1, 1.75, 2.4, 3.3], [0.03, 0.02, -0.04, 0.04, 0.07, 0.04, -0.04, 0.02, 0.03], 2.5, gravel, [moss, dirt, 0x6d6252, dirt, leaf, dirt, 0x6d6252, dirt, moss]);
  const us = [-75, -45, -26, -14, -8, -5.2, -3.6, 3.6, 5.2, 8, 14, 26, 45, 75], ys = [19, 12, 6.4, 2.5, 0.7, -0.28, -0.02, -0.02, -0.28, 0.1, -0.7, -2.6, -4, -3];
  const landG = strip(us, ys, 2.5, land, us.map((u) => (Math.abs(u) < 4 ? dirt : Math.abs(u) < 9 ? moss : leaf)));
  const height = (x) => { for (let i = 1; i < us.length; i++) if (x <= us[i]) return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - us[i - 1])) / (us[i] - us[i - 1]); return 0; };
  const line = (x, w, len) => new THREE.PlaneGeometry(w, len, 1, len > 9 ? 20 : 2).rotateX(-Math.PI / 2).translate(x, 0.085 - Math.abs(x) * 0.019, 0);
  const pineM = lam({ map: T.pine(), alphaTest: 0.4, side: THREE.DoubleSide }), bareM = lam({ map: T.autumn(false), alphaTest: 0.35, side: THREE.DoubleSide }), goldM = lam({ map: T.autumn(true), alphaTest: 0.35, side: THREE.DoubleSide }), grassM = lam({ map: T.grass(), alphaTest: 0.45, side: THREE.DoubleSide, color: 0xcdb58c });
  for (const m of [pineM, bareM, goldM, grassM]) upright(m); leafy(pineM, 'cono'); leafy(bareM, 'copa'); leafy(goldM, 'copa'); leafy(grassM, 'pasto');
  const metal = lam({ color: 0x6f7678 }), timber = bend(pbr('bark', { color: 0x9c8468 })), black = flat({ color: 0x07090a });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), plantings = [];
  const plant = (geo, mat, n, near, pow, lo, hi, parent) => {
    const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; im.userData.n = n; plantings.push(im);
    for (let i = 0; i < n; i++) { const x = (rnd() < 0.5 ? -1 : 1) * (near + Math.pow(rnd(), pow) * (62 - near)), s = rnd(lo, hi); im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, height(x) - 0.12, rnd(-SEG / 2, SEG / 2)), q.setFromAxisAngle(up, rnd(0, 6.3)), new THREE.Vector3(s, s * rnd(0.85, 1.2), s))); }
    parent.add(im);
  };
  const segs = Array.from({ length: COUNT }, (_, i) => {
    const g = new THREE.Group(); world.add(g); g.userData.road = mesh(roadG, asphalt, 0, 0, 0, g); mesh(landG, land, 0, 0, 0, g);
    const lines = (g.userData.lines = new THREE.Group()); g.add(lines); for (const x of [-0.13, 0.13]) mesh(line(x, 0.11, SEG), paint, 0, 0, 0, lines); for (const x of [-3.4, 3.4]) mesh(line(x, 0.1, SEG), edge, 0, 0, 0, lines);
    plant(cross(5, 10), pineM, 60, 8.5, 1.5, 0.9, 1.9, g); plant(cross(8, 8), bareM, 16, 7.5, 1.7, 0.8, 1.5, g); plant(cross(8, 8), goldM, 20, 7.5, 1.6, 0.7, 1.35, g); plant(cross(1.3, 0.7), grassM, 210, 4.1, 3.2, 0.6, 1.5, g);
    const guard = (g.userData.guard = new THREE.Group()); g.add(guard); // guardarraíl del lado del barranco
    for (const y of [0.54, 0.7]) mesh(new THREE.CylinderGeometry(0.085, 0.085, SEG, 10, 24, true).rotateX(Math.PI / 2).scale(0.45, 1, 1), metal, 4.55, y, 0, guard); for (let z = -22; z < 25; z += 5) mesh(new THREE.BoxGeometry(0.12, 0.8, 0.14), timber, 4.66, 0.3, z, guard);
    const pole = mesh(uvs(new THREE.CylinderGeometry(0.11, 0.15, 9, 8), 1, 6), timber, -6.6, 4.4, 0, g); mesh(new THREE.BoxGeometry(1.9, 0.11, 0.11), timber, 0, 3.9, 0, pole);
    for (const x of [-0.8, 0.8]) { const w = new THREE.PlaneGeometry(0.035, SEG, 1, 16).rotateX(-Math.PI / 2), p = w.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, -1.1 * (1 - (p.getZ(k) / (SEG / 2)) ** 2)); mesh(w, flat({ color: 0x0c0d0e, side: THREE.DoubleSide }), -6.6 + x, 8.35, SEG / 2, g); }
    g.userData.i = i; return g;
  });

  // Cosas que aparecen a una distancia fija
  const things = [], thing = (at) => { const g = new THREE.Group(); g.visible = false; world.add(g); things.push({ at, g }); return g; };
  const sign = (at, rows, w, h, back, ink, side = 1) => { const g = thing(at), pw = 512, ph = Math.round((512 * h) / w); for (const x of w > 1.2 ? [-w * 0.35, w * 0.35] : [0]) mesh(new THREE.BoxGeometry(0.09, 2.8, 0.07), timber, side * 5.9 + x, 1.1, -0.06, g); mesh(new THREE.PlaneGeometry(w, h), lam({ map: T.roadSign(rows, pw, ph, back, ink) }), side * 5.9, 2.35, 0, g); };
  const shell = sedan(), shellM = { glass: lam({ color: 0x0b0e10 }), dark: lam({ color: 0x101112 }), chrome: lam({ color: 0x8c9192 }), light: flat({ color: 0xfff2d2 }), red: flat({ color: 0x7a100c }) };
  const carBody = (color) => { const g = new THREE.Group(), b = new THREE.Group(); b.rotation.y = Math.PI; g.add(b); for (const k in shell) mesh(shell[k], k === 'paint' ? lam({ color }) : shellM[k], 0, 0, 0, b); return g; };
  const beamM = flat({ map: glow, color: new THREE.Color(0xfff0d0).multiplyScalar(2.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const oncoming = [0x5a2320, 0x2c3a44, 0x8b8a80].map((c) => { const g = carBody(c); for (const x of [-0.65, 0.65]) mesh(new THREE.PlaneGeometry(1.5, 1.5), beamM, x, 0.78, 2.25, g); g.visible = false; world.add(g); return g; });
  let figure, log;
  // El otro, parado al costado de la ruta, y el árbol caído del final
  const other = createBody('otro'), tree2 = fallenTree(13, 0.5, 0.29), treeM = { bark: bend(pbr('bark', { vertexColors: true, color: 0xa89c8e, normal: 1.6 })), wood: bend(pbr('slats', { vertexColors: true })), soil: bend(pbr('dirt', { color: 0x8a6f58 })), leaf: pineM };
  for (const k in other.meshes) { const m = other.meshes[k]; bend(m.material); }

  // Cerros a lo lejos
  const ridges = [[230, 34, 0x2a2430, 1.7], [190, 23, 0x1c1a20, 4.1]].map(([r, h, color, ph]) => {
    const pts = [], idx = []; for (let i = 0; i <= 120; i++) { const a = (i / 120) * Math.PI * 2, y = h * (0.62 + 0.24 * Math.sin(a * 3 + ph) + 0.12 * Math.sin(a * 7 + ph * 2) + 0.05 * Math.sin(a * 19)); pts.push(Math.cos(a) * r, -30, Math.sin(a) * r, Math.cos(a) * r, y, Math.sin(a) * r); if (i < 120) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })); m.userData.c = new THREE.Color(color); sky.scale.x; scene.add(m); return m;
  });

  /* El auto por dentro */
  const car = new THREE.Group(); scene.add(car);
  const own = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra }), hide = (color, o) => pbr('leather', { color: new THREE.Color(color).multiplyScalar(2.6), ...o }), part = (g, m, x, y, z, rx = 0, parent = car) => { const o = mesh(g, m, x, y, z, parent); o.rotation.x = rx; return o; };
  const rb = (w, h, d, r) => uvs(new RoundedBoxGeometry(w, h, d, 5, r), Math.max(w, d) * 6, Math.max(h, Math.min(w, d)) * 6);
  const plastic = hide(0x34353a, { vertexColors: true }), soft = hide(0x3f3a36, { vertexColors: true }), cloth = pbr('cotton', { color: new THREE.Color(0.2, 0.17, 0.145), normal: 1.6, vertexColors: true }), leatherette = hide(0x4c4239, { vertexColors: true }), lining = pbr('cotton', { color: new THREE.Color(0.34, 0.31, 0.27), vertexColors: true }), trim = own(0x15171a), chrome = new THREE.MeshStandardMaterial({ color: 0x9a9da0, roughness: 0.34, metalness: 0.5 }), walnut = pbr('boards', { color: new THREE.Color(0.75, 0.42, 0.24), roughness: 0.55 }), hull = new THREE.MeshStandardMaterial({ color: 0x24393f, roughness: 0.42, metalness: 0.2 });
  const white = (g) => { if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
  const cord = (pts, r, m, n = 24, seg = 8, parent = car) => mesh(white(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, seg)), m, 0, 0, 0, parent);
  const gauss = (x, w) => Math.exp(-((x / w) ** 2)), put = (g, m, x = 0, y = 0, z = 0, parent = car) => mesh(white(g), m, x, y, z, parent);
  // Perfil suave que pasa por puntos [y, z] y se estira a lo ancho
  const profile = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map(([y, z]) => new THREE.Vector3(0, y, z)), false, 'catmullrom', 0.35); return (v) => c.getPoint(v); };

  // Capó con el lomo marcado y las dos nervaduras, tomas de aire y limpiaparabrisas
  put(sheet(56, 26, (u, v) => { const x = (u - 0.5) * 1.74, a = Math.abs(x), z = -1.13 - v * 1.2; return { p: [x, 0.905 + 0.03 * (1 - (a / 0.87) ** 2) + 0.02 * smooth(0.5, 0.36, a) * (0.4 + 0.6 * v) - 0.055 * v * v - 0.09 * smooth(0.72, 0.87, a) + 0.007 * gauss(a - 0.43, 0.018), z - 0.05 * (a / 0.87) ** 2 * -1 * v], uv: [u * 2, v * 2] }; }), hull);
  put(rb(1.5, 0.02, 0.09, 0.008), trim, 0, 0.872, -1.115);
  for (const x of [-0.62, 0.06]) { cord([[x, 0.89, -1.1], [x + 0.2, 0.905, -1.075], [x + 0.5, 0.912, -1.05]], 0.0055, trim, 10, 6); cord([[x + 0.02, 0.899, -1.082], [x + 0.3, 0.915, -1.055], [x + 0.56, 0.92, -1.035]], 0.0035, trim, 10, 5); put(new THREE.CylinderGeometry(0.014, 0.017, 0.02, 12), trim, x, 0.888, -1.1); }

  // Tablero: una sola pieza curva, con el lomo de los relojes y la caída hacia las rodillas
  const face = profile([[0.868, -1.12], [0.892, -1.03], [0.905, -0.93], [0.906, -0.82], [0.897, -0.735], [0.872, -0.69], [0.84, -0.684], [0.79, -0.672], [0.72, -0.668], [0.64, -0.672], [0.56, -0.695], [0.49, -0.75], [0.45, -0.84]]);
  put(sheet(110, 74, (u, v) => { const x = (u - 0.5) * 1.68, p = face(v), a = Math.abs(x), hood = gauss(x + 0.38, 0.2) ** 0.8, top = smooth(0.02, 0.16, v) * smooth(0.43, 0.36, v), console = smooth(0.2, 0.15, a) * smooth(0.36, 0.5, v), knee = smooth(0.55, 0.75, v) * smooth(0.25, 0.5, x) * smooth(0.82, 0.6, x);
    return { p: [x, p.y + 0.03 * hood * top - 0.02 * (a / 0.84) ** 6 + 0.008 * smooth(0.2, 0.3, x) * top * smooth(0.8, 0.6, x), p.z + 0.035 * console + 0.012 * knee - 0.05 * (a / 0.84) ** 4 * smooth(0.3, 0.45, v)], uv: [x * 6, v * 4.6], c: mix(1, 0.62, smooth(0.33, 0.42, v)) * (1 - 0.35 * smooth(0.8, 1, v)) }; }), soft);
  // Visera de los relojes y el fondo negro
  const arc = (t) => { const a = Math.PI * (0.03 + 0.94 * t); return [-0.38 - 0.212 * Math.cos(a), 0.872 + 0.128 * Math.sin(a) ** 0.55]; };
  put(tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12, [x, y] = arc(t), [x2, y2] = arc(Math.min(1, t + 0.02)), [x1, y1] = arc(Math.max(0, t - 0.02)); return { p: [x, y, -0.745], d: [x2 - x1, y2 - y1, 0], r: [0.013, 0.082], e: 2.6, out: [0, 0, 1] }; }), { n: 60, seg: 20, uv: [2, 6] }), soft);
  put(sheet(24, 10, (u, v) => { const [x, y] = arc(u); return { p: [mix(-0.38, x, v), mix(0.86, y, v), -0.8] }; }), own(0x050607));
  // Moldura de madera, burletes y tornillería
  for (const [a, b] of [[-0.8, -0.62], [-0.14, 0.8]]) put(sheet(40, 5, (u, v) => { const x = mix(a, b, u), q = Math.abs(x); return { p: [x, 0.79 + v * 0.036, -0.6655 - 0.05 * (q / 0.84) ** 4 + 0.035 * smooth(0.2, 0.15, q) + 0.0035 * Math.sin(v * Math.PI)], uv: [v * 0.12, x * 0.8] }; }), walnut);
  // Salidas de aire
  const vent = (x, y, z, w = 0.15, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(-0.08, ry, 0); car.add(g); put(rb(w + 0.02, 0.068, 0.02, 0.009), trim, 0, 0, 0, g); put(new THREE.BoxGeometry(w, 0.05, 0.004), own(0x030303), 0, 0, 0.0095, g); for (let i = 0; i < 5; i++) { const s = put(rb(w - 0.004, 0.0035, 0.014, 0.0015), plastic, 0, -0.02 + i * 0.01, 0.012, g); s.rotation.x = 0.35; } for (const k of [-0.25, 0.25]) put(rb(0.004, 0.046, 0.01, 0.0015), plastic, k * w, 0, 0.01, g); put(rb(0.012, 0.014, 0.012, 0.004), chrome, 0, 0, 0.019, g); put(new THREE.CylinderGeometry(0.015, 0.015, 0.008, 16).rotateZ(Math.PI / 2), trim, w / 2 + 0.018, 0, 0.004, g); };
  vent(-0.71, 0.738, -0.684, 0.1, 0.1); vent(0.7, 0.742, -0.684, 0.12, -0.1); vent(-0.078, 0.842, -0.65, 0.12); vent(0.078, 0.842, -0.65, 0.12);
  // Consola: radio con casetera, perillas del aire, cenicero
  put(rb(0.29, 0.078, 0.02, 0.006), trim, 0, 0.742, -0.63); put(rb(0.118, 0.012, 0.006, 0.002), own(0x020202), 0, 0.724, -0.618); for (const k of [-1, 1]) { const b = put(new THREE.CylinderGeometry(0.0145, 0.0165, 0.02, 24).rotateX(Math.PI / 2), trim, k * 0.12, 0.742, -0.613); put(new THREE.TorusGeometry(0.0155, 0.0014, 6, 24), chrome, 0, 0, 0.008, b); } for (let i = 0; i < 6; i++) put(rb(0.017, 0.0085, 0.008, 0.002), plastic, -0.05 + i * 0.02, 0.7105, -0.618);
  for (const k of [-1, 0, 1]) { put(new THREE.CylinderGeometry(0.027, 0.029, 0.008, 28).rotateX(Math.PI / 2), trim, k * 0.085, 0.655, -0.631); const b = put(new THREE.CylinderGeometry(0.018, 0.021, 0.024, 28).rotateX(Math.PI / 2), plastic, k * 0.085, 0.655, -0.617); b.rotation.z = k * 0.7 + 0.3; put(rb(0.004, 0.017, 0.004, 0.001), own(0xd8d3c4), 0, 0.009, 0.0125, b); }
  put(rb(0.16, 0.045, 0.02, 0.006), trim, 0, 0.598, -0.636); put(rb(0.05, 0.006, 0.01, 0.002), chrome, 0, 0.612, -0.624);
  // Guantera
  { const g = put(rb(0.46, 0.125, 0.02, 0.012), plastic, 0.53, 0.682, -0.668); g.rotation.x = 0.02; put(rb(0.09, 0.02, 0.012, 0.005), trim, 0, 0.034, 0.012, g); put(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 14).rotateX(Math.PI / 2), chrome, 0.075, 0.034, 0.014, g); }
  // Túnel con palanca y su fuelle, freno de mano y portavasos
  put(sheet(26, 26, (u, v) => { const a = (u - 0.5) * Math.PI, z = -0.62 + v * 1.1; return { p: [Math.sin(a) * 0.115, 0.29 + 0.16 * Math.cos(a) ** 0.4 * (1 - 0.25 * smooth(0.15, 0.4, v)), z], uv: [u * 3, v * 6], c: 0.75 }; }), plastic);
  put(tube([[0.4, 0.052], [0.425, 0.05], [0.43, 0.043], [0.455, 0.04], [0.46, 0.033], [0.485, 0.03], [0.49, 0.022], [0.515, 0.016]].map(([y, w], i) => ({ p: [0, y, -0.36 - i * 0.002], r: [w, w * 1.15], e: 2.8 })), { n: 40, seg: 24, uv: [3, 6] }), leatherette);
  cord([[0, 0.5, -0.374], [0, 0.6, -0.385], [0.002, 0.655, -0.38]], 0.0062, chrome, 10, 10); put(tube([[0.645, 0.012], [0.665, 0.02], [0.692, 0.0245], [0.71, 0.021], [0.72, 0.003]].map(([y, w]) => ({ p: [0.002, y, -0.38], r: [w, w * 1.08] })), { n: 18, seg: 22, uv: [1, 6] }), leatherette);
  cord([[0.05, 0.42, 0.12], [0.05, 0.445, 0.0], [0.05, 0.475, -0.12]], 0.013, plastic, 12, 12);
  for (const z of [-0.2]) for (const k of [-0.036, 0.036]) put(new THREE.TorusGeometry(0.033, 0.004, 8, 26).rotateX(Math.PI / 2), trim, k, 0.418, z);
  // Pedales y piso
  put(rb(1.66, 0.03, 2.9, 0.01), pbr('cotton', { color: new THREE.Color(0.055, 0.052, 0.05), vertexColors: true, normal: 2 }), 0, 0.2, 0.3); put(sheet(20, 8, (u, v) => ({ p: [(u - 0.5) * 1.6, 0.21 + 0.28 * v, -0.72 - 0.24 * v], uv: [u * 6, v * 2], c: 0.7 })), pbr('cotton', { color: new THREE.Color(0.055, 0.052, 0.05), vertexColors: true }));
  for (const [x, w] of [[-0.31, 0.045], [-0.42, 0.07], [-0.53, 0.07]]) { const p = put(rb(w, 0.055, 0.014, 0.005), trim, x, 0.32, -0.77); p.rotation.x = -0.6; for (let i = 0; i < 4; i++) put(rb(w * 0.86, 0.004, 0.004, 0.001), plastic, 0, -0.018 + i * 0.012, 0.008, p); }

  const mirror = createMirrors(LANE);
  const pillar = (a, b, w, d = 0.05, m = lining) => { const p = new THREE.Vector3(...a), e = new THREE.Vector3(...b), mid = p.clone().add(e).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.012, -0.012)); put(tube([p, mid, e].map((q) => ({ p: q.toArray(), d: e.clone().sub(p).toArray(), r: [w / 2, d / 2], e: 3, out: [0, 0.5, 1] })), { n: 14, seg: 22, uv: [1, 6] }), m); };
  for (const k of [-1, 1]) {
    pillar([k * 0.885, 0.872, -1.13], [k * 0.665, 1.505, -0.32], 0.046, 0.07); pillar([k * 0.85, 0.88, 0.34], [k * 0.672, 1.52, 0.3], 0.09); pillar([k * 0.81, 0.9, 1.5], [k * 0.62, 1.5, 1.05], 0.13);
    // Burletes del parabrisas y de la ventanilla
    cord([[k * 0.862, 0.888, -1.1], [k * 0.75, 1.21, -0.7], [k * 0.645, 1.497, -0.335]], 0.006, trim, 16, 6); cord([[k * 0.876, 0.905, -1.03], [k * 0.782, 1.2, -0.665], [k * 0.69, 1.475, -0.32], [k * 0.685, 1.485, 0.26], [k * 0.86, 0.905, 0.3], [k * 0.876, 0.905, -1.03]], 0.0065, trim, 60, 6);
    // Panel de la puerta: sigue un perfil, con el apoyabrazos que sale solo en el medio
    const door = profile([[0.905, 0.895], [0.918, 0.878], [0.912, 0.842], [0.885, 0.822], [0.82, 0.818], [0.75, 0.822], [0.7, 0.822], [0.665, 0.822], [0.6, 0.824], [0.45, 0.822], [0.3, 0.81], [0.22, 0.79]]), arm = [[-0.42, 0], [-0.34, 1], [0.24, 1], [0.34, 0]];
    put(sheet(60, 70, (u, v) => { const z = mix(-1.12, 1.45, u), q = door(v), y = q.y, bulge = smooth(-0.42, -0.3, z) * smooth(0.38, 0.24, z) * smooth(0.615, 0.655, y) * smooth(0.735, 0.7, y), pocket = smooth(-0.5, -0.4, z) * smooth(0.4, 0.3, z) * smooth(0.27, 0.31, y) * smooth(0.45, 0.43, y); return { p: [k * (q.z - 0.075 * bulge - 0.03 * pocket + 0.006 * gauss(y - 0.79, 0.004)), y, z], uv: [z * 6, v * 4.5], c: mix(1, 0.72, smooth(0.25, 0.4, v)) * (1 - 0.35 * smooth(0.6, 1, v)) }; }), soft);
    put(sheet(30, 14, (u, v) => { const z = mix(-0.4, 0.38, u), y = mix(0.745, 0.865, v), rr = Math.min(1, 9 * Math.min(u, 1 - u)) ** 0.5; return { p: [k * (0.8165 - 0.006 * rr * Math.sin(v * Math.PI) ** 0.4), y, z], uv: [z * 6, y * 6] }; }), cloth);
    { const h = new THREE.Group(); h.position.set(k * 0.811, 0.79, -0.5); car.add(h); put(rb(0.012, 0.048, 0.11, 0.006), trim, 0, 0, 0, h); cord([[-k * 0.008, 0.004, 0.04], [-k * 0.018, 0.006, 0.01], [-k * 0.016, 0.004, -0.038]], 0.0055, chrome, 12, 8, h); }
    { const c = new THREE.Group(); c.position.set(k * 0.806, 0.57, -0.26); car.add(c); put(new THREE.CylinderGeometry(0.022, 0.026, 0.02, 24).rotateZ(Math.PI / 2), trim, 0, 0, 0, c); cord([[-k * 0.014, 0, 0], [-k * 0.026, 0.03, 0.05], [-k * 0.03, 0.042, 0.1]], 0.006, chrome, 12, 8, c); put(new THREE.SphereGeometry(0.0155, 16, 12), trim, -k * 0.045, 0.043, 0.102, c); } // manija del vidrio
    { const s = put(new THREE.CylinderGeometry(0.075, 0.078, 0.012, 32).rotateZ(Math.PI / 2), trim, k * 0.818, 0.5, -0.48); for (let i = 0; i < 60; i++) { const a = i * 2.4, r = 0.0088 * Math.sqrt(i); put(new THREE.CylinderGeometry(0.0026, 0.0026, 0.002, 6).rotateZ(Math.PI / 2), own(0x000000), -k * 0.0065, Math.cos(a) * r, Math.sin(a) * r, s); } }
    cord([[k * 0.846, 0.927, -0.42], [k * 0.846, 0.94, -0.42]], 0.0052, trim, 3, 8); // traba
    // Espejo de afuera: el triángulo de la puerta, el brazo y la carcasa con el vidrio hundido en el marco
    put(tube([[0.86, 0.9, -0.98, 0.075, 0.012], [0.876, 0.925, -0.935, 0.06, 0.02], [0.9, 0.935, -0.9, 0.046, 0.02], [0.945, 0.945, -0.862, 0.036, 0.017], [0.985, 0.958, -0.84, 0.034, 0.017]].map(([x, y, z, a, b]) => ({ p: [k * x, y, z], d: [k, 0.22, 0.42], r: [a, b], e: 2.4, out: [0, 1, 0] })), { n: 22, seg: 24, uv: [2, 6] }), plastic);
    { const g = new THREE.Group(), W = 0.098, H = 0.062, E = 2 / 3.2, ring = (a, w, h) => [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** E * w, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** E * h]; g.position.set(k * 1.035, 0.998, -0.8); g.rotation.set(0.03, k * -0.2, 0); car.add(g);
      put(tube([[-0.075, 0.12], [-0.068, 0.5], [-0.045, 0.82], [-0.01, 1], [0.022, 1.06], [0.03, 1.05], [0.032, 1], [0.022, 0.965], [0.014, 0.96]].map(([z, q]) => ({ p: [k * -0.012 * (1 - q), -0.006 * (1 - q), z], d: [0, 0, 1], r: [W * q, H * q], e: 3.2, out: [0, 1, 0] })), { n: 40, seg: 48, uv: [2, 6] }), hull, 0, 0, 0, g);
      const pts = Array.from({ length: 64 }, (_, i) => new THREE.Vector2(...ring((i / 64) * Math.PI * 2, W * 0.975, H * 0.975))), glass = new THREE.ShapeGeometry(new THREE.Shape(pts)), q = glass.attributes.position, uv = glass.attributes.uv; for (let i = 0; i < q.count; i++) uv.setXY(i, q.getX(i) / W / 2 + 0.5, q.getY(i) / H / 2 + 0.5);
      mesh(glass, mirror.side(k), 0, 0, 0.016, g); }
    cord([[k * 0.66, 1.5, -0.3], [k * 0.665, 1.52, 0.4], [k * 0.62, 1.5, 1.05]], 0.026, lining, 20, 10); cord([[k * 0.635, 1.478, 0.02], [k * 0.6, 1.455, 0.05], [k * 0.6, 1.455, 0.2], [k * 0.635, 1.478, 0.23]], 0.008, plastic, 16, 8); // manija del techo
    // Cinturón
    put(sheet(3, 24, (u, v) => ({ p: [k * mix(0.755, 0.6, smooth(0, 1, v)) + (u - 0.5) * 0.004, mix(1.36, 0.5, v), mix(0.31, 0.3, v) + (u - 0.5) * 0.046], uv: [u, v * 8], c: 0.45 })), plastic);
  }
  put(sheet(30, 30, (u, v) => { const x = (u - 0.5) * 1.34; return { p: [x, 1.555 - 0.045 * (x / 0.67) ** 2 - 0.03 * smooth(0.2, 0, v), -0.33 + v * 1.45], uv: [u * 7, v * 8] }; }), lining); cord([[-0.66, 1.497, -0.325], [0, 1.527, -0.345], [0.66, 1.497, -0.325]], 0.017, lining, 24, 10);
  for (const x of [-0.35, 0.35]) { const v = put(rb(0.5, 0.018, 0.155, 0.009), lining, x, 1.502, -0.225); v.rotation.x = 0.16; put(rb(0.13, 0.002, 0.03, 0.001), own(0xb9b29c), 0.05, -0.0095, 0.03, v); } put(rb(0.13, 0.022, 0.1, 0.01), plastic, 0, 1.525, -0.12); put(rb(0.09, 0.008, 0.06, 0.003), own(0xd8d2bf), 0, 1.514, -0.12);
  // Butacas con laterales, costuras y apoyacabezas
  const seat = (x, z, w, head = true) => {
    const bol = (u, a) => a * smooth(0.27, 0.43, Math.abs(u - 0.5)), seam = (u) => gauss(Math.abs(u - 0.5) - 0.26, 0.012);
    put(tube([[-0.3, 0.02, 0.35], [-0.285, 0.06, 0.375], [-0.2, 0.082, 0.4], [0, 0.082, 0.395], [0.2, 0.085, 0.385], [0.26, 0.05, 0.38]].map(([dz, h, y]) => ({ p: [x, y, z + dz], d: [0, 0, 1], r: [w / 2, h], e: 3.4 })), { n: 34, seg: 54, uv: [5, 5], warp: (th, l) => { const s = Math.abs(Math.sin(th)), up2 = Math.cos(th) > -0.2 ? 1 : 1; return 0.018 * smooth(0.55, 0.8, s) * up2 - 0.007 * gauss(s - 0.56, 0.05) + 0.003 * Math.sin(l * 55) * smooth(0.5, 0.3, s); } }), cloth);
    put(tube([[0.42, 0.24, 0.05], [0.47, 0.225, 0.075], [0.66, 0.245, 0.08], [0.86, 0.285, 0.075], [0.97, 0.31, 0.062], [1.02, 0.325, 0.03]].map(([y, dz, d], i) => ({ p: [x, y, z + dz], d: [0, 1, 0.22], r: [(w / 2) * [0.96, 1, 1, 0.97, 0.82, 0.6][i], d], e: 3 })), { n: 40, seg: 54, uv: [5, 5], warp: (th, l) => { const s = Math.abs(Math.sin(th)); return (Math.cos(th) < 0 ? 0.03 * smooth(0.6, 0.85, s) - 0.007 * gauss(s - 0.6, 0.05) + 0.003 * Math.sin(l * 55) * smooth(0.5, 0.3, s) : 0); } }), cloth);
    if (!head) return; for (const q of [-0.05, 0.05]) put(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 8), chrome, x + q, 1.05, z + 0.345); put(rb(0.25, 0.16, 0.09, 0.042), cloth, x, 1.155, z + 0.355).rotation.x = -0.1;
  };
  seat(0.4, -0.02, 0.5); seat(-0.38, 0.1, 0.5); for (const x of [-0.36, 0.36]) seat(x, 0.98, 0.7, false); put(rb(1.6, 0.05, 0.4, 0.02), lining, 0, 0.92, 1.45);
  // Tu mochila, en el asiento de al lado
  const bag = new THREE.Group(); bag.position.set(0.4, 0.665, 0.07); bag.rotation.set(-0.2, 0.12, 0); car.add(bag);
  { const c = pbr('cotton', { color: new THREE.Color(0.3, 0.16, 0.11), normal: 2, vertexColors: true }), c2 = pbr('cotton', { color: new THREE.Color(0.2, 0.1, 0.07), normal: 2, vertexColors: true }); put(tube([[-0.2, 0.13, 0.07], [-0.185, 0.165, 0.1], [-0.05, 0.172, 0.112], [0.1, 0.158, 0.1], [0.19, 0.12, 0.07], [0.225, 0.04, 0.02]].map(([y, a, b]) => ({ p: [0, y, 0], r: [a, b], e: 2.7 })), { n: 34, seg: 40, uv: [3, 5], warp: (th, l) => 0.006 * noise(Math.sin(th) * 2, l * 12, Math.cos(th) * 2) }), c, 0, 0, 0, bag);
    put(tube([[-0.165, 0.1, 0.02], [-0.15, 0.125, 0.042], [-0.05, 0.128, 0.046], [0.0, 0.115, 0.036], [0.015, 0.09, 0.01]].map(([y, a, b]) => ({ p: [0, y, -0.1], r: [a, b], e: 2.8 })), { n: 20, seg: 32, uv: [2, 5] }), c2, 0, 0, 0, bag); cord([[-0.13, 0.05, -0.105], [-0.1, 0.13, -0.095], [0, 0.17, -0.085], [0.1, 0.13, -0.095], [0.13, 0.05, -0.105]], 0.0032, chrome, 30, 6, bag); cord([[-0.1, -0.005, -0.143], [0, 0.002, -0.147], [0.1, -0.005, -0.143]], 0.0028, chrome, 14, 6, bag); cord([[-0.035, 0.21, 0], [-0.02, 0.255, 0.005], [0.02, 0.255, 0.005], [0.035, 0.21, 0]], 0.007, c2, 14, 8, bag); }
  // Espejo con pinito colgado
  put(tube([[-0.014, 0.012], [-0.01, 0.031], [0.006, 0.036], [0.012, 0.034]].map(([z, h]) => ({ p: [0, 1.4, -0.36 + z], d: [0, 0, 1], r: [h * 3.4, h], e: 3 })), { n: 10, seg: 40 }), trim); cord([[0, 1.43, -0.372], [0, 1.47, -0.375], [0, 1.515, -0.34]], 0.009, trim, 8, 10); part(new THREE.PlaneGeometry(0.21, 0.054), mirror.side(0), 0, 1.4, -0.343, 0.1);
  const tree = new THREE.Group(); tree.position.set(0, 1.365, -0.36); car.add(tree); part(new THREE.BoxGeometry(0.002, 0.08, 0.002), trim, 0, -0.04, 0, 0, tree);
  { const s = new THREE.Shape([[0, 0.06], [0.022, 0.025], [0.012, 0.025], [0.03, -0.01], [0.007, -0.01], [0.007, -0.025], [-0.007, -0.025], [-0.007, -0.01], [-0.03, -0.01], [-0.012, 0.025], [-0.022, 0.025]].map((p) => new THREE.Vector2(...p))); part(new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: false }), own(0x3f6b3a), 0, -0.13, 0, 0, tree); }

  // Tablero encendido, reloj y teléfono
  const screen = (w, h, pw, ph, x, y, z, rx, ry = 0) => { const [c, g] = T.canvas(pw, ph), t = T.tex(c), m = part(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, fog: false }), x, y, z, rx); m.rotation.set(rx, ry, 0, 'YXZ'); return { g, t, m, w: pw, h: ph }; };
  const cluster = screen(0.34, 0.1, 512, 150, -0.38, 0.925, -0.684, -0.12), clock = screen(0.12, 0.04, 192, 64, 0, 0.8, -0.634, -0.05), phone = screen(0.074, 0.15, 256, 520, 0.005, 0.99, -0.6, -0.22, -0.3);
  { const b = part(rb(0.084, 0.162, 0.01, 0.005), trim, 0.005, 0.989, -0.607); b.rotation.copy(phone.m.rotation); part(new THREE.CylinderGeometry(0.008, 0.012, 0.12, 8), trim, 0.005, 0.9, -0.64, 0.2); }
  const dial = (g, x, label, v, max) => { g.strokeStyle = '#c9c2a8'; g.fillStyle = '#c9c2a8'; g.lineWidth = 3; g.font = '600 17px sans-serif'; g.textAlign = 'center'; for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.85 + (i / 8) * 1.3); g.beginPath(); g.moveTo(x + Math.cos(a) * 52, 78 + Math.sin(a) * 52); g.lineTo(x + Math.cos(a) * 62, 78 + Math.sin(a) * 62); g.stroke(); } g.fillText(label, x, 122); const a = Math.PI * (0.85 + Math.min(1, v / max) * 1.3); g.strokeStyle = '#ff6a35'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 78); g.lineTo(x + Math.cos(a) * 54, 78 + Math.sin(a) * 54); g.stroke(); };
  const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function screens(speed) {
    let { g, t } = cluster; g.fillStyle = '#0b0c0d'; g.fillRect(0, 0, 512, 150); dial(g, 130, 'km/h', speed * 3.6, 160); dial(g, 382, 'rpm', 22 + speed * 1.6, 80); g.fillStyle = '#8fd18a'; g.fillRect(240, 100, 32, 6); t.needsUpdate = true;
    ({ g, t } = clock); g.fillStyle = '#0a0d0b'; g.fillRect(0, 0, 192, 64); g.fillStyle = '#7fe0b0'; g.font = '700 46px monospace'; g.textAlign = 'center'; g.fillText('17:' + String(4 + Math.floor(time / 60)).padStart(2, '0'), 96, 48); t.needsUpdate = true;
    ({ g, t } = phone); const lost = time > ev.drop, ringing = time < ev.answer, bars = lost ? 0 : time > ev.figure ? 1 : time > ev.sign ? 2 : 4;
    g.fillStyle = lost ? '#0d0e10' : '#16232b'; g.fillRect(0, 0, 256, 520); g.fillStyle = '#e8ecec'; g.textAlign = 'center'; g.font = '700 40px "National Park", sans-serif';
    for (let i = 0; i < 4; i++) { g.globalAlpha = i < bars ? 1 : 0.25; g.fillRect(186 + i * 13, 36 - i * 6, 8, 8 + i * 6); } g.globalAlpha = 1;
    if (time < ev.ring) { g.font = '700 58px "National Park", sans-serif'; g.fillText('17:04', 128, 190); } else { if (!lost) { g.fillStyle = '#c9796b'; g.beginPath(); g.arc(128, 190, 56, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 58px "National Park", sans-serif'; g.fillText('M', 128, 210); g.font = '700 40px "National Park", sans-serif'; } g.fillText(lost ? 'Sin señal' : 'Mamá', 128, 310); g.font = '400 28px "National Park", sans-serif'; if (!lost) g.fillText(ringing ? 'Llamando…' : mmss(time - ev.answer), 128, 352); g.fillStyle = lost ? '#333' : '#c23b32'; g.beginPath(); g.arc(128, 440, 36, 0, 7); g.fill(); }
    t.needsUpdate = true;
  }

  // Volante y manos
  const column = new THREE.Group(); column.position.set(-0.38, 0.86, -0.5); column.rotation.x = -0.42; car.add(column);
  const leather = hide(0x37332f, { vertexColors: true }), wheel = new THREE.Group(); column.add(wheel); const R = 0.185;
  put(uvs(new THREE.TorusGeometry(R, 0.0152, 16, 90), 14, 1), leather, 0, 0, 0, wheel); for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, g = put(new THREE.TorusGeometry(0.0153, 0.0009, 4, 12), trim, Math.cos(a) * R, Math.sin(a) * R, 0, wheel); g.rotation.set(Math.PI / 2, a, 0, 'ZXY'); g.rotation.set(0, 0, 0); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-Math.sin(a), Math.cos(a), 0)); }
  put(tube([[-0.03, 0.05], [-0.018, 0.064], [0.0, 0.066], [0.012, 0.058], [0.016, 0.002]].map(([z, h]) => ({ p: [0, -0.008, z], d: [0, 0, 1], r: [h * 1.28, h], e: 2.8 })), { n: 18, seg: 40, uv: [2, 6] }), own(0x1b1c20), 0, 0, 0, wheel); put(new THREE.TorusGeometry(0.017, 0.0018, 6, 28), chrome, 0, -0.004, 0.0165, wheel); put(rb(0.0035, 0.03, 0.003, 0.001), chrome, 0, -0.004, 0.0165, wheel);
  for (const a of [0.08, Math.PI - 0.08, -Math.PI / 2]) { const d = [Math.cos(a), Math.sin(a), 0]; put(tube([0.055, 0.1, 0.15, R].map((q, i) => ({ p: [d[0] * q, d[1] * q - 0.006 * (1 - i / 3), -0.012 + 0.01 * (i / 3)], d, r: [[0.03, 0.021, 0.017, 0.02][i], 0.0075], e: 2.6, out: [0, 0, 1] })), { n: 14, seg: 20, uv: [1, 6] }), plastic, 0, 0, 0, wheel); }
  put(tube([[-0.2, 0.05], [-0.1, 0.048], [-0.04, 0.042], [-0.03, 0.03]].map(([z, r]) => ({ p: [0, -0.01, z], d: [0, 0, 1], r: [r, r] })), { n: 12, seg: 26, uv: [2, 6] }), plastic, 0, 0, 0, column); for (const k of [-1, 1]) cord([[k * 0.04, 0, -0.07], [k * 0.12, 0.012, -0.066], [k * 0.165, 0.02, -0.06]], 0.0065, trim, 12, 8, column); // guiño y limpiaparabrisas
  // El cuerpo de quien maneja: sentado, con las manos en el volante a las diez y diez
  const drivers = ['mina', 'pibe'].map((kind) => {
    const b = createBody(kind, { hands: false }); b.firstPerson(true); b.open(); b.sit(); b.group.position.set(-0.38, kind === 'mina' ? 0.43 : 0.4, -0.08); b.group.rotation.y = Math.PI; scene.add(b.group); b.group.visible = false; b.meshes.metal.visible = false;
    const grips = [-1, 1].map((k) => { // k: -1 izquierda, 1 derecha
      const a = k > 0 ? 0.42 : Math.PI - 0.42, N = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), T = new THREE.Vector3(-Math.sin(a) * k, Math.cos(a) * k, 0), { geometry, at } = gripGeometry(T, N, new THREE.Vector3(0, 0, 1), 0.0152, R, kind === 'mina' ? 0.9 : 1, kind === 'mina' ? [-0.138, -0.046, 0.187] : [-0.186, -0.024, 0.173]);
      const h = put(geometry, b.meshes.skin.material, 0, 0, 0, wheel); h.position.copy(N).multiplyScalar(R).add(at); h.visible = false; return h;
    }); return { b, grips };
  }); let who = drivers[0]; const wrist = new THREE.Vector3();

  /* Luces */
  const hemi = new THREE.HemisphereLight(0xb9a7a8, 0x3a2f26, 1), sunLight = new THREE.DirectionalLight(0xff9a55, 1); scene.add(hemi, sunLight);
  const lamps = new THREE.SpotLight(0xfff0d2, 0, 90, 0.64, 0.9, 1); lamps.position.set(0, 0.8, -2.2); lamps.target.position.set(0, -0.6, -30); scene.add(lamps, lamps.target);
  const dash = new THREE.PointLight(0x9fd0c0, 0.05, 1.2, 2); dash.position.set(0.02, 0.95, -0.3); scene.add(dash);

  /* Línea de tiempo */
  let time = 0, D = 0, ev = {}, total = 300, table = [], yaw = 0, pitch = 0, drawn = -1, last = 0;
  const speedAt = (t) => { const v = 17.5 + 1.5 * Math.sin(t * 0.11), g = smooth(ev.gravel - 4, ev.gravel + 3, t), slow = smooth(ev.figure - 2, ev.figure + 2, t) * (1 - smooth(ev.figure + 6, ev.figure + 10, t)); return (v * (1 - g) + 9.5 * g - slow * 2.5) * (1 - smooth(ev.brake, ev.brake + 3.4, t)); };
  const distAt = (t) => { const i = Math.min(table.length - 2, Math.max(0, Math.floor(t * 10))), f = t * 10 - i; return table[i] + (table[i + 1] - table[i]) * f; };
  const atTime = (t, ahead) => distAt(t) + ahead;

  return {
    scene, camera,
    get time() { return time; }, get speed() { return speedAt(time); }, get gravel() { return time > ev.gravel; },
    start(story, girl) {
      time = 0; yaw = pitch = 0; drawn = -1; last = 0; total = story.length; ev = { ...story.events, answer: story.lines[0].at - 0.6 };
      table = [0]; for (let i = 1; i <= total * 10 + 40; i++) table.push(table[i - 1] + speedAt(i / 10) * 0.1);
      for (const o of things) world.remove(o.g); things.length = 0; segs.forEach((g, i) => { g.userData.i = i - 1; g.userData.fresh = false; });
      sign(atTime(18, 60), [['CURVES', 78], ['NEXT 9 MILES', 54]], 1.7, 1, '#d9a21b', '#17130c'); sign(atTime(62, 60), [['SPEED LIMIT', 52], ['35', 170]], 0.9, 1.15, '#e2dfd2', '#17130c');
      sign(atTime(ev.sign - 1, 70), [['ENTERING', 44], ['NATIONAL RADIO', 60], ['QUIET ZONE', 60]], 2.9, 1.5, '#1d4a33', '#e9e6d8'); sign(atTime(ev.gravel - 16, 70), [['HOLLOW CREEK', 68], ['4 MI', 60]], 2.4, 1, '#4a2f1c', '#e9e2c8'); sign(atTime(ev.gravel, 45), [['PAVEMENT', 62], ['ENDS', 74]], 1.4, 1.1, '#d9a21b', '#17130c');
      figure = thing(atTime(ev.figure + 4, 11)); figure.add(other.group); other.group.position.set(5.3, height(5.3) - 0.05, 0);
      log = thing(distAt(total) + 8.5); for (const k in tree2) mesh(tree2[k], treeM[k], -0.2, 0.42, 0, log).rotation.y = 0.12;
      who = drivers[girl ? 0 : 1]; for (const d of drivers) { const on = d === who; d.b.group.visible = on; d.grips.forEach((h) => { h.visible = on; }); }
    },
    quality(o) { for (const im of plantings) im.count = Math.ceil(im.userData.n * o.trees); camera.far = 420; },
    resize(aspect) { camera.aspect = aspect; camera.updateProjectionMatrix(); },
    look(dx, dy, sens) { yaw = Math.min(1.75, Math.max(-1.75, yaw - dx * 0.0021 * sens)); pitch = Math.min(0.6, Math.max(-0.75, pitch - dy * 0.0021 * sens)); },
    seek(t) { time = t; },
    update(dt, t, paused, still) {
      if (!paused) time = Math.min(total, time + dt);
      D = dist.value = distAt(time); const speed = speedAt(time), rough = smooth(ev.gravel, ev.gravel + 2, time), on = still ? 0 : 1;
      const first = Math.floor(D / SEG) - 1, now = Math.floor(D / SEG); // el tramo de atrás, el actual y los que vienen
      for (const g of segs) { let i = g.userData.i; while (i < first + 1 - 1) i += COUNT; while (i >= first + COUNT) i -= COUNT; if (i !== g.userData.i || !g.userData.fresh) { g.userData.i = i; g.userData.fresh = true; const dirtRoad = (i + 0.5) * SEG > distAt(ev.gravel) + 20; g.userData.road.geometry = dirtRoad ? ruts : roadG; g.userData.road.material = pick(dirtRoad ? gravel : asphalt); g.userData.lines.visible = !dirtRoad; g.userData.guard.visible = !dirtRoad && ((i * 7919) % 5) < 3; } g.position.z = D - (i + 0.5) * SEG; }
      for (const o of things) { const z = D - o.at; o.g.position.z = z; o.g.visible = z > -230 && z < 12; }
      if (time > ev.figure + 9) figure.visible = false; if (figure.visible) { const near = smooth(45, 12, Math.abs(figure.position.z)); other.pose({ t, nod: 0.1 }); other.group.rotation.y = Math.atan2(LANE - 0.38 - 5.3, -figure.position.z); other.joints.head.rotation.z = 0.45 * near; other.joints.foR.rotation.x = -0.25 * near; }
      oncoming.forEach((g, i) => { const meet = [30, 78, 120][i], z = (time - meet) * (speed + 16); g.visible = Math.abs(z) < 220 && time < meet + 6; g.position.set(-LANE, 0.05, z); });
      // Curvas: el horizonte gira, el volante acompaña
      const head = Math.atan(der(WAVES.x, D, 1)), curve = der(WAVES.x, D, 2); sky.rotation.y = head; ridges.forEach((r) => { r.rotation.y = head; });
      wheel.rotation.z = -curve * 62 * smooth(0, 6, speed) + Math.sin(t * 1.3) * 0.012 * on + Math.sin(t * 9) * 0.02 * rough * smooth(0, 6, speed) * on;
      car.updateMatrixWorld(true); who.grips.forEach((h, i) => { h.getWorldPosition(wrist); who.b.reach(i ? 'R' : 'L', wrist, 0.75); });
      const shake = (0.0012 + rough * 0.0055) * smooth(0, 9, speed) * on, brake = smooth(ev.brake, ev.brake + 1.6, time) * (1 - smooth(ev.brake + 2.8, ev.brake + 3.8, time)) * on;
      camera.position.set(-0.38 + curve * 3 * on, 1.2 + Math.sin(t * 13) * shake + Math.sin(t * 21.7) * shake * 0.6, 0.02 - brake * 0.05);
      camera.rotation.set(pitch - 0.045 - brake * 0.05 + Math.sin(t * 17) * shake * 0.7, yaw, -curve * 6 * on + Math.sin(t * 11) * shake * 0.8, 'YXZ');
      tree.rotation.z = (Math.sin(t * 2.1) * (0.06 + rough * 0.14) * smooth(0, 5, speed) + curve * 40) * on; tree.rotation.x = (Math.sin(t * 2.7) * 0.05 + brake * 0.4) * on;
      // Se va haciendo de noche
      const k = time / total, day = 1 - 0.62 * smooth(0.12, 1, k); heaven.set(day); heaven.haze(scene.fog, 0.05 + 0.13 * (day - 0.38) / 0.62, NIGHT, day, 0.1 + 0.5 * (day - 0.38) / 0.62, head); scene.fog.density = 0.0075 + 0.004 * k + 0.004 * rough;
      mirror.update(D, der(WAVES.x, D, 2), rough, day, scene.fog.color, heaven.tint.side); ridges.forEach((r, i) => r.material.color.setRGB(...heaven.tint.side.map((x) => x * (i ? 0.02 : 0.04) * day)));
      hemi.intensity = 1.1 + 6.2 * (day - 0.38); sunLight.intensity = Math.max(0, day - 0.4) * 6; sunLight.position.set(-0.42, 0.28, -0.9).applyAxisAngle(up, head);
      lamps.intensity = 62 * smooth(0.3, 0.34, k); dash.intensity = 0.006 + 0.02 * k; beamM.color.set(0xfff0d0).multiplyScalar(2.4);
      if (Math.abs(time - drawn) > 0.3) { drawn = time; screens(speed); }
    },
  };
}
