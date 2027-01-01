// Lo que pasa en el camino, en orden. Cada cosa espera a que termine la anterior y se adelanta si venís corriendo,
// así la frase o el susto cae siempre cuando lo tenés adelante. Todo va con el tiempo del juego: la pausa lo frena.
export function createBeats({ stage, audio, talk, caption, light }) {
  let clock = 0, free = 0, hushed = false, still = 0, steps = 0, tasks = [], done = new Set(), words = [], until = 0, last = -99;
  const later = (s, fn) => tasks.push({ at: clock + s, fn });
  // Las frases hacen cola. Si a una le tocó esperar demasiado, ya no viene al caso y no se dice; si urge, corta a la que está
  const say = (text, ms, { urgent = false, ttl = 2.5, who = 'vos' } = {}) => { if (urgent) { words = []; until = clock; } words.push({ who, text, s: ms / 1000, by: clock + ttl }); speak(); };
  function speak() { if (clock < until) return; let w; do w = words.shift(); while (w && w.by < clock); if (w) { talk({ who: w.who, text: w.text }); until = clock + w.s; } else if (until) { talk(null); until = 0; } }
  const hush = (on) => { hushed = on; audio.hush(on); };
  // Cuánto mirás hacia adelante del camino (1 = derecho). Lo que hay que ver no pasa si estás mirando para otro lado
  const ahead = (p) => Math.cos(p.yaw) > 0.45;

  // z: dónde arranca; lead: segundos de anticipo si corrés; end: desde dónde ya no tiene sentido; hold: cuánto dura; see: hay que estar mirando
  const LIST = [
    { id: 'birds', z: 272, lead: 0.4, end: 255, hold: 2.5, do: (p) => { stage.scares.birds(p); audio.flock(); caption('[pájaros que salen volando]', 2600); } },
    { id: 'branch', z: stage.scares.snagAt + 5.4, lead: 1.55, end: stage.scares.snagAt + 1, hold: 5, do: (p) => { audio.crack(); stage.scares.branch(p, () => { audio.crash(); audio.heart(5); later(0.7, () => say('La puta madre. Una rama.', 2600, { urgent: true })); }); } },
    { id: 'hush', z: 207, lead: 3, end: 190, hold: 1.4, do: () => hush(true) },
    { id: 'quiet', z: 206, lead: 3, end: 192, hold: 2.6, do: (p, v) => say('Qué silencio. Recién se escuchaban los grillos.', v > 2.6 ? 2600 : 3800) },
    { id: 'creak', z: 195, lead: 1.6, end: 184, hold: 1.1, see: true, do: () => { audio.creak(); caption('[madera que cruje, arriba]', 3000); } },
    { id: 'dolls', z: 192, lead: 1.6, end: 183, hold: 3.4, see: true, do: () => say('Son cinco. Me dijeron que eran cuatro en la familia.', 4200, { urgent: true }) },
    { id: 'figure', z: 166, lead: 2.5, end: 144, hold: 2.5, see: true, do: () => { stage.haunt('peek'); audio.twig(0.35); caption('[algo se mueve, adelante]', 3000); } },
    { id: 'gone', z: stage.figureAt + 8.5, lead: 2.2, end: stage.figureAt, hold: 2.8, only: () => done.has('figure!'), do: () => { stage.haunt('leave'); later(0.9, () => audio.twig(0.35)); } },
    { id: 'knocks', z: 134, lead: 1, end: 112, hold: 4.8, do: () => { audio.knocks(); caption('[golpes contra un árbol, cada vez más cerca]', 4200); } },
    { id: 'mama', z: 121, lead: 1, end: 88, hold: 10.5, do: () => { audio.mimic(light.mama()); caption('[algo imita la voz de tu mamá, entre los árboles] «Ma, abrime»', 4600); later(4.1, () => say('¿Ma? No, no puede ser ella.', 2600)); later(7, () => say('Eso es lo que escuchó anoche en el patio. Las mismas palabras.', 3800)); } },
    { id: 'cross', z: 101, lead: 0.6, end: 76, hold: 5, see: true, do: () => { stage.haunt('cross'); caption('[alguien corre entre las hojas]', 2600); } },
    { id: 'whistle', z: 89, end: 70, hold: 3, do: () => { audio.whistle(0.5); caption('[un silbido, atrás tuyo]', 3600); } },
    { id: 'eyes', z: 81, end: 69, hold: 1.5, see: true, do: () => stage.scares.eyes(() => { audio.twig(-0.5); later(0.35, () => audio.twig(-0.7)); caption('[algo se escapa entre los árboles]', 2600); }) },
    // Se apaga la linterna. Cuando vuelve, está adelante tuyo.
    { id: 'dark', z: 63, end: 40, hold: 5, do: () => { const had = light.cut(); hush(true); later(0.5, () => audio.heart(3)); later(2.7, () => { light.back(); stage.haunt('face'); audio.sting(); }); later(4.3, () => { if (!had) light.off(); }); } },
    { id: 'back', z: 38, end: -99, hold: 0, do: () => hush(false) },
  ];
  return {
    say, later,
    // Ruidos sueltos (lobos): solo cuando no está pasando otra cosa
    get calm() { return !hushed && clock > free + 4 && clock > last + 4; },
    reset() { clock = free = still = steps = until = 0; last = -99; hushed = false; tasks = []; words = []; done = new Set(); },
    get log() { return done; },
    tick(dt) {
      clock += dt; const p = stage.walker.p, v = Math.hypot(p.vx, p.vz);
      const now = tasks.filter((t) => t.at <= clock); tasks = tasks.filter((t) => t.at > clock); for (const t of now.sort((a, b) => a.at - b.at)) t.fn();
      { const r = stage.runner; if (r) { const dx = r.x - p.x, dz = r.z - p.z, far = Math.hypot(dx, dz); const side = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw), front = -dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw); audio.chase({ far, pan: 0.9 * side / Math.max(far, 1.5), seen: front > Math.abs(side) * 1.1 }); } else audio.chase(null); }
      if (stage.indoors) return speak(); // el camino quedó afuera
      if (clock >= free) for (const b of LIST) {
        if (done.has(b.id)) continue; if (p.z < b.end) { done.add(b.id); if (b.id === 'hush') hush(true); continue; }
        if (p.z > b.z + (b.lead || 0) * Math.max(0, v - 1.9)) continue;
        if (b.only && !b.only()) { done.add(b.id); continue; } if (b.see && !ahead(p)) continue;
        done.add(b.id).add(b.id + '!'); free = clock + b.hold; last = clock; b.do(p, v); break;
      }
      // Si pasó de largo sin que se fuera, no puede quedar asomada
      if (stage.haunting === 'peek' && p.z < stage.figureAt + 4) stage.haunt('leave');
      speak();
      // Un paso de más: cuando frenás, algo atrás tuyo da uno más
      if (p.moving) still = 0; else { const was = still; still += dt; if (was < 0.42 && still >= 0.42 && clock > free && p.z < 165 && p.z > 45 && ++steps <= 3) audio.step(0.45, false); }
    },
  };
}
