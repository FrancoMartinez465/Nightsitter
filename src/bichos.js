// Las zarigüeyas del contenedor: una malla con huesos, pelo de verdad hecho en capas y las crías prendidas del lomo.
import * as THREE from 'three';
import data, { N, T, S } from './zarigueya.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// Huesos: nombre, padre, dónde nace, hasta dónde llega y qué partes de la malla mueve (0 cuerpo, 1 cabeza, 2 mandíbula, 3-6 patas, 7 ojos, 8 cola)
const BONES = [['hips', '', [0, 0.155, -0.1], [0, 0.155, -0.2], [0]], ['spine', 'hips', [0, 0.155, -0.06], [0, 0.15, 0.03], [0]], ['chest', 'spine', [0, 0.15, 0.06], [0, 0.155, 0.13], [0]], ['neck', 'chest', [0, 0.16, 0.14], [0, 0.18, 0.2], [0]], ['head', 'neck', [0, 0.182, 0.205], [0, 0.175, 0.36], [1, 7]], ['jaw', 'head', [0, 0.172, 0.236], [0, 0.155, 0.33], [2]],
  ...[['L', -1, 3, 5], ['R', 1, 4, 6]].flatMap(([k, s, f, h]) => [['fu' + k, 'chest', [s * 0.045, 0.135, 0.1], [s * 0.056, 0.082, 0.083], [f]], ['fl' + k, 'fu' + k, [s * 0.056, 0.08, 0.083], [s * 0.053, 0.03, 0.103], [f]], ['fp' + k, 'fl' + k, [s * 0.053, 0.022, 0.104], [s * 0.053, 0.006, 0.14], [f]], ['hu' + k, 'hips', [s * 0.05, 0.145, -0.13], [s * 0.066, 0.09, -0.1], [h]], ['hl' + k, 'hu' + k, [s * 0.068, 0.085, -0.098], [s * 0.059, 0.035, -0.147], [h]], ['hp' + k, 'hl' + k, [s * 0.058, 0.026, -0.15], [s * 0.058, 0.006, -0.11], [h]]]),
  ...[0, 1, 2, 3, 4, 5].map((i) => { const at = (t) => [0, 0.165 - 0.035 * t - 0.085 * t * t + 0.035 * t ** 4, -0.205 - 0.42 * t]; return ['t' + i, i ? 't' + (i - 1) : 'hips', at(i / 6), at((i + 1) / 6), [8]]; })];

let base = null;
function geometry() {
  if (base) return base; const raw = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer, q = new Int16Array(raw, 0, N * 3), at = new Uint8Array(raw, N * 6, N * 4), part = new Uint8Array(raw, N * 10, N), idx = new Uint16Array(raw, (N * 11 + 1) & ~1, T * 3);
  const p = new Float32Array(N * 3), col = new Float32Array(N * 3), fur = new Float32Array(N), si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), c = new THREE.Color(), v = V(), a = V(), b = V(), l = new THREE.Line3();
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < 3; k++) p[i * 3 + k] = (q[i * 3 + k] / 32767) * S; c.setRGB(at[i * 4] / 255, at[i * 4 + 1] / 255, at[i * 4 + 2] / 255, THREE.SRGBColorSpace).toArray(col, i * 3); fur[i] = at[i * 4 + 3] / 255; v.fromArray(p, i * 3);
    const w = []; BONES.forEach(([, , from, to, parts], j) => { let k = parts.includes(part[i]) ? 1 : 0; if (!k && part[i] >= 3 && part[i] <= 6 && parts[0] === 0) k = 0.9 * smooth(0.075, 0.125, v.y); /* donde la pata se une al cuerpo */ if (!k && part[i] === 0 && parts[0] >= 3 && parts[0] <= 6 && Math.sign(to[0]) === Math.sign(v.x)) k = 0.35 * smooth(0.02, 0.05, Math.abs(v.x)) * smooth(0.19, 0.12, v.y); if (!k && part[i] === 1 && j === 3) k = 1; if (!k && part[i] === 0 && j === 4) k = 0.6; if (!k && part[i] === 8 && !j) k = 0.5; if (!k) return; l.start.set(...from); l.end.set(...to); l.closestPointToPoint(v, true, a); w.push([j, k / (a.distanceTo(v) ** 4 + 1e-7)]); });
    w.sort((x, y) => y[1] - x[1]); const top = w.slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0); top.forEach(([j, k], n) => { si[i * 4 + n] = j; sw[i * 4 + n] = k / sum; });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('fur', new THREE.BufferAttribute(fur, 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); g.userData.part = part;
  // Para las capas de pelo, solo las caras que tienen pelo
  const hairy = []; for (let i = 0; i < idx.length; i += 3) if (fur[idx[i]] + fur[idx[i + 1]] + fur[idx[i + 2]] > 0.05) hairy.push(idx[i], idx[i + 1], idx[i + 2]); const coat = g.clone(); coat.setIndex(hairy);
  return (base = { g, coat });
}

