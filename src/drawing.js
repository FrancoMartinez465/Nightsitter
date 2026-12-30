// El dibujo de atrás de la carta. Lo hizo Emily con crayones: la casa, el monte, los cuatro de la familia y alguien más.
// Cada trazo se pinta en una capa aparte y después se le saca grano, para que asome el papel como con un crayón de verdad.
const HAND = 'Mansalva, "Segoe Print", cursive', { sin, cos, PI, min, max, abs, hypot } = Math;

export function drawing(g, r, W, H, canvas) {
  const [layer, k] = canvas(W, H); k.lineCap = k.lineJoin = 'round';
  // Un trazo tembloroso, repasado varias veces
  const wax = (col, w, pts, times = 3, shake = 4, soft = 0.5) => { for (let n = 0; n < times; n++) { k.strokeStyle = col; k.globalAlpha = soft; k.lineWidth = w * r(0.65, 1.05); k.beginPath(); const p = pts.map(([x, y]) => [x + r(-shake, shake), y + r(-shake, shake)]); k.moveTo(...p[0]); for (let i = 1; i < p.length - 1; i++) k.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); k.lineTo(...p.at(-1)); k.stroke(); } k.globalAlpha = 1; };
  const line = (col, w, pts, times = 3, shake = 4) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = max(2, Math.round(hypot(b[0] - a[0], b[1] - a[1]) / 45)); wax(col, w, Array.from({ length: n + 1 }, (_, j) => [a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]), times, shake); } };
  const ring = (x, y, a, b = a, from = 0, turn = 6.6) => Array.from({ length: 22 }, (_, i) => [x + cos(from + (i / 21) * turn) * a, y + sin(from + (i / 21) * turn) * b]);
  // Relleno: idas y vueltas de crayón que a veces se pasan del borde
  const fill = (pts, col, gap = 9, w = 11, ang = -0.7, soft = 0.62, over = 5) => {
    const c = cos(ang), s = sin(ang), q = pts.map(([x, y]) => [x * c + y * s, -x * s + y * c]), y0 = min(...q.map((p) => p[1])), y1 = max(...q.map((p) => p[1])); let flip = 0; const path = [];
    for (let y = y0 + gap / 2; y < y1; y += gap * r(0.75, 1.2)) { const cut = []; q.forEach((a, i) => { const b = q[(i + 1) % q.length]; if ((a[1] < y) !== (b[1] < y)) cut.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }); cut.sort((a, b) => a - b); for (let i = 0; i + 1 < cut.length; i += 2) { const e = [cut[i] - r(-3, over), cut[i + 1] + r(-3, over)]; if (flip++ % 2) e.reverse(); path.push([e.map((x) => [x * c - y * s, x * s + y * c])]); } }
    k.strokeStyle = col; for (const [[a, b]] of path) { k.globalAlpha = soft * r(0.7, 1.1); k.lineWidth = w * r(0.75, 1.15); k.beginPath(); k.moveTo(...a); k.quadraticCurveTo((a[0] + b[0]) / 2 + r(-4, 4), (a[1] + b[1]) / 2 + r(-4, 4), ...b); k.stroke(); } k.globalAlpha = 1;
  };
  const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], shut = (p) => [...p, p[0]], dot = (x, y, q, col) => { k.fillStyle = col; k.beginPath(); k.arc(x, y, q, 0, 7); k.fill(); };
  const word = (text, x, y, size, col, tilt = 0) => { k.save(); k.translate(x, y); k.rotate(tilt); k.font = `${size}px ${HAND}`; k.fillStyle = k.strokeStyle = col; k.lineWidth = 2.5; let q = -k.measureText(text).width / 2; for (const ch of text) { k.save(); k.translate(q, r(-5, 5)); k.rotate(r(-0.1, 0.1)); k.fillText(ch, 0, 0); k.strokeText(ch, 0, 0); k.restore(); q += k.measureText(ch).width + 2; } k.restore(); };
  const INK = '#241c18', G = 1172;

  // Cielo de noche, con luna y estrellas
  fill([[28, 34], [996, 26], [996, 150], [760, 196], [520, 150], [250, 178], [28, 150]], '#3b4f8c', 10, 13, -0.12, 0.42, 14); fill([[28, 34], [996, 26], [996, 84], [28, 92]], '#27305e', 11, 12, 0.22, 0.4, 10);
  k.globalCompositeOperation = 'destination-out'; dot(866, 118, 62, '#000'); k.globalCompositeOperation = 'source-over';
  { const M = [...ring(866, 118, 54, 54, 0.9, 4.4), ...ring(892, 108, 40, 44, 4.9, -3.4)]; fill(M, '#e3b32c', 7, 9, 0.6, 0.75, 2); wax('#c98d17', 5, shut(M), 2, 2); dot(832, 108, 4, INK); wax(INK, 3, [[826, 138], [836, 146], [848, 146]], 2, 1); }
  for (const [x, y, q] of [[90, 78, 17], [214, 124, 13], [352, 70, 15], [560, 92, 18], [690, 62, 13], [962, 206, 13], [745, 140, 11]]) { const P = Array.from({ length: 6 }, (_, i) => [x + cos(-PI / 2 + i * 2.513) * q, y + sin(-PI / 2 + i * 2.513) * q]); line('#eac23a', 5, P, 3, 1.5); }

  // La casa: dos pisos, tejas, chimenea con humo, cortinas y el caminito
  fill(box(92, 372, 376, 268), '#b5793f', 9, 11, -0.9, 0.5); for (let y = 398; y < 636; y += 30) line('#7c4a22', 3, [[94, y], [466, y + r(-4, 4)]], 1, 3); line('#6b3b1b', 9, shut(box(92, 372, 376, 268)), 3);
  fill([[52, 380], [150, 238], [410, 238], [510, 380]], '#a8352a', 8, 11, 0.1, 0.62); for (let j = 0; j < 4; j++) for (let i = 0; i < 9 + j * 2; i++) { const w = 26, x = 280 + (i - (8 + j * 2) / 2) * w * 1.04, y = 262 + j * 33; wax('#64180f', 4, ring(x, y, w / 2, 15, 0.1, 2.95), 2, 1.5); } line('#7b1f16', 11, shut([[52, 380], [150, 238], [410, 238], [510, 380]]), 3);
  fill(box(346, 176, 46, 74), '#8d4a34', 8, 9, 0, 0.7); line('#5a2617', 6, [[346, 250], [346, 176], [392, 176], [392, 250]], 3); wax('#77736c', 7, Array.from({ length: 34 }, (_, i) => [372 + i * 4.6 + sin(i * 0.8) * (10 + i * 0.7), 166 - i * 1.4 + cos(i * 0.8) * (10 + i * 0.6)]), 2, 2);
  const pane = (x, y, w, h, lit) => { fill(box(x, y, w, h), lit ? '#f0c234' : '#1c1a22', 7, 10, 0.5, 0.85, 1); if (lit) for (const e of [0, 1]) { const a = x + e * w, b = x + w / 2 + (e ? 8 : -8); fill([[a, y], [b, y], [a + (e ? -10 : 10), y + h]], '#c4567c', 6, 7, 1.2, 0.75, 1); } line(INK, 6, shut(box(x, y, w, h)), 3, 2); line(INK, 4, [[x + w / 2, y], [x + w / 2, y + h]], 2, 2); line(INK, 4, [[x, y + h / 2], [x + w, y + h / 2]], 2, 2); };
  pane(124, 402, 76, 66, true); pane(362, 402, 76, 66, false); pane(124, 526, 76, 70, true); pane(362, 526, 76, 70, true); for (const e of [-1, 1]) dot(400 + e * 9, 428, 4.5, '#f3ead0'); // en la ventana oscura hay alguien
  fill(box(240, 502, 76, 138), '#2f6d4f', 7, 9, 1.4, 0.8, 1); line('#17392a', 7, [[240, 640], [240, 502], [316, 502], [316, 640]], 3, 2); dot(302, 576, 6, '#e8bf3a'); word('8', 278, 548, 34, '#f3ead0'); for (const [x, c] of [[110, '#d6447a'], [210, '#e2762a'], [336, '#d6447a'], [446, '#7c4fa8']]) { line('#3c7a34', 5, [[x, 654], [x + r(-3, 3), 622]], 2, 2); for (let i = 0; i < 5; i++) dot(x + cos(i * 1.257) * 8, 616 + sin(i * 1.257) * 8, 6, c); dot(x, 616, 5, '#eac23a'); }
  fill([[244, 644], [316, 644], [330, 740], [250, 860], [300, 990], [170, 990], [150, 850], [246, 730]], '#c2a26a', 9, 10, 0, 0.45, 5);

  // El monte: pinos y el árbol de donde cuelgan los muñequitos
  const pine = (x, y, s) => { fill(box(x - 9 * s, y - 10, 18 * s, 44 * s), '#6a4021', 6, 8, 1.5, 0.8, 1); for (let i = 0; i < 4; i++) { const w = (32 + i * 17) * s, t = y - (178 - i * 44) * s, T = [[x, t - 30 * s], [x + w, t + 36 * s], [x - w, t + 36 * s]]; fill(T, i % 2 ? '#2d6a3a' : '#3a7f42', 8, 10, 0.4 + i * 0.7, 0.62, 5); line('#1c4526', 5, shut(T), 2, 3); } };
  pine(592, 520, 0.98); pine(968, 640, 1.05); pine(560, 612, 0.55);
  { const x = 846; fill([[x - 28, 700], [x - 18, 420], [x + 22, 420], [x + 40, 700]], '#6f4526', 8, 10, 1.45, 0.78, 3); line('#3d2412', 7, [[x - 30, 702], [x - 17, 420]], 3); line('#3d2412', 7, [[x + 40, 702], [x + 22, 420]], 3); wax('#3d2412', 5, ring(x + 4, 560, 11, 17), 2, 2);
    wax('#5a361b', 15, [[x - 10, 470], [x - 70, 462], [x - 150, 456], [x - 214, 470]], 4, 3); for (const [cx, cy, a] of [[790, 330, 74], [890, 300, 84], [846, 376, 92], [930, 382, 60], [762, 396, 52]]) { fill(ring(cx, cy, a, a * 0.76), ['#d0701f', '#b9471d', '#dc9a27'][(cx + cy) % 3], 10, 12, r(-1, 1), 0.6, 8); wax('#8e3413', 5, Array.from({ length: 26 }, (_, i) => [cx + cos(i * 0.52) * a * (0.86 + 0.14 * sin(i * 2.6)), cy + sin(i * 0.52) * a * 0.72 * (0.86 + 0.14 * sin(i * 2.6))]), 2, 4); }
    [[652, 62, 30], [686, 58, 28], [720, 50, 20], [750, 48, 18], [784, 46, 44]].forEach(([q, d, s], i) => { const y = 462 + d; line('#8b7a55', 3, [[q, 464], [q, y - s * 0.2]], 1, 1); const c = i === 4 ? '#17130f' : '#6a4021'; wax(c, 4, ring(q, y, s * 0.2), 2, 1); line(c, 4, [[q, y + s * 0.2], [q, y + s]], 2, 1); line(c, 4, [[q - s * 0.42, y + s * 0.5], [q + s * 0.42, y + s * 0.44]], 2, 1); line(c, 4, [[q - s * 0.3, y + s * 1.6], [q, y + s], [q + s * 0.3, y + s * 1.6]], 2, 1); }); }

  // El pasto
  fill([[24, G - 6], [1000, G - 14], [1000, G + 54], [24, G + 58]], '#4c8a38', 9, 11, -0.25, 0.5, 8); for (let i = 0; i < 88; i++) { const x = 28 + i * 11.2; wax(i % 3 ? '#2f6b2a' : '#6da23d', 5, [[x, G + 10 + r(-8, 14)], [x + r(-6, 8), G - 22 + r(-12, 8)]], 2, 2); }

  // La familia: cabeza rellena, pelo, ropa, manos de cinco dedos y zapatos
  const person = (x, size, { hair, long, top, low, skirt, tie, bow, grin = 1 }, hold = [0, 0]) => {
    const y = G - size, q = size * 0.145, neck = y + q * 2, waist = neck + size * 0.3, bw = size * 0.135, skin = '#e2ab82';
    if (long) fill([[x - q * 1.2, y + q * 0.6], [x, y - q * 0.25], [x + q * 1.2, y + q * 0.6], [x + q * 1.35, neck + q * 1.5], [x - q * 1.35, neck + q * 1.5]], hair, 7, 9, 1.5, 0.75, 3);
    fill(ring(x, y + q, q), skin, 6, 9, 0.4, 0.85, 1); wax(INK, 5, ring(x, y + q, q), 2, 2);
    for (const e of [-1, 1]) { const s = skirt ? 0.5 : 0.8; line(skirt ? skin : low, 13, [[x + e * bw * s, waist], [x + e * bw * 0.95, G - 12]], 3, 2); fill(ring(x + e * bw * 1.25, G - 7, size * 0.055 + 5, 9), INK, 4, 7, 0, 0.9, 1); }
    const T = skirt ? [[x - bw * 0.8, neck + 4], [x + bw * 0.8, neck + 4], [x + bw * 1.9, waist + size * 0.16], [x - bw * 1.9, waist + size * 0.16]] : [[x - bw, neck + 4], [x + bw, neck + 4], [x + bw * 1.05, waist + 6], [x - bw * 1.05, waist + 6]]; fill(T, top, 7, 9, 0.8, 0.85, 2); line(INK, 5, shut(T), 2, 2);
    if (skirt) for (let i = 0; i < 6; i++) dot(x + r(-1, 1) * bw, neck + 22 + i * (size * 0.065), size * 0.014 + 1.5, '#f6ead0'); if (tie) { fill([[x - 5, neck + 6], [x + 5, neck + 6], [x + 9, waist - 14], [x, waist - 2], [x - 9, waist - 14]], '#a8352a', 4, 5, 1, 0.95, 0); }
    for (const e of [-1, 1]) { const to = hold[e < 0 ? 0 : 1] || [x + e * size * 0.27, waist - size * 0.02], from = [x + e * bw * 0.9, neck + size * 0.05]; line(top, 11, [from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 6]], 3, 2); line(skin, 9, [[(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 6], to], 3, 2); for (let f = 0; f < 5; f++) { const a = Math.atan2(to[1] - from[1], to[0] - from[0]) + (f - 2) * 0.42; line('#c98a5e', 4, [to, [to[0] + cos(a) * size * 0.05, to[1] + sin(a) * size * 0.05]], 2, 1); } }
    for (const e of [-1, 1]) { dot(x + e * q * 0.38, y + q * 0.88, q * 0.17, '#fbf6e6'); wax(INK, 2.5, ring(x + e * q * 0.38, y + q * 0.88, q * 0.17), 1, 0.6); dot(x + e * q * 0.38, y + q * 0.9, q * 0.085, INK); dot(x + e * q * 0.62, y + q * 1.24, q * 0.13, 'rgba(214,92,84,.55)'); }
    wax('#a3281e', 4, [[x - q * 0.42, y + q * (1.42 - 0.08 * grin)], [x, y + q * (1.42 + 0.2 * grin)], [x + q * 0.42, y + q * (1.42 - 0.08 * grin)]], 2, 1.5);
    for (let i = 0; i < (long ? 16 : 22); i++) { const a = -PI * (0.04 + 0.92 * (i / (long ? 15 : 21))); wax(hair, 6, [[x + cos(a) * q * 0.72, y + q + sin(a) * q * 0.72], [x + cos(a) * q * 1.2, y + q + sin(a) * q * (long ? 1.16 : 1.34)]], 2, 3); }
    if (bow) for (const e of [-1, 1]) fill([[x + q * 0.6, y + q * 0.02], [x + q * 0.6 + e * 17, y + q * 0.02 - 13], [x + q * 0.6 + e * 17, y + q * 0.02 + 13]], '#d6447a', 4, 6, 0, 0.95, 1);
  };
  const joinA = [208, G - 168], joinB = [784, G - 118], grab = [634, G - 122];
  person(122, 356, { hair: '#5b3a1c', top: '#3f6fae', low: '#3a3a44', tie: true }, [0, joinA]); person(300, 326, { hair: '#c08a2c', long: true, top: '#a8352a', skirt: true }, [joinA, 0]);
  person(708, 232, { hair: '#c08a2c', long: true, top: '#c4567c', skirt: true, bow: true }, [grab, joinB]); person(870, 196, { hair: '#5b3a1c', top: '#4c8a38', low: '#3f6fae', grin: -1 }, [joinB, 0]);
  { const h = [[784, 880], [766, 858], [745, 868], [748, 893], [784, 926], [820, 893], [823, 868], [802, 858], [784, 880]]; fill(h, '#c8322c', 6, 8, 0.7, 0.8, 1); wax('#7b1f16', 4, h, 2, 2); }

  // La quinta: más alta que todos, con el pelo hasta el piso y un brazo larguísimo que le agarra la mano a Emily
  { const x = 498, top = 640, D = '#14100e'; fill([[x - 34, top + 96], [x + 34, top + 96], [x + 104, G - 64], [x + 58, G - 92], [x + 20, G - 52], [x - 24, G - 88], [x - 62, G - 50], [x - 104, G - 74]], '#57534a', 7, 10, 1.35, 0.8, 3); line(D, 7, [[x - 34, top + 96], [x - 104, G - 74], [x - 62, G - 50], [x - 24, G - 88], [x + 20, G - 52], [x + 58, G - 92], [x + 104, G - 64], [x + 34, top + 96]], 3);
    for (const e of [-1, 1]) line(D, 8, [[x + e * 30, G - 76], [x + e * 33, G - 4], [x + e * 56, G + 2]], 3, 2);
    fill(ring(x, top + 56, 47, 56), '#e9e3d0', 6, 9, 0.3, 0.9, 1); wax(D, 6, ring(x, top + 56, 47, 56), 3, 3);
    for (const e of [-1, 1]) { fill(ring(x + e * 19, top + 44, 16, 18), D, 4, 7, e, 0.95, 1); dot(x + e * 19, top + 44, 4.5, '#fff8e2'); wax(D, 3, [[x + e * 20, top + 62], [x + e * 23, top + 84], [x + e * 21, top + 102]], 2, 2); } fill(ring(x, top + 86, 15, 22), D, 4, 7, 1, 0.95, 1);
    for (let i = 0; i < 70; i++) { const t = r(-1, 1), side = t < 0 ? -1 : 1, a = abs(t), out = side * (38 + a * 56); wax(i % 7 ? D : '#3a302a', 5, [[x + t * 24, top + r(-10, 6)], [x + side * (40 + a * 12), top + 40 + r(-8, 8)], [x + out, top + 170 + r(-20, 20)], [x + out + r(-16, 16), top + r(290, 440)]], 1, 4, 0.8); }
    line(D, 8, [[x - 32, top + 130], [x - 96, top + 262], [x - 112, top + 396]], 3, 3); for (let f = 0; f < 5; f++) line(D, 4, [[x - 112, top + 396], [x - 142 + f * 14, top + 452 + (f % 2) * 10]], 3, 2);
    line(D, 8, [[x + 32, top + 130], [x + 104, top + 280], [grab[0] - 2, grab[1]]], 3, 3); for (let f = 0; f < 5; f++) line(D, 4, [[grab[0] - 4, grab[1]], [grab[0] + 28, grab[1] - 20 + f * 11]], 3, 2); }

  // Los nombres. El de ella está tachado con tanta fuerza que casi rompe la hoja
  word('Papá', 122, G + 118, 56, '#2f5590', -0.03); word('Mamá', 300, G + 112, 56, '#a3281e', 0.02); word('yo', 708, G + 116, 58, '#c4567c', -0.04); word('Noah', 872, G + 112, 54, '#3c7a34', 0.04);
  word('ella', 500, G + 112, 56, INK, 0.02); for (let n = 0; n < 3; n++) line('#0c0908', 6, Array.from({ length: 15 }, (_, i) => [420 + i * 11 + r(-9, 9), G + (i % 2 ? 72 : 122) + r(-12, 12)]), 2, 3); wax('#0c0908', 7, ring(500, G + 97, 74, 20, 0.4, 12), 2, 9, 0.7);
  word('mi familia', 640, 216, 60, '#7c4fa8', -0.03);

  // Grano: el crayón no llega al fondo del papel
  const d = k.getImageData(0, 0, W, H), P = d.data, coarse = new Float32Array(W * 4); for (let i = 0; i < coarse.length; i++) coarse[i] = r();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4 + 3; if (!P[i]) continue; const n = coarse[((x >> 1) * 7 + (y >> 1) * 1031) % coarse.length] * 0.6 + coarse[(x * 3 + y * 517) % coarse.length] * 0.4, a = P[i] / 255; P[i] = 255 * a * min(1, max(0.12, (a * 1.25 + 0.28 - n) * 2.6)); }
  k.putImageData(d, 0, 0); g.drawImage(layer, 0, 0);
}
