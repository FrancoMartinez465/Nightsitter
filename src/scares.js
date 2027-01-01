// Lo que pasa en el camino además de la señora: una rama que cae, pájaros que salen volando y un zorro que mira.
import * as THREE from 'three';
import { brokenBranch } from './props.js';
import { pbr, upright } from './pbr.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, R = (a, b) => a + Math.random() * (b - a);
export function createScares({ scene, height, trunk, T, snag, trunks, den }) {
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
  // Los ojos bajos: un zorro. Está ahí desde lejos, con el hocico en el pasto; levanta la cabeza, los ojos devuelven la luz, y se va corriendo
  const fox = new THREE.Group(), frame = new THREE.Group(), head = new THREE.Group(), tail = new THREE.Group(), fur = pbr('cotton', { color: 0x6e4a30 }), pale = pbr('cotton', { color: 0x9c8a74 }), dark = pbr('cotton', { color: 0x1d1714 }), legs = [], shine = [];
  { const put = (g, m, to, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; to.add(o); return o; }, ball = (x, y, z) => new THREE.SphereGeometry(1, 18, 12).scale(x, y, z);
    put(ball(0.085, 0.1, 0.27), fur, frame, 0, 0.36, 0); put(ball(0.09, 0.115, 0.13), fur, frame, 0, 0.355, 0.15); put(ball(0.088, 0.105, 0.12), fur, frame, 0, 0.365, -0.17); put(ball(0.06, 0.09, 0.1), pale, frame, 0, 0.33, 0.2);
    put(ball(0.055, 0.06, 0.13), fur, frame, 0, 0.44, 0.25).rotation.x = -0.75; head.position.set(0, 0.5, 0.32); frame.add(head);
    put(ball(0.066, 0.058, 0.075), fur, head, 0, 0, 0.02); put(new THREE.ConeGeometry(0.036, 0.13, 14).rotateX(Math.PI / 2), fur, head, 0, -0.016, 0.125); put(ball(0.03, 0.018, 0.06), pale, head, 0, -0.036, 0.09); put(ball(0.012, 0.01, 0.01), dark, head, 0, -0.012, 0.188);
    for (const k of [-1, 1]) { put(new THREE.ConeGeometry(0.03, 0.1, 4).scale(1, 1, 0.45), dark, head, k * 0.042, 0.085, -0.005).rotation.z = -k * 0.2; const m = put(new THREE.SphereGeometry(0.0125, 12, 8), new THREE.MeshBasicMaterial({ fog: false }), head, k * 0.036, 0.012, 0.076); m.castShadow = false; shine.push(m); }
    tail.position.set(0, 0.39, -0.26); frame.add(tail); put(ball(0.05, 0.05, 0.2), fur, tail, 0, 0, -0.17); put(ball(0.034, 0.034, 0.07), pale, tail, 0, 0, -0.35);
    for (const [x, z, f] of [[-0.05, 0.19, 1], [0.05, 0.19, 1], [-0.05, -0.2, -1], [0.05, -0.2, -1]]) { const l = new THREE.Group(); l.position.set(x, 0.33, z); put(new THREE.CylinderGeometry(0.032, 0.016, 0.2, 9), fur, l, 0, -0.08, 0); put(new THREE.CylinderGeometry(0.015, 0.013, 0.18, 8), dark, l, 0, -0.235, 0); frame.add(l); l.userData = { f, o: x > 0 ? 0.5 : 0 }; legs.push(l); }
    fox.add(frame); fox.scale.setScalar(1.2); root.add(fox); }
  const GLOW = new THREE.Color(0xc4d69a), turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k, eye3 = new THREE.Vector3(), fwd = new THREE.Vector3(); let gaze = null, gone = false;
  function creature(dt, w, state) {
    if (!gaze) { if (gone || w.z > den[2] + 62 || w.z < den[2] + 8) return; gaze = { t: 0, x: den[0], z: den[2], yaw: -0.9, seen: 0, up: 0, look: -0.5, run: 0, v: 0, step: 0, alert: false }; fox.visible = true; } // aparece a 60 metros, donde todavía no se ve nada
    const g = gaze, dx = w.x - g.x, dz = w.z - g.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz), front = (-Math.sin(w.yaw) * -dx - Math.cos(w.yaw) * -dz) / d; g.t += dt;
    if (d < 9) g.alert = true; if (g.alert && !g.run) { g.up += dt; if (front > 0.9 && g.up > 0.5) g.seen += dt; if (g.seen > 2.3 || d < 7.5 || g.up > 14) { g.run = 0.001; g.bolt?.(); } }
    if (g.run) { // primero gira la cabeza, después el cuerpo; se mete en el monte esquivando los troncos
      g.run += dt; g.v += (7 - g.v) * (1 - Math.exp(-dt * 3.2)) * smooth(0.12, 0.4, g.run); let hx = -0.92, hz = -0.4; for (const [a, b] of trunks) { const ox = g.x - a, oz = g.z - b, q = Math.hypot(ox, oz); if (q < 2) { const k = (2 - q) * 1.3 / q; hx += ox * k; hz += oz * k; } }
      g.yaw = turn(g.yaw, Math.atan2(hx, hz), 1 - Math.exp(-dt * 7 * smooth(0.08, 0.3, g.run))); g.x += Math.sin(g.yaw) * g.v * dt; g.z += Math.cos(g.yaw) * g.v * dt; g.step += g.v * dt * 1.15;
      if (g.run > 1 && (front < 0.35 || d > 60)) { gaze = null; gone = true; fox.visible = false; return; }
    }
    const e2 = 1 - Math.exp(-dt * (g.run ? 11 : 5.5)), face = g.run ? 0 : g.alert ? Math.max(-1.25, Math.min(1.25, Math.atan2(Math.sin(to - g.yaw), Math.cos(to - g.yaw)))) : -0.3 + 0.25 * Math.sin(g.t * 0.7); g.look += (face - g.look) * e2; g.down = (g.down ?? 1) + ((g.alert ? 0 : 1) - (g.down ?? 1)) * e2;
    const go = Math.min(1, g.v / 5), a = g.step * 6.283 * 0.62; fox.position.set(g.x, height(g.x, g.z) + 0.02 + 0.07 * go * Math.max(0, Math.sin(a)), g.z); fox.rotation.y = g.yaw; frame.rotation.x = 0.13 * go * Math.cos(a);
    head.position.set(0, 0.5 - 0.3 * g.down - 0.05 * go, 0.32 + 0.06 * g.down + 0.03 * go); head.rotation.set(0.75 * g.down, g.look, 0, 'YXZ'); tail.rotation.set(-0.55 * (1 - go) + 0.12 * go * Math.sin(a + 1), 0.12 * Math.sin(g.t * 1.3) * (1 - go), 0);
    for (const l of legs) l.rotation.x = go * 0.85 * Math.sin(a + (l.userData.f > 0 ? 0 : 2.4) + l.userData.o);
    // El brillo depende de hacia dónde mira: cuando da vuelta la cara, se apaga solo
    head.updateWorldMatrix(true, false); fwd.set(0, 0, 1).transformDirection(head.matrixWorld); eye3.setFromMatrixPosition(head.matrixWorld); const face2 = smooth(0.55, 0.93, (fwd.x * (w.x - eye3.x) + fwd.y * (w.y + 1.6 - eye3.y) + fwd.z * (w.z - eye3.z)) / Math.hypot(w.x - eye3.x, w.y + 1.6 - eye3.y, w.z - eye3.z)), blink = g.t % 3.1 < 0.13 ? 0.1 : 1; for (const m of shine) { m.material.color.copy(GLOW).multiplyScalar(0.012 + 1.5 * face2 * (0.2 + 0.8 * state.light)); m.scale.set(1, blink, 1); }
  }
  const api = {
    reset() { fall = flock = gaze = null; gone = false; dust.visible = fox.visible = scar.visible = false; branch.visible = true; hang(rest); for (const b of birds) b.visible = false; }, warm(on) { root.traverse((o) => { o.visible = on || o === root; }); if (!on) { root.traverse((o) => { o.visible = true; }); api.reset(); } },
    snagAt: snag.z,
    // Primero se vence colgada del quiebre, después se suelta y cae girando adelante tuyo, contando lo que avanzás mientras baja
    branch(w, land) { const T0 = 1.55, d = 2.5, s = Math.sin(w.yaw), c = Math.cos(w.yaw), x = Math.min(snag.x + 3.6, Math.max(snag.x + 1.6, w.x + w.vx * T0 - s * d)), z = Math.min(snag.z + 1.6, Math.max(snag.z - 1.8, w.z + w.vz * T0 - c * d)); fall = { t: 0, T: T0, x, z, y: height(x, z), yaw: 0.35 + R(-0.15, 0.15), land }; },
    birds(w) { const s = Math.sin(w.yaw), c = Math.cos(w.yaw), far = 7 + 0.6 * Math.hypot(w.vx, w.vz), x = w.x - s * far + c * 3.4, z = w.z - c * far - s * 3.4; flock = { t: 0 }; birds.forEach((b) => { const x0 = x + R(-1.6, 1.6), z0 = z + R(-1.6, 1.6); b.userData.f = { x: x0, z: z0, y: height(x0, z0) + 0.15, vx: -c * R(2, 5) + s * R(-1.5, 3.5), vz: s * R(2, 5) + c * R(-1.5, 3.5), vy: R(2.2, 4), wait: R(0, 0.35), beat: R(17, 24), size: R(0.8, 1.15) }; b.visible = true; }); },
    eyes(bolt) { if (gaze) { gaze.alert = true; gaze.bolt = bolt; } }, get fox() { return gaze; }, den, model: fox,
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
      creature(dt, w, state);
    },
  };
  api.reset(); return api;
}