/* El pelo: la misma piel dibujada en capas cada vez más afuera. Cada capa deja pasar solo los pelos que llegan hasta ahí */
function coatMat(h, long, scale) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute float fur;varying vec3 vAt;varying float vFur;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vAt=position*${scale.toFixed(1)};vFur=fur;vec3 lay=vec3(normal.x*.2,-.35-.25*abs(normal.x),-.75);lay-=normal*dot(lay,normal)*.7;
      transformed+=(normal*${h.toFixed(4)}+lay*${(h * h * 0.8).toFixed(4)})*${long.toFixed(4)}*fur;`);
    sh.fragmentShader = `varying vec3 vAt;varying float vFur;
      float hs(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {vec3 c=floor(vAt),f=fract(vAt)-.5;float a=hs(c),b=hs(c+19.7),tuft=hs(floor(vAt*.22)+3.),len=(.45+.55*a)*(.72+.28*tuft);const float H=${h.toFixed(4)};
       if(H>0.){if(vFur<.03||H>len||dot(f,f)>.42*(1.-H/len)+.05)discard;}
       float guard=step(.66,b)*smoothstep(.12,.3,vFur);vec3 tip=mix(diffuseColor.rgb*1.35+.05,vec3(.035,.032,.032),guard);
       diffuseColor.rgb=mix(diffuseColor.rgb*mix(1.,.3,smoothstep(.02,.2,vFur)),tip,H>0.?smoothstep(.05,.75,H):0.);}`);
  }; m.customProgramCacheKey = () => 'pelo' + [h, long, scale].join(); return m;
}
const mats = {}, layers = (n, long, scale) => (mats[[n, long, scale]] ??= Array.from({ length: n + 1 }, (_, i) => coatMat(i / n * 0.98, long, scale)));

const ring = (() => { let t; return () => (t ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })()); })();

export function createPossum({ size = 1.3, coat = 14, babies = 0 } = {}) {
  const { g, coat: cg } = geometry(), root = new THREE.Group(), J = {}, bones = BONES.map(([name, , at]) => { const b = new THREE.Bone(); b.name = name; b.userData.at = V(...at); J[name] = b; return b; });
  BONES.forEach(([name, up, at]) => { const b = J[name]; if (up) { J[up].add(b); b.position.set(...at).sub(J[up].userData.at); } else { root.add(b); b.position.set(...at); } b.userData.p = b.position.clone(); });
  root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(bones), ms = layers(coat, 0.028, coat > 8 ? 520 : 400);
  const meshes = ms.map((m, i) => { const o = new THREE.SkinnedMesh(i ? cg : g, m); o.bind(skeleton, new THREE.Matrix4()); o.frustumCulled = false; o.castShadow = i === 0; o.receiveShadow = true; root.add(o); return o; });
  // Los ojos devuelven la luz
  const shine = [-1, 1].map((k) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ring(), color: 0xffd9a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 })); s.scale.setScalar(0.03); s.position.set(k * 0.0345, 0.2, 0.2775).sub(J.head.userData.at); J.head.add(s); return s; });
  root.scale.setScalar(size);
  const kids = [];
  if (babies) { // la misma forma, encogida y agarrada con las cuatro patas; quedan quietas entre sí y se mueven con el lomo
    const spot = [[-0.036, 0.226, 0.055, 0.25, -0.35, 1], [0.034, 0.23, 0.02, -0.2, 0.34, 0.95], [-0.03, 0.236, -0.045, -0.35, -0.3, 1.05], [0.04, 0.226, -0.085, 0.4, 0.4, 0.9], [0.0, 0.243, -0.14, 0.1, 0.05, 1], [-0.058, 0.2, -0.115, 0.15, -0.85, 0.85]].slice(0, babies);
    spot.forEach(([x, y, z, ry, rz, k], i) => { const c = createPossum({ size: 0.34 * k, coat: 5 }); c.pose({ t: i * 7, cling: 1, look: Math.sin(i * 2.7) * 0.6 }); const host = z > 0.03 ? 'chest' : z > -0.07 ? 'spine' : 'hips'; c.root.position.set(x, y - 0.155 * 0.34 * k + 0.014, z).sub(J[host].userData.at); c.root.rotation.set(0, ry, -rz); J[host].add(c.root); kids.push(c); }); }
  const set = (n, x = 0, y = 0, z = 0) => J[n].rotation.set(x, y, z);
  return {
    root, J, kids, meshes, shine,
    quality(n) { meshes.forEach((m, i) => { m.visible = i <= Math.round(coat * n); }); },
    /* gait: cuánto corre; phase: la zancada; hiss: boca abierta y cuerpo en guardia; rear: parada apoyada adelante; cling: cría */
    pose({ t = 0, gait = 0, phase = 0, hiss = 0, look = 0, nod = 0, rear = 0, cling = 0, eyes = 0 }) {
      const s = Math.sin, br = s(t * (2.2 + 5 * hiss)) * 0.02, sh = hiss * s(t * 43) * 0.018, b = gait * s(phase * 2) * 0.1;
      J.hips.position.copy(J.hips.userData.p); J.hips.position.y += gait * (0.008 + 0.014 * s(phase * 2 + 0.6)) - cling * 0.035; J.hips.position.x = gait * 0.008 * s(phase);
      set('hips', -rear * 0.5 + b * 0.6, 0.14 * gait * s(phase), 0.05 * gait * s(phase)); set('spine', -rear * 0.25 - b + 0.07 * hiss, -0.16 * gait * s(phase + 0.5), 0); set('chest', rear * 0.2 - b * 0.5 - 0.1 * hiss + br, -0.1 * gait * s(phase + 0.8), 0);
      set('neck', rear * 0.25 - 0.22 * hiss + 0.15 * gait + nod * 0.4, look * 0.45, sh); set('head', rear * 0.2 - 0.2 * hiss + 0.1 * gait + nod * 0.6 + cling * 0.15, look * 0.55 + sh, look * 0.15); set('jaw', hiss * (0.78 + 0.05 * s(t * 31)) + 0.03);
      for (const [k, o] of [['L', 0], ['R', Math.PI]]) { const m = k === 'L' ? -1 : 1, f = phase + o, h = phase + o + Math.PI * 0.9, l1 = Math.max(0, Math.cos(f)), l2 = Math.max(0, Math.cos(h));
        set('fu' + k, -rear * 0.55 - gait * 0.75 * s(f) - cling * 0.5, 0, m * (0.1 * hiss + 0.55 * cling)); set('fl' + k, rear * 0.15 - gait * 0.9 * l1 + cling * 0.3, 0, -m * 0.3 * cling); set('fp' + k, gait * 0.9 * l1 * 0.7 + gait * 0.3 * s(f));
        set('hu' + k, rear * 0.5 - gait * 0.7 * s(h) - cling * 0.3, 0, m * (0.08 * hiss + 0.5 * cling)); set('hl' + k, gait * 0.75 * l2 + cling * 0.5, 0, 0); set('hp' + k, -gait * 0.5 * l2 + rear * 0.2); }
      for (let i = 0; i < 6; i++) set('t' + i, 0.05 * s(t * 1.3 + i) - (i ? 0.12 : 0.18) * gait - cling * 0.15, (0.1 + 0.08 * gait) * s(t * (1.1 + 6 * gait) - i * 0.7) + cling * 0.55, 0);
      for (const o of shine) o.material.opacity = eyes;
    },
  };
}
