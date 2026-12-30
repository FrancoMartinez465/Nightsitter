// La escena 3D del menú: el camino de noche, el cartel, la cabaña y el auto atrás.
import * as THREE from 'three';
import * as T from './textures.js';
import { CHARACTERS, FIGURE } from './characters.js';
import { SIGN } from './title.js';
import { createWalker } from './walk.js';

const { rnd } = T;
const QUALITY = {
  low: { scale: 0.6, max: 1, msaa: 0, trees: 0.45, grass: 0.35, shadow: 1024 },
  mid: { scale: 1, max: 1, msaa: 2, trees: 0.75, grass: 0.7, shadow: 2048 },
  high: { scale: 1, max: 2, msaa: 4, trees: 1, grass: 1, shadow: 2048 },
};
const TREES = 260, GRASS = 2600;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const roadX = (z) => (z > -2 ? 0.5 : 0.5 + Math.sin((z + 2) * 0.09) * -3.35);
const YARD = { x: 4.6, z: -19, y: 0 }; // terreno emparejado donde va la casa
const slopeAt = (x, z) => {
  const d = Math.abs(x - roadX(z)), hill = smooth(-7, -30, z) * 3.6;
  return hill + smooth(1.6, 5, d) * 0.35 + (d > 1.7 ? Math.sin(x * 1.3) * Math.cos(z * 1.1) * 0.09 : -0.05 * Math.exp(-(((d - 0.75) * 5) ** 2))) + smooth(12, 40, Math.abs(x)) * 4;
};
YARD.y = slopeAt(3.4, -13.5);
const height = (x, z) => { const g = slopeAt(x, z), k = 1 - smooth(7.5, 11.5, Math.hypot(x - YARD.x, z - YARD.z)); return g + (YARD.y - g) * k; };

