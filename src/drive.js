// La cinemática: manejás al atardecer por la montaña. Solo se mueve la cámara.
// El auto está quieto en el origen; la ruta pasa por debajo y las curvas las hace el shader.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as T from './textures.js';
import { createSky } from './sky.js';
import { pbr, patch, upright, leafy, pick, uvs } from './pbr.js';
import { onRod } from './arms.js';
import { createMirrors } from './mirror.js';
import { createBody, tube, sheet, noise, mix } from './body.js';
import { fallenTree, limb, join } from './props.js';
import { sedan, bonnet, carMaterials } from './car.js';

const { rnd } = T, SEG = 50, COUNT = 6, LANE = 1.75;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Curvas (x) y lomas (y) de la ruta según la distancia recorrida
const WAVES = { x: [[24, 0.0068], [8, 0.0171]], y: [[4.5, 0.0083], [1.6, 0.021]] };
const der = (w, s, n) => w.reduce((v, [a, k]) => v + (n === 1 ? a * k * Math.cos(k * s) : -a * k * k * Math.sin(k * s)), 0);

export function createDrive({ renderer, cross, glow }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.05, 420);
  scene.fog = new THREE.FogExp2(0x4a3a35, 0.0085);
  const heaven = createSky(renderer), { sky } = heaven, NIGHT = new THREE.Color(0.03, 0.035, 0.045); sky.scale.setScalar(3.5); scene.add(sky);
  const dist = { value: 0 }, behind = { value: new THREE.Vector2() }, // en los espejos la ruta se dobla con una cuenta más simple: los autos usan la misma
     glsl = (w) => w.map(([a, k]) => `${a.toFixed(3)}*(sin(${k.toFixed(5)}*s)-sin(${k.toFixed(5)}*D)-${k.toFixed(5)}*cos(${k.toFixed(5)}*D)*(s-D))`).join('+');
  const bend = (m) => { if (m.userData.simple) bend(m.userData.simple); return patch(m, 'bend', (sh) => {
      sh.uniforms.D = dist; sh.uniforms.behind = behind;
      sh.vertexShader = 'uniform float D;uniform vec2 behind;\n' + sh.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        mvPosition=instanceMatrix*mvPosition;
        #endif
        mvPosition=modelMatrix*mvPosition;if(behind.x>.5)mvPosition.x+=behind.y*mvPosition.z*mvPosition.z*.5;else{float s=D-mvPosition.z;mvPosition.x+=${glsl(WAVES.x)};mvPosition.y+=${glsl(WAVES.y)};}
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
  const shell = sedan();
  const carBody = (color) => { const g = new THREE.Group(), b = new THREE.Group(), M = carMaterials(color, bend); b.rotation.y = Math.PI; g.add(b); for (const k in shell) mesh(shell[k], M[k], 0, 0, 0, b); return g; };
  const beamM = flat({ map: glow, color: new THREE.Color(0xfff0d0).multiplyScalar(2.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const MEET = [17, 37, 58, 84]; // segundos en que se cruzan; después de "no me cruzo con nadie" ya no pasa ninguno
  // Una vez que pasó se aleja más despacio, así da tiempo a verlo en los espejos
  const oncoming = [0x5a2320, 0x2c3a44, 0x8b8a80, 0x24382c].map((c) => { const g = carBody(c); for (const x of [-0.5, 0.5]) mesh(new THREE.PlaneGeometry(1.5, 1.5), beamM, x, 0.645, 2.32, g); g.visible = false; world.add(g); return g; });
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
  const plastic = hide(0x34353a, { vertexColors: true }), soft = hide(0x4a4139, { vertexColors: true }), cloth = pbr('cotton', { color: new THREE.Color(0.2, 0.17, 0.145), normal: 1.6, vertexColors: true }), leatherette = hide(0x4c4239, { vertexColors: true }), lining = pbr('cotton', { color: new THREE.Color(0.34, 0.31, 0.27), vertexColors: true }), trim = own(0x15171a), chrome = new THREE.MeshStandardMaterial({ color: 0x9a9da0, roughness: 0.34, metalness: 0.5 }), walnut = pbr('boards', { color: new THREE.Color(0.75, 0.42, 0.24), roughness: 0.55 }), hull = new THREE.MeshStandardMaterial({ color: 0x24393f, roughness: 0.42, metalness: 0.2 });
  const white = (g) => { if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
  const cord = (pts, r, m, n = 24, seg = 8, parent = car) => mesh(white(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, seg)), m, 0, 0, 0, parent);
  const gauss = (x, w) => Math.exp(-((x / w) ** 2)), put = (g, m, x = 0, y = 0, z = 0, parent = car) => mesh(white(g), m, x, y, z, parent);
  // Perfil suave que pasa por puntos [y, z] y se estira a lo ancho
  const profile = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map(([y, z]) => new THREE.Vector3(0, y, z)), false, 'catmullrom', 0.35); return (v) => c.getPoint(v); };

  // Capó: la chapa del auto de afuera. En la pintura se refleja lo que viene: el cielo, la niebla y los árboles que pasan
  const shine = (m) => patch(m, 'capo', (sh) => {
    Object.assign(sh.uniforms, { D: dist, mist: { value: scene.fog.color } }); sh.vertexShader = 'varying vec3 vCar;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvCar=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = `varying vec3 vCar;uniform float D;uniform vec3 mist;float hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\n` + sh.fragmentShader.replace('#include <opaque_fragment>', `{
      vec3 v=normalize(vCar-cameraPosition),n=inverseTransformDirection(normal,viewMatrix),r=reflect(v,n);float F=.03+.5*pow(1.-max(0.,dot(-v,n)),4.5);
      vec3 env=mix(mist*.95,mist*vec3(.2,.3,.5),smoothstep(.0,.45,r.y));
      for(int i=0;i<3;i++){float far=17.-float(i)*4.5,sd=sign(r.x),t=(far*sd-(vCar.x+${LANE.toFixed(2)}))/(abs(r.x)<.001?.001*sd:r.x),s=mod(D-(vCar.z+r.z*t),4000.)/3.6+float(i)*.37,id=floor(s),h=5.+6.*hh(vec2(id,sd+float(i)*3.)),y=(vCar.y+r.y*t)/h,w=(1.-y)*.52*smoothstep(.0,.1,y)+.03;
        float m=smoothstep(w+.16,w-.16,abs(fract(s)-.5))*step(y,1.)*exp(-t*.016);env=mix(env,mix(vec3(.012,.018,.012),vec3(.09,.03,.008),step(.72,hh(vec2(id,sd+9.)))),m*.6);}
      outgoingLight+=env*F;}
      #include <opaque_fragment>`);
  });
  const chapa = carMaterials(0x2b4148).paint; chapa.roughness = 0.5; shine(chapa); shine(chapa.userData.simple);
  { const b = new THREE.Group(), parts = bonnet(); b.position.set(0, -0.028, -0.39); b.scale.x = 1.06; car.add(b); put(parts.paint, chapa, 0, 0, 0, b); put(parts.dark, own(0x050607), 0, 0, 0, b); put(parts.chrome, chrome, 0, 0, 0, b); }
  // Rejilla al pie del parabrisas
  put(sheet(40, 4, (u, v) => { const x = (0.5 - u) * 1.8; return { p: [x, 0.874 + 0.016 * (1 - (x / 0.87) ** 2) - 0.006 * Math.sin(v * Math.PI), -1.105 - v * 0.105], uv: [u * 8, v] }; }), plastic);
  put(new THREE.PlaneGeometry(1.84, 0.24), own(0x0a0a0b), 0, 0.768, -1.108); // lo que tapa el hueco entre el vidrio y el tablero
  { const g = new THREE.BoxGeometry(0.0045, 0.004, 0.06), im = new THREE.InstancedMesh(g, own(0x020303), 96), m = new THREE.Matrix4(); for (let i = 0; i < 96; i++) { const x = (i - 47.5) * 0.0152; im.setMatrixAt(i, m.makeTranslation(x, 0.8725 + 0.016 * (1 - (x / 0.87) ** 2), -1.158)); } im.frustumCulled = false; car.add(im); }
  // Limpiaparabrisas: eje, brazo, escobilla con sus puentes y la goma, apoyados en el vidrio
  { const G = (x, s, o = 0) => [x, 0.888 + 0.61 * s + 0.79 * o, -1.1 + 0.78 * s - 0.61 * o], metalM = own(0x1c1e20);
    for (const [px, a, b] of [[-0.1, -0.7, -0.17], [0.5, -0.05, 0.44]]) {
      const at = (t) => [mix(a, b, t), 0.066 - 0.03 * t], P = (t, o) => G(...at(t), o); cord([P(0, 0.004), P(0.5, 0.004), P(1, 0.004)], 0.0032, trim, 20, 5); cord([P(0.02, 0.011), P(0.5, 0.013), P(0.98, 0.011)], 0.0026, metalM, 20, 5);
      for (const t of [0.14, 0.38, 0.62, 0.86]) cord([P(t - 0.09, 0.009), P(t, 0.018), P(t + 0.09, 0.009)], 0.0022, metalM, 8, 5);
      cord([G(px, -0.012, 0.022), G(mix(px, at(0.5)[0], 0.3), 0.004, 0.03), P(0.5, 0.021)], 0.0052, metalM, 16, 7); put(new THREE.CylinderGeometry(0.012, 0.015, 0.026, 16), metalM, ...G(px, -0.012, 0.014)); put(new THREE.SphereGeometry(0.009, 12, 8), trim, ...G(px, -0.012, 0.032)); } }

  // Tablero: una sola pieza curva, con el lomo de los relojes y la caída hacia las rodillas
  const face = profile([[0.868, -1.12], [0.892, -1.03], [0.905, -0.93], [0.906, -0.82], [0.897, -0.735], [0.872, -0.69], [0.84, -0.684], [0.79, -0.672], [0.72, -0.668], [0.64, -0.672], [0.56, -0.695], [0.49, -0.75], [0.45, -0.84]]);
  const dashAt = (u, v) => { const x = (u - 0.5) * 1.68, p = face(v), a = Math.abs(x), hood = gauss(x + 0.38, 0.2) ** 0.8, top = smooth(0.02, 0.16, v) * smooth(0.43, 0.36, v), console = smooth(0.2, 0.15, a) * smooth(0.36, 0.5, v), knee = smooth(0.55, 0.75, v) * smooth(0.25, 0.5, x) * smooth(0.82, 0.6, x);
    return { p: [x, p.y + 0.03 * hood * top - 0.02 * (a / 0.84) ** 6 + 0.008 * smooth(0.2, 0.3, x) * top * smooth(0.8, 0.6, x), p.z + 0.035 * console + 0.012 * knee - 0.05 * (a / 0.84) ** 4 * smooth(0.3, 0.45, v)], uv: [x * 6, v * 4.6], c: mix(1, 0.62, smooth(0.33, 0.42, v)) * (1 - 0.35 * smooth(0.8, 1, v)) * (0.6 + 0.4 * smooth(0, 0.13, v)) * (1 - 0.45 * gauss(v - 0.285, 0.004)) }; }; put(sheet(150, 110, dashAt), soft);
  // Arriba del tablero: salidas del desempañador, parlantes y la costura a lo largo
  { const on = (x, v, o = 0) => { const p = dashAt(x / 1.68 + 0.5, v).p; return [p[0], p[1] + o, p[2]]; }, dots = (g, m, list) => { const im = new THREE.InstancedMesh(g, m, list.length), M = new THREE.Matrix4(); list.forEach((p, i) => im.setMatrixAt(i, M.makeTranslation(...p))); im.frustumCulled = false; car.add(im); }, black = own(0x030303), slats = [];
    for (const [a, b] of [[-0.66, -0.12], [-0.06, 0.06], [0.12, 0.66]]) { put(sheet(30, 3, (u, v) => ({ p: on(mix(a, b, u), mix(0.135, 0.105, 1 - v), 0.0018) })), black); cord([on(a, 0.105, 0.002), on((a + b) / 2, 0.104, 0.002), on(b, 0.105, 0.002), on(b, 0.135, 0.002), on((a + b) / 2, 0.136, 0.002), on(a, 0.135, 0.002), on(a, 0.105, 0.002)], 0.0028, trim, 60, 6); for (let x = a + 0.012; x < b; x += 0.012) slats.push(on(x, 0.12, 0.003)); }
    dots(new THREE.BoxGeometry(0.0022, 0.004, 0.034), trim, slats);
    const holes = []; for (const x of [-0.7, 0.7]) { put(new THREE.CylinderGeometry(0.052, 0.056, 0.006, 40), plastic, ...on(x, 0.215, 0.002)).rotation.x = -0.02; for (let i = 0; i < 130; i++) { const a = i * 2.39996, q = 0.0042 * Math.sqrt(i); holes.push([x + Math.cos(a) * q, on(x, 0.215)[1] + 0.0052, on(x, 0.215)[2] + Math.sin(a) * q]); } } dots(new THREE.CylinderGeometry(0.0013, 0.0013, 0.0012, 6), black, holes);
    const thread = []; for (let x = -0.79; x < 0.79; x += 0.0105) for (const v of [0.277, 0.293]) thread.push(on(x, v, 0.0006)); dots(new THREE.CapsuleGeometry(0.0009, 0.0055, 2, 5).rotateZ(Math.PI / 2), own(0x9a8260), thread); }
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

  const mirror = createMirrors(LANE, renderer, scene);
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
  { const g = new THREE.Group(), W = 0.124, H = 0.037, N = 4.2, E = 2 / N; g.position.set(0, 1.4, -0.35); g.rotation.set(0.09, -0.2, 0, 'YXZ'); car.add(g);
    // Carcasa con lomo, labio redondeado y el vidrio hundido adentro
    put(tube([[-0.03, 0.2, 0.3], [-0.028, 0.5, 0.6], [-0.021, 0.8, 0.86], [-0.008, 0.96, 0.98], [0.005, 1.01, 1.03], [0.01, 1.005, 1.02], [0.012, 0.985, 0.97], [0.01, 0.968, 0.915], [0.004, 0.96, 0.9]].map(([z, a, b]) => ({ p: [0, 0, z], d: [0, 0, 1], r: [W * a, H * b], e: N, out: [0, 1, 0] })), { n: 40, seg: 72, uv: [6, 2] }), plastic, 0, 0, 0, g);
    const w = W * 0.967, h = H * 0.915, pts = Array.from({ length: 96 }, (_, i) => { const a = (i / 96) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return new THREE.Vector2(Math.sign(c) * Math.abs(c) ** E * w, Math.sign(s) * Math.abs(s) ** E * h); }), glass = new THREE.ShapeGeometry(new THREE.Shape(pts)), q = glass.attributes.position, uv = glass.attributes.uv; for (let i = 0; i < q.count; i++) uv.setXY(i, q.getX(i) / w / 2 + 0.5, q.getY(i) / h / 2 + 0.5); mesh(glass, mirror.side(0), 0, 0, 0.0065, g);
    put(rb(0.026, 0.016, 0.008, 0.003), trim, 0, -H - 0.006, -0.004, g).rotation.x = 0.3; // palanquita de día y noche
    put(new THREE.SphereGeometry(0.0125, 20, 14), trim, 0, 0.008, -0.034, g);
    // Brazo con rótula, agarrado al techo
    put(tube([[1.408, -0.383, 0.0075, 0.0075], [1.432, -0.388, 0.0085, 0.007], [1.468, -0.384, 0.01, 0.0065], [1.5, -0.366, 0.015, 0.008], [1.516, -0.348, 0.024, 0.012]].map(([y, z, a, b]) => ({ p: [0, y, z], d: [0, 1, 0.25], r: [a, b], e: 2.5 })), { n: 24, seg: 24, uv: [1, 3] }), plastic); put(rb(0.062, 0.012, 0.05, 0.005), plastic, 0, 1.516, -0.335).rotation.x = 0.1; }
  const tree = new THREE.Group(); tree.position.set(0, 1.366, -0.372); car.add(tree); part(new THREE.CylinderGeometry(0.0007, 0.0007, 0.068, 6), own(0xcfc6a8), 0, -0.033, 0.001, 0, tree);
  { const half = [[0.0, 0.064], [0.007, 0.05], [0.017, 0.037], [0.0105, 0.038], [0.0175, 0.022], [0.0265, 0.011], [0.0165, 0.0125], [0.0245, -0.003], [0.0345, -0.0165], [0.02, -0.0145], [0.0065, -0.0165], [0.007, -0.03]], s = new THREE.Shape([...half, ...half.slice(1).reverse().map(([x, y]) => [-x, y])].map((p) => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: 0.0016, bevelEnabled: true, bevelSize: 0.0007, bevelThickness: 0.0006, bevelSegments: 2 }), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.072 + 0.5, (p.getY(i) + 0.032) / 0.098); part(g, own(0xffffff, { map: T.airPine() }), 0, -0.13, 0, 0, tree); cord([[0, -0.066, 0.001], [0.0025, -0.071, 0.001], [0, -0.075, 0.001], [-0.0025, -0.071, 0.001], [0, -0.066, 0.001]], 0.0006, own(0xcfc6a8), 16, 5, tree); }

  // Tablero encendido, reloj y teléfono
  const screen = (w, h, pw, ph, x, y, z, rx, ry = 0) => { const [c, g] = T.canvas(pw, ph), t = T.tex(c), m = part(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, fog: false }), x, y, z, rx); m.rotation.set(rx, ry, 0, 'YXZ'); return { g, t, m, w: pw, h: ph }; };
  const cluster = screen(0.34, 0.1, 1024, 300, -0.38, 0.925, -0.684, -0.12), clock = screen(0.12, 0.04, 192, 64, 0, 0.8, -0.634, -0.05), phone = screen(0.074, 0.15, 256, 520, 0.005, 0.99, -0.6, -0.22, -0.3);
  { const b = part(rb(0.084, 0.162, 0.01, 0.005), trim, 0.005, 0.989, -0.607); b.rotation.copy(phone.m.rotation); part(new THREE.CylinderGeometry(0.008, 0.012, 0.12, 8), trim, 0.005, 0.9, -0.64, 0.2); }
  cluster.m.material.color.setScalar(1.7);
  const dial = (g, x, label, v, max, step) => {
    const C = 84, A = (k) => Math.PI * (0.8 + k * 1.4), at = (k, r) => [x + Math.cos(A(k)) * r, C + Math.sin(A(k)) * r]; let q = g.createRadialGradient(x, C, 8, x, C, 78); q.addColorStop(0, '#241a10'); q.addColorStop(0.75, '#17120c'); q.addColorStop(1, '#0a0a0a'); g.fillStyle = q; g.beginPath(); g.arc(x, C, 77, 0, 7); g.fill(); g.strokeStyle = '#5b5348'; g.lineWidth = 2; g.stroke();
    g.lineCap = 'butt'; const n = max / step; for (let i = 0; i <= n * 4; i++) { const big = i % 4 === 0; g.strokeStyle = big ? '#fff0cf' : '#b9a67e'; g.lineWidth = big ? 3 : 1.4; g.beginPath(); g.moveTo(...at(i / n / 4, big ? 59 : 65)); g.lineTo(...at(i / n / 4, 71)); g.stroke(); }
    g.fillStyle = '#fff0cf'; g.font = '700 14px "National Park", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i <= n; i++) g.fillText(String(i * step), ...at(i / n, 46)); g.fillStyle = '#c9b48a'; g.font = '600 12px "National Park", sans-serif'; g.fillText(label, x, C + 26); g.textBaseline = 'alphabetic';
    const k = Math.min(1, v / max); g.lineCap = 'round'; g.strokeStyle = '#ff5a26'; g.lineWidth = 4; g.beginPath(); g.moveTo(...at(k, -13)); g.lineTo(...at(k, 62)); g.stroke(); g.fillStyle = '#0c0c0d'; g.beginPath(); g.arc(x, C, 9, 0, 7); g.fill(); g.strokeStyle = '#4b443a'; g.lineWidth = 1.5; g.stroke(); };
  const gauge = (g, y, a, b, v) => { g.strokeStyle = '#b9a67e'; g.lineWidth = 2; g.beginPath(); g.arc(256, y, 24, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); g.fillStyle = '#e8d6ac'; g.font = '700 11px "National Park", sans-serif'; g.textAlign = 'center'; g.fillText(a, 230, y + 4); g.fillText(b, 282, y + 4); const t = Math.PI * (1.15 + 0.7 * v); g.strokeStyle = '#ff5a26'; g.lineWidth = 3; g.beginPath(); g.moveTo(256, y); g.lineTo(256 + Math.cos(t) * 22, y + Math.sin(t) * 22); g.stroke(); };
  const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function screens(speed) {
    let { g, t } = cluster; g.setTransform(2, 0, 0, 2, 0, 0); g.fillStyle = '#08090a'; g.fillRect(0, 0, 512, 150); dial(g, 130, 'km/h', speed * 3.6, 160, 20); dial(g, 382, 'rpm x100', 9 + speed * 1.05, 70, 10); gauge(g, 48, 'E', 'F', 0.62); gauge(g, 88, 'C', 'H', 0.45); g.fillStyle = '#e8d6ac'; g.font = '600 12px monospace'; g.fillText('218' + String(604 + Math.floor(D / 1000)), 256, 122); g.fillStyle = '#7ff09a'; g.beginPath(); g.moveTo(249, 131); g.lineTo(263, 131); g.lineTo(256, 141); g.fill(); t.needsUpdate = true;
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
    const b = createBody(kind); b.firstPerson(true); b.open(); b.sit(); b.group.position.set(-0.38, kind === 'mina' ? 0.43 : 0.4, -0.08); b.group.rotation.y = Math.PI; scene.add(b.group); b.group.visible = false; b.meshes.metal.visible = false;
    // Dónde va cada muñeca, colgada del volante: el aro cruza la palma y los dedos lo rodean por adelante
    const rim = onRod(0.0152), size = b.handSize, grips = [-1, 1].map((k) => { // k: -1 izquierda, 1 derecha
      const a = k > 0 ? 0.42 : Math.PI - 0.42, N = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), T = new THREE.Vector3(-Math.sin(a) * k, Math.cos(a) * k, 0), f = N.clone().multiplyScalar(-0.5).add(new THREE.Vector3(0, 0, -0.86)).normalize(), palm = T.clone().cross(f).multiplyScalar(k), up = f.clone().negate(), h = new THREE.Object3D();
      h.position.copy(N).multiplyScalar(R).addScaledVector(T, -rim.at.x * size).addScaledVector(f, rim.at.y * size).addScaledVector(palm, -rim.at.z * size); h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(palm), up, palm)); wheel.add(h); return h;
    }); const hold = grips.map(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), k: 1, pose: rim.pose, bend: 0.8 })); b.hold({ L: hold[0], R: hold[1], out: 0.75 }); b.settle(); return { b, grips, hold };
  }); let who = drivers[0];

  /* Luces */
  const hemi = new THREE.HemisphereLight(0xb9a7a8, 0x3a2f26, 1), sunLight = new THREE.DirectionalLight(0xff9a55, 1); scene.add(hemi, sunLight);
  const lamps = new THREE.SpotLight(0xfff0d2, 0, 90, 0.64, 0.9, 1); lamps.position.set(0, 0.62, -2.75); lamps.target.position.set(0, -0.6, -30); scene.add(lamps, lamps.target);
  mirror.lights(hemi, sunLight);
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
      who = drivers[girl ? 0 : 1]; for (const d of drivers) { const on = d === who; d.b.group.visible = on; }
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
      for (const o of things) { const z = D - o.at; o.g.position.z = z; o.g.visible = z > -230 && z < (o.g === figure ? 75 : 12); }
      // Cuando quedó atrás, en los espejos ya no está en el pasto: está parada en el medio de la ruta
      { const back = figure.position.z > 15; other.group.position.x = back ? LANE * 0.55 : 5.3; other.group.position.y = back ? 0.03 : height(5.3) - 0.05; } if (figure.visible) { const near = smooth(45, 12, Math.abs(figure.position.z)); other.pose({ t, nod: 0.1 }); other.group.rotation.y = Math.atan2(LANE - 0.38 - other.group.position.x, -figure.position.z); other.joints.head.rotation.z = 0.45 * near; other.joints.foR.rotation.x = -0.25 * near; }
      oncoming.forEach((g, i) => { const gap = (time - MEET[i]) * (speed + 16), z = gap > 0 ? gap * 0.62 : gap; g.visible = z > -220 && z < 135; g.position.set(-LANE, 0.05, z); });
      // Curvas: el horizonte gira, el volante acompaña
      const head = Math.atan(der(WAVES.x, D, 1)), curve = der(WAVES.x, D, 2); sky.rotation.y = head; ridges.forEach((r) => { r.rotation.y = head; });
      wheel.rotation.z = -curve * 62 * smooth(0, 6, speed) + Math.sin(t * 1.3) * 0.012 * on + Math.sin(t * 9) * 0.02 * rough * smooth(0, 6, speed) * on;
      car.updateMatrixWorld(true); who.grips.forEach((h, i) => { h.getWorldPosition(who.hold[i].p); h.getWorldQuaternion(who.hold[i].q); }); who.b.hold({ L: who.hold[0], R: who.hold[1], out: 0.75 });
      const shake = (0.0012 + rough * 0.0055) * smooth(0, 9, speed) * on, brake = smooth(ev.brake, ev.brake + 1.6, time) * (1 - smooth(ev.brake + 2.8, ev.brake + 3.8, time)) * on;
      camera.position.set(-0.38 + curve * 3 * on, 1.2 + Math.sin(t * 13) * shake + Math.sin(t * 21.7) * shake * 0.6, 0.02 - brake * 0.05);
      camera.rotation.set(pitch - 0.045 - brake * 0.05 + Math.sin(t * 17) * shake * 0.7, yaw, -curve * 6 * on + Math.sin(t * 11) * shake * 0.8, 'YXZ');
      tree.rotation.z = (Math.sin(t * 2.1) * (0.06 + rough * 0.14) * smooth(0, 5, speed) + curve * 40) * on; tree.rotation.x = (Math.sin(t * 2.7) * 0.05 + brake * 0.4) * on;
      // Se va haciendo de noche
      const k = time / total, day = 1 - 0.62 * smooth(0.12, 1, k); heaven.set(day); heaven.haze(scene.fog, 0.05 + 0.13 * (day - 0.38) / 0.62, NIGHT, day, 0.1 + 0.5 * (day - 0.38) / 0.62, head); scene.fog.density = 0.0075 + 0.004 * k + 0.004 * rough;
      mirror.update(D, der(WAVES.x, D, 2), rough, day, scene.fog.color, heaven.tint.side); behind.value.set(1, der(WAVES.x, D, 2)); mirror.look([...oncoming.filter((g) => g.visible && g.position.z > 1), ...(figure.visible && figure.position.z > 1 ? [figure] : [])], figure); behind.value.x = 0; ridges.forEach((r, i) => r.material.color.setRGB(...heaven.tint.side.map((x) => x * (i ? 0.02 : 0.04) * day)));
      hemi.intensity = 1.1 + 6.2 * (day - 0.38); sunLight.intensity = Math.max(0, day - 0.4) * 6; sunLight.position.set(-0.42, 0.28, -0.9).applyAxisAngle(up, head);
      lamps.intensity = 62 * smooth(0.3, 0.34, k); dash.intensity = 0.006 + 0.02 * k; beamM.color.set(0xfff0d0).multiplyScalar(2.4);
      if (Math.abs(time - drawn) > 0.3) { drawn = time; screens(speed); }
    },
  };
}
