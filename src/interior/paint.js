// Dibujos del interior: empapelado, alfombras, fotos de la familia, la lista y el monte por la ventana.
import * as THREE from 'three';
let seed = 41; export const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export const tex = (c, rep) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const noise = (g, w, h, n, dark, light, a = 0.08) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? dark : light},${rnd(0.01, a)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 5), rnd(1, 5)); } };

// Empapelado viejo: ramitos en damero, rayas finas y manchas de humedad
export function wallpaper(base, leaf, flower, line) {
  const [c, g] = canvas(1024, 1024); g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let x = 0; x < 1024; x += 128) { g.fillStyle = line; g.globalAlpha = 0.35; g.fillRect(x + 62, 0, 2, 1024); g.fillRect(x + 68, 0, 1, 1024); g.globalAlpha = 1; }
  const sprig = (x, y, k) => { g.save(); g.translate(x, y); g.scale(k, 1); g.strokeStyle = leaf; g.fillStyle = leaf; g.lineWidth = 3; g.beginPath(); g.moveTo(-6, 48); g.quadraticCurveTo(12, 10, -2, -34); g.stroke();
    for (const [px, py, a] of [[2, 30, 0.5], [6, 12, -0.6], [4, -4, 0.5], [2, -18, -0.7]]) for (const s of [-1, 1]) { g.save(); g.translate(px, py); g.rotate(a * 0.4 + s * 0.9); g.beginPath(); g.ellipse(0, -13, 5, 14, 0, 0, 7); g.fill(); g.restore(); }
    for (const [px, py, r] of [[-2, -40, 11], [16, -20, 7], [-17, -14, 7]]) { g.fillStyle = flower; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(px + Math.cos(i * 1.257) * r * 0.7, py + Math.sin(i * 1.257) * r * 0.7, r * 0.55, 0, 7); g.fill(); } g.fillStyle = line; g.beginPath(); g.arc(px, py, r * 0.35, 0, 7); g.fill(); } g.restore(); };
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if ((i + j) % 2 === 0) sprig(i * 128 + 64 - 64 * 0, j * 128 + 64, j % 2 ? 1 : -1);
  noise(g, 1024, 1024, 9000, '40,25,10', '255,240,210', 0.07);
  for (let i = 0; i < 9; i++) { const x = rnd(150, 870), y = rnd(150, 870), r = rnd(60, 150), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(70,45,15,${rnd(0.05, 0.16)})`); q.addColorStop(1, 'rgba(70,45,15,0)'); g.fillStyle = q; g.fillRect(0, 0, 1024, 1024); }
  return tex(c, true);
}

// Alfombra tejida: guardas, medallones y desgaste en el medio
export function rug(w, h, A, B, C, D) {
  const [c, g] = canvas(w, h); g.fillStyle = A; g.fillRect(0, 0, w, h); const m = Math.min(w, h);
  const frame = (o, t, col) => { g.strokeStyle = col; g.lineWidth = t; g.strokeRect(o, o, w - o * 2, h - o * 2); };
  frame(m * 0.03, m * 0.02, C); frame(m * 0.085, m * 0.06, B); frame(m * 0.135, m * 0.012, D); frame(m * 0.19, m * 0.008, C);
  const dia = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.72, y); g.lineTo(x, y + r); g.lineTo(x - r * 0.72, y); g.fill(); };
  const e = m * 0.085, s = m * 0.075; for (let x = e; x < w - e; x += s) for (const y of [e, h - e]) dia(x + s / 2, y, s * 0.36, D); for (let y = e; y < h - e; y += s) for (const x of [e, w - e]) dia(x, y + s / 2, s * 0.36, D);
  const n = Math.max(1, Math.round(h / w)), st = h / n; for (let i = 0; i < n; i++) { const y = st * (i + 0.5), x = w / 2, r = Math.min(w * 0.36, st * 0.42); dia(x, y, r, B); dia(x, y, r * 0.84, C); dia(x, y, r * 0.74, A); dia(x, y, r * 0.5, D); dia(x, y, r * 0.36, B); dia(x, y, r * 0.16, C); for (let k = 0; k < 8; k++) dia(x + Math.cos(k * 0.785) * r * 0.62, y + Math.sin(k * 0.785) * r * 0.86, r * 0.07, C); }
  for (let i = 0; i < 260; i++) dia(rnd(m * 0.22, w - m * 0.22), rnd(m * 0.22, h - m * 0.22), rnd(3, 7), [B, C, D][i % 3]);
  g.globalAlpha = 0.13; g.fillStyle = '#000'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.6); g.globalAlpha = 1;
  const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0.25, 'rgba(150,130,100,0)'); q.addColorStop(0.5, 'rgba(150,130,100,.28)'); q.addColorStop(0.75, 'rgba(150,130,100,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  noise(g, w, h, 16000, '20,10,5', '230,210,180', 0.16); return tex(c);
}

// Foto familiar en sepia. Los cuatro posan. Atrás, fuera de foco, hay uno más.
export function photo(kind = 0) {
  const W = 384, H = kind % 3 === 1 ? 480 : 300, [c, g] = canvas(W, H), b = g.createLinearGradient(0, 0, 0, H); b.addColorStop(0, '#b9a37c'); b.addColorStop(0.62, '#8d7650'); b.addColorStop(0.63, '#77623f'); b.addColorStop(1, '#54432a'); g.fillStyle = b; g.fillRect(0, 0, W, H);
  g.filter = 'blur(5px)'; for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(66,52,30,${rnd(0.25, 0.6)})`; const x = rnd(0, W), w = rnd(18, 40); g.beginPath(); g.moveTo(x, rnd(0, H * 0.25)); g.lineTo(x + w, H * 0.66); g.lineTo(x - w, H * 0.66); g.fill(); }
  const man = (x, foot, h, cloth, skin, hair, dress) => { const u = h / 7.2, y = foot - h; g.fillStyle = cloth; g.beginPath(); g.moveTo(x - u * 1.05, y + u * 1.75); g.quadraticCurveTo(x, y + u * 1.1, x + u * 1.05, y + u * 1.75); g.lineTo(x + u * 1.25, y + u * 4.1); g.lineTo(x + u * (dress ? 1.35 : 0.8), y + u * (dress ? 5.7 : 7.1)); g.lineTo(x - u * (dress ? 1.35 : 0.8), y + u * (dress ? 5.7 : 7.1)); g.lineTo(x - u * 1.25, y + u * 4.1); g.fill();
    g.fillStyle = skin; if (dress) { g.fillRect(x - u * 0.6, y + u * 5.6, u * 0.4, u * 1.5); g.fillRect(x + u * 0.2, y + u * 5.6, u * 0.4, u * 1.5); } g.fillRect(x - u * 0.25, y + u * 0.8, u * 0.5, u * 0.7); g.beginPath(); g.ellipse(x, y + u * 0.55, u * 0.46, u * 0.6, 0, 0, 7); g.fill(); g.fillStyle = hair; g.beginPath(); g.ellipse(x, y + u * 0.3, u * 0.5, u * 0.42, 0, Math.PI, 0); g.fill(); if (dress) { g.fillRect(x - u * 0.52, y + u * 0.25, u * 0.18, u * 1.1); g.fillRect(x + u * 0.34, y + u * 0.25, u * 0.18, u * 1.1); }
    g.fillStyle = 'rgba(40,24,10,.75)'; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * u * 0.17, y + u * 0.52, u * 0.055, 0, 7); g.fill(); } g.fillRect(x - u * 0.13, y + u * 0.8, u * 0.26, u * 0.045); };
  g.filter = 'blur(3.4px)'; const gx = W * [0.8, 0.62, 0.17, 0.5][kind % 4]; man(gx, H * 0.9, H * 0.83, '#1d150c', '#6d5a3c', '#140d07'); g.fillStyle = 'rgba(20,12,6,.55)'; g.fillRect(gx - H * 0.05, H * 0.1, H * 0.1, H * 0.06); // sin cara
  g.filter = 'blur(.7px)'; const F = H * 0.97; if (kind % 3 === 1) { man(W * 0.36, F, H * 0.5, '#c9b88f', '#d8c196', '#5e4524', true); man(W * 0.66, F, H * 0.42, '#5f5032', '#d8c196', '#4a3518'); } else { man(W * 0.28, F, H * 0.74, '#3c3020', '#cfb88c', '#2e2010'); man(W * 0.66, F, H * 0.69, '#a8946a', '#d8c196', '#4a3216', true); man(W * 0.43, F, H * 0.5, '#d2c39b', '#dcc79c', '#5e4524', true); man(W * 0.545, F, H * 0.41, '#5f5032', '#dcc79c', '#4a3518'); }
  g.filter = 'none'; const v = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(35,20,6,.6)'); g.fillStyle = v; g.fillRect(0, 0, W, H); noise(g, W, H, 2600, '30,18,6', '255,240,205', 0.13); return { map: tex(c), ratio: W / H };
}

