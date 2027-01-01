// La casa: chalet de dos pisos con base de piedra, piso alto de madera, techos a dos aguas,
// balcón y chimenea blanca. Pocas ventanas, y una sola con luz.
import * as THREE from 'three';
import * as T from './textures.js';
import { pbr, upright } from './pbr.js';

export const CHIMNEY = { x: -0.75, y: 9.2, z: -3.6 }, LIVING = { x: -3.55 };

export function createHouse({ add, lambert, cross, scene }) {
  const house = new THREE.Group(); scene.add(house);
  const tile = (g, size) => { // textura a escala real en cada cara
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const side = Math.abs(n.getX(i)) > 0.7, top = Math.abs(n.getY(i)) > 0.7; uv.setXY(i, (side ? p.getZ(i) : p.getX(i)) / size, (top ? p.getZ(i) : p.getY(i)) / size); }
    return g;
  };
  const box = (w, h, d, mat, x, y, z, parent = house) => { const m = add(tile(new THREE.BoxGeometry(w, h, d), mat.userData.size || 2), mat, x, y, z, parent); m.castShadow = true; return m; };
  const mat = (name, color, size, o) => { const m = pbr(name, { color, ...o }); m.userData.size = size; return m; };
  const stone = mat('stone', 0xe6dfd0, 2), wood = mat('boards', 0xf0b478, 1.5), trim = mat('slats', 0xf2b47c, 1.5), soffit = mat('slats', 0xc98d58, 1.6);
  const roof = mat('metal', 0x6a757c, 1.8, { metalness: 0.25 }), dark = lambert({ color: 0x1b2023 }), white = mat('plaster', 0xffffff, 2), deck = mat('slats', 0xb08d6c, 1.4), beam = mat('slats', 0xc78f5e, 1.2);
  const glass = new THREE.MeshBasicMaterial({ map: T.nightGlass(), color: 0x9fb0ae });
  const D = 8.5, FLOOR = 2.95, WALL = 5, PITCH = 0.72, A = { x: LIVING.x, half: 2.65 }, B = { x: 2.8, half: 3.7 };

  // Viga entre dos puntos
  const rod = (a, b, t, m, parent = house) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), r = box(t, p.distanceTo(q), t, m, 0, 0, 0, parent); r.position.copy(p).add(q).multiplyScalar(0.5); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize()); return r; };

  // Terraza y escalones de piedra
  const tuftGeo = cross(0.62, 0.46), tuftMat = upright(lambert({ map: T.grass(), alphaTest: 0.45, side: THREE.DoubleSide }));
  box(13, 0.9, 2.5, stone, 0.2, -0.46, 1.05); box(12.6, 0.05, 2.1, deck, 0.2, 0.02, 1.05);
  for (const [i, w] of [[0, 3.1], [1, 3.5]]) box(w, 0.17, 0.5 + i * 0.1, stone, 0, -0.17 - i * 0.17, 2.5 + i * 0.42);
  for (const [x0, x1] of [[-6.25, -1.75], [1.75, 6.65]]) {
    box(x1 - x0, 0.72, 0.5, stone, (x0 + x1) / 2, 0.03, 2.35);
    for (let x = x0 + 0.25; x < x1; x += 0.36) { const g = add(tuftGeo, tuftMat, x, 0.36, 2.35, house); g.rotation.y = x * 5; }
  }

  // Techo a dos aguas: chapa arriba, madera abajo, y las vigas a la vista en el frente
  const gable = (c, z0, z1, over) => {
    const peak = WALL + c.half * PITCH, slope = Math.atan(PITCH), w = c.half + over, len = w / Math.cos(slope), depth = z0 - z1, zc = (z0 + z1) / 2;
    for (const k of [-1, 1]) {
      const x = c.x + (k * w) / 2, y = peak - (w / 2) * PITCH;
      box(len + 0.1, 0.12, depth, roof, x, y + 0.26, zc).rotation.z = -k * slope;
      box(len + 0.02, 0.08, depth - 0.06, soffit, x, y + 0.15, zc).rotation.z = -k * slope;
      box(len + 0.12, 0.27, 0.09, trim, x, y + 0.14, z0).rotation.z = -k * slope;
      for (const f of [0.35, 0.92]) box(0.15, 0.19, 1.5, beam, c.x + k * c.half * f, peak - c.half * f * PITCH - 0.02, z0 - 0.72);
    }
    box(0.17, 0.22, 1.5, beam, c.x, peak - 0.03, z0 - 0.72); return peak;
  };
  const upper = (c, z0) => { // paredes del piso alto, con el triángulo del techo
    const s = new THREE.Shape([[-c.half, FLOOR], [c.half, FLOOR], [c.half, WALL], [0, WALL + c.half * PITCH], [-c.half, WALL]].map((p) => new THREE.Vector2(...p)));
    const m = add(tile(new THREE.ExtrudeGeometry(s, { depth: D + z0, bevelEnabled: false }), wood.userData.size), wood, c.x, 0, -D, house); m.castShadow = true;
  };

  // Cuerpo derecho: piedra abajo, madera arriba
  // El frente tiene el hueco de la puerta; atrás se ve la entrada
  const L0 = B.x - B.half, R0 = B.x + B.half, HOLE = [-0.37, 0.87, 2.34];
  const face = (x0, x1, y0, y1) => { const m = box(x1 - x0, y1 - y0, 0.3, stone, (x0 + x1) / 2, (y0 + y1) / 2, -0.15), uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + (m.position.x - B.x) / 2, uv.getY(i) + (m.position.y - FLOOR + 1.8) / 2); }; // las piedras siguen de un pedazo al otro
  face(L0, HOLE[0], -0.65, FLOOR); face(HOLE[1], R0, -0.65, FLOOR); face(HOLE[0], HOLE[1], HOLE[2], FLOOR); face(HOLE[0], HOLE[1], -0.65, 0);
  box(0.3, 3.6, D - 0.3, stone, R0 - 0.15, FLOOR - 1.8, -D / 2 - 0.15); box(0.2, 3.6, D - 0.3, stone, L0 + 0.1, FLOOR - 1.8, -D / 2 - 0.15); box(B.half * 2, 3.6, 0.3, stone, B.x, FLOOR - 1.8, -D + 0.15);
  // Lo que se ve al abrir es la entrada de verdad: scene.js dibuja el interior desde acá y estas cuatro caras lo muestran, cada punto en su lugar de la pantalla
  const hallway = { map: { value: null }, size: { value: new THREE.Vector2(1, 1) } };
  { const m = new THREE.ShaderMaterial({ uniforms: hallway, side: THREE.DoubleSide, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D map;uniform vec2 size;void main(){gl_FragColor=vec4(texture2D(map,gl_FragCoord.xy/size).rgb,1.);}' });
    const side = (w, h, x, y, z, rx, ry) => add(new THREE.PlaneGeometry(w, h), m, x, y, z, house).rotation.set(rx, ry, 0);
    side(8, 2.7, -0.68, 1.35, -4.3, 0, Math.PI / 2); side(8, 2.7, 1.45, 1.35, -4.3, 0, -Math.PI / 2); side(2.2, 2.7, 0.4, 1.35, -8.15, 0, 0); side(2.2, 8, 0.4, 0.012, -4.3, -Math.PI / 2, 0); side(2.2, 8, 0.4, 2.7, -4.3, Math.PI / 2, 0); }
  upper(B, 0.12); const peakB = gable(B, 1.25, -D - 0.5, 0.85);
  box(B.half * 2 + 0.14, 0.2, 0.2, trim, B.x, FLOOR, 0.12);
  for (const k of [-1, 1]) {
    box(0.18, WALL - FLOOR, 0.16, trim, B.x + k * (B.half - 0.09), (WALL + FLOOR) / 2, 0.14);
    box(0.13, WALL - FLOOR + 1.45, 0.1, trim, B.x + k * 1.55, (WALL + FLOOR + 1.45) / 2, 0.16);
    rod([B.x + k * (B.half - 0.09), 3.9, 0.2], [B.x + k * (B.half - 0.09), 4.95, 1.12], 0.13, beam); // ménsulas
    rod([B.x + k * 1.55, 5.35, 0.2], [B.x + k * 1.55, 6.4, 1.12], 0.13, beam);
  }

  // Ventana con marco de madera
  const windowAt = (x, y, w, h, z, panes) => {
    const g = new THREE.Group(); g.position.set(x, y, z); house.add(g);
    add(new THREE.PlaneGeometry(w, h), glass, 0, 0, 0.02, g);
    for (const k of [-1, 1]) { box(0.12, h + 0.24, 0.16, trim, (k * (w + 0.12)) / 2, 0, 0.05, g); box(w + 0.4, 0.12, k < 0 ? 0.26 : 0.16, trim, 0, (k * (h + 0.12)) / 2, 0.05, g); }
    for (let i = 1; i < panes; i++) box(0.07, h, 0.08, trim, -w / 2 + (i * w) / panes, 0, 0.05, g);
    return g;
  };
  windowAt(4.45, 1.5, 1.7, 1.25, 0.01, 2);
  { // la del medio, arriba, con arco
    const arch = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2 - w * 0.28); s.absellipse(0, h / 2 - w * 0.28, w / 2, w * 0.28, 0, Math.PI, false); s.closePath(); return s; };
    const o = arch(1.36, 1.72), g = arch(1.08, 1.46), pane = new THREE.ShapeGeometry(g), uv = pane.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.1 + 0.5, uv.getY(i) / 1.5 + 0.5);
    o.holes.push(g); add(pane, glass, B.x, 4.65, 0.15, house); add(tile(new THREE.ExtrudeGeometry(o, { depth: 0.12, bevelEnabled: false }), 1), trim, B.x, 4.65, 0.13, house);
    box(0.06, 1.46, 0.07, trim, B.x, 4.65, 0.19); box(1.6, 0.13, 0.32, trim, B.x, 3.76, 0.26);
  }

  // Living, detrás de la ventana grande: es la única luz de la casa
  const room = [], basic = (o) => { const m = new THREE.MeshBasicMaterial({ fog: false, ...o }); m.userData.base = m.color.clone(); room.push(m); return m; };
  const RD = 4.4, RH = FLOOR - 0.1, h = A.half - 0.15, two = THREE.DoubleSide;
  const back = new THREE.PlaneGeometry(h * 2, RH), buv = back.attributes.uv; for (let i = 0; i < 4; i++) buv.setY(i, buv.getY(i) * (RH / 7.7));
  add(back, basic({ map: T.livingRoom() }), A.x, RH / 2, -RD, house);
  const quad = (pts, m) => { const g = new THREE.BufferGeometry().setFromPoints([0, 1, 2, 0, 2, 3].map((i) => new THREE.Vector3(...pts[i]))); add(g, m, A.x, 0.05, -0.1, house); };
  quad([[-h, 0, 0], [h, 0, 0], [h, 0, -RD], [-h, 0, -RD]], basic({ color: 0x9a5f2e, side: two })); quad([[-h, RH, 0], [h, RH, 0], [h, RH, -RD], [-h, RH, -RD]], basic({ color: 0x6d4420, side: two }));
  quad([[-h, 0, 0], [-h, 0, -RD], [-h, RH, -RD], [-h, RH, 0]], basic({ color: 0xb9803f, side: two })); quad([[h, 0, 0], [h, 0, -RD], [h, RH, -RD], [h, RH, 0]], basic({ color: 0x8f5c2b, side: two }));
  const sofa = basic({ color: 0x3f2a1c }), sofaTop = basic({ color: 0x6b4527 }), bulb = basic({ color: new THREE.Color(0xffe2a8).multiplyScalar(3.2) }), cord = basic({ color: 0x1d120a }), curtain = basic({ map: T.curtain(), color: 0xe0b987 });
  const inside = (w, hh, d, m, x, y, z) => add(new THREE.BoxGeometry(w, hh, d), m, A.x + x, y + 0.05, z, house);
  inside(2.1, 0.42, 0.9, sofa, -0.5, 0.26, -2.5); inside(2.1, 0.6, 0.22, sofaTop, -0.5, 0.75, -2.1); for (const x of [-1.6, 0.6]) inside(0.2, 0.62, 0.9, sofa, x, 0.36, -2.5);
  inside(0.05, 1.5, 0.05, cord, 1.25, 0.75, -2.8); add(new THREE.CylinderGeometry(0.17, 0.29, 0.36, 14), bulb, A.x + 1.25, 1.7, -2.8, house);
  inside(0.02, 0.6, 0.02, cord, -0.35, RH - 0.3, -1.7); add(new THREE.SphereGeometry(0.12, 14, 10), bulb, A.x - 0.35, RH - 0.62, -1.7, house);
  for (const k of [-1, 1]) add(new THREE.PlaneGeometry(0.62, 2.1), curtain, A.x + k * 1.52, 1.4, -0.32, house);

  // Cuerpo izquierdo: frente de madera con zócalo de piedra y la ventana del living
  const W = 1.8, Y0 = 0.55, Y1 = 2.35; // media ventana, antepecho y dintel
  box(A.half * 2, Y0 + 0.6, 0.3, stone, A.x, (Y0 - 0.6) / 2, -0.1); box(A.half * 2, FLOOR - Y1, 0.24, wood, A.x, (FLOOR + Y1) / 2, -0.1);
  for (const k of [-1, 1]) { box(A.half - W, Y1 - Y0, 0.24, wood, A.x + (k * (A.half + W)) / 2, (Y0 + Y1) / 2, -0.1); box(0.14, Y1 - Y0 + 0.14, 0.22, trim, A.x + k * W, (Y0 + Y1) / 2, 0); box(0.07, Y1 - Y0, 0.1, trim, A.x + k * 0.72, (Y0 + Y1) / 2, 0); }
  box(W * 2 + 0.4, 0.13, 0.4, trim, A.x, Y0, 0.06); box(W * 2 + 0.3, 0.16, 0.24, trim, A.x, Y1, 0);
  box(0.24, FLOOR + 0.6, D, stone, A.x - A.half, (FLOOR - 0.6) / 2, -D / 2); box(A.half * 2, FLOOR + 0.6, 0.2, stone, A.x, (FLOOR - 0.6) / 2, -D);
  upper(A, -1.6); gable(A, 1.45, -D - 0.4, 0.7);

  // Balcón
  const BZ = 0.95;
  box(A.half * 2 + 0.1, 0.1, 1.6 + BZ, deck, A.x, FLOOR + 0.02, (BZ - 1.6) / 2);
  for (let i = 0; i < 7; i++) box(0.12, 0.2, 1.5, beam, A.x - A.half + 0.15 + (i * (A.half * 2 - 0.3)) / 6, FLOOR - 0.13, BZ - 0.62);
  box(A.half * 2 + 0.2, 0.24, 0.12, trim, A.x, FLOOR - 0.02, BZ + 0.02);
  for (const k of [-1, 1]) {
    const x = A.x + k * (A.half - 0.08); box(0.2, WALL + 0.35, 0.2, trim, x, (WALL + 0.35) / 2, BZ - 0.06);
    rod([x, 2.1, BZ - 0.06], [x - k * 0.75, FLOOR - 0.14, BZ - 0.06], 0.12, beam); rod([x, 4.25, BZ - 0.06], [x - k * 0.7, 5.35, BZ - 0.06], 0.12, beam);
  }
  box(A.half * 2, 0.11, 0.15, trim, A.x, FLOOR + 1.02, BZ - 0.02); box(A.half * 2, 0.08, 0.08, trim, A.x, FLOOR + 0.22, BZ - 0.02);
  for (let i = 1; i < 17; i++) box(0.075, 0.78, 0.075, trim, A.x - A.half + (i * A.half * 2) / 17, FLOOR + 0.6, BZ - 0.02);
  windowAt(A.x, 4.02, 1.5, 1.95, -1.59, 2);

  // Puerta de madera bajo un alero chico, con un farol
  for (const k of [-1, 1]) box(0.14, 2.46, 0.34, trim, 0.25 + k * 0.68, 1.2, -0.05); box(1.5, 0.15, 0.36, trim, 0.25, 2.4, -0.05); box(1.3, 0.05, 0.36, stone, 0.25, 0.01, 0);
  const door = new THREE.Group(), leafWood = mat('slats', 0xa9683a, 1.3), rail = mat('slats', 0x8a512b, 1.1), iron = new THREE.MeshStandardMaterial({ color: 0x4b463d, roughness: 0.45, metalness: 0.55 }), hole = lambert({ color: 0x050403 }); door.position.set(-0.36, 0, 0.06); house.add(door);
  { const at = (w, h, d, m, x, y, z) => box(w, h, d, m, x + 0.36, y, z - 0.06, door); at(1.21, 2.31, 0.07, leafWood, 0.25, 1.17, 0.06); at(0.004, 2.31, 0.07, new THREE.MeshBasicMaterial({ color: 0x1d1009 }), 0.857, 1.17, 0.06); /* el canto, a la luz de adentro */ for (const y of [0.16, 1.0, 2.2]) at(1.19, y === 1 ? 0.17 : 0.22, 0.03, rail, 0.25, y, 0.105); for (const x of [-0.27, 0.77]) at(0.15, 2.29, 0.032, rail, x, 1.17, 0.106);
    for (const y of [0.42, 1.92]) { at(0.52, 0.05, 0.012, iron, -0.09, y, 0.126); for (const x of [-0.28, -0.1, 0.08]) add(new THREE.SphereGeometry(0.012, 10, 8), iron, x + 0.36, y, 0.074, door); }
    // Cerradura: chapa, picaporte y el ojo de la llave
    at(0.075, 0.27, 0.01, iron, 0.775, 1.04, 0.127); const knob = add(new THREE.SphereGeometry(0.031, 22, 16), iron, 1.135, 1.12, 0.122, door); knob.scale.z = 0.8; add(new THREE.CylinderGeometry(0.012, 0.016, 0.045, 14), iron, 1.135, 1.12, 0.09, door).rotation.x = Math.PI / 2;
    add(new THREE.CircleGeometry(0.0085, 16), hole, 1.135, 0.985, 0.0725, door); add(new THREE.PlaneGeometry(0.0075, 0.024), hole, 1.135, 0.97, 0.0725, door); }
  { const r = box(2.1, 0.1, 1.15, roof, 0.25, 2.8, 0.55); r.rotation.x = 0.2; const u = box(2, 0.07, 1.08, soffit, 0.25, 2.72, 0.55); u.rotation.x = 0.2; }
  for (const k of [-0.88, 0.88]) rod([0.25 + k, 1.95, 0.08], [0.25 + k, 2.62, 0.95], 0.1, beam);
  const spot = basic({ color: new THREE.Color(0xffcf90).multiplyScalar(4) }); add(new THREE.BoxGeometry(0.11, 0.18, 0.11), spot, 1.35, 2.0, 0.2, house);
  box(0.2, 0.05, 0.2, dark, 1.35, 2.13, 0.2); box(0.2, 0.05, 0.2, dark, 1.35, 1.88, 0.2);
  const doorLight = new THREE.PointLight(0xffc584, 6, 10, 1.5); doorLight.position.set(1.2, 2.0, 0.75); house.add(doorLight);

  // Chimenea blanca
  box(1.15, 6.1, 1.25, white, CHIMNEY.x, 5.95, CHIMNEY.z); /* arranca arriba: más abajo caía en medio de la entrada */ box(1.4, 0.12, 1.5, dark, CHIMNEY.x, 9.32, CHIMNEY.z); for (const k of [-0.45, 0.45]) box(0.1, 0.3, 1.1, dark, CHIMNEY.x + k, 9.12, CHIMNEY.z);

  { // mecedora en la terraza: se mueve sola
    const c = new THREE.Group(); c.position.set(-5.55, 0.05, 1.3); c.rotation.y = 0.45; house.add(c); house.userData.chair = c;
    box(0.6, 0.05, 0.55, beam, 0, 0.42, 0, c); box(0.6, 0.85, 0.05, beam, 0, 0.86, -0.32, c).rotation.x = -0.24;
    for (const k of [-0.28, 0.28]) { box(0.04, 0.4, 0.04, dark, k, 0.22, 0.2, c); box(0.04, 0.4, 0.04, dark, k, 0.22, -0.2, c); box(0.04, 0.04, 1, dark, k, 0.03, 0, c); }
  }
  const winLight = new THREE.PointLight(0xffb060, 20, 17, 1.5); winLight.position.set(A.x, 1.7, 1.7); house.add(winLight);
  return { house, hallway, room, winLight, doorLight, door, lock: { x: 0.775, y: 0.985, z: 0.133 }, peak: peakB };
}