export async function createScene(canvas, reduced, onStep) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070b0a);
  scene.fog = new THREE.FogExp2(0x0a100e, 0.036);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 120);
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const lambert = (o) => new THREE.MeshLambertMaterial(o);

  // Cielo: apenas más claro sobre los cerros
  const sky = add(new THREE.SphereGeometry(100, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: false, depthWrite: false,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){float h=p.y;vec3 c=mix(vec3(.034,.05,.047),vec3(.006,.009,.011),smoothstep(.05,.55,h));gl_FragColor=vec4(c,1.);}',
  }));
  sky.renderOrder = -1;

  // Suelo
  const gg = new THREE.PlaneGeometry(110, 100, 150, 180); gg.rotateX(-Math.PI / 2); gg.translate(0, 0, -22);
  const pos = gg.attributes.position, col = new Float32Array(pos.count * 3), cc = new THREE.Color(), dirt = new THREE.Color(0xb3a894), moss = new THREE.Color(0x3d4632);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, height(x, z));
    cc.copy(dirt).lerp(moss, smooth(1.1, 2.3, Math.abs(x - roadX(z)))).toArray(col, i * 3);
  }
  gg.setAttribute('color', new THREE.BufferAttribute(col, 3)); gg.computeVertexNormals();
  const gt = T.ground(); gt.repeat.set(44, 40);
  add(gg, lambert({ map: gt, vertexColors: true })).receiveShadow = true;

  // Bosque y yuyos, en instancias para que sea liviano
  const cross = (w, h) => {
    const a = new THREE.PlaneGeometry(w, h), b = a.clone().rotateY(Math.PI / 2), g = new THREE.BufferGeometry();
    for (const k of ['position', 'uv']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array([...a.attributes[k].array, ...b.attributes[k].array]), a.attributes[k].itemSize));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Array(8).fill([0, 0.75, 0.66]).flat()), 3));
    g.setIndex([...a.index.array, ...[...b.index.array].map((i) => i + 4)]); g.translate(0, h / 2, 0); return g;
  };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const scatter = (geo, mat, n, place) => {
    const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false;
    for (let i = 0; i < n; i++) { const [x, z, s] = place(i); m4.compose(new THREE.Vector3(x, height(x, z) - 0.08, z), q.setFromAxisAngle(up, rnd(0, 6.3)), new THREE.Vector3(s, s * rnd(0.85, 1.2), s)); im.setMatrixAt(i, m4); }
    scene.add(im); return im;
  };
  // Viento: dobla las puntas de los pinos y los yuyos, con ráfagas que cruzan el camino
  const wind = { value: 0 };
  const windy = (mat, amount) => {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.wind = wind;
      sh.vertexShader = 'uniform float wind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 at = instanceMatrix[3].xz; float gust = .55 + .45 * sin(wind * .45 + at.x * .12 + at.y * .09);
        float bend = uv.y * uv.y * ${amount.toFixed(3)} * gust;
        transformed.x += bend * (.7 + sin(wind * 1.5 + at.x * .7 + at.y * .4) + .3 * sin(wind * 3.7 + at.y * 2.));
        transformed.z += bend * .6 * sin(wind * 1.2 + at.y * .8);`);
    };
    mat.customProgramCacheKey = () => 'wind' + amount; return mat;
  };
  const inHouse = (x, z) => Math.abs(x - 4.8) < 9.5 && z < -9 && z > -30;
  const pines = scatter(cross(5, 10), windy(lambert({ map: T.pine(), alphaTest: 0.4, side: THREE.DoubleSide }), 0.24), TREES, () => {
    let x, z; do { x = rnd(-38, 38); z = rnd(-46, 24); } while (Math.abs(x - roadX(z)) < 4.4 || inHouse(x, z) || Math.hypot(x, z) < 6.5);
    return [x, z, rnd(0.8, 1.6)];
  });
  const tufts = scatter(cross(1.1, 0.55), windy(lambert({ map: T.grass(), alphaTest: 0.45, side: THREE.DoubleSide }), 0.085), GRASS, () => {
    let x, z; do { z = 9 - Math.pow(rnd(), 1.4) * 34; x = roadX(z) + (rnd() < 0.5 ? -1 : 1) * (1.75 + Math.pow(rnd(), 1.7) * 9); } while (Math.hypot(x, z) < 1.8 || (z < -13.2 && Math.abs(x - 4.3) < 7.6));
    // Bajito delante del cartel, para que no tape las opciones
    const front = x < 0.6 && x > -4 && z > -4.6 && z < 5;
    return [x, z, front ? rnd(0.3, 0.5) : rnd(0.55, 1.35)];
  });
  const walls = []; // con qué se choca al caminar: [x1, z1, x2, z2, grosor]
  const bark = T.wood(true), trunk = lambert({ map: bark, color: 0x9a9184 });
  for (const [x, z, r] of [[-4.2, -7, 0.22], [-6, -10.5, 0.3], [-3.6, -13, 0.2], [5.6, -7.5, 0.26], [9.6, -5, 0.3], [11.6, -11, 0.24], [-7.5, -5.5, 0.28], [10.5, -7, 0.3], [6.2, -2.4, 0.24], [-5, 6, 0.3], [5.6, 7, 0.26], [-3.8, 9.5, 0.22], [4.4, 11, 0.24]]) {
    const t = add(new THREE.CylinderGeometry(r * 0.6, r * 1.15, 14, 9), trunk, x, height(x, z) + 6.8, z); t.rotation.set(rnd(-0.04, 0.04), rnd(0, 6), rnd(-0.04, 0.04)); t.castShadow = true; walls.push([x, z, x, z, r]);
  }

  // Alambrado y tranquera a la derecha
  const post = lambert({ map: bark, color: 0xc9c4b4 }), wire = new THREE.LineBasicMaterial({ color: 0x53574e });
  let last = null;
  for (let z = 2; z > -11.5; z -= 2.3) {
    const x = roadX(z) + 2.5, y = height(x, z), p = add(new THREE.BoxGeometry(0.11, 1.3, 0.11), post, x, y + 0.55, z);
    p.rotation.set(rnd(-0.07, 0.07), rnd(0, 1), rnd(-0.1, 0.1)); p.castShadow = true;
    if (last) for (const h of [0.45, 0.8, 1.1]) scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(last[0], last[1] + h, last[2]), new THREE.Vector3((x + last[0]) / 2, (y + last[1]) / 2 + h - 0.05, z + 1.15), new THREE.Vector3(x, y + h, z)]), wire));
    if (last) walls.push([last[0], last[2], x, z]);
    last = [x, y, z];
  }
  const gate = new THREE.Group(); gate.position.set(5.2, height(5.2, -4.6), -4.6); gate.rotation.y = -0.75; scene.add(gate);
  for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(2.6, 0.1, 0.04), post, 0, 0.25 + i * 0.24, 0, gate);
  for (const x of [-1.3, 0, 1.3]) add(new THREE.BoxGeometry(0.1, 1.4, 0.07), post, x, 0.68, 0.02, gate);

  const car = new THREE.Group(); car.position.set(0.5, 0, 12); scene.add(car);

  // La casa: moderna, de dos pisos. A la izquierda, un galpón negro a dos aguas con el frente
  // vidriado; a la derecha, planta baja de piedra y un piso de madera que vuela sobre la entrada.
  const house = new THREE.Group(); scene.add(house);
  const tile = (g, size) => { // textura a escala real en cada cara
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const side = Math.abs(n.getX(i)) > 0.7, top = Math.abs(n.getY(i)) > 0.7; uv.setXY(i, (side ? p.getZ(i) : p.getX(i)) / size, (top ? p.getZ(i) : p.getY(i)) / size); }
    return g;
  };
  const box = (w, h, d, mat, x, y, z, parent = house) => { const m = add(tile(new THREE.BoxGeometry(w, h, d), mat.userData.size || 2), mat, x, y, z, parent); m.castShadow = true; return m; };
  const mat = (map, color, size) => { const m = lambert({ map, color }); m.userData.size = size; return m; };
  const beam = lambert({ map: bark, color: 0x7d6b58 }), slats = T.slats(), seams = T.seams();
  const stone = mat(T.stone(), 0xb5b1a6, 1.7), cedar = mat(slats, 0xc08a5e, 1.6), soffit = mat(slats, 0xa97b54, 1.6), metal = mat(seams, 0x59636a, 1.8), black = lambert({ color: 0x1b2023 }), concrete = mat(T.ground(), 0x9fa19b, 3), deck = mat(slats, 0x8b7a68, 1.6);
  const glass = new THREE.MeshBasicMaterial({ map: T.nightGlass(), color: 0x9fb0ae });
  const WALL = 5.1, PEAK = 7.7, X0 = -6.2, X1 = -0.9, XM = (X0 + X1) / 2, HALF = (X1 - X0) / 2, D = 8.5;

  // Terraza, escalones y canteros
  const tuftGeo = cross(0.62, 0.46), tuftMat = lambert({ map: T.grass(), alphaTest: 0.45, side: THREE.DoubleSide });
  box(13, 0.5, 2.5, concrete, 0.2, -0.25, 1.05); box(12.6, 0.05, 2.1, deck, 0.2, 0.02, 1.05);
  for (const [i, w] of [[0, 3.1], [1, 3.5]]) box(w, 0.17, 0.5 + i * 0.1, concrete, 0, -0.17 - i * 0.17, 2.5 + i * 0.42);
  for (const [x0, x1] of [[-6.25, -1.75], [1.75, 6.65]]) {
    box(x1 - x0, 0.62, 0.5, concrete, (x0 + x1) / 2, 0.08, 2.35);
    for (let x = x0 + 0.25; x < x1; x += 0.36) { const g = add(tuftGeo, tuftMat, x, 0.36, 2.35, house); g.rotation.y = x * 5; }
  }

  // Living a doble altura, visto a través del vidrio
  const room = [], basic = (o) => { const m = new THREE.MeshBasicMaterial({ fog: false, ...o }); m.userData.base = m.color.clone(); room.push(m); return m; };
  const RD = 4.6, back = new THREE.Shape([[-HALF + 0.12, 0], [HALF - 0.12, 0], [HALF - 0.12, WALL], [0, PEAK - 0.35], [-HALF + 0.12, WALL]].map((p) => new THREE.Vector2(...p)));
  const bg = new THREE.ShapeGeometry(back), buv = bg.attributes.uv; for (let i = 0; i < buv.count; i++) buv.setXY(i, (buv.getX(i) + HALF) / (HALF * 2), buv.getY(i) / PEAK);
  add(bg, basic({ map: T.livingRoom() }), XM, 0.05, -RD, house);
  const quad = (pts, m) => { const g = new THREE.BufferGeometry().setFromPoints([0, 1, 2, 0, 2, 3].map((i) => new THREE.Vector3(...pts[i]))); add(g, m, XM, 0.05, 0, house); };
  const h = HALF - 0.12, P = PEAK - 0.35, two = THREE.DoubleSide;
  quad([[-h, 0, 0], [h, 0, 0], [h, 0, -RD], [-h, 0, -RD]], basic({ color: 0x9a5f2e, side: two }));
  quad([[-h, 0, 0], [-h, 0, -RD], [-h, WALL, -RD], [-h, WALL, 0]], basic({ color: 0xb9803f, side: two })); quad([[h, 0, 0], [h, 0, -RD], [h, WALL, -RD], [h, WALL, 0]], basic({ color: 0x8f5c2b, side: two }));
  quad([[-h, WALL, 0], [-h, WALL, -RD], [0, P, -RD], [0, P, 0]], basic({ color: 0x7c4c22, side: two })); quad([[h, WALL, 0], [h, WALL, -RD], [0, P, -RD], [0, P, 0]], basic({ color: 0x5d3817, side: two }));
  const sofa = basic({ color: 0x3f2a1c }), sofaTop = basic({ color: 0x6b4527 }), bulb = basic({ color: 0xffefc4 }), cord = basic({ color: 0x1d120a });
  const inside = (w, hh, d, m, x, y, z) => add(new THREE.BoxGeometry(w, hh, d), m, XM + x, y + 0.05, z, house);
  inside(2.3, 0.42, 0.9, sofa, -0.7, 0.26, -2.5); inside(2.3, 0.55, 0.22, sofaTop, -0.7, 0.68, -2.1); for (const x of [-1.9, 0.5]) inside(0.2, 0.62, 0.9, sofa, x, 0.36, -2.5);
  inside(1.1, 0.06, 0.6, sofaTop, -0.7, 0.4, -3.6); inside(0.05, 1.7, 0.05, cord, 1.0, 0.85, -2.8); add(new THREE.CylinderGeometry(0.17, 0.29, 0.36, 14), bulb, XM + 1.0, 1.85, -2.8, house);
  for (const [x, y] of [[-0.55, 4.0], [0, 4.5], [0.55, 3.8]]) { inside(0.02, P - y, 0.02, cord, x, (P + y) / 2, -2.2); add(new THREE.SphereGeometry(0.13, 14, 10), bulb, XM + x, y, -2.2, house); }

  // Galpón a dos aguas: techo y laterales de chapa, marco de madera en el frente
  const slope = Math.atan2(PEAK - WALL, HALF), len = Math.hypot(PEAK - WALL, HALF);
  for (const k of [-1, 1]) {
    box(0.18, WALL + 0.6, D + 0.7, metal, XM + k * (HALF + 0.02), WALL / 2 - 0.3, -D / 2 + 0.35);
    const mx = XM + (k * HALF) / 2, my = (WALL + PEAK) / 2 + 0.08;
    box(len + 0.16, 0.18, D + 0.7, metal, mx, my, -D / 2 + 0.35).rotation.z = -k * slope;
    box(0.2, WALL, 0.14, cedar, XM + k * (HALF - 0.12), WALL / 2, 0.66); box(len, 0.2, 0.14, cedar, mx, my - 0.17, 0.66).rotation.z = -k * slope;
  }
  box(HALF * 2, PEAK - 2.4, 0.2, black, XM, (PEAK - 2.4) / 2, -D);
  for (let i = 0; i <= 4; i++) { const x = -HALF + 0.12 + (i * (HALF * 2 - 0.24)) / 4, top = WALL + (PEAK - WALL) * (1 - Math.abs(x) / HALF) - 0.12; box(0.075, top, 0.11, black, XM + x, top / 2, 0.02); }
  for (const y of [0.08, 2.75, WALL]) box(HALF * 2 - 0.2, y === 2.75 ? 0.2 : 0.08, 0.1, black, XM, y, 0.02);

  // Planta baja de piedra, piso alto de madera en voladizo
  const RX0 = X1 + 0.1, RX1 = 6.5, RM = (RX0 + RX1) / 2, RW = RX1 - RX0;
  box(RW, 3.6, D, stone, RM, 1.2, -D / 2);
  box(RW + 0.35, 2.75, D + 1.75, cedar, RM + 0.17, 4.5, -D / 2 + 0.88);
  box(RW + 0.34, 0.06, D + 1.74, soffit, RM + 0.17, 3.1, -D / 2 + 0.88);
  box(RW + 0.65, 0.3, D + 2.1, black, RM + 0.17, 6.0, -D / 2 + 0.9); box(RW + 0.45, 0.13, D + 1.85, black, RM + 0.17, 3.17, -D / 2 + 0.89);
  box(0.13, 3.1, 0.13, black, RX1 + 0.12, 1.55, 1.55);
  const windowAt = (x, y, w, hh, z, panes, ry = 0) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; house.add(g);
    add(new THREE.PlaneGeometry(w, hh), glass, 0, 0, 0.02, g);
    for (const k of [-1, 1]) { box(0.09, hh + 0.16, 0.2, black, (k * (w + 0.08)) / 2, 0, 0.04, g); box(w + 0.16, 0.09, 0.2, black, 0, (k * (hh + 0.08)) / 2, 0.04, g); }
    for (let i = 1; i < panes; i++) box(0.06, hh, 0.08, black, -w / 2 + (i * w) / panes, 0, 0.04, g);
  };
  windowAt(1.35, 4.5, 2.5, 2.0, 1.76, 2); windowAt(4.75, 4.5, 2.3, 2.0, 1.76, 2); windowAt(4.15, 1.45, 3.3, 2.1, 0.01, 3);
  windowAt(RX1 + 0.36, 4.5, 3, 1.5, -2.5, 2, Math.PI / 2);
  // Baranda de vidrio en el balcón francés de la izquierda
  add(new THREE.PlaneGeometry(2.7, 0.95), new THREE.MeshBasicMaterial({ color: 0x9fc0ba, transparent: true, opacity: 0.012, depthWrite: false }), 1.35, 3.95, 1.98, house); box(2.8, 0.05, 0.06, black, 1.35, 4.44, 1.98);
  // Puerta alta de madera, con manija larga y una luz tenue en el alero
  box(1.5, 2.75, 0.16, black, 0.25, 1.37, 0.02); box(1.26, 2.6, 0.1, mat(slats, 0xe0a06a, 0.9), 0.25, 1.32, 0.1); box(0.05, 1.3, 0.06, lambert({ color: 0xc9ccc4 }), 0.72, 1.3, 0.2);
  windowAt(1.42, 1.35, 0.5, 2.55, 0.01, 1);
  const spot = basic({ color: 0xffd9a0 }); add(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 12), spot, 0.25, 3.06, 0.8, house);
  const doorLight = new THREE.PointLight(0xffc584, 3, 5, 1.6); doorLight.position.set(0.25, 2.8, 0.95); house.add(doorLight);
  // Chimenea de piedra que cruza los dos cuerpos
  box(1.3, 9.2, 1.5, stone, X1 + 0.2, 4.2, -3.4); box(1.5, 0.14, 1.7, black, X1 + 0.2, 8.85, -3.4);
  { // reposera mecedora en la terraza: se mueve sola
    const c = new THREE.Group(); c.position.set(-4.9, 0.05, 1.15); c.rotation.y = 0.45; house.add(c); house.userData.chair = c;
    box(0.6, 0.05, 0.55, beam, 0, 0.42, 0, c); box(0.6, 0.85, 0.05, beam, 0, 0.86, -0.32, c).rotation.x = -0.24;
    for (const k of [-0.28, 0.28]) { box(0.04, 0.4, 0.04, black, k, 0.22, 0.2, c); box(0.04, 0.4, 0.04, black, k, 0.22, -0.2, c); box(0.04, 0.04, 1, black, k, 0.03, 0, c); }
  }
  const glowTex = T.glow();
  const sprite = (color, size, opacity, parent, x, y, z) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity, transparent: true, depthWrite: false, depthTest: parent !== car, fog: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); s.position.set(x, y, z); parent.add(s); return s; };
  const winGlow = sprite(0xffa845, 11, 0.1, house, XM, 2.6, 1.4);
  const winLight = new THREE.PointLight(0xffb060, 26, 17, 1.5); winLight.position.set(XM, 2.3, 1.5); house.add(winLight);
  const smoke = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.puff(), color: 0x6f7c78, transparent: true, depthWrite: false, opacity: 0 })); m.userData.o = i / 7; house.add(m); return m; });
  // Niebla baja entre los yuyos
  const mist = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.puff(), color: 0x7d8f88, transparent: true, depthWrite: false, opacity: 0.085 })); const z = -6 - i * 2.1; m.position.set(rnd(-7, 9), height(0, z) + 0.7, z); m.scale.set(rnd(9, 15), rnd(1.6, 2.8), 1); m.userData.x = m.position.x; scene.add(m); return m; });
  const mound = add(new THREE.CylinderGeometry(6.5, 15, 5, 24), lambert({ map: gt, color: 0x3d4632 }), 0, -3.4, -1, house);

  // El cartel: el título arriba y una tabla por opción
  await Promise.race([document.fonts.load('800 80px "National Park"'), new Promise((r) => setTimeout(r, 3000))]).catch(() => {});
  const sign = new THREE.Group(); sign.position.set(-1.35, 0, -3.7); sign.rotation.y = 0.2; scene.add(sign);
  for (const x of [-0.62, 0.62]) { const p = add(new THREE.CylinderGeometry(0.055, 0.07, 2.75, 10), lambert({ map: bark, color: 0x8d7a66 }), x, 1.3, -0.06, sign); p.castShadow = true; }
  const planks = [];
  const board = (text, w, h, y, size, arrow, tilt) => {
    const s = new THREE.Shape(), a = arrow ? h * 0.55 : 0;
    s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2 - a, -h / 2); if (arrow) s.lineTo(w / 2, 0); s.lineTo(w / 2 - a, h / 2); s.lineTo(-w / 2, h / 2); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5);
    const px = 1024, t = T.plank(text, px, Math.round((px * h) / w), size, arrow);
    const m = add(g, new THREE.MeshPhongMaterial({ map: t.map, bumpMap: t.bump, bumpScale: 2.5, shininess: 8, specular: 0x1c1a16 }), 0, y, 0, sign);
    m.rotation.z = tilt; m.castShadow = true; m.userData = { w, h, tilt, push: 0 }; return m;
  };
  const tall2 = SIGN.includes('\n');
  board(SIGN, 1.86, tall2 ? 0.74 : 0.52, tall2 ? 2.36 : 2.32, tall2 ? 158 : 176, false, 0.012);
  ['Jugar', 'Elegir personaje', 'Opciones', 'Salir del juego'].forEach((t, i) => planks.push(board(t, 1.5, 0.31, 1.77 - i * 0.375, 122, true, [-0.014, 0.02, -0.008, 0.026][i])));

  // El auto quedó atrás, con las luces prendidas
  const paint = lambert({ color: 0x161a1c });
  add(new THREE.BoxGeometry(1.9, 0.75, 4), paint, 0, 0.75, 2, car); add(new THREE.BoxGeometry(1.6, 0.65, 2), paint, 0, 1.4, 2.5, car);
  for (const x of [-0.68, 0.68]) { sprite(0xf0f6e4, 5, 0.75, car, x, 0.8, -0.1); sprite(0xffffff, 0.9, 1, car, x, 0.8, -0.15); }

  // Tu sombra sobre el camino. Si te quedás quieto, deja de ser una sola.
  const figures = await Promise.all(CHARACTERS.map((c) => T.fromSVG(c.svg, FIGURE.w, FIGURE.h)));
  const wide1 = (FIGURE.meters * FIGURE.w) / FIGURE.h;
  // Siluetas invisibles que solo tiran sombra
  const caster = (map, w, h) => {
    const m = add(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, colorWrite: false, depthWrite: false }));
    m.castShadow = true; return m;
  };
  const you = caster(figures[1], wide1, FIGURE.meters), other = caster(T.stranger(), 1.15, 2.3); other.visible = false;

  // Luces
  scene.add(new THREE.HemisphereLight(0x8fa6a0, 0x1a1d16, 0.34));
  const moon = new THREE.DirectionalLight(0xa9c0cc, 0.3); moon.position.set(-6, 9, 10); scene.add(moon);
  const beams = new THREE.SpotLight(0xe6eed8, 330, 60, 0.5, 0.7, 1.7); beams.position.set(0.7, 3.3, 8.5); beams.target.position.set(0, 0.6, -6);
  beams.castShadow = true; beams.shadow.bias = -0.0015; beams.shadow.radius = 1.6; beams.shadow.camera.near = 2; scene.add(beams, beams.target);
  const torch = new THREE.SpotLight(0xf6f3e2, 0, 45, 0.125, 0.8, 1.5), halo = new THREE.SpotLight(0xdfe6d6, 0, 30, 0.42, 1, 1.6);
  const rear = new THREE.PointLight(0xdfe8d4, 0, 22, 1.3); rear.position.set(0.5, 1.4, 10.5); scene.add(rear);
  scene.add(torch, halo, torch.target); halo.target = torch.target;

  // Personajes, parados delante de los faros
  const people = CHARACTERS.map((c, i) => {
    const m = add(new THREE.PlaneGeometry(wide1, FIGURE.meters).translate(0, FIGURE.meters / 2, 0), new THREE.MeshBasicMaterial({ map: figures[i], transparent: true, alphaTest: 0.03, side: THREE.DoubleSide, fog: false }));
    m.rotation.y = Math.PI; m.visible = false; m.castShadow = true; m.userData = { side: i ? -1 : 1, lit: 0.2 }; return m;
  });

  // Pasada final: grano de cámara vieja, viñeta y brillo
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const post2 = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { t: { value: target.texture }, time: { value: 0 }, bright: { value: 1 }, dark: { value: 0 }, size: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D t;uniform float time,bright,dark;uniform vec2 size;varying vec2 u;
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){vec2 d=u-.5;float r=dot(d,d);
      vec3 c=vec3(texture2D(t,u+d*r*.005).r,texture2D(t,u).g,texture2D(t,u-d*r*.005).b);
      c*=bright*(1.-dark);c*=1.-r*1.05;
      c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
      c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
      float n=h(floor(u*size/1.5)+floor(time*18.)*17.)-.5;
      c+=n*(.075-.04*c.g)*(1.-dark*.75);gl_FragColor=vec4(c,1.);}`,
  });
  const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post2); fsq.frustumCulled = false;
  const fscene = new THREE.Scene().add(fsq), fcam = new THREE.Camera();

  // Casa: posición, piso del porche y paredes
  const youHome = new THREE.Vector3();
  function placeHouse(tall) {
    house.position.set(tall ? 1.4 : 4.3, 0, tall ? -23 : -17.5); house.rotation.y = tall ? 0.1 : -0.2;
    house.position.y = tall ? slopeAt(1.4, -20) + 3.4 : YARD.y + 0.4;
  }
  const local = (x, z) => { const a = house.rotation.y, dx = x - house.position.x, dz = z - house.position.z; return [dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a)]; };
  const world = (x, z) => { const a = house.rotation.y; return [house.position.x + x * Math.cos(a) + z * Math.sin(a), house.position.z - x * Math.sin(a) + z * Math.cos(a)]; };
  const onPorch = (x, z) => { const [a, b] = local(x, z); return Math.abs(a) < 6.5 && b > 0 && b < 3.3 && (b < 2.3 || Math.abs(a) < 1.7); };
  placeHouse(false);
  for (const [a, b, c, d] of [[-6.4, 0.42, 6.6, 0.42], [-6.4, 0, -6.4, 2.35], [6.7, 0, 6.7, 2.35], [-6.4, 2.35, -1.75, 2.35], [1.75, 2.35, 6.7, 2.35], [-6.4, 0, -6.4, -8.5], [6.7, 0, 6.7, -8.5]]) walls.push([...world(a, b), ...world(c, d)]);
  walls.push([-2.1, -3.55, -0.65, -3.85, 0.05]); // cartel
  const walker = createWalker({
    walls,
    wood: (p) => onPorch(p.x, p.z),
    ground(x, z) {
      const g = height(x, z); if (!onPorch(x, z)) return g;
      const b = local(x, z)[1]; return Math.max(g, house.position.y + 0.03 - Math.max(0, b - 2.3) * 0.38);
    },
    inside(p) { // el monte cierra el paso a los costados
      p.z = Math.min(7.4, Math.max(-19, p.z)); const c = roadX(p.z);
      if (!onPorch(p.x, p.z)) p.x = Math.min(c + 4.1, Math.max(c - 4.1, p.x));
    },
  }, onStep);

  const s = { walking: false, paused: false, view: 'menu', focus: 0, person: null, mx: 0, my: 0, dark: 1, darkTo: 1, torchOn: false, flicker: 0, sens: 1, houseLit: true };
  let portrait = false, views = {}, cur = null, chDist = 2.4, W = 1, H = 1, quality = 'mid', shadowsDirty = true;
  const aim = new THREE.Vector3(-1, 1.4, -4), want = new THREE.Vector3(), v = new THREE.Vector3(), look = new THREE.Vector3();

  function layout() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    const o = QUALITY[quality], dpr = Math.min(devicePixelRatio || 1, o.max) * o.scale;
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    target.dispose(); target.samples = o.msaa; target.setSize(Math.max(1, (W * dpr) | 0), Math.max(1, (H * dpr) | 0));
    post2.uniforms.size.value.set(W * dpr, H * dpr);
    camera.aspect = W / H; portrait = W / H < 0.95; camera.fov = portrait ? 58 : 50; camera.updateProjectionMatrix();
    const tan = Math.tan((camera.fov * Math.PI) / 360), wide = tan * camera.aspect;
    // En vertical, la cámara se aleja hasta que el cartel entra entero
    const back = portrait ? Math.max(0, 1.12 / wide - 3.7) : Math.max(0, 1.75 / wide - 2.2);
    const signX = portrait ? -1.2 : -1.35 + Math.min(1.5, (3.7 + back) * wide * 0.5);
