// La casa por dentro: materiales, luces, puertas, la lista y caminar entre los tres pisos.
import * as THREE from 'three';
import * as I from './paint.js';
import { drawing } from './drawings.js';
import * as T from '../textures.js';
import { pbr } from '../pbr.js';
import { createBody } from '../body.js';
import { createWalker } from '../walk.js';
import { createBuilder } from './build.js';
import { createPlan, groundAt, UP, DOWN, X0, X1 } from './plan.js';
import { furnish } from './furniture.js';
import { createChores } from './chores.js';

const C = THREE.Color, smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

function materials() {
  const v = { vertexColors: true }, wood = (name, color, size, o) => { const m = pbr(name, { color, ...v, ...o }); m.userData.size = size; return m; };
  const std = (color, roughness = 0.6, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...v, ...o }), map = (t, size, o = {}) => { const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, ...v, ...o }); if (size) m.userData.size = size; return m; }, glow = (color, k = 1, o = {}) => { const m = new THREE.MeshBasicMaterial({ color: new C(color).multiplyScalar(k), ...o }); m.userData.noShadow = true; m.userData.glow = m.color.clone(); return m; };
  const two = { side: THREE.DoubleSide }, M = {
    floor: wood('planks', 0xad845f, 1.25, { roughness: 0.72 }), floorUp: wood('planks', 0xa68463, 1.1, { roughness: 0.78 }), wall: wood('boards', 0xd3a67a, 1.5), log: wood('timber', 0xc79a6c, 1.15, { roughness: 0.8 }), chink: wood('plaster', 0xb3a184, 1.4, { normal: 0.5 }), plank: wood('bead', 0x6a4c38, 1.1), whitePlank: wood('bead', 0xe2ddcc, 1.1, { normal: 0.7 }), ceil: wood('planks', 0xb58e68, 1.5), beam: wood('timber', 0x805e43, 1.7), dark: wood('grain', 0x704c36, 1.9, { roughness: 0.75 }), trim: wood('grain', 0xa67c57, 1.8), wainscot: wood('bead', 0x8b6347, 1.0, { roughness: 0.8 }), beadboard: wood('bead', 0xd6d1be, 0.72, { normal: 0.7 }), wood: wood('grain', 0x9a6f4e, 1.6, { roughness: 0.7 }), table: wood('grain', 0x8e6245, 1.3, { roughness: 0.6 }), step: wood('grain', 0x9c7454, 1.7, { roughness: 0.7 }), whiteWood: wood('grain', 0xe4ded0, 2.2, { normal: 0.5 }), cupboard: wood('grain', 0x839788, 2.4, { normal: 0.5 }), counter: wood('grain', 0xb5906b, 1.2, { roughness: 0.65 }), old: wood('slats', 0x786756, 1.5), toybox: wood('grain', 0x647f89, 1.8, { normal: 0.6 }),
    stone: wood('stone', 0xe6dfd0, 1.7), dirt: wood('dirt', 0x9a8068, 2.2), cream: wood('plaster', 0xe8dcbc, 2, { normal: 0.35 }), ceilCellar: wood('planks', 0xa08468, 1.5), white: wood('plaster', 0xf0ead8, 1, { normal: 0.3 }), leather: wood('leather', 0x9a5230, 0.5, { roughness: 0.72 }), wool: wood('cotton', 0xffffff, 0.35), velvet: wood('cotton', 0x8f8152, 0.4), knit: wood('knit', 0xffffff, 0.5), knit2: wood('knit', 0xb9a888, 0.5, two), cloth: std(0xffffff, 0.75), sheet: wood('cotton', 0xf2ead8, 0.5), linen: wood('cotton', 0xd9ccaa, 0.4), carpet: wood('cotton', 0x8c3028, 0.3), fur: wood('cotton', 0xffffff, 0.12), bark: wood('bark', 0xe0c8a8, 0.5), rust: wood('metal', 0xb08468, 1.6, { metalness: 0.3 }),
    paperHall: map(I.wallpaper('#66694c', '#454d35', '#8d8156', '#7d7b58', 8), 1.6), paperDining: map(I.wallpaper('#2f4038', '#48594a', '#7e6b4a', '#5f6d54', 8), 1.6), paperKids: map(I.wallpaper('#b3b29c', '#8a9a88', '#b58470', '#8f9a86', 8), 1.4), paperParents: map(I.wallpaper('#7d5f4c', '#5c4537', '#9c7c60', '#91745a', 8), 1.6), tile: map(I.tiles('#cdd2bd', '', '#8b8a76'), 0.6, { roughness: 0.35 }), tileFloor: map(I.tiles('#c9c5b0', '#4a564c', '#5a5848', 4, true), 0.9, { roughness: 0.45 }), kitchenFloor: map(I.tiles('#beb291', '#8a503a', '#4e3c2c', 4, true), 1.3, { roughness: 0.5 }), cab: map(I.brushed('#8fa389'), 0.7, { roughness: 0.52 }), butcher: map(I.butcher(), 0.62, { roughness: 0.5 }), azulejo: map(I.azulejos(), 0.9, { roughness: 0.22 }), guarda: std(0x4d6a58, 0.3), terracota: std(0xa9603c, 0.8), leaf: std(0x5c7a3c, 0.75), paperKitchen: map(I.wallpaper('#d9cca4', '#a9ab84', '#b06a4c', '#93a079', 8), 1.2), weave: map(I.weave(), 0.3), tweed: map(I.plaid('#5d5138', [[0.1, 0.2, '#3c3a28', 0.5], [0.6, 0.12, '#7a3a26', 0.5], [0.45, 0.03, '#b59a62', 0.55], [0.85, 0.03, '#b59a62', 0.4]]), 0.34, { roughness: 0.95 }), gingham: map(I.plaid('#cfc3a2', [[0, 0.25, '#8a3226', 0.55], [0.5, 0.25, '#8a3226', 0.55]]), 0.13, { roughness: 0.95, side: THREE.DoubleSide }), blanket: map(I.plaid('#7a2a20', [[0, 0.3, '#1f1c1a', 0.6], [0.6, 0.12, '#1f1c1a', 0.6], [0.45, 0.02, '#c9b27a', 0.7]]), 0.4, { roughness: 1, side: THREE.DoubleSide }), braid: map(I.braid(['#7a3b2c', '#b09a6c', '#3f5360', '#6a6a48', '#a88a5a']), 0, { roughness: 1, alphaTest: 0.5 }), quilt1: map(I.quilt(['#6b8390', '#c9b98e', '#8a4a3a', '#3f5866', '#a58a5c']), 0.8, two), quilt2: map(I.quilt(['#9a5a44', '#d0bd90', '#6d7a52', '#b98a4a', '#7a3e34']), 0.8, two), quilt3: map(I.quilt(['#54382c', '#8e6f4c', '#6a4636', '#a68a5e', '#3e2c26']), 0.9), runner: map(I.stripes('#b7a47c', '#7a2e24'), 0, { roughness: 0.95 }), runnerUp: map(I.rug(440, 2200, '#2e3b40', '#5a2a22', '#a58b58', '#45565a'), 0, { roughness: 0.96, alphaTest: 0.5 }), mat: map(I.stripes('#8a7a5a', '#4a3a2a'), 0, { roughness: 1 }), landscape: map(I.landscape(), 0, { roughness: 0.45 }), clock: map(I.clock(), 0, { roughness: 0.3 }), crayon1: map(drawing(4), 0), crayon2: map(drawing(2), 0), draw1: map(drawing(1), 0), draw3: map(drawing(3), 0), mirror: map(I.mirrorFog(), 0, { roughness: 0.12, metalness: 0.2 }),
    tally: map(I.tally(), 0, { transparent: true, depthWrite: false }), web: map(I.web(), 0, { transparent: true, depthWrite: false, ...two }), curtain: map(T.curtain(), 0, { color: 0xb59a72, ...two }), curtainGreen: map(T.curtain(), 0, { color: 0x6b7d60, ...two }), curtainKids: map(T.curtain(), 0, { color: 0xc0a08a, ...two }), shower: map(T.curtain(), 0, { color: 0xd8d8c4, ...two }),
    iron: std(0x3b3936, 0.52, 0.35), cast: std(0x55524d, 0.6, 0.15), board: wood('grain', 0xc9935f, 0.9, { roughness: 0.55 }), brass: std(0xb08a4a, 0.35, 0.75), wire: std(0xb08a4a, 0.4, 0.6), chrome: std(0xb9bcba, 0.22, 0.85), silver: std(0xcfcabd, 0.3, 0.4), copper: std(0xb8714a, 0.46, 0.62), china: std(0xe9e4d4, 0.22, 0, two), chinaBlue: std(0x7f95a2, 0.25, 0, two), chinaDark: std(0x9a978a, 0.3), blue: std(0x4a6478, 0.3), ceramicBrown: std(0x6b4a30, 0.3), enamel: std(0x35483f, 0.3, 0.1, two), cream2: std(0xcfc6a4, 0.28, 0.05), antler: std(0xa8946c, 0.6), hide: wood('cotton', 0xc09468, 0.2), herb: std(0x5a5f38, 1), herb2: std(0x7a5a48, 1), fridge: std(0xd6d2b8, 0.3), bakelite: std(0x231c18, 0.25), rubber: std(0xffffff, 0.35), paint: std(0xffffff, 0.45), paper: std(0xd9cfb4, 0.95), soot: std(0x15110e, 0.98), black: std(0x0b0a09, 0.7, 0, two), wax: std(0xe4d8b4, 0.5), candle: std(0xe4d8b4, 0.5), eggs: std(0xd8b48c, 0.6), dolls: std(0xd9b896, 0.4), bread: std(0x9a6632, 0.8), cut: std(0xb98d58, 0.9), tv: std(0x4a3222, 0.45), screen: std(0x1c2421, 0.12), redPaint: std(0x8a2a20, 0.45, 0.2), carton: std(0x9a7a50, 0.95), roofToy: std(0x7a3428, 0.7), windowToy: std(0x3c4a50, 0.3), portHole: std(0x20282a, 0.12),
    jar: std(0xffffff, 0.12, 0, { transparent: true, opacity: 0.82 }), glass: std(0xdfe6e2, 0.06, 0, { transparent: true, opacity: 0.22, depthWrite: false, ...two }), pane: glow(0x5f6c70, 0.35, { transparent: true, opacity: 0.1, depthWrite: false, ...two }),
    shade: glow(0xffc98a, 0.95, two), shadeGreen: glow(0x7fae7c, 0.7, two), shadeRed: glow(0xf0a070, 0.8, two), bulb: glow(0xffe0a8, 3.4), ember: glow(0xffffff, 1.1, { map: I.embers() }), emberGlass: glow(0xffffff, 1.2, { map: I.embers() }), emberHot: glow(0xff6a1c, 2.2) };
  for (const [k, n] of [['whiteWood', 2.6], ['beadboard', 2.5], ['cupboard', 1.35], ['whitePlank', 1.9], ['white', 1.5], ['board', 1.9]]) for (const m of [M[k], M[k].userData.simple]) m.color.multiplyScalar(n); // la madera pintada es más clara que la veta de abajo
  M.wire.userData.noShadow = M.candle.userData.noShadow = true; return M;
}