// Cuadro al óleo de la montaña
export function landscape() {
  const [c, g] = canvas(768, 512), b = g.createLinearGradient(0, 0, 0, 512); b.addColorStop(0, '#4d5a5c'); b.addColorStop(0.45, '#b98f56'); b.addColorStop(1, '#2a2a1a'); g.fillStyle = b; g.fillRect(0, 0, 768, 512);
  for (const [y, col, a] of [[230, '#6d6a5b', 60], [285, '#4b5146', 45], [340, '#2d3528', 30]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, 512); for (let x = 0; x <= 768; x += 16) g.lineTo(x, y - Math.abs(Math.sin(x / 130 + y) * a) - rnd(0, 9)); g.lineTo(768, 512); g.fill(); }
  for (let i = 0; i < 70; i++) { const x = rnd(0, 768), h = rnd(50, 150), y = rnd(420, 512); g.fillStyle = `rgba(${rnd(12, 30) | 0},${rnd(20, 38) | 0},18,.9)`; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + h * 0.2, y); g.lineTo(x - h * 0.2, y); g.fill(); }
  g.fillStyle = '#120d08'; g.fillRect(430, 372, 46, 34); g.beginPath(); g.moveTo(422, 374); g.lineTo(453, 350); g.lineTo(484, 374); g.fill(); g.fillStyle = '#ffcf6b'; g.fillRect(440, 382, 9, 9);
  for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '20,14,6' : '255,230,180'},${rnd(0.02, 0.09)})`; g.fillRect(rnd(0, 768), rnd(0, 512), rnd(4, 18), rnd(1, 3)); } return tex(c);
}

// La lista de quehaceres del comedor
export function list() {
  const W = 1024, H = 1424, [c, g] = canvas(W, H); g.fillStyle = '#dccfae'; g.fillRect(0, 0, W, H); noise(g, W, H, 7000, '120,96,58', '255,250,232', 0.1);
  g.fillStyle = 'rgba(70,104,140,.28)'; for (let y = 210; y < H - 40; y += 92) g.fillRect(0, y, W, 2.5); g.fillStyle = 'rgba(170,60,50,.35)'; g.fillRect(118, 0, 3, H);
  const s = g.createRadialGradient(800, 1180, 92, 800, 1180, 122); s.addColorStop(0, 'rgba(96,58,20,0)'); s.addColorStop(0.45, 'rgba(96,58,20,.34)'); s.addColorStop(1, 'rgba(96,58,20,0)'); g.fillStyle = s; g.fillRect(640, 1020, 330, 330);
  g.fillStyle = '#17213f'; const rows = [['Quehaceres', 104], ['1. Cerrar todas las ventanas', 66], ['2. Correr las cortinas', 66], ['3. Que no se apague el fuego', 66], ['4. Lavar los platos', 66], ['5. Sacar la basura ANTES', 66], ['    de que oscurezca', 66], ['6. Mirar que duerman', 66], ['7. Contar a los chicos', 66], ['', 1], ['Son dos.', 96]];
  rows.forEach(([t, z], i) => { g.font = `${z}px Mansalva, cursive`; g.save(); g.translate(i ? 142 : 250, 196 + i * 92 + (i === 10 ? 20 : 0)); g.rotate(rnd(-0.01, 0.005)); g.scale(Math.min(1, 820 / Math.max(1, g.measureText(t).width)), 1); g.fillText(t, 0, 0); g.restore(); });
  g.strokeStyle = '#17213f'; g.lineWidth = 6; for (const k of [0, 14]) { g.beginPath(); g.moveTo(146, 1158 + k); g.quadraticCurveTo(300, 1150 + k, 500, 1162 + k); g.stroke(); }
  g.fillStyle = 'rgba(70,50,24,.22)'; g.fillRect(0, H / 2, W, 4); g.fillRect(W / 2, 0, 4, H); return tex(c);
}

// El monte de noche, del otro lado del vidrio
export function forest() {
  const [c, g] = canvas(2048, 1024), b = g.createLinearGradient(0, 0, 0, 1024); b.addColorStop(0, '#0e1a22'); b.addColorStop(0.55, '#1b2b33'); b.addColorStop(0.8, '#1a262a'); b.addColorStop(1, '#06090a'); g.fillStyle = b; g.fillRect(0, 0, 2048, 1024);
  for (const [n, col, h0, h1, blur] of [[60, '#16232a', 380, 620, 5], [44, '#0d171c', 480, 800, 3], [24, '#050a0c', 640, 1000, 1.2]]) { g.filter = `blur(${blur}px)`; g.fillStyle = col; for (let i = 0; i < n; i++) { const x = rnd(-40, 2088), h = rnd(h0, h1), y = 940 - h; g.fillRect(x - 5, y + 40, 10, h); for (let k = 0; k < 15; k++) { const f = k / 15, w = (18 + f * h * 0.17) * rnd(0.7, 1.15), yy = y + f * h * 0.86; g.beginPath(); g.moveTo(x, yy - 22); g.lineTo(x + w, yy + 34); g.lineTo(x, yy + 20); g.lineTo(x - w, yy + 34); g.fill(); } } }
  g.filter = 'none'; const f = g.createLinearGradient(0, 640, 0, 1024); f.addColorStop(0, 'rgba(60,84,92,0)'); f.addColorStop(0.7, 'rgba(60,84,92,.35)'); f.addColorStop(1, 'rgba(20,30,32,.7)'); g.fillStyle = f; g.fillRect(0, 640, 2048, 384); return tex(c);
}
export function glowMap() { const [c, g] = canvas(128, 128), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.3, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return tex(c); }
export function clock() { const [c, g] = canvas(256, 256); g.fillStyle = '#d9cba4'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); noise(g, 256, 256, 900, '90,60,20', '255,245,220', 0.12); g.fillStyle = '#21180d'; g.font = '700 26px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { const a = (i * Math.PI) / 6; g.save(); g.translate(128 + Math.sin(a) * 98, 128 - Math.cos(a) * 98); g.rotate(a); g.fillText(t, 0, 0); g.restore(); }); const hand = (a, l, w) => { g.save(); g.translate(128, 128); g.rotate(a); g.fillRect(-w / 2, -l, w, l + 12); g.restore(); }; hand(4.35, 52, 9); hand(3.0, 82, 5); return tex(c); }
