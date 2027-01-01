// La escena 3D del menú: el camino de noche, el cartel, la cabaña y el auto atrás.
import * as THREE from 'three';
import * as T from './textures.js';
import { CHARACTERS, FIGURE } from './characters.js';
import { createBody } from './body.js';
import { trunkShape } from './props.js';
import { sedan, carMaterials } from './car.js';
import { SIGN } from './title.js';
import { createBloom, createGrade, createContact } from './effects.js';
import { createWalker } from './walk.js';
import { createHouse, CHIMNEY, LIVING } from './house.js';
import { createSky } from './sky.js';
import { createNote } from './note.js';
import { lampModel } from './props.js';
import { createScares } from './scares.js';
import { createTrail, START, FIGURE_AT, HIDE, bendX, rise, creekBed, valley, BED } from './trail.js';
import { createDrive } from './drive.js';
import { createInterior } from './interior/index.js';
import { createVolume } from './volume.js';
import { createPatio } from './patio.js';
import { settings } from './settings.js';
import { bakeMaterials, pbr, patch, upright, rounded, setLite, uvs } from './pbr.js';

const { rnd } = T;
// tex: detalle de las texturas; contact: sombras de contacto; lamp: sombras que tira la linterna
const QUALITY = {
  low: { scale: 0.7, max: 1, msaa: 0, trees: 0.45, grass: 0.35, shadow: 1024, bloom: 0, fog: 0, steps: 0, tex: 0, contact: 0, lamp: 0 },
  mid: { scale: 1, max: 1, msaa: 4, trees: 0.75, grass: 0.7, shadow: 2048, bloom: 4, fog: 0.34, steps: 14, tex: 0, contact: 0, lamp: 0 },
  high: { scale: 1, max: 2, msaa: 4, trees: 1, grass: 1, shadow: 2048, bloom: 5, fog: 0.5, steps: 28, tex: 1, contact: 10, lamp: 1024 },
  ultra: { scale: 1.2, max: 2, msaa: 4, trees: 1, grass: 1, shadow: 4096, bloom: 5, fog: 0.5, steps: 32, tex: 2, contact: 18, lamp: 2048 },
};
const TREES = 260, GRASS = 2600;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const roadX = (z) => (z > -2 ? 0.5 + bendX(z) : 0.5 + Math.sin((z + 2) * 0.09) * -3.35);
const YARD = { x: 4.6, z: -19, y: 0 }; // terreno emparejado donde va la casa
const slopeAt = (x, z) => {
  const mid = z > 0 ? roadX(z) - 0.5 : 0, d = Math.abs(x - roadX(z)), hill = smooth(-7, -30, z) * 3.6;
  const g = hill + smooth(1.6, 5, d) * 0.35 + (d > 1.7 ? Math.sin(x * 1.3) * Math.cos(z * 1.1) * 0.09 : -0.05 * Math.exp(-(((d - 0.75) * 5) ** 2))) + smooth(12, 40, Math.abs(x - mid)) * 4 * valley(x, z) + rise(z), k = creekBed(x, z); return g + (BED + Math.sin(x * 2.1) * 0.05 - g) * k;
};
YARD.y = slopeAt(3.4, -13.5);
const plain = (x, z) => { const g = slopeAt(x, z), k = 1 - smooth(7.5, 11.5, Math.hypot(x - YARD.x, z - YARD.z)); return g + (YARD.y - g) * k; };
// El lugar del contenedor, al costado de la casa: una explanada, y el senderito de tierra que llega desde los escalones
const PAD = { x: -3.51, z: -21.74 }, LANE = [[2.6, -13.9], [-1.1, -14.9], [-3.2, -17.2], [-3.5, -20.4]]; PAD.y = plain(-3.2, -19.9);
const height = (x, z) => { const g = plain(x, z), k = 1 - smooth(1.9, 5.5, Math.hypot(x - PAD.x, z - PAD.z)); return g + (PAD.y - g) * k; };
const lane = (x, z) => { let d = Math.hypot(x - PAD.x, z - PAD.z) - 1.1; for (let i = 1; i < LANE.length; i++) { const [a, b] = LANE[i - 1], [c, e] = LANE[i], X = c - a, Z = e - b, t = Math.min(1, Math.max(0, ((x - a) * X + (z - b) * Z) / (X * X + Z * Z))); d = Math.min(d, Math.hypot(x - a - X * t, z - b - Z * t)); } return d; };

