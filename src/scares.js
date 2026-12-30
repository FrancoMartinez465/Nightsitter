// Lo que pasa en el camino además de la señora: una rama que cae, pájaros que salen volando y unos ojos bajos.
import * as THREE from 'three';
import { brokenBranch } from './props.js';
import { pbr, upright } from './pbr.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, R = (a, b) => a + Math.random() * (b - a);
export function createScares({ scene, height, trunk, T, snag }) {
  const root = new THREE.Group(); scene.add(root);
  // Rama
  const branch = new THREE.Group(), parts = brokenBranch(), mats = { bark: pbr('bark', { color: 0x6b6056, normal: 1.6 }), wood: pbr('slats', { color: 0xc9a878 }), leaf: upright(new THREE.MeshLambertMaterial({ map: T.pine(), color: 0x96977a, alphaTest: 0.4, side: THREE.DoubleSide })) }; for (const k in parts) { const m = new THREE.Mesh(parts[k], mats[k]); m.castShadow = true; m.frustumCulled = false; branch.add(m); } root.add(branch);
  // Está unida a su árbol desde el principio: el quiebre queda metido en el tronco, y ahí quedan las astillas cuando se parte
  const REACH = 1.72, UPH = 6.3, pivot = new THREE.Vector3(snag.x + snag.r * 0.75, snag.y + UPH, snag.z), rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, 0.12, 0.1)), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), ax = new THREE.Vector3(), e = new THREE.Euler();
  const hang = (turn) => { branch.quaternion.copy(turn); branch.position.set(REACH, 0, 0).applyQuaternion(turn).add(pivot); };
  const scar = new THREE.Group(); { // corteza arrancada hacia abajo, madera clara y astillas largas donde estaba la rama
    const pale = pbr('slats', { color: 0xb59a74 }), torn = pbr('slats', { color: 0x75593e }), put = (g, m) => { const o = new THREE.Mesh(g, m); scar.add(o); return o; };
    put(new THREE.SphereGeometry(0.15, 18, 12).scale(0.4, 1.25, 1), torn); for (let i = 0; i < 26; i++) { const l = R(0.06, 0.2), a = i * 2.4, q = 0.12 * Math.sqrt(i / 26), m = put(new THREE.ConeGeometry(R(0.008, 0.022), l, 4).translate(0, l / 2, 0), i % 3 ? pale : torn); m.position.set(0.035, Math.cos(a) * q * 1.3, Math.sin(a) * q); m.rotation.set(R(-0.4, 0.4), 0, -Math.PI / 2 + R(-0.6, 0.5)); }
    for (let i = 0; i < 12; i++) { const l = R(0.25, 0.85) * (1 - Math.abs(i - 5.5) / 9), z = (i - 5.5) * 0.017, m = put(new THREE.ConeGeometry(R(0.012, 0.022), l, 4).rotateX(Math.PI).translate(0, -l / 2, 0), i % 4 === 1 ? torn : pale); m.position.set(0.0 - z * z * 2.5, -0.1 + R(-0.03, 0.03), z); m.rotation.set(R(-0.06, 0.06), R(0, 3), 0.03 + (i % 5 === 2 ? 0.22 : 0)); }
  } scar.position.set(snag.x + snag.r * 1.02, pivot.y, snag.z); root.add(scar);
  const N = 70, bits = new THREE.BufferGeometry(), at = new Float32Array(N * 3), fly = []; bits.setAttribute('position', new THREE.BufferAttribute(at, 3)); const dust = new THREE.Points(bits, new THREE.PointsMaterial({ color: 0x8a7350, size: 0.035 })); dust.frustumCulled = false; root.add(dust);
  let fall = null;
  // Pájaros: el cuerpo y dos alas que aletean
  const ink = new THREE.MeshLambertMaterial({ color: 0x15161a, side: THREE.DoubleSide }), body = new THREE.SphereGeometry(1, 8, 6).scale(0.05, 0.05, 0.15), wingG = new THREE.BufferGeometry(); wingG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.08, 0.2, 0.02, 0.09, 0.42, 0, -0.03, 0, 0, -0.08, 0.22, 0, -0.1], 3)); wingG.setIndex([0, 1, 3, 1, 4, 3, 1, 2, 4]); wingG.computeVertexNormals();
  const birds = Array.from({ length: 11 }, () => { const g = new THREE.Group(), a = new THREE.Mesh(wingG, ink), b = new THREE.Mesh(wingG, ink); b.scale.x = -1; g.add(new THREE.Mesh(body, ink), a, b); g.userData = { a, b }; root.add(g); return g; }); let flock = null;
  // Ojos
  const eyes = new THREE.Group(), shine = new THREE.MeshBasicMaterial({ color: 0xb8c79a, fog: false }); for (const k of [-1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), shine); m.position.x = k * 0.052; eyes.add(m); } root.add(eyes); let gaze = null;
  const api = {
    reset() { fall = flock = gaze = null; dust.visible = eyes.visible = scar.visible = false; branch.visible = true; hang(rest); for (const b of birds) b.visible = false; }, warm(on) { root.traverse((o) => { o.visible = on || o === root; }); if (!on) { root.traverse((o) => { o.visible = true; }); api.reset(); } },
    snagAt: snag.z,
    // Primero se vence colgada del quiebre, después se suelta y cae girando adelante tuyo, contando lo que avanzás mientras baja
    branch(w, land) { const T0 = 1.55, d = 2.5, s = Math.sin(w.yaw), c = Math.cos(w.yaw), x = Math.min(snag.x + 3.6, Math.max(snag.x + 1.6, w.x + w.vx * T0 - s * d)), z = Math.min(snag.z + 1.6, Math.max(snag.z - 1.8, w.z + w.vz * T0 - c * d)); fall = { t: 0, T: T0, x, z, y: height(x, z), yaw: 0.35 + R(-0.15, 0.15), land }; },
    birds(w) { const s = Math.sin(w.yaw), c = Math.cos(w.yaw), far = 7 + 0.6 * Math.hypot(w.vx, w.vz), x = w.x - s * far + c * 3.4, z = w.z - c * far - s * 3.4; flock = { t: 0 }; birds.forEach((b) => { const x0 = x + R(-1.6, 1.6), z0 = z + R(-1.6, 1.6); b.userData.f = { x: x0, z: z0, y: height(x0, z0) + 0.15, vx: -c * R(2, 5) + s * R(-1.5, 3.5), vz: s * R(2, 5) + c * R(-1.5, 3.5), vy: R(2.2, 4), wait: R(0, 0.35), beat: R(17, 24), size: R(0.8, 1.15) }; b.visible = true; }); },
    eyes(x, z) { gaze = { t: 0, x, z, seen: 0, off: 0 }; eyes.position.set(x, height(x, z) + 0.82, z); eyes.visible = true; },
    update(dt, w, state) {
      if (fall) { const f = fall; f.t += dt; const SAG = 0.42;
        if (f.t < f.T) {
          const a = Math.min(1, f.t / SAG); e.set(0.15, 0.12, 0.1 - 0.62 * a * a + 0.03 * Math.sin(f.t * 60) * a); qa.setFromEuler(e); hang(qa); scar.visible = true;
          if (f.t > SAG) { const k = (f.t - SAG) / (f.T - SAG), from = f.from ||= branch.position.clone(); qb.setFromEuler(e.set(0, f.yaw, 0)); branch.quaternion.copy(qa).slerp(qb, smooth(0, 1, k)).multiply(qb.setFromAxisAngle(ax.set(1, 0, 0), k * Math.PI * 2)); branch.position.set(from.x + (f.x - from.x) * k, from.y + (f.y + 0.16 - from.y) * k * k, from.z + (f.z - from.z) * k); }
        }
        else { const u = f.t - f.T; if (!f.hit) { f.hit = true; state.jolt = 1; f.land(); dust.visible = true; for (let i = 0; i < N; i++) { const a = R(0, 6.28), v = R(0.4, 2.6), q = R(-1.5, 1.5); at.set([f.x + Math.cos(f.yaw) * q, f.y + 0.05, f.z - Math.sin(f.yaw) * q], i * 3); fly[i] = [Math.cos(a) * v, R(0.8, 3.6), Math.sin(a) * v]; } }
          const b = Math.exp(-u * 5) * Math.abs(Math.sin(u * 11)) * 0.3; branch.position.y = f.y + 0.12 + b; branch.rotation.set(0, f.yaw + 0.05 * Math.exp(-u * 4) * Math.sin(u * 20), 0.12 * Math.exp(-u * 4) * Math.sin(u * 14));
          if (dust.visible) { for (let i = 0; i < N; i++) { const v = fly[i]; v[1] -= 6.5 * dt; v[0] *= 1 - 1.4 * dt; v[2] *= 1 - 1.4 * dt; const y = at[i * 3 + 1] + v[1] * dt; if (y < f.y + 0.03) v[0] = v[2] = 0; at[i * 3] += v[0] * dt; at[i * 3 + 1] = Math.max(f.y + 0.03, y); at[i * 3 + 2] += v[2] * dt; } bits.attributes.position.needsUpdate = true; } } }
      if (flock) { flock.t += dt; for (const b of birds) { const f = b.userData.f, t = flock.t - f.wait; if (t < 0) { b.position.set(f.x, f.y, f.z); b.scale.setScalar(0.01); continue; } f.vy += dt * 0.6; const j = Math.sin(t * 5 + f.beat) * 0.25; b.position.set(f.x + f.vx * t + j, f.y + f.vy * t, f.z + f.vz * t); b.scale.setScalar(f.size); b.rotation.set(-0.4, Math.atan2(f.vx, f.vz), 0, 'YXZ'); const a = Math.sin(t * f.beat) * 1.05 + 0.15; b.userData.a.rotation.z = a; b.userData.b.rotation.z = -a; } if (flock.t > 5) { flock = null; for (const b of birds) b.visible = false; } }
      if (gaze) { const g = gaze, dx = g.x - w.x, dz = g.z - w.z, d = Math.hypot(dx, dz); g.t += dt; eyes.rotation.y = Math.atan2(-dx, -dz); if ((-Math.sin(w.yaw) * dx - Math.cos(w.yaw) * dz) / d > 0.93) g.seen += dt; const blink = g.t % 3.1 < 0.13 ? 0.08 : 1; if (d < 8 || g.seen > 2.6 || g.t > 40) g.off += dt; eyes.scale.set(1, blink * (1 - smooth(0, 0.12, g.off)), 1); if (g.off > 0.2) { gaze = null; eyes.visible = false; } }
    },
  };
  api.reset(); return api;
}