// Fuego: lengüetas dibujadas en planos cruzados
const flameMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, o: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float t,o;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec2 p=vec2(u.x*4.+o,u.y*2.6-t*1.9);float k=n(p)*.6+n(p*2.1+3.)*.3+n(p*4.3)*.15,x=abs(u.x-.5)*2.;float f=smoothstep(0.,.5,k+.28-u.y*1.02-x*x*.75)*smoothstep(0.,.07,u.y);vec3 c=mix(vec3(1.,.16,.015),vec3(1.,.72,.26),smoothstep(.35,.95,f));gl_FragColor=vec4(c*f*1.9,f);}` });

/* Luces de cada piso. Hay siete en total, siempre las mismas: al cambiar de piso se mudan. */
const L = {
  fire: { p: [-1.72, 0.7, -3.95], c: 0xff9450, i: 10, d: 7.5 }, lamp: { p: [-5.5, 1.62, -1.65], c: 0xffd3a2, i: 5, d: 7 }, desk: { p: [-5.05, 1.2, -7.85], c: 0xffd9ae, i: 2.4, d: 4.5 }, hall: { p: [0.84, 2.12, -3.05], c: 0xffd2a0, i: 5, d: 7 }, dining: { p: [3.95, 1.92, -2.0], c: 0xffd8ac, i: 3, d: 7 }, kitchen: { p: [4.4, 1.93, -6.15], c: 0xffdfba, i: 5.4, d: 6.5, k: 0.75 }, wc: { p: [-2.0, 1.85, -7.72], c: 0xffe6c8, i: 1.7, d: 3.4 }, stairs: { p: [0.92, 1.9, -7.35], c: 0xffd2a0, i: 2.6, d: 5 },
  up: { p: [-0.5, UP + 1.25, -1.3], c: 0xffd2a4, i: 4.4, d: 8 }, kids: { p: [3.75, UP + 1.0, -4.05], c: 0xffc898, i: 5, d: 7 }, bath: { p: [2.55, UP + 1.85, -5.1], c: 0xffe8cc, i: 2.8, d: 5 }, parents: { p: [-2.3, UP + 1.05, -7.9], c: 0xffcf9e, i: 7, d: 8.5 }, landing: { p: [0.2, UP + 2.2, -7.2], c: 0xffd8ae, i: 3, d: 5 },
  porch: { p: [0.95, 1.86, 0.52], c: 0xffc98e, i: 4.5, d: 6 }, bulb: { p: [3.85, DOWN + 1.8, -4.0], c: 0xffdcaa, i: 8.5, d: 8.5 }, boiler: { p: [5.1, DOWN + 0.5, -6.7], c: 0xff7a3c, i: 3, d: 3.8 },
}, SETS = { ground: ['fire', 'lamp', 'hall', 'dining', 'kitchen', 'up'], upper: ['up', 'kids', 'bath', 'parents', 'landing', 'hall'], cellar: ['bulb', 'boiler', 'kitchen', 'stairs'] };

export function createInterior({ renderer, onStep, body, yard }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.05, 120); scene.background = new C(0x020303);
  const M = materials(), live = {}, b = createBuilder(scene), plan = createPlan(b, M); furnish(b, M, plan, live);
  // El fondo: lo de afuera ya dibujado, pegado a la pantalla. Caminando por el patio trae también su profundidad, así un pino o la casa tapan lo que corresponde
  const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthFunc: THREE.AlwaysDepth, uniforms: { map: { value: null }, depth: { value: null }, deep: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D map,depth;uniform float deep;varying vec2 u;void main(){gl_FragColor=vec4(texture2D(map,u).rgb,1.);gl_FragDepth=deep>.5?texture2D(depth,u).r:1.;}' })); back.frustumCulled = false; back.renderOrder = -1e4; back.visible = false; back.userData.keep = true; scene.add(back);
  /* Las sombras son lo más caro de la casa: cada luz mira para los seis lados. Se rehacen solo las de las luces que están cerca de lo
     que cambió, de a una por cuadro, y cada una dibuja nada más que lo que tiene a su alcance */
  const queue = []; let casters = null; const stale = (l) => { if (l.userData.id && !queue.includes(l)) queue.push(l); };
  const touched = (at) => { for (const l of pool) if (l.userData.id && Math.abs(l.position.y - at.y) < 2.6 && Math.hypot(l.position.x - at.x, l.position.z - at.z) < l.distance * 0.62) stale(l); };
  const chores = createChores({ scene, camera, M, loose: live.loose, touched, yard });
  b.done(); const parts = scene.children.filter((m) => m.userData.floor !== undefined);

  /* Los chicos: el nene sentado en la alfombra del living, la nena parada entre las dos camas. Siguen con la cabeza a quien entra. */
  const kids = [{ id: 'nene', p: [-3.4, 0.012, -2.15], ry: 2.2 }, { id: 'nena', p: [3.76, UP, -2.95], ry: -0.5 }].map((k, i) => { const body = createBody(k.id); body.group.position.set(...k.p); body.group.rotation.y = k.ry; scene.add(body.group); body.group.visible = false; let ready = false; import('./ropa.js').then((m) => { body.wear(m.default[k.id]); ready = true; }); body.look = 0; body.up = 0; k.home = [k.p, k.ry];
    return { ...k, body, get p() { return k.p; }, get ry() { return k.ry; }, sit(p, ry) { k.at = !!p; [k.p, k.ry] = p ? [p, ry] : k.home; body.group.position.set(...k.p); body.group.rotation.y = k.ry; body.look = body.up = 0; body.relax(); this.head.set(k.p[0], k.p[1] + (i ? 1.05 : 0.6), k.p[2]); }, head: new THREE.Vector3(k.p[0], k.p[1] + (i ? 1.05 : 0.6), k.p[2]), move(dt, t, w) {
      const g = body.group, dx = w.x - k.p[0], dz = w.z - k.p[2], d = Math.hypot(dx, dz); g.visible = ready && Math.abs(w.y - k.p[1]) < 1.9; if (!g.visible) return; let a = Math.atan2(dx, dz) - k.ry; a = Math.atan2(Math.sin(a), Math.cos(a)); const see = Math.abs(w.y - k.p[1]) < 0.5 && d < 5.5 && Math.abs(a) < 2.3, e = 1 - Math.exp(-dt * 1.6);
      body.look += ((see ? Math.max(-1.25, Math.min(1.25, a)) : 0) - body.look) * e; body.up += ((see ? Math.max(-0.75, Math.min(0.1, -Math.atan2(w.y + 1.6 - (k.p[1] + (i ? 1.05 : 0.62)), Math.max(0.5, d)))) : i ? 0.05 : 0.42) - body.up) * e;
      body.pose({ t: t * 0.8 + i * 3 }); const J = body.joints; for (const [s, q] of [['L', 1], ['R', -1]]) J['up' + s].rotation.z += q * 0.13; if (k.at) body.chair(); else if (!i) body.floor(); J.neck.rotation.set((k.at ? (i ? -0.08 : -0.16) : i ? 0 : -0.12) + body.up * 0.35, body.look * 0.35, 0); J.head.rotation.set((k.at ? (i ? -0.1 : -0.26) : i ? 0 : -0.24) + body.up * 0.65, body.look * 0.65, see ? 0.1 * Math.sin(k.ry) : 0); const dart = 0.05 * Math.sin(Math.floor(t * 0.9) * 12.9); if (k.at) chores.kidEats(i, body, k.ry, t); body.gaze(see ? a - body.look + dart * 0.4 : dart * 2, see ? 0 : 0.12); } }; });
  plan.block(-3.72, -3.08, -2.48, -1.84); plan.block(3.5, 4.02, -3.2, -2.7, 'upper');

  /* Puertas */
  const doors = plan.doors.map((d) => {
    const root = new THREE.Group(), w = d.b - d.a, q = createBuilder(root), plank = d.kind === 'plank', wood = plank ? M.old : d.kind === 'front' ? M.wood : d.white ? M.whiteWood : M.dark; // bisagra en "a"; la hoja va hacia +x
    q.box(w - 0.035, d.h - 0.03, 0.042, wood, w / 2, d.h / 2, 0); for (const s of [-1, 1]) {
      const z = s * 0.024; if (plank || d.kind === 'front') { for (const y of [0.16, 0.5, 0.86]) q.box(w - 0.06, 0.12, 0.024, wood, w / 2, d.h * y, z, { along: 'x', r: 0.006 }); for (const y of [0.16, 0.86]) q.box(w * 0.62, 0.045, 0.008, M.iron, w * 0.33, d.h * y, z + s * 0.014, { r: 0.003 }); }
      else for (const [y, h] of [[0.27, 0.36], [0.72, 0.42]]) for (const x of [0.29, 0.71]) { q.box(w * 0.32, d.h * h, 0.014, wood, w * x, d.h * y, z, { r: 0.007 }); q.box(w * 0.22, d.h * h - 0.1, 0.014, wood, w * x, d.h * y, z + s * 0.007, { r: 0.007 }); }
      const y = Math.min(1.02, d.h * 0.52); q.box(0.045, 0.17, 0.008, M.brass, w - 0.075, y - 0.02, s * 0.036, { r: 0.004 }); q.cyl(0.009, 0.009, 0.05, M.brass, w - 0.075, y, s * 0.055, { rx: Math.PI / 2 }); q.ball(0.027, M.brass, w - 0.075, y, s * 0.08);
      if (d.id === 'cellar' && s > 0) { q.box(0.34, 0.036, 0.022, M.iron, w - 0.18, 1.32, 0.066, { r: 0.008 }); for (const x of [-0.27, -0.12]) q.box(0.04, 0.085, 0.032, M.iron, w + x, 1.32, 0.05, { r: 0.006 }); q.box(0.022, 0.08, 0.022, M.iron, w - 0.23, 1.29, 0.075); }
    } q.done(); for (const m of root.children) m.matrixAutoUpdate = true;
    const X = d.axis === 'x'; root.position.set(X ? d.a : d.at, d.y + 0.012, X ? d.at : d.a); root.rotation.y = X ? 0 : -Math.PI / 2; scene.add(root); // en las paredes "z" la hoja corre hacia +z
    return { ...d, root, base: root.rotation.y, open: 0, to: 0, wall: { s: d.s, y: d.level === 'cellar' ? [-9, -0.6] : d.level === 'ground' ? [-0.6, 1.5] : [1.5, 9] }, mid: new THREE.Vector3(X ? (d.a + d.b) / 2 : d.at, d.y + 1.0, X ? d.at : (d.a + d.b) / 2) };
  });

  const front = doors.find((d) => d.id === 'front'); chores.host = { frontOpen: () => front.open > 0.4, shutFront() { if (front.to) { front.to = 0; chores.host.gust?.(false); } } };

  /* Fuego, lista y luces */
  const flame = flameMat(), fire = new THREE.Group(); live.fire.m.decompose(fire.position, fire.quaternion, fire.scale); scene.add(fire); { const [x, y, z] = live.fire.at; for (const [dx, dz, ry, w, h] of [[0, 0, 0, 0.62, 0.6], [-0.1, 0.05, 0.5, 0.42, 0.46], [0.13, 0.04, -0.5, 0.42, 0.5]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flame); m.position.set(x + dx, y + h / 2 - 0.05, z + dz); m.rotation.y = ry; fire.add(m); } }
  const paperMat = new THREE.MeshStandardMaterial({ map: I.list(), roughness: 0.95, side: THREE.DoubleSide }), readMat = new THREE.MeshBasicMaterial({ map: paperMat.map, side: THREE.DoubleSide, color: 0xd8b98c }), list = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.292), paperMat), home = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, live.list.ry)), away = new THREE.Vector3(live.list.x, live.list.y, live.list.z); list.position.copy(away); list.quaternion.copy(home); list.receiveShadow = true; scene.add(list);
  // Lo que se lee: la lista y el recetario. held: cuánto subió a la mano
  const listArt = paperMat.map, listHome = away.clone(); chores.onList = (done) => { I.drawList(listArt.image, done); listArt.needsUpdate = true; }; scene.add(chores.page); chores.page.receiveShadow = true;
  const sheets = { list: { m: list, at: away, q: home, far: 0.29, held: 0, lit: paperMat, read: readMat, text: 'E para dejar la lista' }, book: { m: chores.page, at: chores.bookAt, q: chores.bookQ, far: 0.3, held: 0, lit: chores.bookMat, read: new THREE.MeshBasicMaterial({ map: chores.bookMat.map, side: THREE.DoubleSide, color: 0xd8b98c }), text: 'E para dejar el recetario' } }; for (const o of Object.values(sheets)) { o.m.position.copy(o.at); o.m.quaternion.copy(o.q); } let holding = null, dining = false;
  const hemi = new THREE.HemisphereLight(0xe2d6c4, 0x9a8468, 1); scene.add(hemi);
  const pool = Array.from({ length: 7 }, () => { const l = new THREE.PointLight(0xffffff, 0, 6, 1.35); l.castShadow = true; l.shadow.mapSize.setScalar(512); l.shadow.bias = -0.004; l.shadow.normalBias = 0.025; l.shadow.radius = 5; l.shadow.camera.near = 0.06; l.shadow.autoUpdate = false; l.userData = { id: null, k: 0 }; scene.add(l); return l; });
  const torch = new THREE.SpotLight(0xf6f3e2, 0, 22, 0.42, 0.75, 1.3), halo = new THREE.SpotLight(0xdfe6d6, 0, 14, 0.85, 1, 1.5); halo.target = torch.target; scene.add(torch, halo, torch.target);
  const level = () => (yard.out(walker.p) ? 'ground' : walker.p.y < -0.9 ? 'cellar' : walker.p.y > 1.75 ? 'upper' : 'ground'); let now = null;
  // En la planta baja la última se turna: el escritorio, la bajada al sótano o el baño, según por dónde andes
  const wanted = () => { const f = level(), p = walker.p, down = doors.find((d) => d.id === 'cellar'); return f === 'ground' ? [...SETS.ground, front.to || front.open > 0 ? 'porch' : p.x < -1 && p.z > -8.4 && !(p.z < -6.1 && p.x > -3.05) ? 'desk' : (down.open > 0 && p.x > 0.4) || (p.x > 0.4 && p.x < 1.45 && p.z < -5.2) ? 'stairs' : 'wc'] : SETS[f]; };
  const BOTH = ['hall', 'up', 'landing', 'stairs'], ball = new THREE.Sphere(); // las luces de la escalera alumbran dos pisos
  function redraw() {
    const l = queue.shift(); if (!l) return; if (!l.userData.id) return redraw(); casters ??= (() => { const a = []; scene.traverse((m) => { if (m.isMesh && m.castShadow) a.push(m); }); return a; })(); const y = l.position.y, f = y < -0.05 ? 0 : y < 2.9 ? 1 : 2, two = BOTH.includes(l.userData.id);
    for (const m of casters) { if (m.userData.held) { m.castShadow = false; continue; } if (m.userData.floor !== undefined && m.userData.floor !== f && !(two && m.userData.floor > 0)) { m.castShadow = false; continue; } if (m.isSkinnedMesh) { ball.center.setFromMatrixPosition(m.matrixWorld); ball.radius = 1.3; } else { const g = m.geometry; g.boundingSphere ?? g.computeBoundingSphere(); ball.copy(g.boundingSphere).applyMatrix4(m.matrixWorld); } m.castShadow = ball.center.distanceTo(l.position) < ball.radius + l.distance; }
    l.shadow.needsUpdate = true; l.userData.fresh = true;
  }
  function move(want) {
    now = want.join(); // las luces que siguen haciendo falta se quedan; las otras se mudan y se prenden de a poco
    const free = pool.filter((l) => !want.includes(l.userData.id)); for (const l of free) { l.userData.id = null; l.intensity = 0; l.userData.k = 0; }
    for (const id of want) if (!pool.some((l) => l.userData.id === id)) { const l = free.shift(), q = L[id]; l.userData.id = id; l.position.set(...q.p); l.color.set(q.c); l.distance = q.d; l.decay = q.k ?? 1.35; l.shadow.camera.far = q.d; l.userData.fresh = false; stale(l); }
  }

  /* Caminar */
  const near = [], walker = createWalker({ get walls() { return near; }, wood: (p) => (yard.out(p) ? yard.wood(p) : p.y > DOWN + 0.4), ground: (x, z) => (walker && yard.out({ x, z, y: walker.p.y }) ? yard.ground(x, z) : groundAt(x, z, walker ? walker.p.y : 0)), inside(p) { if (yard.out(p)) yard.keep(p); } }, onStep);
  const collect = () => { const y = walker.p.y; near.length = 0; if (y < 1.5 && (walker.p.z > -0.6 || walker.p.x < X0)) near.push(...yard.walls); for (const w of plan.walls) if (y >= w.y[0] && y < w.y[1]) near.push(w.s); for (const d of doors) if (d.open < 0.6 && y >= d.wall.y[0] && y < d.wall.y[1]) near.push(d.wall.s); };
  const v = new THREE.Vector3(), dir = new THREE.Vector3(), q0 = new THREE.Quaternion();
  const SPOTS = [
    ...doors.map((d) => ({ at: d.mid, far: 1.75, door: d })),
    { at: away, far: 1.9, id: 'list', text: 'E para leer la lista' }, { at: chores.bookAt, far: 1.9, id: 'book', text: 'E para leer la receta' }, ...kids.map((k) => ({ at: k.head, far: 1.9, id: k.id, kid: true, text: 'E para hablarle' })), { at: new THREE.Vector3(H(-0.84), 1.62, -4.98), far: 1.7, id: 'photos', text: 'E para mirar las fotos' }, { at: new THREE.Vector3(1.5, 1.5, -5.75), far: 1.5, id: 'phone', text: 'E para usar el teléfono' }, { at: new THREE.Vector3(6.2, DOWN + 0.95, -5.55), far: 2, id: 'tally', text: 'E para mirar la pared' },
  ];
  function H(x) { return x; }
  /* Lo que se alcanza de verdad: en el mismo piso, y sin una pared, una puerta cerrada ni un escalón en el medio */
  const crosses = (a, b, [x1, z1, x2, z2]) => { const dx = b.x - a.x, dz = b.z - a.z, ex = x2 - x1, ez = z2 - z1, d = dx * ez - dz * ex; if (Math.abs(d) < 1e-9) return false; const k = ((x1 - a.x) * ez - (z1 - a.z) * ex) / d, u = ((x1 - a.x) * dz - (z1 - a.z) * dx) / d; return k > 0 && k < 1 && u > 0 && u < 1; }, tip = new THREE.Vector3();
  function within(s) {
    const feet = walker.p.y, at = s.at; if (s.door ? Math.abs(s.door.y - feet) > 0.5 : at.y < feet - 0.75 || at.y > feet + 2.1) return false;
    const l = Math.hypot(at.x - camera.position.x, at.z - camera.position.z) || 1; tip.copy(camera.position).lerp(at, Math.max(0, 1 - 0.05 / l)); const hit = (w) => feet >= w.y[0] - 0.9 && feet < w.y[1] && crosses(camera.position, tip, w.s);
    return !plan.walls.some((w) => !w.low && hit(w)) && !doors.some((d) => d !== s.door && d.open < 0.35 && hit(d.wall));
  }
  function aimed() { if (dining || chores.busy) return null; if (holding) return { id: holding, text: sheets[holding].text }; camera.getWorldDirection(dir); let best = null, top = 0.86; for (const s of [...SPOTS, ...chores.spots]) { if (s.on && !s.on()) continue; if (s.door === front && front.open > 0.4 && (chores.hands || walker.p.z > -0.35)) continue; v.copy(s.at).sub(camera.position); if (s.door) v.y *= 0.35; const l = v.length(); if (l > s.far) continue; const k = v.normalize().dot(dir) + (l < 0.9 && s.door ? 0.12 : 0); if (k > top && within(s)) { top = k; best = s; } } if (!best) return null; if (best.door) return { ...best, id: best.door.id, text: best.door.to ? 'E para cerrar' : 'E para abrir' }; if (best.act) return { ...best, text: best.text() }; if (best.kid && chores.calling) return { ...best, text: chores.told(best.id) ? 'Ya va' : `E para avisarle a ${best.id === 'nene' ? 'Noah' : 'Emily'}` }; return best; }
  // Tecla E. Devuelve qué pasó, para el sonido y lo que dice el personaje
  function use() {
    const s = aimed(); if (!s) return null; if (sheets[s.id]) { holding = holding ? null : s.id; walker.release(); return { what: holding ? 'read' : 'drop', id: s.id }; } if (s.act) { s.act(); return { what: 'chore' }; } if (s.kid && chores.calling) { if (chores.told(s.id)) return null; chores.tell(s.id); return { what: 'call', id: s.id }; } if (!s.door) return { what: s.id };
    const d = s.door; if ((d === front && !d.to && chores.hands?.kind !== 'bag') || d.id === 'tunnel') return { what: d.id }; d.to = d.to ? 0 : 1; return { what: d.to ? 'open' : 'close', id: d.id };
  }

  let dazzle = 1, warned = false, was = false, wet = 0; const IN = [new C(0xe2d6c4), new C(0x9a8468)], NIGHT = [new C(0x9fb6c0), new C(0x242a24)], flick = (t) => 0.86 + 0.09 * Math.sin(t * 9.1) + 0.07 * Math.sin(t * 15.7 + 1) * Math.sin(t * 3.3);
  function shine(dt, t, reduced) {
    for (const l of pool) { const id = l.userData.id; if (!id) continue; if (l.userData.fresh) l.userData.k = Math.min(1, l.userData.k + dt * 2.2); const k = id === 'fire' || id === 'boiler' ? (reduced ? 1 : flick(t + (id === 'boiler') * 7)) : id === 'bulb' ? (reduced ? 1 : 0.96 + 0.04 * Math.sin(t * 13) * Math.sin(t * 2.3) - (Math.sin(t * 0.73) > 0.985 ? 0.55 : 0)) : 1; l.intensity = L[id].i * k * smooth(0, 1, l.userData.k) * (id === 'fire' ? 0.85 + 0.4 * chores.fire : 1); }
    hemi.intensity = level() === 'cellar' ? 1.1 : level() === 'upper' ? 2.3 : 1.9 - 1.05 * wet; hemi.color.lerpColors(IN[0], NIGHT[0], wet); hemi.groundColor.lerpColors(IN[1], NIGHT[1], wet); flame.uniforms.t.value = reduced ? 1 : t; if (!reduced) for (const m of [M.ember, M.emberGlass]) m.color.copy(m.userData.glow).multiplyScalar(0.7 + 0.35 * flick(t * 0.6));
  }
  /* Qué pedazo de pantalla ocupan las ventanas (y la puerta de entrada abierta) que se ven desde acá: null si no se ve ninguna */
  const holes = [...plan.windows, { axis: 'x', at: 0, c: 0.25, w: 0.9, H: 2.12, y: 1.06, door: true }], v4 = new THREE.Vector4(), pv = new THREE.Matrix4(), from = { x: 0, z: 0 };
  function onScreen(h, rect) {
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9, n = 0; for (const a of [-1, 1]) for (const e of [-1, 1]) { const q = h.c + (a * h.w) / 2; v4.set(h.axis === 'x' ? q : h.at, h.y + (e * h.H) / 2, h.axis === 'x' ? h.at : q, 1).applyMatrix4(pv); if (v4.w < 0.02) continue; n++; x0 = Math.min(x0, v4.x / v4.w); x1 = Math.max(x1, v4.x / v4.w); y0 = Math.min(y0, v4.y / v4.w); y1 = Math.max(y1, v4.y / v4.w); }
    if (!n) return false; if (n < 4) { x0 = y0 = -1; x1 = y1 = 1; } if (x0 >= 1 || y0 >= 1 || x1 <= -1 || y1 <= -1) return false; rect[0] = Math.min(rect[0], Math.max(-1, x0)); rect[1] = Math.min(rect[1], Math.max(-1, y0)); rect[2] = Math.max(rect[2], Math.min(1, x1)); rect[3] = Math.max(rect[3], Math.min(1, y1)); return true;
  }
  function clear(h) { // ¿hay alguna línea libre hasta el hueco?
    const c = camera.position, up = h.y > 2.9; for (let i = 0; i < 7; i++) { const q = h.c + (i / 6 - 0.5) * h.w * 0.94, X = h.axis === 'x' ? q : h.at, Z = h.axis === 'x' ? h.at : q, l = Math.hypot(X - c.x, Z - c.z) || 1, k = Math.max(0, 1 - 0.2 / l); from.x = c.x + (X - c.x) * k; from.z = c.z + (Z - c.z) * k; const hit = (w) => (up ? w.y[1] > 8 : w.y[0] > -1 && w.y[1] < 2) && crosses(c, from, w.s); if (!plan.walls.some((w) => !w.low && !w.see && hit(w)) && !doors.some((d) => d.open < 0.02 && d !== front && hit(d.wall))) return true; }
    return false;
  }
  function lookout() {
    const y = walker.p.y; if (y < -1.4) return null; pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert()); const r = [1, 1, -1, -1]; let any = false;
    for (const h of holes) { if (h.door ? front.open <= 0 || y > 2 : h.y > 2.9 ? y < 0.4 : y > 2.5) continue; if (clear(h) && onScreen(h, r)) any = true; } return any ? r : null;
  }
  return {
    lookout, get outdoors() { return yard.out(walker.p) && camera.position.z * (walker.p.x > X0 ? 1 : 0) > -0.02; },
    doorway() { pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert()); return camera.position.z > 0 && onScreen({ axis: 'x', at: 0, c: 0.25, w: 1.3, H: 2.4, y: 1.15 }, [1, 1, -1, -1]); },
    backdrop(rt, deep) { back.visible = !!rt; if (rt) { back.material.uniforms.map.value = rt.texture; back.material.uniforms.depth.value = rt.depthTexture; back.material.uniforms.deep.value = deep ? 1 : 0; } },
    // Afuera, del interior queda solo lo que llevás encima; y por la puerta se ve la casa sin vos
    only(fn) { const off = scene.children.filter((o) => o.visible && !o.isLight && !o.userData.keep); for (const o of off) o.visible = false; fn(); for (const o of off) o.visible = true; },
    without(fn) { const off = scene.children.filter((o) => o.visible && o.userData.keep); for (const o of off) o.visible = false; fn(); for (const o of off) o.visible = true; },
    glare() { const p = walker.p, d = Math.hypot(yard.can.x - p.x, yard.can.z - p.z) - 0.5, a = Math.atan2(-(yard.can.x - p.x), -(yard.can.z - p.z)) - p.yaw; const k = 0.1 + 0.9 * (Math.cos(a) > 0.5 ? smooth(0.2, 7, d) : 1); dazzle += ((yard.near ? 0.06 : 1) - dazzle) * (yard.near ? 0.5 : 0.04); return Math.min(k, Math.max(0.04, k * dazzle * (1 + 9 * (1 - dazzle) * smooth(0.8, 5, d)))); }, // de cerca, el contenedor no se quema
    scene, camera, walker, doors, kids, chores, use, aimed, get reading() { return !!holding; }, get dining() { return dining; }, get level() { return level(); }, M, pool,
    // La cena: los tres sentados. Al terminar, cada chico vuelve a lo suyo
    dine(on) { dining = on; walker.release(); const p = walker.p, s = chores.seat; if (on) { kids[0].sit([3.47, 0.5, -2.72], 0); kids[1].sit([4.37, 0.45, -2.72], 0); p.y = 0; walker.reset(s.x + 0.1, s.z + 0.42, -0.35); p.pitch = -0.42; chores.dine(true); } else { for (const k of kids) k.sit(); walker.reset(2.55, -0.75, -2.3); chores.ate(); } for (const l of pool) stale(l); },
    start() { holding = null; dining = false; for (const o of Object.values(sheets)) o.held = 0; for (const k of kids) k.sit(); chores.reset(); now = null; for (const d of doors) { d.open = d.to = 0; d.root.rotation.y = d.base; } walker.p.y = 0; walker.reset(0.05, -0.75, 0); move(wanted()); for (const l of pool) if (l.userData.id) { l.userData.k = 1; l.userData.fresh = true; l.shadow.needsUpdate = true; } queue.length = 0; if (casters) for (const m of casters) m.castShadow = true; front.root.visible = true; },
    // La entrada vista desde el porche, mientras se abre la puerta. La hoja es la de afuera
    glimpse(dt, t, reduced) { front.root.visible = false; torch.intensity = halo.intensity = 0; for (const k of kids) k.move(dt, reduced ? 1 : t, walker.p); shine(dt, t, reduced); },
    // Los programas de la placa se arman en segundo plano, con la pantalla en negro
    ready: async (all) => { await renderer.compileAsync(scene, camera).catch(() => {}); if (!all) return;
      // Un cuadro con todo a la vista: así lo que aparece recién al usarlo ya está en la placa y no da un tirón
      const was = []; scene.traverse((m) => { was.push([m, m.visible, m.frustumCulled]); m.visible = true; m.frustumCulled = false; }); renderer.render(scene, camera); for (const [m, a, b] of was) { m.visible = a; m.frustumCulled = b; } chores.warm(); },
    spotsAll: SPOTS, // para probar
    // Para probar y sacar capturas
    put(x, y, z, yaw, pitch = 0) { walker.p.y = y; walker.reset(x, z, yaw); walker.p.pitch = pitch; },
    quality(o) { const n = o.shadow > 1024 ? 1024 : 512; for (const l of pool) if (l.shadow.mapSize.x !== n) { l.shadow.mapSize.setScalar(n); l.shadow.map?.dispose(); l.shadow.map = null; l.shadow.needsUpdate = true; } if (casters) for (const m of casters) m.castShadow = true; },
    resize(a) { camera.aspect = a; camera.updateProjectionMatrix(); },
    update(dt, t, s, reduced) {
      if (!s.paused && dining) walker.p.eye = 1.16; else if (!s.paused) { collect(); if (holding) { const p = walker.p; p.vx = p.vz = 0; p.moving = p.running = false; p.bob *= 0.9; p.pitch += (-0.12 - p.pitch) * (1 - Math.exp(-dt * 5)); } else if (!chores.steer(dt, walker)) walker.update(dt, reduced); }
      { const want = wanted(); if (want.join() !== now) move(want); } { const y = walker.p.y; for (const m of parts) m.visible = m.userData.floor === 0 ? y < 0.6 : m.userData.floor === 2 ? y > -1.2 : true; }
      for (const k of kids) k.move(dt, reduced ? 1 : t, walker.p);
      // Con la bolsa ya tirada, al volver a entrar se cierra la puerta
      if (front.to && chores.state.trash && walker.p.z < -0.6 && !yard.out(walker.p)) chores.host.shutFront(); if (yard.far && !warned) { warned = true; chores.host.say('No me voy a alejar, que los chicos están adentro.', 3000); } if (walker.p.z < 0 && !yard.out(walker.p)) warned = false;
      { const o = yard.out(walker.p); if (o !== was) { was = o; chores.host.yard?.(o); } wet += ((o ? 1 : 0) - wet) * (1 - Math.exp(-dt * 3)); }
      let swing = false; for (const d of doors) if (d.open !== d.to) { d.open += Math.sign(d.to - d.open) * Math.min(Math.abs(d.to - d.open), dt * 1.15); d.root.rotation.y = d.base + (d.axis === 'x' ? -1 : 1) * d.side * 1.75 * smooth(0, 1, d.open) * (d.axis === 'x' ? 1 : 1); swing = true; }
      chores.update(dt, t, walker.p, reduced); yard.tick(dt, t, camera.position); if (yard.jolt) { s.jolt = yard.jolt; yard.jolt = 0; }
      { const k = 0.8 + 0.42 * chores.fire; if (fire.userData.k !== k) { fire.userData.k = k; for (const m of fire.children) { const h = m.geometry.parameters.height; m.userData.y ??= m.position.y; m.scale.setScalar(k); m.position.y = m.userData.y + (h * (k - 1)) / 2; } } }
      if (swing) for (const l of pool) if (l.position.distanceTo(v.set(walker.p.x, walker.p.y + 1, walker.p.z)) < 5) stale(l);
      redraw();
      shine(dt, t, reduced);
      body(camera, walker.p, t, dt, torch, halo);
      // La lista y el recetario: de su lugar a la mano
      camera.updateMatrixWorld(); for (const [id, o] of Object.entries(sheets)) { o.held += ((holding === id ? 1 : 0) - o.held) * (1 - Math.exp(-dt * 7)); if (o.held < 0.002) o.held = 0; const k = o.held; o.m.material = k > 0.3 ? o.read : o.lit; if (id === 'list') o.at.copy(listHome).add(chores.papers); v.set(0, -0.005, -o.far / Math.tan((camera.fov * Math.PI) / 360) * 0.62).applyQuaternion(camera.quaternion).add(camera.position); o.m.position.lerpVectors(o.at, v, k); o.m.quaternion.slerpQuaternions(o.q, q0.copy(camera.quaternion), k); }
    },
  };
}
