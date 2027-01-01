// Caminar en primera persona: teclas, mirada, choques y pasos.
const SPEED = { walk: 1.9, run: 4.1, crouch: 0.95 }, EYES = { up: 1.62, down: 0.92 }, RADIUS = 0.3, STEP = { walk: 0.78, run: 1.22, crouch: 0.6 };
const KEYS = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', ArrowUp: 'w', ArrowLeft: 'a', ArrowDown: 's', ArrowRight: 'd', ShiftLeft: 'run', ShiftRight: 'run' };

// world: { ground(x, z), walls: [[x1, z1, x2, z2, grosor]], inside(p) }
export function createWalker(world, onStep) {
  const p = { x: 0.5, y: 0, z: 5.5, yaw: 0, pitch: 0, vx: 0, vz: 0, eye: EYES.up, crouched: false, running: false, moving: false, bob: 0, phase: 0, energy: 1, tired: 0, spent: false, pace: 0, side: 0, lean: 0 }; // lean: cuánto se inclina hacia adelante para llegar con las manos
  const held = new Set();

  function push() { // saca al jugador de adentro de las paredes
    for (let n = 0; n < 3; n++) for (const [x1, z1, x2, z2, thick = 0] of world.walls) {
      const dx = x2 - x1, dz = z2 - z1, l = dx * dx + dz * dz, t = l ? Math.min(1, Math.max(0, ((p.x - x1) * dx + (p.z - z1) * dz) / l)) : 0;
      const ox = p.x - x1 - dx * t, oz = p.z - z1 - dz * t, d = Math.hypot(ox, oz), min = RADIUS + thick;
      if (d < min && d > 1e-6) { p.x += (ox / d) * (min - d); p.z += (oz / d) * (min - d); }
    }
    world.inside(p);
  }

  return {
    // Unos pasos solo, para acercarse a algo. Devuelve si llegó
    glide(dt, x, z, v = 1.5) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), q = Math.min(d, v * dt * Math.min(1, 0.25 + d * 3)); if (d > 0.01) { p.x += (dx / d) * q; p.z += (dz / d) * q; const a = p.x, b = p.z; push(); if (Math.hypot(p.x - a, p.z - b) > q * 0.9) return true; } p.phase += (q / STEP.walk) * Math.PI; p.bob += ((d > 0.08 ? 0.8 : 0) - p.bob) * (1 - Math.exp(-dt * 7)); p.moving = false; p.vx = p.vz = 0; p.y += (world.ground(p.x, p.z) - p.y) * (1 - Math.exp(-dt * 12)); return d < 0.03; },
    p, ground: world.ground,
    reset(x, z, yaw = 0) { Object.assign(p, { x, z, yaw, pitch: 0, vx: 0, vz: 0, eye: EYES.up, crouched: false, bob: 0, phase: 0, energy: 1, tired: 0, spent: false, pace: 0, side: 0, lean: 0 }); p.y = world.ground(x, z); held.clear(); },
    release() { held.clear(); },
    key(e, isDown) {
      if (e.code === 'KeyC') { if (isDown && !e.repeat) p.crouched = !p.crouched; return true; }
      const k = KEYS[e.code]; if (!k) return false;
      isDown ? held.add(k) : held.delete(k);
      if (k === 'run' && isDown && !e.repeat) p.crouched = false; // correr te para
      return true;
    },
    look(dx, dy, sens) { p.yaw -= dx * 0.0021 * sens; p.pitch = Math.min(1.35, Math.max(-1.35, p.pitch - dy * 0.0021 * sens)); },
    update(dt, still) {
      let f = held.has('w') - held.has('s'), r = held.has('d') - held.has('a');
      const l = Math.hypot(f, r) || 1; f /= l; r /= l;
      p.running = held.has('run') && f > 0 && !p.crouched && !p.spent;
      const v = p.crouched ? SPEED.crouch : p.running ? SPEED.run * (0.8 + 0.2 * Math.sqrt(p.energy)) : SPEED.walk * (1 - 0.22 * p.tired), s = Math.sin(p.yaw), c = Math.cos(p.yaw), k = 1 - Math.exp(-dt * 9);
      p.vx += ((-s * f + c * r) * v - p.vx) * k; p.vz += ((-c * f - s * r) * v - p.vz) * k;
      const x0 = p.x, z0 = p.z, steps = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vz) * dt) / 0.12)); // de a poquito, para no atravesar nada
      for (let i = 0; i < steps; i++) { p.x += (p.vx * dt) / steps; p.z += (p.vz * dt) / steps; push(); }
      const gone = Math.hypot(p.x - x0, p.z - z0);
      p.moving = gone > dt * 0.25; p.side += (r - p.side) * k * 0.6;
      // Cansancio: correr gasta el aire; sin aire hay que caminar hasta recuperarlo
      const rushing = p.running && p.moving; p.energy = Math.min(1, Math.max(0, p.energy + (rushing ? -dt / 11 : dt / (p.moving ? 17 : 10))));
      if (p.energy <= 0) p.spent = true; else if (p.energy > 0.38) p.spent = false;
      p.tired += ((1 - p.energy) - p.tired) * (1 - Math.exp(-dt * (rushing ? 1.6 : 0.7))); p.pace += ((rushing ? 1 : 0) - p.pace) * (1 - Math.exp(-dt * 6));
      const before = Math.floor(p.phase / Math.PI); p.phase += (gone / (p.running ? STEP.run : p.crouched ? STEP.crouch : STEP.walk)) * Math.PI;
      if (Math.floor(p.phase / Math.PI) !== before) { onStep((p.running ? 1 : p.crouched ? 0.25 : 0.55) * (1 + 0.7 * p.tired), world.wood(p)); } // cansado, pisa más pesado
      p.y += (world.ground(p.x, p.z) - p.y) * (1 - Math.exp(-dt * 12));
      p.eye += ((p.crouched ? EYES.down : EYES.up) - p.eye) * (1 - Math.exp(-dt * 8));
      p.bob = still ? 0 : p.bob + ((p.moving ? 1 : 0) - p.bob) * k;
    },
  };
}