placeHouse(portrait);
    mound.visible = portrait;
    views = {
      menu: { x: portrait ? -1.0 : 0, y: 1.62, z: back, yaw: Math.atan2(-(signX - (portrait ? -1 : 0)), 3.7 + back), pitch: portrait ? 0.1 : -0.02 },
      options: { x: 0.6, y: 1.6, z: -0.4, yaw: portrait ? -0.8 : -0.42, pitch: -0.05 },
      quit: { x: 0.4, y: 1.75, z: -6, yaw: portrait ? 0 : 0.06, pitch: portrait ? 0.24 : 0.16 },
      black: { x: 0.2, y: 2, z: -9, yaw: portrait ? 0 : -0.2, pitch: 0.14 },
    };
    views.intro = views.menu;
    // Los personajes van de cuerpo entero en el espacio que deja libre el panel
    const r = document.querySelector('#who').getBoundingClientRect(), beside = r.left > W * 0.4;
    const free = beside ? r.left / W : 1, low = beside ? -0.9 : 1 - (2 * r.top) / H + 0.04, high = 0.93;
    chDist = Math.max((FIGURE.meters * 1.0) / (tan * (high - low)), 1.75 / (2 * wide * free));
    const half = tan * chDist, camY = -half * low, shift = (1 - free) * wide * chDist;
    views.characters = { x: 0.5 - shift, y: camY - 0.03, z: 0.2, yaw: Math.PI, pitch: 0 };
    people.forEach((p) => p.position.set(0.5 + p.userData.side * 0.43, -0.08, 0.2 + chDist));
    youHome.set(views.menu.x + 0.8, -0.03, back + 0.1); other.position.set(views.menu.x + 1.65, -0.03, back + 1.1);
    if (!cur) cur = { ...views.menu };
    shadowsDirty = true;
  }

  function setQuality(name) {
    quality = name; const o = QUALITY[name];
    pines.count = TREES * o.trees; tufts.count = GRASS * o.grass;
    beams.shadow.mapSize.set(o.shadow, o.shadow); beams.shadow.map?.dispose(); beams.shadow.map = null; layout();
  }

  // Rectángulo en pantalla de un objeto plano, para poner el botón encima
  function rect(mesh, w, h, cy = 0) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; mesh.updateWorldMatrix(true, false);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set((a * w) / 2, cy + (b * h) / 2, 0).applyMatrix4(mesh.matrixWorld).project(camera); const x = (v.x + 1) * W / 2, y = (1 - v.y) * H / 2; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  function frame(t, dt) {
    const k = reduced ? 1 : 1 - Math.exp(-dt * 2.6), to = views[s.view] || views.menu;
    for (const a in cur) cur[a] += (to[a] - cur[a]) * k;
    const sway = reduced ? 0 : 1, breathe = Math.sin(t * 1.1) * 0.008 * sway;
    camera.position.set(cur.x + Math.sin(t * 0.43) * 0.012 * sway, cur.y + breathe, cur.z);
    camera.rotation.set(cur.pitch - s.my * 0.02 * sway * s.sens, cur.yaw - s.mx * 0.035 * sway * s.sens, Math.sin(t * 0.37) * 0.003 * sway, 'YXZ');
    const w = walker.p;
    if (s.walking) {
      if (!s.paused) { walker.update(dt, reduced); if (w.moving || Math.abs(w.eye - 1.62) > 0.01) shadowsDirty = true; }
      const f = w.running ? 11 : 7, amp = (w.running ? 0.05 : 0.026) * w.bob;
      camera.position.set(w.x + Math.cos(t * f * 0.5) * amp * 0.5 * Math.cos(w.yaw), w.y + w.eye + breathe + Math.sin(t * f) * amp, w.z);
      camera.rotation.set(w.pitch, w.yaw, Math.cos(t * f * 0.5) * amp * 0.12, 'YXZ');
      you.position.set(w.x, w.y, w.z + 0.05); you.scale.y = w.eye / 1.62;
    } else { you.position.copy(youHome); you.scale.y = 1; }
    camera.updateMatrixWorld();

    planks.forEach((p, i) => {
      const on = s.view === 'menu' && i === s.focus; p.userData.push += ((on ? 1 : 0) - p.userData.push) * (reduced ? 1 : 1 - Math.exp(-dt * 11));
      p.position.z = p.userData.push * 0.09; p.position.x = p.userData.push * 0.06; p.rotation.z = p.userData.tilt * (1 - p.userData.push);
    });

    // La linterna sigue la opción elegida, con el pulso de una mano
    if (s.walking) { camera.getWorldDirection(look); want.copy(camera.position).addScaledVector(look, 9); }
    else if (s.view === 'menu') planks[s.focus].getWorldPosition(want);
    else if (s.view === 'options') want.set(5, 0.9, -4.7);
    else { camera.getWorldDirection(look); want.copy(camera.position).addScaledVector(look, 9); }
    if (!s.walking) want.x += s.mx * 0.22 * s.sens + Math.sin(t * 1.7) * 0.02 * sway; if (!s.walking) want.y -= s.my * 0.12 * s.sens - Math.sin(t * 2.3) * 0.015 * sway;
    aim.lerp(want, reduced ? 1 : 1 - Math.exp(-dt * (s.walking ? 14 : 8)));
    torch.position.copy(camera.position).add(v.set(0.24, -0.22, 0.08).applyQuaternion(camera.quaternion)); halo.position.copy(torch.position); torch.target.position.copy(aim);
    let power = s.torchOn ? 1 : 0;
    if (s.flicker > 0) { s.flicker -= dt; if (!reduced) power *= Math.sin(t * 61) > 0.1 ? 1 : 0.08; }
    torch.angle = s.walking ? 0.3 : 0.125; torch.intensity = (s.walking ? 60 : 95) * power; halo.intensity = (s.walking ? 9 : 5) * power;

    if (!reduced) wind.value = t;
    const lamp = s.houseLit ? (reduced ? 1 : 0.93 + Math.sin(t * 7.3) * Math.sin(t * 2.1) * 0.07) : 0;
    for (const m of room) m.color.copy(m.userData.base).multiplyScalar(0.95 * lamp + 0.004);
    winGlow.material.opacity = 0.1 * lamp; winLight.intensity = 26 * lamp; doorLight.intensity = 3 * lamp;
    house.userData.chair.rotation.x = reduced ? 0 : Math.sin(t * 1.5) * 0.09 * (0.5 + 0.5 * Math.sin(t * 0.21));
    for (const m of smoke) { const a = reduced ? m.userData.o : (t * 0.06 + m.userData.o) % 1; m.position.set(X1 + 0.2 + a * a * 2.6, 8.9 + a * 4, -3.4); m.scale.setScalar(0.7 + a * 3); m.material.opacity = Math.sin(a * Math.PI) * 0.16; }
    if (!reduced) mist.forEach((m, i) => { m.position.x = m.userData.x + Math.sin(t * 0.05 + i * 2) * 2.4; });

    const showing = !s.walking && (s.view === 'characters' || Math.abs(cur.yaw - Math.PI) < 1.6);
    rear.intensity = showing ? 26 : 0;
    if (people[0].visible !== showing) shadowsDirty = true;
    you.visible = !showing;
    people.forEach((p, i) => {
      p.visible = showing; const lit = s.person == null ? 0.3 : s.person === i ? 0.72 : 0.13;
      p.userData.lit += (lit - p.userData.lit) * (reduced ? 1 : 1 - Math.exp(-dt * 7)); p.material.color.setScalar(p.userData.lit);
    });

    s.dark += (s.darkTo - s.dark) * (reduced ? 1 : 1 - Math.exp(-dt * 2.4));
    post2.uniforms.dark.value = s.dark; post2.uniforms.time.value = reduced ? 1 : t;
    if (shadowsDirty) { renderer.shadowMap.needsUpdate = true; shadowsDirty = false; }
    renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(fscene, fcam);
  }

  return {
    state: s, walker, layout,
    startWalk() { s.walking = true; planks.forEach((p) => { p.visible = false; }); s.paused = false; walker.reset(); shadowsDirty = true; },
    stopWalk() { s.walking = false; planks.forEach((p) => { p.visible = true; }); cur = { ...views.menu }; shadowsDirty = true; },
    atDoor() { const [a, b] = local(walker.p.x, walker.p.z); return Math.abs(a) < 1.1 && b < 1.5 && b > 0; }, setQuality, frame,
    setBrightness(b) { post2.uniforms.bright.value = b; },
    setPlayer(i) { you.material.map = figures[i] || figures[1]; you.material.needsUpdate = true; shadowsDirty = true; },
    stranger(on) { if (other.visible !== on) { other.visible = on; shadowsDirty = true; } },
    plankRects: () => planks.map((p) => rect(p, p.userData.w, p.userData.h)),
    peopleRects: () => people.map((p) => rect(p, 0.62, FIGURE.meters, FIGURE.meters / 2)),
  };
}
