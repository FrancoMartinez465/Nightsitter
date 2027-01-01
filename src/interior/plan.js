// El plano: pisos, paredes, puertas, ventanas y escaleras. Medidas en metros, con la misma huella que la casa de afuera:
// el frente está en z = 0 y el fondo en z = -8.5. Abajo de todo, el sótano.
import * as THREE from 'three';
import { rnd } from './paint.js';

export const UP = 2.95, DOWN = -2.6, CEIL = 2.72, TOP = 5.62, X0 = -6.1, X1 = 6.35, Z1 = -8.35;
export const HALL = [-0.9, 1.4], STAIR = { x0: 0.45, x1: 1.4, z0: -3.6, z1: -7.5 }, CELLAR = { z0: -6.7, z1: -3.1 };
const FLOORS = { cellar: [-9, -0.6], ground: [-0.6, 1.5], upper: [1.5, 9], all: [-9, 9] };

const tones = [0xffffff, 0xd8cdbf, 0xeee2d2, 0xc9bdb0, 0xf6e8d8];
export function createPlan(b, M) {
  const walls = [], doors = [], windows = [], T = 0.12;
  const solid = (x1, z1, x2, z2, level = 'ground', thick = 0.03, low = false) => walls.push({ s: [x1, z1, x2, z2, thick], y: FLOORS[level], low }); // low: un mueble, que no tapa lo que hay arriba
  // Mueble que no se atraviesa
  const block = (x0, x1, z0, z1, level = 'ground') => { const c = 0.12, a = x0 + c, d = x1 - c, e = z0 + c, f = z1 - c; for (const q of [[a, e, d, e], [a, f, d, f], [a, e, a, f], [d, e, d, f]]) solid(...q, level, c - 0.06, true); };

  /* Pared. axis 'x': va de a hasta b sobre x, con z = at. neg y pos son los acabados de cada cara:
     { hi, lo, h } = arriba, zócalo de madera y su altura. holes: { a, b, lo, hi, door, win } */
  function wall(axis, at, a, z, y0, y1, level, neg, pos, holes = []) {
    const put = (u0, u1, v0, v1, style, side, base) => {
      if (!style || u1 - u0 < 0.005 || v1 - v0 < 0.005) return; const cut = style.lo ? y0 + style.h : y0, d = at + (side * T) / 4;
      const slab = (p, q, mat) => { if (q - p < 0.005) return; const w = u1 - u0, c = (u0 + u1) / 2, m = (p + q) / 2, o = { world: true, fixed: true, along: 'y' }; axis === 'x' ? b.box(w, q - p, T / 2, mat, c, m, d, o) : b.box(T / 2, q - p, w, mat, d, m, c, o); };
      if (style.logs) { slab(v0, v1, M.chink); const H = 0.236, dep = 0.085, w = u1 - u0, nx = Math.max(1, Math.round(w / 0.45)); for (let r = 0; r * H < y1 - y0; r++) { const cy = y0 + (r + 0.5) * H, lo = Math.max(v0, cy - H * 0.47), hi = Math.min(v1, cy + H * 0.47); if (hi - lo < 0.02) continue; // troncos apilados, con la junta de barro entre uno y otro
          const g = new THREE.PlaneGeometry(w, hi - lo, nx, 6), p = g.attributes.position, uv = g.attributes.uv, a = rnd(), c = rnd(), f = rnd(0, 6), z0 = side * T / 2; for (let i = 0; i < p.count; i++) { const Y = p.getY(i) + (hi + lo) / 2, X = p.getX(i) + (u0 + u1) / 2, t = Math.min(1, Math.abs((Y - cy) / (H * 0.485 + 0.005 * Math.sin(X * 1.7 + f)))); uv.setXY(i, (Math.asin(Math.max(-1, Math.min(1, (Y - cy) / (H / 2)))) * H * 0.55) / 1.15 + a, X / 1.15 + c); p.setZ(i, dep * Math.sqrt(Math.max(0, 1 - t * t)) + 0.006 * Math.sin(X * 2.3 + f * 2)); }
          g.computeVertexNormals(); axis === 'x' ? b.put(g, style.logs, side * 0 + (u0 + u1) / 2, (hi + lo) / 2, at + z0, { ry: side > 0 ? 0 : Math.PI, tint: tones[r % 5] }) : b.put(g, style.logs, at + z0, (hi + lo) / 2, (u0 + u1) / 2, { ry: side > 0 ? Math.PI / 2 : -Math.PI / 2, tint: tones[(r + 2) % 5] }); } return; }
      if (style.lo) slab(v0, Math.min(v1, cut), style.lo); slab(Math.max(v0, cut), v1, style.hi);
      const bar = (h, t, y, mat) => { const w = u1 - u0, c = (u0 + u1) / 2, e = at + side * (T / 2 + t / 2); axis === 'x' ? b.box(w, h, t, mat, c, y, e) : b.box(t, h, w, mat, e, y, c); };
      if (style.trim && v0 <= y0 + 0.001) bar(0.13, 0.022, y0 + 0.065, style.trim); if (style.lo && style.trim && v0 < cut && v1 > cut) bar(0.05, 0.034, cut, style.trim); if (style.trim && style.crown !== false && v1 >= y1 - 0.001) bar(0.09, 0.03, y1 - 0.045, style.trim);
    };
    const hs = [...holes].sort((p, q) => p.a - q.a); let u = a; const parts = []; for (const h of hs) { parts.push([u, h.a, y0, y1], [h.a, h.b, y0, h.lo], [h.a, h.b, h.hi, y1]); u = h.b; } parts.push([u, z, y0, y1]);
    for (const p of parts) { put(...p, neg, -1); put(...p, pos, 1); }
    let s = a; const seg = (p, q) => q - p > 0.01 && (axis === 'x' ? solid(p, at, q, at, level) : solid(at, p, at, q, level)); for (const h of hs) if (h.lo <= y0 + 0.01) { seg(s, h.a); s = h.b; } seg(s, z);
    for (const h of hs) frame(axis, at, h, y0, neg, pos, level);
  }

  // Marco de una abertura: puerta, arcada o ventana
  function frame(axis, at, h, y0, neg, pos, level) {
    const w = h.b - h.a, c = (h.a + h.b) / 2, mat = h.mat || M.trim, H = h.hi - h.lo;
    b.at(axis === 'x' ? c : at, 0, axis === 'x' ? at : c, axis === 'x' ? 0 : Math.PI / 2, () => {
      const deep = T + 0.02; for (const k of [-1, 1]) b.box(0.03, H, deep, mat, k * (w / 2 - 0.015), h.lo + H / 2, 0); b.box(w, 0.03, deep, mat, 0, h.hi - 0.015, 0);
      for (const s of [-1, 1]) { const st = axis === 'x' ? (s < 0 ? neg : pos) : s < 0 ? neg : pos; if (!st) continue; const more = st.logs ? 0.085 : 0, z = s * (T / 2 + 0.014 + more / 2); for (const k of [-1, 1]) b.box(0.1, H + (h.win ? 0.1 : 0.05), 0.03 + more, mat, k * (w / 2 + 0.045), h.lo + H / 2 + (h.win ? 0 : 0.025), z); b.box(w + 0.24, 0.11, 0.036 + more, mat, 0, h.hi + 0.05, z); if (h.win) { b.box(w + 0.26, 0.045, 0.12 + more, mat, 0, h.lo - 0.02, s * (T / 2 + 0.05 + more / 2)); b.box(w + 0.18, 0.09, 0.03 + more, mat, 0, h.lo - 0.085, z); } }
      if (h.win) { const [nx, ny] = h.win, e = 0.05; for (const k of [-1, 1]) { b.box(e, H, 0.05, mat, k * (w / 2 - 0.05), h.lo + H / 2, 0); b.box(w, e, 0.05, mat, 0, h.lo + H / 2 + k * (H / 2 - 0.05), 0); } for (let i = 1; i < nx; i++) b.box(0.032, H, 0.035, mat, -w / 2 + (i * w) / nx, h.lo + H / 2, 0); for (let i = 1; i < ny; i++) b.box(w, 0.032, 0.035, mat, 0, h.lo + (i * H) / ny, 0); b.sheet(w, H, M.pane, 0, h.lo + H / 2, 0, { whole: true }); }
    });
    if (h.win) windows.push({ axis, at, c, w, H, y: h.lo + H / 2, out: h.out });
    if (h.door) doors.push({ ...h.door, axis, at, a: h.a, b: h.b, y: h.lo, h: H, level, s: axis === 'x' ? [h.a, at, h.b, at, 0.03] : [at, h.a, at, h.b, 0.03] });
  }
  const floor = (x0, x1, z0, z1, y, mat, down) => b.sheet(x1 - x0, z1 - z0, mat, (x0 + x1) / 2, y, (z0 + z1) / 2, { rx: down ? Math.PI / 2 : -Math.PI / 2, world: true, u: (x0 + x1) / 2, v: (z0 + z1) / 2 });
  const hole = (a, z, o = {}) => ({ a, b: z, lo: 0, hi: 2.06, ...o }), [H0, H1] = HALL, S = STAIR;

  /* Acabados */
  const hall = { hi: M.paperHall, lo: M.wainscot, h: 1.02, trim: M.dark }, living = { hi: M.log, logs: M.log }, dining = { hi: M.paperDining, lo: M.wainscot, h: 0.98, trim: M.dark }, kitchen = { hi: M.paperKitchen, lo: M.beadboard, h: 1.15, trim: M.trim }, tiled = { hi: M.cream, lo: M.tile, h: 1.36, trim: M.white, crown: false }, kids = { hi: M.paperKids, lo: M.beadboard, h: 0.9, trim: M.white }, parents = { hi: M.paperParents, trim: M.dark }, rock = { hi: M.stone, crown: false }, planks = { hi: M.plank };

  /* Planta baja */
  for (const [a, z, c, d] of [[X0, S.x0, Z1, 0], [H1, X1, Z1, 0], [S.x0, H1, S.z0, 0], [S.x0, H1, Z1, CELLAR.z0]]) floor(a, z, c, d, 0, M.floor); // los baños y la cocina van encima; el hueco es la bajada al sótano
  wall('x', 0, X0, H0, 0, CEIL, 'ground', living, null, [hole(-5.35, -1.75, { lo: 0.62, hi: 2.3, win: [3, 1], out: 1 })]);
  wall('x', 0, H0, H1, 0, CEIL, 'ground', hall, null, [hole(-0.2, 0.7, { hi: 2.12, door: { id: 'front', side: -1, kind: 'front' } })]);
  wall('x', 0, H1, X1, 0, CEIL, 'ground', dining, null, [hole(3.1, 5.1, { lo: 0.9, hi: 2.2, win: [3, 2], out: 1 })]);
  wall('z', X0, Z1, 0, 0, CEIL, 'ground', null, living, [hole(-7.6, -6.5, { lo: 0.95, hi: 2.15, win: [2, 2], out: -1 })]);
  wall('x', Z1, X0, -3.05, 0, CEIL, 'ground', null, living); wall('x', Z1, -3.05, H0, 0, CEIL, 'ground', null, tiled); wall('x', Z1, H0, 0.45, 0, CEIL, 'ground', null, hall); wall('x', Z1, H1, X1, 0, CEIL, 'ground', null, kitchen);
  wall('z', X1, Z1, -4.1, 0, CEIL, 'ground', kitchen, null, [hole(-7.0, -5.8, { lo: 1.15, hi: 2.15, win: [2, 1], out: 1 })]); wall('z', X1, -4.1, 0, 0, CEIL, 'ground', dining, null);
  // Entrada con el living: arcada ancha y, al fondo, la puerta del baño de abajo
  wall('z', H0, -6.1, 0, 0, CEIL, 'ground', living, hall, [hole(-2.35, -0.85, { hi: 2.2 })]); wall('z', H0, Z1, -6.1, 0, CEIL, 'ground', tiled, hall, [hole(-7.75, -6.85, { door: { id: 'wc', side: -1, name: 'el baño' } })]);
  b.cyl(0.13, 0.14, CEIL, M.beam, -3.09, CEIL / 2, -6.06, { seg: 16 }); // poste de la esquina
  wall('x', -6.1, -3.05, H0, 0, CEIL, 'ground', tiled, living); wall('z', -3.05, Z1, -6.1, 0, CEIL, 'ground', living, tiled);
  // Entrada con el comedor, y la cocina con la puerta del sótano, que baja por abajo de la escalera
  wall('z', H1, -4.1, 0, 0, CEIL, 'ground', hall, dining, [hole(-2.75, -0.95, { hi: 2.2 })]); wall('z', H1, Z1, -4.1, 0, CEIL, 'ground', planks, kitchen, [hole(-7.62, -6.72, { door: { id: 'cellar', side: 1, kind: 'plank', name: 'el sótano' } })]);
  wall('x', -4.1, H1, X1, 0, CEIL, 'ground', kitchen, dining, [hole(2.3, 4.5, { hi: 2.2 })]);
  // Costado de la escalera: tablas hasta el escalón, baranda arriba
  solid(S.x0, S.z0, S.x0, Z1, 'ground'); solid(S.x0, S.z0, S.x0, S.z1, 'upper'); solid(S.x0, S.z0, S.x1, S.z0, 'upper');
  wall('x', -7.72, S.x0, S.x1, 0, CEIL, 'ground', null, planks); wall('z', S.x0, Z1, S.z1, 0, CEIL, 'ground', hall, null);
  { const n = 15, dz = (S.z0 - S.z1) / n, dy = UP / n, xm = (S.x0 + S.x1) / 2, w = S.x1 - S.x0 - 0.06;
    for (let i = 0; i < n; i++) { const y = (i + 1) * dy, z = S.z0 - (i + 0.5) * dz; b.box(w + 0.05, 0.04, dz + 0.035, M.step, xm - 0.01, y - 0.02, z + 0.015, { r: 0.012 }); b.box(w, dy - 0.04, 0.02, M.wainscot, xm, y - dy / 2 - 0.02, z + dz / 2 - 0.01); b.box(0.5, 0.012, dz + 0.02, M.carpet, xm, y + 0.005, z + 0.01, { r: 0.005 }); b.box(0.5, dy, 0.012, M.carpet, xm, y - dy / 2, z + dz / 2 + 0.004, { r: 0.005 }); }
    const side = new THREE.Shape([[S.z0 + 0.02, 0], [S.z0 + 0.02, 0.06], [S.z1, UP + 0.02], [S.z1, 0]].map((p) => new THREE.Vector2(...p))), sg = new THREE.ShapeGeometry(side), uv = sg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.1, uv.getY(i) / 1.1); const back = new THREE.ShapeGeometry(new THREE.Shape([[-S.z1, 0], [-S.z1, UP - 0.25], [-S.z0, 0]].map((p) => new THREE.Vector2(...p)))); b.put(back, M.dark, S.x0 + 0.01, 0, 0, { ry: Math.PI / 2 }); b.put(sg, M.wainscot, S.x0 - 0.012, 0, 0, { ry: -Math.PI / 2 });
    const L = Math.hypot(S.z0 - S.z1, UP), tilt = Math.atan2(UP, S.z0 - S.z1), mid = (S.z0 + S.z1) / 2; b.box(0.05, 0.26, L, M.dark, S.x0 - 0.02, UP / 2 - 0.02, mid, { rx: tilt }); b.box(0.065, 0.055, L, M.dark, S.x0 + 0.02, UP / 2 + 0.94, mid, { rx: tilt, r: 0.02 });
    b.box(w, 0.03, L, M.dark, xm, UP / 2 - 0.23, mid, { rx: tilt }); // panza de la escalera, se ve bajando al sótano
    const post = [[0.024, 0], [0.024, 0.1], [0.013, 0.13], [0.021, 0.2], [0.024, 0.32], [0.014, 0.55], [0.012, 0.72], [0.02, 0.76], [0.02, 0.9]];
    for (let i = 0; i < n; i++) for (const f of [0.25, 0.75]) b.lathe(post, M.dark, S.x0 + 0.02, (i + 1) * dy, S.z0 - (i + f) * dz, { seg: 10, sy: 1 + (0.5 - f) * -0.11 });
    const newel = (x, y, z) => { b.box(0.1, 1.16, 0.1, M.dark, x, y + 0.58, z); b.box(0.13, 0.03, 0.13, M.dark, x, y + 1.17, z); b.ball(0.055, M.dark, x, y + 1.23, z); }; newel(S.x0 + 0.02, 0, S.z0 + 0.06); newel(S.x0 + 0.02, UP, S.z1 + 0.03); newel(S.x0 + 0.02, UP, S.z0 + 0.0);
    // Baranda de arriba, alrededor del hueco
    b.box(0.065, 0.055, S.z0 - S.z1, M.dark, S.x0 + 0.02, UP + 0.94, mid, { r: 0.02 }); b.box(S.x1 - S.x0, 0.055, 0.065, M.dark, xm, UP + 0.94, S.z0, { r: 0.02 }); for (let z = S.z0 - 0.14; z > S.z1 + 0.1; z -= 0.13) b.lathe(post, M.dark, S.x0 + 0.02, UP, z, { seg: 10 }); for (let x = S.x0 + 0.16; x < S.x1 - 0.05; x += 0.13) b.lathe(post, M.dark, x, UP, S.z0, { seg: 10 });
    b.box(0.06, UP - CEIL + 0.03, S.z0 - S.z1, M.dark, S.x0 + 0.0, (UP + CEIL) / 2, mid); b.box(S.x1 - S.x0, UP - CEIL + 0.03, 0.06, M.dark, xm, (UP + CEIL) / 2, S.z0); }

  // El canto del entrepiso en los otros dos lados del hueco: sin esto, al subir se veía por adentro del piso
  { const h = UP - CEIL + 0.03, y = (UP + CEIL) / 2; b.box(T, h, S.z0 - S.z1 + 0.06, M.dark, H1, y, (S.z0 + S.z1) / 2); b.box(S.x1 - S.x0, h, 0.06, M.dark, (S.x0 + S.x1) / 2, y, S.z1 - 0.03); }

  /* Cielorraso de abajo y piso de arriba, con el hueco de la escalera */
  for (const [y, mat, d] of [[CEIL, M.ceil, 1], [UP, M.floorUp, 0]]) { floor(X0, H0, Z1, 0, y, mat, d); floor(H1, X1, Z1, 0, y, mat, d); floor(H0, S.x0, Z1, 0, y, mat, d); floor(S.x0, H1, S.z0, 0, y, mat, d); floor(S.x0, H1, Z1, S.z1, y, mat, d); }
  for (let z = -0.9; z > -8; z -= 1.25) b.cyl(0.115, 0.125, H0 - X0, M.beam, (X0 + H0) / 2, CEIL - 0.09, z, { rz: Math.PI / 2, seg: 14 }); for (let x = 2.2; x < 6; x += 1.15) b.box(0.13, 0.15, -Z1 - 4.2, M.beam, x, CEIL - 0.06, (Z1 - 4.1) / 2);
  for (const x of [2.55, 3.85, 5.15]) b.box(0.12, 0.1, 4, M.beam, x, CEIL - 0.04, -2.05);

  /* Planta alta. El baño da al pasillo, no a una pieza. */
  const Y = UP, up = (a, z, o = {}) => ({ a, b: z, lo: Y, hi: Y + 2.04, ...o });
  wall('x', 0, H1, X1, Y, TOP, 'upper', kids, null, [up(2.2, 3.5, { lo: Y + 0.85, hi: Y + 2.1, win: [2, 2], out: 1 })]); wall('x', 0, H0, H1, Y, TOP, 'upper', hall, null, [up(-0.15, 0.65, { lo: Y + 0.9, hi: Y + 2.05, win: [2, 2], out: 1 })]);
  wall('z', H1, -4.55, 0, Y, TOP, 'upper', hall, kids, [up(-2.75, -1.87, { door: { id: 'kids', side: 1, name: 'la pieza de los chicos', white: true } })]); wall('z', H1, Z1, -4.55, Y, TOP, 'upper', hall, tiled, [up(-8.3, -7.42, { door: { id: 'bath', side: 1, name: 'el baño', white: true } })]);
  wall('x', -4.55, H1, X1, Y, TOP, 'upper', tiled, kids); wall('z', 4.35, Z1, -4.55, Y, TOP, 'upper', tiled, null); wall('x', Z1, H1, 4.35, Y, TOP, 'upper', null, tiled, [up(2.6, 3.3, { lo: Y + 1.3, hi: Y + 2.05, win: [2, 1], out: -1 })]); wall('z', X1, -4.55, 0, Y, TOP, 'upper', kids, null);
  wall('x', Z1, H0, H1, Y, TOP, 'upper', null, hall); wall('z', H0, Z1, 0, Y, TOP, 'upper', parents, hall, [up(-5.1, -4.2, { door: { id: 'parents', side: -1, name: 'la pieza de los padres' } })]);
  wall('x', -1.7, X0, H0, Y, TOP, 'upper', parents, null, [up(-4.4, -2.9, { lo: Y + 0.5, hi: Y + 2.15, win: [2, 3], out: 1 })]); wall('z', X0, Z1, -1.7, Y, TOP, 'upper', null, parents); wall('x', Z1, X0, H0, Y, TOP, 'upper', null, parents);
  floor(H1, 4.35, Z1, -4.55, Y + 0.004, M.tileFloor); floor(-3.05, H0, Z1, -6.1, 0.004, M.tileFloor);
  floor(X0, X1, Z1, 0, TOP, M.ceil, 1); floor(H1, X1, -4.55, 0, TOP - 0.006, M.whitePlank, 1);
  // Techo inclinado contra los costados, como marca el tejado
  for (const [x, k, z0, z1] of [[X1, 1, -4.55, 0], [X0, -1, Z1, -1.7]]) { const run = 1.35, drop = 0.95, L = Math.hypot(run, drop), a = Math.atan2(drop, run); const white = k > 0; b.box(L, 0.05, z1 - z0, white ? M.whitePlank : M.ceil, x - k * run / 2, TOP - drop / 2 + 0.02, (z0 + z1) / 2, { rz: -k * a, along: 'x' }); for (let z = z0 + 0.4; z < z1; z += 1.0) b.box(L, 0.11, 0.1, white ? M.whiteWood : M.beam, x - k * run / 2, TOP - drop / 2 - 0.04, z, { rz: -k * a }); }

  /* Sótano */
  const D = DOWN, C = CELLAR; wall('x', -0.5, H1, X1, D, -0.08, 'cellar', rock, null); wall('x', Z1, H1, X1, D, -0.08, 'cellar', null, rock, [hole(3.05, 3.85, { lo: D, hi: D + 1.5, mat: M.dark, door: { id: 'tunnel', side: 1, kind: 'plank', name: 'esa puerta' } })]); wall('z', X1, Z1, -0.5, D, -0.08, 'cellar', rock, null);
  wall('z', H1, Z1, C.z1, D, -0.08, 'cellar', planks, rock); wall('z', H1, C.z1 + 1, -0.5, D, -0.08, 'cellar', null, rock); wall('x', C.z1 + 1, S.x0, H1, D, -0.08, 'cellar', rock, null); solid(S.x0, C.z0, S.x0, C.z1 + 1, 'cellar');
  wall('z', S.x0, C.z0 - 1, C.z1 + 1, D, -0.02, 'cellar', null, rock); // termina debajo del piso: a la misma altura, la piedra se asomaba entre las tablas
  floor(S.x0, H1, S.z0, C.z1 + 1, -0.08, M.ceilCellar, 1); floor(S.x0, X1, Z1, 0, D, M.dirt); floor(H1, X1, Z1, 0, -0.08, M.ceilCellar, 1); for (let x = 1.9; x < 6.3; x += 0.62) b.box(0.09, 0.13, 7.8, M.beam, x, -0.145, -4.4); b.box(4.9, 0.24, 0.2, M.beam, 3.85, -0.38, -4.4); for (const x of [2.6, 5.1]) { b.box(0.18, 2.3, 0.18, M.beam, x, D + 1.12, -4.4); block(x - 0.16, x + 0.16, -4.56, -4.24, 'cellar'); }
  { const n = 13, dz = (C.z1 - C.z0) / n, dy = -D / n; for (let i = 0; i < n; i++) b.box(0.88, 0.045, dz + 0.03, M.step, 0.92, -(i + 1) * dy + dy - 0.022 - (i ? 0 : 0.0), C.z0 + (i + 0.5) * dz, { along: 'x' }); const L = Math.hypot(C.z1 - C.z0, D), a = Math.atan2(-D, C.z1 - C.z0); for (const x of [0.52, 1.32]) b.box(0.045, 0.24, L, M.dark, x, D / 2 - 0.1, (C.z0 + C.z1) / 2, { rx: a }); b.box(0.04, 0.05, L, M.dark, 1.31, D / 2 + 0.92, (C.z0 + C.z1) / 2, { rx: a, r: 0.015 }); }
  // Túnel de tierra detrás de la puerta baja
  b.at(3.45, D, Z1, 0, () => { b.box(1.1, 0.05, 3, M.dirt, 0, -0.02, -1.5); b.cyl(0.85, 0.85, 3, M.black, 0, 0.75, -1.55, { rx: Math.PI / 2, open: true }); });
  return { walls, doors, windows, block, solid, floor };
}

// Altura del piso. Hay varios pisos uno arriba del otro: vale el que está más cerca de donde venís pisando.
export function groundAt(x, z, y) {
  if (z > 0.06 && y > -1 && y < 1.5) return -0.16; // la galería está un escalón más abajo
  const S = STAIR, C = CELLAR, list = [], inStrip = x > S.x0 - 0.06 && x < S.x1 + 0.06;
  if (inStrip && z < S.z0 && z > S.z1) list.push((UP * (S.z0 - z)) / (S.z0 - S.z1)); else list.push(UP);
  if (!inStrip || z > S.z0 || (z < C.z0 && z > -7.75) || x > S.x1) list.push(0);
  if (inStrip && z > C.z0 && z < C.z1) list.push((DOWN * (z - C.z0)) / (C.z1 - C.z0)); else if ((x > S.x1 - 0.06 || z >= C.z1) && z < 0) list.push(DOWN);
  return list.reduce((p, q) => (Math.abs(q - y) < Math.abs(p - y) ? q : p), 1e9);
}