export async function createScene(canvas, reduced, onStep) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  bakeMaterials(renderer, QUALITY[settings.quality]?.tex);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070b0a);
  scene.fog = new THREE.FogExp2(0x0a100e, 0.036);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 120);
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const lambert = (o) => new THREE.MeshLambertMaterial(o);

  const heaven = createSky(renderer), { sky } = heaven; scene.add(sky);

  // Suelo
  const gg = new THREE.PlaneGeometry(110, 100, 150, 180); gg.rotateX(-Math.PI / 2); gg.translate(0, 0, -22);
  const pos = gg.attributes.position, col = new Float32Array(pos.count * 3), blend = new Float32Array(pos.count), cc = new THREE.Color(), dirt = new THREE.Color(0xb3a894), moss = new THREE.Color(0x5b6646);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, height(x, z));
    const path = smooth(0.5, 1.5, lane(x, z)); blend[i] = smooth(1.2, 2.4, Math.abs(x - roadX(z))) * (0.25 + 0.75 * path);
    cc.copy(dirt).lerp(moss, smooth(1.1, 2.3, Math.abs(x - roadX(z))) * (0.2 + 0.8 * path)).toArray(col, i * 3);
  }
  gg.setAttribute('color', new THREE.BufferAttribute(col, 3)); gg.setAttribute('blend', new THREE.BufferAttribute(blend, 1)); uvs(gg, 44, 40); gg.computeVertexNormals();
  add(gg, pbr('dirt', { over: 'floor', vertexColors: true })).receiveShadow = true;

  // Bosque y yuyos, en instancias para que sea liviano
  const cross = (w, h, n = 2) => {
    const g = new THREE.BufferGeometry(), pos = [], uv = [], nor = [], idx = [], low = h < 1;
    for (let k = 0; k < n; k++) { const p = new THREE.PlaneGeometry(w, h).rotateY((k / n) * Math.PI), a = p.attributes.position; for (let i = 0; i < 4; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), l = Math.hypot(x / w, z / w, 0.45) || 1; pos.push(x, y + h / 2, z); uv.push(p.attributes.uv.getX(i), p.attributes.uv.getY(i)); nor.push(...(low ? [0, 1, 0] : [(x / w / l) * 0.8, 0.62, (z / w / l) * 0.8])); } idx.push(...[...p.index.array].map((i) => i + k * 4)); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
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
    return patch(upright(mat), 'wind' + amount, (sh) => {
      sh.uniforms.wind = wind;
      sh.vertexShader = 'uniform float wind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 at = instanceMatrix[3].xz; float gust = .55 + .45 * sin(wind * .45 + at.x * .12 + at.y * .09);
        float bend = uv.y * uv.y * ${amount.toFixed(3)} * gust;
        transformed.x += bend * (.7 + sin(wind * 1.5 + at.x * .7 + at.y * .4) + .3 * sin(wind * 3.7 + at.y * 2.));
        transformed.z += bend * .6 * sin(wind * 1.2 + at.y * .8);`);
    });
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
  for (let i = 0; i < GRASS; i++) { tufts.getMatrixAt(i, m4); const e = m4.elements; if (lane(e[12], e[14]) < 0.95) { m4.makeScale(0, 0, 0); tufts.setMatrixAt(i, m4); } } // en el senderito no crece
  const crownG = cross(6.5, 13, 3), walls = []; // con qué se choca al caminar: [x1, z1, x2, z2, grosor]
  const bark = T.wood(true), trunk = rounded(pbr('bark', { color: 0xcdc0b2 }));
  for (const [x, z, r] of [[-4.2, -7, 0.22], [-6, -10.5, 0.3], [-3.6, -13, 0.2], [5.6, -7.5, 0.26], [9.6, -5, 0.3], [11.6, -11, 0.24], [-7.5, -5.5, 0.28], [10.5, -7, 0.3], [6.2, -2.4, 0.24], [-5, 6, 0.3], [5.6, 7, 0.26], [-3.8, 9.5, 0.22], [4.4, 11, 0.24]]) {
    const t = add(trunkShape(r * 1.15, r * 0.6, 13.8, 24, 2), trunk, x, height(x, z), z); t.rotation.set(rnd(-0.04, 0.04), rnd(0, 6), rnd(-0.04, 0.04)); t.castShadow = true; walls.push([x, z, x, z, r]);
    const c = new THREE.InstancedMesh(crownG, pines.material, 1); c.setMatrixAt(0, m4.compose(new THREE.Vector3(x, height(x, z) + 7.6, z), q.setFromAxisAngle(up, x * 3), new THREE.Vector3(0.75, 1, 0.75))); c.frustumCulled = false; scene.add(c);
  }

  // Alambrado y tranquera a la derecha
  const post = pbr('slats', { color: 0x8f8574 }), wire = new THREE.LineBasicMaterial({ color: 0x53574e });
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

  const trail = createTrail({ scene, add, lambert, cross, windy, height, roadX, walls, trunk, post });
  const car = new THREE.Group(); car.position.set(0.5, 0, 12); scene.add(car);

  const { house, hallway, room, winLight, doorLight, door, lock } = createHouse({ add, lambert, cross, scene });
  const glowTex = T.glow();
  const sprite = (color, size, opacity, parent, x, y, z) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); s.position.set(x, y, z); parent.add(s); return s; };
  const winGlow = sprite(0xffa845, 8, 0.1, house, LIVING.x, 1.5, 0.9);
  const smoke = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.puff(), color: 0x6f7c78, transparent: true, depthWrite: false, opacity: 0 })); m.userData.o = i / 7; house.add(m); return m; });
  // Niebla baja entre los yuyos
  const mist = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.puff(), color: 0x7d8f88, transparent: true, depthWrite: false, opacity: 0.085 })); const z = -6 - i * 2.1; m.position.set(rnd(-7, 9), height(0, z) + 0.7, z); m.scale.set(rnd(9, 15), rnd(1.6, 2.8), 1); m.userData.x = m.position.x; scene.add(m); return m; });
  const mound = add(new THREE.CylinderGeometry(6.5, 15, 5, 24), pbr('floor', { color: 0x5b6646 }), 0, -3.4, -1, house);

  // El cartel: el título arriba y una tabla por opción
  await Promise.race([Promise.all([document.fonts.load('800 80px "National Park"'), document.fonts.load('57px Mansalva')]), new Promise((r) => setTimeout(r, 3000))]).catch(() => {});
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
  { const g = sedan(), M = carMaterials(0x2b4148);
    for (const k in g) { const m = add(g[k], M[k], 0, 0, 2.2, car); m.userData.car = true; } }
  const shine = []; for (const x of [-0.5, 0.5]) { sprite(0xf0f6e4, 5, 0.75, car, x, 0.65, -0.1); sprite(0xffffff, 0.9, 1, car, x, 0.65, -0.15).material.color.multiplyScalar(2.6); const ray = sprite(0xcfe2ff, 1, 0.5, car, x, 0.65, -0.16); ray.scale.set(7, 0.16, 1); } car.traverse((o) => { if (o.isSprite) shine.push([o.material, o.material.opacity]); });

  // Tu sombra sobre el camino. Si te quedás quieto, deja de ser una sola.
  // Los cuerpos: los dos personajes y el otro
  const people = CHARACTERS.map((c, i) => { const b = createBody(c.id); b.side = i ? -1 : 1; scene.add(b.group); return b; }), ghost = createBody('otro'); ghost.group.visible = false; scene.add(ghost.group);
  let me = 1; const act = { kind: null, t: 0 }, scares = createScares({ scene, height: (x, z) => trail.ground(x, z) ?? height(x, z), trunk, T, snag: trail.snag, trunks: trail.trunks, den: trail.spot(-5.2, 67) });

  // Luces
  const hemi = new THREE.HemisphereLight(0x8fa6a0, 0x1a1d16, 0.34); scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xa9c0cc, 0.3); moon.position.set(-6, 9, 10); scene.add(moon);
  const beams = new THREE.SpotLight(0xe6eed8, 330, 60, 0.5, 0.7, 1.7); beams.position.set(0.7, 3.3, 8.5); beams.target.position.set(0, 0.6, -6);
  beams.castShadow = true; beams.shadow.bias = -0.0015; beams.shadow.radius = 1.6; beams.shadow.camera.near = 2; scene.add(beams, beams.target);
  // La luna hace la sombra del jugador: su cámara de sombras lo sigue
  moon.castShadow = true; Object.assign(moon.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 50 }); moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.03; moon.shadow.radius = 2; scene.add(moon.target); beams.shadow.autoUpdate = moon.shadow.autoUpdate = false; renderer.shadowMap.autoUpdate = true;
  const MOON = new THREE.Vector3(-5.5, 9, 8.5), PALE = new THREE.Color(0xb9cfe0), disc = sprite(0xdfe9ee, 1, 1, sky, 0, 0, 0); disc.position.copy(MOON).normalize().multiplyScalar(80); disc.scale.setScalar(13); disc.visible = false;
  const torch = new THREE.SpotLight(0xf6f3e2, 0, 48, 0.125, 0.8, 0.95), halo = new THREE.SpotLight(0xdfe6d6, 0, 30, 0.42, 1, 1.6);
  const rear = new THREE.PointLight(0xdfe8d4, 0, 22, 1.3); rear.position.set(0.5, 1.4, 10.5); scene.add(rear);
  torch.shadow.bias = -0.002; torch.shadow.normalBias = 0.03; torch.shadow.radius = 2.5; torch.shadow.camera.near = 1.7; torch.shadow.autoUpdate = false; scene.add(torch, halo, torch.target); halo.target = torch.target;

  // Pasada final: grano de cámara vieja, viñeta y brillo
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  const post2 = createGrade(); post2.uniforms.t.value = target.texture;
  const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post2); fsq.frustumCulled = false;
  const fscene = new THREE.Scene().add(fsq), fcam = new THREE.Camera();
  const draw = (material, to) => { fsq.material = material; renderer.setRenderTarget(to); renderer.render(fscene, fcam); };
  const bloom = createBloom(renderer, draw); post2.uniforms.glow.value = bloom.texture;
  const volume = createVolume(draw); post2.uniforms.fog.value = volume.texture; post2.uniforms.depth.value = target.depthTexture;

  const contact = createContact(draw); post2.uniforms.contact.value = contact.texture;

  // Casa: posición, piso del porche y paredes
  const GATE = START - 5; // sin la linterna no se pasa de acá
  const youHome = new THREE.Vector3(), shade = new THREE.Vector3();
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
    wood: (p) => onPorch(p.x, p.z) || trail.wood(p.z),
    ground(x, z) {
      const deck = trail.ground(x, z); if (deck !== null) return deck;
      const g = height(x, z); if (!onPorch(x, z)) return g;
      const b = local(x, z)[1]; return Math.max(g, house.position.y + 0.03 - Math.max(0, b - 2.3) * 0.38);
    },
    inside(p) { // el monte cierra el paso a los costados
      p.z = Math.min(START + 0.6, Math.max(-19, p.z)); trail.inside(p); if (s.walking && !first.done) p.z = Math.max(GATE, p.z); const c = roadX(p.z);
      if (!onPorch(p.x, p.z)) p.x = Math.min(c + 4.1, Math.max(c - 4.1, p.x));
    },
  }, onStep);

  const patio = createPatio({ house, height: (x, z) => height(...world(x, z)) - house.position.y });
  const note = createNote({ scene, house, door, lock, renderer, mount: (p, q, inHouse) => inHouse(p, 0.24, 1.5, 0.155, q, 0, 0, -0.035) });
  // La nota del árbol caído, clavada en el tronco, y la linterna abajo
  const lamp = new THREE.Group(), log = trail.log(), logQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan2(-log.n.y, Math.hypot(log.n.x, log.n.z)), Math.atan2(log.n.x, log.n.z), 0.05, 'YXZ')), logYaw = Math.atan2(log.n.x, log.n.z);
  { const g = lampModel(), out = new THREE.Vector3(log.n.x, 0, log.n.z).normalize(), x = log.p.x + out.x * 0.34 + 0.1, z = log.p.z + out.z * 0.34; lamp.add(new THREE.Mesh(g.body, new THREE.MeshStandardMaterial({ color: 0x4a4e52, roughness: 0.4, metalness: 0.2 })), new THREE.Mesh(g.lens, new THREE.MeshBasicMaterial({ color: 0xc9c6b4 }))); lamp.position.set(x, height(x, z) + 0.03, z); lamp.rotation.y = 0.9; lamp.scale.setScalar(1.15); lamp.visible = false; lamp.traverse((o) => { o.castShadow = true; }); scene.add(lamp); }
  const lampHome = lamp.position.clone(), first = createNote({ scene, house, lamp, renderer, mount: (p, q) => { p.copy(log.p).addScaledVector(log.n, 0.012); q.copy(logQ); } });
  const reading = () => (first.busy ? first : note.busy ? note : null);
  const drive = createDrive({ renderer, cross, glow: glowTex });
  // Noche en el menú; en la caminata arranca con la última luz de la tarde
  const NIGHT = { fog: new THREE.Color(0x0a100e), up: new THREE.Color(0x8fa6a0), down: new THREE.Color(0x1a1d16), sun: new THREE.Color(0xa9c0cc) }, DUSK = { fog: new THREE.Color(0.075, 0.062, 0.066), up: new THREE.Color(0xb3a6b4), down: new THREE.Color(0x3a3026), sun: new THREE.Color(0xe79a72) };
  const DEEP = new THREE.Color(0.021, 0.031, 0.04); let lowY = 0;
  function daylight(day) {
    const wood = s?.walking || s?.inside; // en la casa, afuera sigue siendo la noche a la que llegaste
    heaven.uniforms.wood.value = wood ? 1 : 0; heaven.set(day); heaven.haze(scene.fog, (wood ? 0.105 : 0.05) * day + 0.012, wood ? DEEP : NIGHT.fog, day, (wood ? 0.34 : 0.16) * day); scene.fog.density = wood ? 0.029 - 0.009 * day : 0.036 - 0.014 * day; if (!wood) heaven.low(0, 0);
    hemi.color.copy(NIGHT.up).lerp(DUSK.up, day); hemi.groundColor.copy(NIGHT.down).lerp(DUSK.down, day); hemi.intensity = 0.34 + 3.2 * day; moon.color.copy(NIGHT.sun).lerp(DUSK.sun, day); moon.intensity = 0.3 + 1.6 * day;
    if (wood) { hemi.intensity = 1.5 + 2.7 * day; moon.color.copy(PALE).lerp(DUSK.sun, day * 0.5); moon.intensity = 2.5 + 0.4 * day; } trail.sheen.set(0.03, 0.045, 0.055).multiplyScalar(1 + 5 * day);
  }
  // El auto y sus faros: atrás del cartel en el menú, al principio del camino en la caminata
  function parkCar(far) {
    const z = far ? START + 4.5 : 12, x = roadX(z), y = far ? height(x, z) : 0; car.position.set(x, y, z); car.rotation.y = far ? Math.atan2(roadX(z) - roadX(z - 6), 6) : 0;
    if (far) { beams.position.set(x, y + 1, z - 0.6); beams.target.position.set(roadX(z - 16), height(roadX(z - 16), z - 16) + 0.6, z - 16); } else { beams.position.set(0.7, 3.3, 8.5); beams.target.position.set(0, 0.6, -6); }
    beams.intensity = far ? 150 : 330; shadowsDirty = true;
  }

  const s = { inside: false, walking: false, driving: false, darkRate: 2.4, paused: false, view: 'menu', focus: 0, person: null, shake: 1, fov: 62, light: 0, mx: 0, my: 0, dark: 1, darkTo: 1, torchOn: false, flicker: 0, sens: 1, houseLit: true, jolt: 0 };
  let indoors = null, spots = [], portrait = false, views = {}, cur = null, chDist = 2.4, W = 1, H = 1, quality = 'mid', shadowsDirty = true;
  const aim = new THREE.Vector3(-1, 1.4, -4), want = new THREE.Vector3(), v = new THREE.Vector3(), look = new THREE.Vector3();

  function layout() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    const o = QUALITY[quality], reach = o.shadow > 2048 ? 15 : o.shadow > 1024 ? 12 : 9; Object.assign(moon.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach }); moon.shadow.camera.updateProjectionMatrix(); drive.resize(W / H); indoors?.resize(W / H); const dpr = Math.min((devicePixelRatio || 1) * o.scale, o.max);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    target.dispose(); target.samples = o.msaa; target.setSize(Math.max(1, (W * dpr) | 0), Math.max(1, (H * dpr) | 0));
    post2.uniforms.size.value.set(W * dpr, H * dpr);
    bloom.resize(target.width, target.height, o.bloom); post2.uniforms.glowOn.value = o.bloom ? 1 : 0; volume.resize(target.width, target.height, o.fog, o.steps); post2.uniforms.fogPx.value.set(1 / (target.width * (o.fog || 1)), 1 / (target.height * (o.fog || 1)));
    contact.resize(target.width, target.height, o.contact, 0.5); post2.uniforms.contactOn.value = o.contact ? 1 : 0;
    camera.aspect = W / H; portrait = W / H < 0.95; camera.fov = s.walking ? s.fov : portrait ? 58 : 50; camera.updateProjectionMatrix();
    const tan = Math.tan(((portrait ? 58 : 50) * Math.PI) / 360), wide = tan * camera.aspect;
    // En vertical, la cámara se aleja hasta que el cartel entra entero
    const back = portrait ? Math.max(0, 1.12 / wide - 3.7) : Math.max(0, 1.75 / wide - 2.2);
    const signX = portrait ? -1.2 : -1.35 + Math.min(1.5, (3.7 + back) * wide * 0.5);
    placeHouse(portrait);
    mound.visible = portrait; patio.place();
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
    chDist = Math.max((FIGURE.meters * 1.1) / (tan * (high - low)), 1.75 / (2 * wide * free));
    const half = tan * chDist, camY = -half * low, shift = (1 - free) * wide * chDist;
    views.characters = { x: 0.5 - shift, y: camY - 0.03, z: 0.2, yaw: Math.PI, pitch: 0 };
    spots = people.map((p) => [0.5 + p.side * 0.47, 0.2 + chDist]);
    youHome.set(views.menu.x + 0.8, -0.03, back + 0.1); shade.set(views.menu.x + 1.65, -0.03, back + 1.1);
    if (!cur) cur = { ...views.menu };
    shadowsDirty = true;
  }

  function setQuality(name) {
    people.forEach((p) => p.firstPerson(false));
    quality = QUALITY[name] ? name : 'mid'; const o = QUALITY[quality]; bakeMaterials(renderer, o.tex); torch.castShadow = !!o.lamp; if (o.lamp) torch.shadow.mapSize.setScalar(o.lamp); torch.shadow.map?.dispose(); torch.shadow.map = null; torch.shadow.needsUpdate = true;
    pines.count = TREES * o.trees; tufts.count = GRASS * o.grass; trail.quality(o); drive.quality(o); indoors?.quality(o); patio.quality(name === 'low'); setLite(name === 'low', scene, drive.scene, ...(indoors ? [indoors.scene] : []));
    beams.shadow.mapSize.set(o.shadow, o.shadow); beams.shadow.map?.dispose(); beams.shadow.map = null; moon.shadow.mapSize.setScalar(o.shadow); moon.shadow.map?.dispose(); moon.shadow.map = null; layout();
  }

  // Rectángulo en pantalla de un objeto plano, para poner el botón encima
  function rect(mesh, w, h, cy = 0) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; mesh.updateWorldMatrix(true, false);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set((a * w) / 2, cy + (b * h) / 2, 0).applyMatrix4(mesh.matrixWorld).project(camera); const x = (v.x + 1) * W / 2, y = (1 - v.y) * H / 2; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  function finish(what, eye, t, dt) {
    s.dark += (s.darkTo - s.dark) * (reduced ? 1 : 1 - Math.exp(-dt * s.darkRate));
    post2.uniforms.dark.value = s.dark; post2.uniforms.tired.value = s.walking || s.inside ? (s.inside ? indoors.walker : walker).p.tired ** 2 * (0.75 + 0.25 * Math.sin(t * 7)) : 0; post2.uniforms.time.value = reduced ? 1 : t;
    const yard = s.inside && indoors.outdoors, foggy = (what === scene || yard) && volume.on; if (yard) eye = camera; mist.forEach((m) => { m.visible = !volume.on && !(s.walking && note.st.open > 0); }); // con la puerta abierta, la bruma no se mete en la entrada
    renderer.setRenderTarget(target); renderer.render(what, yard ? indoors.camera : eye);
    if (foggy) {
      // Poca al bajar del auto; al llegar al campo de la casa se vuelve espesa
      const z = eye.position.z, day = heaven.uniforms.day.value, U = volume.uniforms, near = s.walking || yard ? smooth(230, 40, z) : 0.62;
      U.amount.value = 0.035 + 0.1 * near; U.floorY.value += ((s.walking ? walker.p.y : yard ? house.position.y - 0.4 : height(0.5, z)) - U.floorY.value) * (1 - Math.exp(-dt * 2)); U.time.value = reduced ? 0 : t;
      U.ambient.value.set(0.011 + 0.05 * day, 0.0155 + 0.042 * day, 0.0165 + 0.046 * day).multiplyScalar(1 + 0.9 * near); U.sunDir.value.copy(heaven.uniforms.sun.value); U.sunGlow.value.fromArray(heaven.tint.sun).multiplyScalar(0.12 * day);
      volume.spot(0, torch, s.walking || yard ? 0.0007 : 0.001); volume.spot(1, beams, 0.0016); volume.lamp(0, winLight, 0.03); volume.lamp(1, doorLight, 0.03);
      volume.render(eye, target.depthTexture);
    }
    if (contact.on) contact.render(eye, target.depthTexture);
    post2.uniforms.fogOn.value = foggy ? 1 : 0; bloom.render(target); draw(post2, null);
  }

  // Lo que hace el otro en el camino: asomarse detrás de un árbol e irse, cruzar corriendo o aparecerse de frente
  const mix = (a, b, k) => a + (b - a) * k;
  const CROSS = 9; // a cuánto corre, en m/s
  // ¿Entra en cuadro ese punto? edge: margen, en radianes
  const inView = (x, z, edge = 0) => { const w = walker.p, a = Math.atan2(w.x - x, w.z - z) - w.yaw, h = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < h + edge; };
  function stalk(t, dt) {
    if (!act.kind) return; const w = walker.p, g = ghost.group; act.t += dt;
    if (act.kind === 'peek' || act.kind === 'leave') {
      // Asomada: el cuerpo detrás del tronco, la cabeza y una mano a la vista. Al irse se esconde despacio y desaparece.
      const [tx, , tz] = trail.spot(HIDE, FIGURE_AT), l = Math.hypot(tx - w.x, tz - w.z) || 1, dx = (tx - w.x) / l, dz = (tz - w.z) / l; let sx = dz, sz = -dx; if (sx > 0) { sx = -sx; sz = -sz; }
      const going = act.kind === 'leave', hide = going ? smooth(0, 1.2, act.t) : 0, out = going ? 1 - hide : smooth(0, 2.2, act.t);
      if (going && act.t > 1.4) return haunt(null); // ya no se la ve: cuando llegás, atrás del árbol no hay nadie
      const x = tx + dx * 0.62 + sx * mix(0, 0.25, out), z = tz + dz * 0.62 + sz * mix(0, 0.25, out), yaw = Math.atan2(w.x - x, w.z - z), k = Math.sign(sx * Math.cos(yaw) - sz * Math.sin(yaw)) || 1; g.position.set(x, height(x, z), z); g.rotation.y = yaw; ghost.pose({ t, nod: 0.1 }); const J = ghost.joints, q = out * out; const lean = J.head.rotation.z * 0.5; J.spine.rotation.z = -k * 0.2 * q; J.chest.rotation.z = -k * 0.24 * q; J.neck.rotation.z = -k * 0.16 * q; J.head.rotation.z = -k * (0.12 + 0.42 * smooth(2.5, 6, act.t) * !going) * q + lean; g.updateMatrixWorld(true);
      // Escondida, los dos brazos van pegados al pecho: si cuelgan, asoman a los costados del tronco. Asomada, una mano se agarra de la corteza
      const hold = smooth(0.2, 0.85, out); for (const m of [1, -1]) { const h = m === k ? hold : 0, f = 0.17; v.set(x - dx * f, g.position.y + 1.12, z - dz * f).lerp(gripAt.set(tx + sx * 0.5 + dx * 0.12, g.position.y + 1.42, tz + sz * 0.5 + dz * 0.12), h); ghost.reach(m > 0 ? 'L' : 'R', v, mix(0.05, 0.9, h)); }
    }
    else if (act.kind === 'cross') {
      // Entra y sale fuera de cuadro: nunca se la ve aparecer ni desaparecer. Esquiva los troncos que le quedan en el camino
      const x = act.x0 + act.dir * act.t * CROSS; let z = act.z; for (const [tx, tz, r] of act.dodge) z += r * Math.exp(-(((x - tx) / 1.5) ** 2)); g.rotation.y = act.dir * Math.PI / 2 - Math.atan2(z - (act.lastZ || z), CROSS * Math.max(dt, 0.001)) * act.dir; act.lastZ = z;
      g.position.set(x, height(x, z), z); ghost.pose({ gait: 1, run: 0.85, phase: act.t * 12, t });
      act.gone = act.t > act.mid && !inView(x, z, 0.1) ? act.gone + dt : 0; if (act.gone > 0.3 || Math.abs(x - act.x0) > 90) haunt(null);
    }
    else if (act.kind === 'face') { g.rotation.y = Math.atan2(w.x - g.position.x, w.z - g.position.z); ghost.pose({ t: t * 5, nod: 0.16, tired: 0.6 }); ghost.joints.head.rotation.z = 0.42 + Math.sin(t * 40) * 0.06; { const J = ghost.joints, a = smooth(0, 0.4, act.t); for (const [k, m] of [['L', 1], ['R', -1]]) { J['up' + k].rotation.set(-0.75 * a - (m < 0 ? 0.25 * a : 0), 0, m * (0.3 + 0.25 * a)); J['fo' + k].rotation.set(-0.9 * a, 0, -m * 0.25 * a); J['ha' + k].rotation.x = -0.55 * a + 0.1 * Math.sin(t * 34 + m); } } g.position.addScaledVector(v.set(w.x - g.position.x, 0, w.z - g.position.z).normalize(), Math.min(dt * 1.6, Math.hypot(w.x - g.position.x, w.z - g.position.z) - 1.25)); if (act.t > act.long) haunt(null); }
  }
  function haunt(kind) {
    const w = walker.p; act.kind = kind; act.t = 0; ghost.group.visible = !!kind; if (!kind) return;
    if (kind === 'cross') {
      // Cruza a unos 13 m, vengas caminando o corriendo. Arranca del lado que tengas más cerca fuera de la vista
      const v0 = Math.hypot(w.vx, w.vz), from = (dir) => { let off = 9.5; for (; off < 30; off += 0.5) { const z = w.z - 13 - (off / CROSS) * v0; if (!inView(roadX(z) - dir * off, z, 0.14)) break; } return off; }, l = from(1), q = from(-1);
      act.dir = Math.abs(l - q) < 1.5 ? (Math.random() < 0.5 ? 1 : -1) : l < q ? 1 : -1; const off = act.dir > 0 ? l : q; act.mid = off / CROSS; act.z = w.z - 13 - act.mid * v0; act.x0 = roadX(act.z) - act.dir * off; act.gone = 0; act.lastZ = null;
      act.dodge = trail.trunks.filter(([x, z]) => Math.abs(z - act.z) < 0.85 && (x - act.x0) * act.dir > 0).map(([x, z]) => [x, z, act.z >= z ? 0.95 - (act.z - z) : -0.95 + (z - act.z)]);
      ghost.group.position.set(act.x0, height(act.x0, act.z), act.z); return { dir: act.dir, mid: act.mid, speed: CROSS }; }
    if (kind === 'face') { act.long = 0.75; const far = 3 + 0.55 * Math.hypot(w.vx, w.vz), x = w.x - Math.sin(w.yaw) * far, z = w.z - Math.cos(w.yaw) * far; ghost.group.position.set(x, height(x, z), z); }
  }

  // Mientras lee la nota o abre, el cuerpo se acomoda solo frente a la puerta
  const gripAt = new THREE.Vector3(), holdA = new THREE.Quaternion(), holdB = new THREE.Quaternion();
  function toDoor(dt) {
    const w = walker.p, open = note.st.step === 4, k = 1 - Math.exp(-dt * 3.2), [x, z] = world(open ? 0.9 - 0.28 * smooth(0.2, 0.7, note.st.open) : 0.25, open ? 0.54 - 0.16 * smooth(2.6, 3.1, note.st.t) + 0.72 * smooth(0.2, 1, note.st.open) : 1.22), turn = house.rotation.y - w.yaw + (open ? 0.14 * (1 - smooth(0.2, 0.8, note.st.open)) : 0);
    w.x += (x - w.x) * k; w.z += (z - w.z) * k; w.y += (walker.ground(w.x, w.z) - w.y) * k; w.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * k; w.pitch += ((open ? -0.42 * (1 - smooth(0.16, 0.5, note.st.open)) : -0.03) - w.pitch) * k; w.eye += ((open ? 1.62 - 0.3 * (1 - smooth(0.16, 0.45, note.st.open)) : 1.62) - w.eye) * k; w.crouched = w.moving = w.running = false; w.vx = w.vz = 0; w.bob += -w.bob * k; w.pace += -w.pace * k; w.side += -w.side * k; w.tired += -w.tired * dt * 0.25; w.energy = Math.min(1, w.energy + dt * 0.1);
  }

  function toLog(dt) {
    const w = walker.p, st = first.st, pick = st.step === 3 ? smooth(0, 0.55, st.t) * (1 - smooth(0.85, 1.45, st.t)) : 0, k = 1 - Math.exp(-dt * 5), x = log.p.x + Math.sin(logYaw) * 1.12, z = log.p.z + Math.cos(logYaw) * 1.12, turn = logYaw - w.yaw;
    w.x += (x - w.x) * k; w.z += (z - w.z) * k; w.y += (walker.ground(w.x, w.z) - w.y) * k; w.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * k; w.pitch += (-0.2 - 0.62 * pick - w.pitch) * k * 1.5; w.eye += (1.62 - 0.72 * pick - w.eye) * k * 1.5; w.crouched = w.moving = w.running = false; w.vx = w.vz = 0; w.bob += -w.bob * k; w.pace += -w.pace * k; w.side += -w.side * k;
    if (st.step === 3) { const up = smooth(0.5, 1, st.t); v.set(0.2, -0.32, -0.42).applyQuaternion(camera.quaternion).add(camera.position); lamp.position.lerpVectors(lampHome, v, up); lamp.visible = st.t < 0.98; }
  }

  // La cámara va en la cabeza y el cuerpo, abajo. Sirve afuera y adentro de la casa
  function embody(camera, w, t, dt, breathe) {
    const run = w.pace, k1 = w.bob * s.shake, dip = Math.cos(2 * w.phase), way = Math.sin(w.phase), low = w.crouched ? 0.55 : 1, pant = w.tired * s.shake, gasp = Math.sin(t * (1.5 + 4.5 * w.tired)) * pant;
    const by = -dip * (0.03 + 0.045 * run + 0.022 * w.tired) * k1 * low, bx = way * (0.026 + 0.03 * run) * k1 * low;
    const lx = w.x - Math.sin(w.yaw) * (w.lean || 0), lz = w.z - Math.cos(w.yaw) * (w.lean || 0);
    camera.position.set(lx + bx * Math.cos(w.yaw), w.y + w.eye + breathe * (1 + 2 * pant) + by + gasp * 0.014, lz - bx * Math.sin(w.yaw)); s.jolt *= Math.exp(-dt * 5); const jolt = s.jolt * Math.min(1, 0.35 + s.shake);
    camera.rotation.set(w.pitch + jolt * 0.05 * Math.sin(t * 47) + dip * (0.004 + 0.011 * run) * k1 + gasp * 0.01, w.yaw + way * (0.003 + 0.009 * run) * k1, -way * (0.006 + 0.012 * run) * k1 - w.side * 0.012 * s.shake, 'YXZ');
    const fov = s.fov + 6 * run * Math.min(1, s.shake); if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
    s.light += ((s.torchOn ? 1 : 0) - s.light) * (1 - Math.exp(-dt * 9));
    const b = people[me], J = b.joints; b.pose({ gait: w.bob, run, down: smooth(1.62, 0.92, w.eye), light: s.light, phase: w.phase + Math.PI / 2 + 0.25, t, tired: w.tired, pitch: w.pitch }); b.firstPerson(true);
    b.group.rotation.y = w.yaw + Math.PI; b.group.position.set(lx, w.y, lz); b.group.updateMatrixWorld(true); J.head.getWorldPosition(v); b.group.position.x += lx - v.x + Math.sin(w.yaw) * 0.13; b.group.position.z += lz - v.z + Math.cos(w.yaw) * 0.13;
  }

  /* Adentro de la casa: otra escena, con sus luces. Se arma la primera vez que se entra */
  function inHands(cam, w, t, dt, light, wide) {
    embody(cam, w, t, dt, reduced ? 0 : Math.sin(t * 1.1) * 0.008); cam.updateMatrixWorld(); const down = 1 - 0.7 * Math.min(1, Math.max(0, -w.pitch - 0.3) / 0.7), power = s.light * down;
    light.position.copy(cam.position).add(v.set(0.2, -0.16, 0.25).applyQuaternion(cam.quaternion)); wide.position.copy(light.position); cam.getWorldDirection(look); want.copy(cam.position).addScaledVector(look, 6); aim.lerp(want, reduced ? 1 : 1 - Math.exp(-dt * 14)); light.target.position.copy(aim); { const k = indoors.outdoors ? 0.4 : 1; light.intensity = 17 * power * k; wide.intensity = 7 * power * k; }
    const M = people[me].meshes; for (const n of ['skin', 'flesh', 'top', 'metal', 'rubber', 'shoe']) { const c = M[n]?.material; if (!c) continue; (c.userData.base ??= c.color.clone()); c.color.copy(c.userData.base).multiplyScalar(1 - 0.75 * s.light); }
    people[me].pinch(false); people[me].hold(indoors.chores.arms(cam, w, s.paused ? 0 : dt, people[me].handSize));
  }
  function build() { if (indoors) return; indoors = createInterior({ renderer, onStep, body: inHands, yard: patio }); indoors.quality(QUALITY[quality]); setLite(quality === 'low', indoors.scene); }
  // La entrada de la casa vista por la puerta: el interior dibujado con esta misma cámara, sin nada de lo que queda de este lado de la pared
  const peekRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), eye = new THREE.PerspectiveCamera(), cut = new THREE.Plane(), clip = new THREE.Vector4(), q4 = new THREE.Vector4(); eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false; hallway.map.value = peekRT.texture; let peeked = false;
  function peekIn(t, dt, live) {
    if (live && !indoors.doorway()) return; if (peekRT.width !== target.width || peekRT.height !== target.height) peekRT.setSize(target.width, target.height); hallway.size.value.set(target.width, target.height);
    house.updateWorldMatrix(true, false); eye.matrixWorld.copy(house.matrixWorld).invert().multiply(camera.matrixWorld); eye.matrixWorldInverse.copy(eye.matrixWorld).invert(); eye.projectionMatrix.copy(camera.projectionMatrix);
    cut.normal.set(0, 0, -1); cut.constant = -0.12; cut.applyMatrix4(eye.matrixWorldInverse); clip.set(cut.normal.x, cut.normal.y, cut.normal.z, cut.constant); // el plano cercano, apoyado en la pared del frente
    const e = eye.projectionMatrix.elements; q4.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(q4)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    if (live) return indoors.without(() => { renderer.setRenderTarget(peekRT); renderer.render(indoors.scene, eye); }); indoors.glimpse(dt, t, reduced); renderer.setRenderTarget(peekRT); renderer.render(indoors.scene, eye); peeked = true;
  }
  function enterHouse() {
    build(); peekRT.setSize(4, 4); peeked = false;
    note.stop(); first.stop(); haunt(null); s.walking = false; s.inside = true; s.light = 0; s.torchOn = false; people.forEach((p, i) => { p.group.visible = i === me; }); indoors.scene.add(people[me].group); people[me].meshes.metal.visible = true; indoors.resize(W / H); aim.set(0, 1.5, -6); indoors.start(); people[me].group.userData.keep = true; renderer.setRenderTarget(target); casts(false); const done = indoors.ready(true); settle(); return done;
  }
  // Adentro tu cuerpo no hace sombra: las de la casa no se rehacen en cada cuadro, y la tuya quedaba congelada en la pared
  function casts(on) { for (const m of Object.values(people[me].meshes)) { m.userData.casts ??= m.castShadow; m.castShadow = on && m.userData.casts; } }
  function leaveHouse() { if (!s.inside) return; s.inside = false; casts(true); rim(true); door.visible = true; torch.intensity = halo.intensity = 0; post2.uniforms.contactOn.value = contact.on ? 1 : 0; people[me].hold({ L: { k: 0 }, R: { k: 0 } }); people.forEach((p) => scene.add(p.group)); }

  // Lo que se mueve solo en el monte y en la casa vista de afuera
  function breeze(t) {
    if (!reduced) wind.value = t;
    const lamp = s.houseLit ? (reduced ? 1 : 0.93 + Math.sin(t * 7.3) * Math.sin(t * 2.1) * 0.07) : 0;
    for (const m of room) m.color.copy(m.userData.base).multiplyScalar(0.95 * lamp + 0.004);
    winGlow.material.opacity = 0.1 * lamp; winLight.intensity = 20 * lamp; doorLight.intensity = 6 * lamp;
    house.userData.chair.rotation.x = reduced ? 0 : Math.sin(t * 1.5) * 0.09 * (0.5 + 0.5 * Math.sin(t * 0.21));
    for (const m of smoke) { const a = reduced ? m.userData.o : (t * 0.06 + m.userData.o) % 1; m.position.set(CHIMNEY.x + a * a * 2.6, CHIMNEY.y + 0.2 + a * 4, CHIMNEY.z); m.scale.setScalar(0.7 + a * 3); m.material.opacity = Math.sin(a * Math.PI) * 0.16; }
    if (!reduced) mist.forEach((m, i) => { m.position.x = m.userData.x + Math.sin(t * 0.05 + i * 2) * 2.4; });
  }

  /* El afuera, visto desde adentro o caminando por el patio: es el mismo monte y el mismo camino por donde llegaste. Se dibuja aparte, con
     la cámara en ese lugar de la casa, y el interior lo usa de fondo. De adentro, solo el pedazo de pantalla que ocupan las ventanas */
  const yardRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }), shell = [], bb = new THREE.Box3(), into = new THREE.Matrix4(), rel = new THREE.Matrix4();
  function findShell() { // las paredes, las ventanas y el living de mentira: de adentro taparían la vista
    if (shell.length) return; house.updateWorldMatrix(true, true); into.copy(house.matrixWorld).invert();
    house.traverse((o) => { if (!o.isMesh || o === mound || o.userData.yard) return; o.geometry.boundingBox ?? o.geometry.computeBoundingBox(); bb.copy(o.geometry.boundingBox).applyMatrix4(rel.multiplyMatrices(into, o.matrixWorld)); let d = o.parent; while (d && d !== door) d = d.parent; if (d || (bb.min.z < 0.2 && bb.max.z < 0.45)) shell.push(o); }); shell.push(winGlow);
  }
  const rim = (on) => { for (const o of shell) o.visible = on; };
  function abroad(t, dt) {
    const p = indoors.walker.p, out = indoors.outdoors, r = out ? [-1, -1, 1, 1] : indoors.lookout(); indoors.backdrop(r && yardRT, out); if (!r) return;
    const w = target.width, h = target.height; if (yardRT.width !== w || yardRT.height !== h || yardRT.samples !== target.samples) { yardRT.dispose(); yardRT.samples = target.samples; yardRT.setSize(w, h); }
    const x0 = Math.max(0, Math.floor((r[0] * 0.5 + 0.5) * w) - 2), y0 = Math.max(0, Math.floor((r[1] * 0.5 + 0.5) * h) - 2); yardRT.scissorTest = !out; yardRT.scissor.set(x0, y0, Math.min(w, Math.ceil((r[2] * 0.5 + 0.5) * w) + 2) - x0, Math.min(h, Math.ceil((r[3] * 0.5 + 0.5) * h) + 2) - y0);
    house.updateWorldMatrix(true, false); into.multiplyMatrices(house.matrixWorld, indoors.camera.matrixWorld).decompose(camera.position, camera.quaternion, v); camera.updateMatrixWorld(); camera.projectionMatrix.copy(indoors.camera.projectionMatrix); camera.projectionMatrixInverse.copy(indoors.camera.projectionMatrixInverse);
    sky.position.copy(camera.position); heaven.low(0.03, house.position.y - 0.7); trail.update(camera.position.z, t, reduced); breeze(t); disc.visible = true;
    let power = out ? s.light : 0; if (power) { camera.getWorldDirection(look); torch.position.copy(camera.position).add(v.set(0.24, -0.2, 0.9).applyQuaternion(camera.quaternion)); halo.position.copy(torch.position); torch.target.position.copy(camera.position).addScaledVector(look, 9); power *= (1 - 0.78 * Math.min(1, Math.max(0, -p.pitch - 0.3) / 0.7)) * indoors.glare(); torch.angle = 0.44; halo.angle = 0.85; }
    torch.intensity = 104 * power; halo.intensity = 60 * power; torch.shadow.needsUpdate = torch.castShadow && power > 0;
    rim(out); door.visible = false; if (out) peekIn(t, dt, true); if (out && patio.stir) moon.shadow.needsUpdate = true;
    renderer.setRenderTarget(yardRT); renderer.render(scene, camera);
  }
  // Al entrar, el patio queda como estaba: de noche, sin el auto ni el cartel, con las sombras de la luna ya hechas
  function settle() {
    findShell(); patio.warm(true); indoors.camera.updateMatrixWorld(); planks.forEach((p) => { p.visible = false; }); sign.visible = car.visible = false; beams.intensity = rear.intensity = 0; daylight(0); for (const m of room) m.color.copy(m.userData.base).multiplyScalar(0.95);
    const [x, z] = world(-4, 0.5); moon.target.position.set(x, house.position.y, z); moon.position.copy(moon.target.position).addScaledVector(MOON, 1.7); rim(true); door.visible = true; moon.shadow.needsUpdate = beams.shadow.needsUpdate = true; camera.updateMatrixWorld(); yardRT.samples = target.samples; yardRT.setSize(target.width, target.height); yardRT.scissorTest = false; renderer.setRenderTarget(yardRT); renderer.render(scene, camera); patio.warm(false);
  }

  function frame(t, dt) {
    if (s.inside) { indoors.update(s.paused ? 0 : dt, t, s, reduced); abroad(t, dt); if (contact.on) post2.uniforms.contactOn.value = 1 - 0.75 * indoors.chores.chill; /* la luz de la heladera llega a los rincones */ if (indoors.outdoors) return indoors.only(() => finish(indoors.scene, indoors.camera, t, dt)); return finish(indoors.scene, indoors.camera, t, dt); }
    if (s.driving) { drive.update(dt, t, s.paused, reduced); return finish(drive.scene, drive.camera, t, dt); }
    const k = reduced ? 1 : 1 - Math.exp(-dt * 2.6), to = views[s.view] || views.menu;
    for (const a in cur) cur[a] += (to[a] - cur[a]) * k;
    const sway = reduced ? 0 : 1, breathe = Math.sin(t * 1.1) * 0.008 * sway;
    camera.position.set(cur.x + Math.sin(t * 0.43) * 0.012 * sway, cur.y + breathe, cur.z);
    camera.rotation.set(cur.pitch - s.my * 0.02 * sway * s.sens, cur.yaw - s.mx * 0.035 * sway * s.sens, Math.sin(t * 0.37) * 0.003 * sway, 'YXZ');
    const w = walker.p;
    if (s.walking) {
      if (!s.paused) { if (first.busy) toLog(dt); else if (note.busy) toDoor(dt); else walker.update(dt, reduced); if (w.z > START - 45 && (w.moving || Math.abs(w.eye - 1.62) > 0.01)) shadowsDirty = true; }
      daylight(0.62 * smooth(120, START, w.z));
      // El balanceo va con los pasos: baja al apoyar cada pie y se va hacia la pierna que carga
      embody(camera, w, t, dt, breathe); scares.update(dt, w, s);
      moon.target.position.set(w.x, w.y, w.z - 2); moon.position.copy(moon.target.position).addScaledVector(MOON, 1.7); moon.shadow.needsUpdate = true; torch.shadow.needsUpdate = torch.castShadow; stalk(t, dt);
      camera.updateMatrixWorld(); note.update(s.paused ? 0 : dt, camera, s.light, s.houseLit ? 1 : 0); first.update(s.paused ? 0 : dt, camera, 0, 1.15); people[me].meshes.metal.visible = first.st.step === 3 && first.st.t > 0.98;
      { const J = people[me].joints, k = (first.st.step && first.st.away < 1 ? first : note).hand(v), me2 = people[me]; me2.pinch(note.turning && k > 0.02, !note.pinching); if (note.turning) me2.wristFor(gripAt.copy(v), note.gq, v, note.gp); if (k > 0) { const a = holdA.copy(J.upL.quaternion), c = holdB.copy(J.foL.quaternion); people[me].reach('L', v, note.turning ? note.elbow : 0.45, note.turning); J.upL.quaternion.slerpQuaternions(a, J.upL.quaternion.clone(), k); J.foL.quaternion.slerpQuaternions(c, J.foL.quaternion.clone(), k); if (note.turning) me2.turnHand(note.gq, k); } }
    }
    camera.updateMatrixWorld(); sky.position.copy(camera.position); trail.update(camera.position.z, t, reduced); if (s.walking) { lowY += (w.y - lowY) * (1 - Math.exp(-dt * 1.5)); heaven.low(0.03, lowY - 0.3); }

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
    torch.position.copy(camera.position).add(v.set(0.24, -0.2, s.walking ? 0.9 : 0.08).applyQuaternion(camera.quaternion)); halo.position.copy(torch.position); torch.target.position.copy(aim);
    let power = s.torchOn ? 1 : 0;
    if (s.flicker > 0) { s.flicker -= dt; if (!reduced) power *= Math.sin(t * 61) > 0.1 ? 1 : 0.08; }
    torch.angle = s.walking ? 0.44 : 0.125; torch.intensity = (s.walking ? 104 : 38) * power; halo.angle = s.walking ? 0.85 : 0.42; halo.intensity = (s.walking ? 60 : 5) * power;
    let down = 1; if (s.walking) { down = 1 - 0.78 * Math.min(1, Math.max(0, -walker.p.pitch - 0.3) / 0.7); torch.intensity *= down; halo.intensity *= down; } // mirando al piso, tan cerca, lo quemaba
    if (s.walking) { const [a, c] = local(walker.p.x, walker.p.z), porch = Math.max(smooth(9, 1.4, Math.hypot(a - 0.25, c)), 0.75 * smooth(5, 1.4, Math.hypot(walker.p.x - log.p.x, walker.p.z - log.p.z))), dim = (1 - 0.86 * porch) * (1 - 0.35 * note.close); torch.intensity *= dim; halo.intensity *= dim; } // pegado a la puerta, igual
    if (s.walking) { // de cerca, un tronco o una pared no se queman: el ojo se acostumbra a lo que tenés adelante
      const w = walker.p, fx = -Math.sin(w.yaw), fz = -Math.cos(w.yaw); let d = 9; for (const [x1, z1, x2, z2, k = 0] of walls) { const X = x2 - x1, Z = z2 - z1, l = X * X + Z * Z, q = l ? Math.min(1, Math.max(0, ((w.x + fx * 1.5 - x1) * X + (w.z + fz * 1.5 - z1) * Z) / l)) : 0, ox = x1 + X * q - w.x, oz = z1 + Z * q - w.z, h = Math.hypot(ox, oz); if (h < 7 && (ox * fx + oz * fz) / h > 0.8) d = Math.min(d, Math.max(0.3, h - k)); }
      s.near = (s.near ?? 9) + (d - (s.near ?? 9)) * (1 - Math.exp(-dt * 6)); const e = 0.16 + 0.84 * smooth(0.4, 8, s.near); torch.intensity *= e; halo.intensity *= e;
      // El auto que dejaste atrás se pierde en la niebla, luces incluidas
      const far = Math.hypot(w.x - car.position.x, w.z - car.position.z), k = smooth(46, 16, far); car.visible = k > 0; for (const [m, o] of shine) m.opacity = o * k; beams.intensity = 150 * k;
    } else { car.visible = true; for (const [m, o] of shine) m.opacity = o; }
    if (act?.kind === 'face') { torch.intensity *= 0.05; halo.intensity *= 0.1; } // de cerca la linterna no la quema
    { const near = s.walking ? Math.min(1, (1 - 0.9 * s.light * Math.min(1, power)) / down) : 1, M = people[me].meshes; for (const n of ['skin', 'flesh', 'top', 'metal', 'rubber', 'shoe']) { const c = M[n]?.material; if (!c) continue; (c.userData.base ??= c.color.clone()); c.color.copy(c.userData.base).multiplyScalar(n === 'rubber' || n === 'shoe' ? (s.walking ? 1 - 0.7 * s.light * Math.min(1, power) : 1) : near); } } // la mano queda detrás del foco
    if (!s.walking && s.view === 'characters' && s.person != null) { // el elegido queda iluminado desde un costado
      torch.position.copy(camera.position).add(v.set(people[s.person].side * 1.2, 0.8, 0.2)); want.set(spots[s.person][0], 1.02, spots[s.person][1]); aim.lerp(want, reduced ? 1 : 1 - Math.exp(-dt * 7)); torch.target.position.copy(aim); torch.angle = 0.42; torch.intensity = 9; halo.position.copy(camera.position); halo.angle = 0.7; halo.intensity = 12;
    }

    breeze(t);
    disc.visible = s.walking;
    const showing = !s.walking && (s.view === 'characters' || Math.abs(cur.yaw - Math.PI) < 1.6);
    rear.intensity = showing ? 7 : 0;
    if (!s.walking) people.forEach((p, i) => {
      const mine = i === me, pick = s.person === i, k = (p.lit = (p.lit ?? 0) + ((pick ? 1 : 0) - (p.lit ?? 0)) * (reduced ? 1 : 1 - Math.exp(-dt * 5))); p.firstPerson(false);
      if (p.group.visible !== (showing || mine)) shadowsDirty = true; p.group.visible = showing || mine; if (!p.group.visible) return;
      if (showing) { p.group.position.set(spots[i][0], -0.04, spots[i][1] - 0.12 * k); p.group.rotation.y = Math.PI - p.side * 0.16 * (1 - k * 0.4); } else { p.group.position.copy(youHome); p.group.rotation.y = Math.PI; }
      p.pose({ t: reduced ? 0 : t + i * 2.3, nod: 0.2 * (1 - k), turn: (1 - k) * p.side * -0.3 });
    });
    if (!s.walking) { ghost.group.position.copy(shade); ghost.group.rotation.y = Math.PI; if (ghost.group.visible) ghost.pose({ t }); if (showing) shadowsDirty = true; }
    if (shadowsDirty) { beams.shadow.needsUpdate = moon.shadow.needsUpdate = true; shadowsDirty = false; }
    // La primera vez se dibuja con la carta en la mano, así al abrir ya está todo listo
    if (s.walking && indoors && (note.st.step === 4 && note.st.open > 0 || !peeked && note.st.step > 0)) peekIn(t, s.paused ? 0 : dt);
    finish(scene, camera, t, dt);
  }

  return {
    state: s, get walker() { return s.inside ? indoors.walker : walker; }, layout, enterHouse, get indoors() { return s.inside ? indoors : null; },
    startDrive(story, girl) { s.driving = true; s.paused = false; drive.start(story, girl); },
    startWalk(name = '') { leaveHouse(); note.start(name); first.start(name); lamp.position.copy(lampHome); s.driving = false; s.walking = true; s.light = 0; haunt(null); people.forEach((p, i) => { p.group.visible = i === me; }); ghost.group.visible = true; scares.warm(true); daylight(0.6); renderer.compile(scene, camera); build(); indoors.start(); peeked = false; renderer.setRenderTarget(target); indoors.ready(); ghost.group.visible = false; scares.warm(false); s.jolt = 0; planks.forEach((p) => { p.visible = false; }); sign.visible = false; s.paused = false; parkCar(true); walker.reset(roadX(START) + 1.75, START, 0.05); },
    stopWalk() { leaveHouse(); note.stop(); first.stop(); people.forEach((p) => { p.meshes.metal.visible = true; }); s.walking = s.driving = false; planks.forEach((p) => { p.visible = true; }); sign.visible = true; haunt(null); camera.fov = portrait ? 58 : 50; camera.updateProjectionMatrix(); moon.position.set(-6, 9, 10); moon.target.position.set(0, 0, 0); daylight(0); parkCar(false); cur = { ...views.menu }; },
    houseDoor: world(0.25, 1.1), note, first, drive,
    // La nota que se puede usar desde acá, y si ya tiene la linterna
    using() { return s.inside ? null : reading() || (!first.done && Math.hypot(walker.p.x - log.p.x, walker.p.z - log.p.z) < 2.1 ? first : !note.done && this.atDoor() ? note : null); },
    get reading() { return s.inside ? indoors.reading : !!reading(); }, get armed() { return first.done; }, get haunting() { return act.kind; }, get runner() { return act.kind === 'cross' ? { x: ghost.group.position.x, z: ghost.group.position.z } : null; }, // dónde va el que cruza corriendo, para que el sonido lo siga
    gate: GATE, haunt, scares, spot: trail.spot, hammock: trail.hammock, figureAt: FIGURE_AT, wind,
    atDoor() { const [a, b] = local(walker.p.x, walker.p.z); return Math.abs(a) < 1.1 && b < 1.5 && b > 0; }, setQuality, frame,
    setBrightness(b) { post2.uniforms.bright.value = b; },
    setPlayer(i) { me = i; shadowsDirty = true; },
    stranger(on) { if (!s.walking && ghost.group.visible !== on) { ghost.group.visible = on; shadowsDirty = true; } },
    plankRects: () => planks.map((p) => rect(p, p.userData.w, p.userData.h)),
    peopleRects: () => people.map((p) => rect(p.group, 0.62, FIGURE.meters, FIGURE.meters / 2)),
  };
}
