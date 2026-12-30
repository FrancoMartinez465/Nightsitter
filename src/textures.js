// Texturas generadas por código, para no depender de archivos pesados.
import * as THREE from 'three';

let seed = 7;
export const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
// Lo mismo, dibujado k veces más grande: mismas medidas, más nitidez
function sharp(w, h, k) { const [c, g] = canvas(w * k, h * k); g.scale(k, k); return [c, g]; }
function tex(c, color = true) { const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// Tabla de madera con las letras caladas, como los carteles de los parques nacionales
export function plank(text, w, h, size, arrow) {
  const [c, g] = canvas(w, h), [b, k] = canvas(w, h);
  g.fillStyle = '#4d3a2c'; g.fillRect(0, 0, w, h);
  k.fillStyle = '#999'; k.fillRect(0, 0, w, h);
  for (let i = 0; i < h * 1.3; i++) {
    const y = rnd(0, h), a = rnd(0.04, 0.2), dark = rnd() < 0.62, amp = rnd(1, 5), ph = rnd(0, 6);
    for (const [q, col] of [[g, dark ? `rgba(24,12,6,${a})` : `rgba(158,132,104,${a * 0.7})`], [k, dark ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`]]) {
      q.strokeStyle = col; q.lineWidth = 1 + (i % 3); q.beginPath();
      for (let x = 0; x <= w; x += 32) q.lineTo(x, y + Math.sin(x / 170 + ph) * amp);
      q.stroke();
    }
  }
  for (let i = 0; i < 3; i++) { // nudos
    const x = rnd(0, w), y = rnd(0, h);
    for (let r = 16; r > 2; r -= 4) { g.strokeStyle = 'rgba(20,9,4,.4)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, r * 1.8, r, 0, 0, 7); g.stroke(); }
  }
  const edge = g.createLinearGradient(0, 0, 0, h); // humedad y musgo en los bordes
  edge.addColorStop(0, 'rgba(38,46,24,.75)'); edge.addColorStop(0.2, 'rgba(0,0,0,0)'); edge.addColorStop(0.82, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(8,6,4,.8)');
  g.fillStyle = edge; g.fillRect(0, 0, w, h);
  const cx = arrow ? w * 0.46 : w / 2, lines = text.split('\n');
  const write = (q, dx, dy, max) => lines.forEach((l, i) => q.fillText(l, cx + dx, h * 0.53 + (i - (lines.length - 1) / 2) * size * 1.06 + dy, max));
  for (const q of [g, k]) {
    q.font = `800 ${size}px "National Park", Overpass, "Trebuchet MS", sans-serif`;
    q.textAlign = 'center'; q.textBaseline = 'middle';
    const max = w * (arrow ? 0.8 : 0.9);
    if (q === g) { q.fillStyle = '#140a05'; write(q, -2, -4, max); q.fillStyle = '#e6dcb8'; } else q.fillStyle = '#1a1a1a';
    write(q, 0, 0, max);
  }
  g.globalCompositeOperation = 'source-atop'; // pintura gastada
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(60,36,22,${rnd(0.15, 0.65)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(2, 34), rnd(1, 2.4)); }
  return { map: tex(c), bump: tex(b, false) };
}

export function wood(vertical, plain) {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#6b5a4a'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = rnd() < 0.6 ? `rgba(18,13,10,${rnd(0.1, 0.5)})` : `rgba(170,160,140,${rnd(0.05, 0.25)})`;
    const l = rnd(20, 130), t = rnd(1, 4), x = rnd(-40, 256), y = rnd(-40, 256);
    vertical ? g.fillRect(x, y, t, l) : g.fillRect(x, y, l, t);
  }
  if (!vertical && !plain) for (let y = 0; y < 256; y += 32) { const s = g.createLinearGradient(0, y, 0, y + 32); s.addColorStop(0, 'rgba(0,0,0,.75)'); s.addColorStop(0.35, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = s; g.fillRect(0, y, 256, 32); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export function ground() {
  const [c, g] = canvas(512, 512);
  g.fillStyle = '#8b8b80'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = rnd(20, 215) | 0, r = rnd(0.6, 3.4);
    g.fillStyle = `rgba(${v},${v - 4},${v - 14},${rnd(0.12, 0.55)})`;
    g.beginPath(); g.ellipse(rnd(0, 512), rnd(0, 512), r * rnd(1, 2), r, rnd(0, 3), 0, 7); g.fill();
  }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export function grass() {
  const [c, g] = sharp(256, 128, 4);
  for (let i = 0; i < 95; i++) {
    const x = rnd(14, 242), h = rnd(40, 122), bend = rnd(-34, 34), l = rnd(30, 56) | 0;
    g.strokeStyle = `hsl(${rnd(58, 92) | 0} ${rnd(8, 19) | 0}% ${l}%)`; g.lineWidth = rnd(1.4, 3.4);
    g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + bend * 0.2, 128 - h * 0.6, x + bend, 128 - h); g.stroke();
  }
  return tex(c);
}

export function pine() {
  const [c, g] = sharp(256, 512, 3);
  g.fillStyle = '#241d17'; g.fillRect(124, 60, 8, 452);
  for (let y = 14; y < 470; y += 7) {
    const reach = Math.pow(y / 470, 0.8) * 112 * rnd(0.55, 1.05);
    for (const s of [-1, 1]) {
      const len = reach * rnd(0.6, 1.1), drop = len * rnd(0.22, 0.5);
      for (let i = 0; i < len; i += 3) {
        const x = 128 + s * i, yy = y + (i / len) ** 1.4 * drop;
        g.strokeStyle = `hsl(${rnd(92, 140) | 0} ${rnd(12, 26) | 0}% ${rnd(10, 27) | 0}%)`; g.lineWidth = 1.7;
        g.beginPath(); g.moveTo(x, yy); g.lineTo(x + s * rnd(1, 8), yy + rnd(4, 15)); g.stroke();
      }
    }
  }
  return tex(c);
}

export function glow() {
  const [c, g] = canvas(128, 128), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.12, 'rgba(255,255,255,.62)'); r.addColorStop(0.4, 'rgba(255,255,255,.13)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return tex(c);
}

export function stone() {
  const [c, g] = canvas(256, 512);
  g.fillStyle = '#23231f'; g.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 42) for (let x = -30 + ((y / 42) % 2) * 26; x < 256;) {
    const w = rnd(38, 74), v = rnd(78, 140) | 0; g.fillStyle = `rgb(${v},${v - 4},${v - 12})`;
    g.beginPath(); g.roundRect(x + 2, y + rnd(2, 5), w - 5, 36 - rnd(0, 5), 11); g.fill(); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 6, y + 29, w - 14, 6); x += w;
  }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function lines(base, step, paint) {
  const [c, g] = canvas(256, 256); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += step) paint(g, x, step);
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// Listones verticales de madera
export const slats = () => lines('#9a9088', 32, (g, x, w) => {
  const v = rnd(120, 190) | 0; g.fillStyle = `rgb(${v},${v - 8},${v - 18})`; g.fillRect(x, 0, w, 256);
  for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(30,18,10,${rnd(0.05, 0.24)})`; g.fillRect(x + rnd(2, w - 3), rnd(-60, 200), rnd(1, 2.5), rnd(50, 220)); }
  g.fillStyle = 'rgba(0,0,0,.8)'; g.fillRect(x, 0, 3, 256); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 3, 0, 2, 256);
});
// Chapa con juntas
export const seams = () => lines('#8d9599', 64, (g, x) => { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x, 0, 4, 256); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x + 4, 0, 3, 256); });

// Vidrio a oscuras: refleja el cielo y las copas de los pinos
export function nightGlass() {
  const [c, g] = canvas(256, 256), b = g.createLinearGradient(0, 0, 0, 256);
  b.addColorStop(0, '#2b3a3a'); b.addColorStop(0.55, '#151e1e'); b.addColorStop(1, '#070a0a'); g.fillStyle = b; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#080c0b';
  for (let x = -10; x < 270; x += rnd(18, 40)) { const h = rnd(70, 190), w = rnd(16, 30); g.beginPath(); g.moveTo(x, 256 - h); g.lineTo(x + w, 256); g.lineTo(x - w, 256); g.fill(); }
  return tex(c);
}

// Pared del fondo del living: biblioteca, cuadro, escalera y la luz de una lámpara. Nadie a la vista.
export function livingRoom() {
  const [c, g] = canvas(1024, 1486), Y = (m) => 1486 - m * 193, X = (m) => m * 193; // metros a píxeles
  g.fillStyle = '#a56d35'; g.fillRect(0, 0, 1024, 1486);
  const l = (x, y, r, a) => { const q = g.createRadialGradient(X(x), Y(y), 5, X(x), Y(y), X(r)); q.addColorStop(0, `rgba(255,226,160,${a})`); q.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = q; g.fillRect(0, 0, 1024, 1486); };
  l(3.6, 1.9, 2.4, 0.95); l(2.65, 4.2, 2.6, 0.7);
  g.fillStyle = '#4b2c15'; g.fillRect(X(0.25), Y(2.5), X(1.5), X(2.5)); // biblioteca
  for (let r = 0; r < 5; r++) { g.fillStyle = '#8a5528'; g.fillRect(X(0.31), Y(2.42 - r * 0.49), X(1.38), X(0.42)); for (let x = 0.34; x < 1.6;) { const w = rnd(0.035, 0.08); if (rnd() < 0.82) { g.fillStyle = `hsl(${rnd(8, 48) | 0} ${rnd(25, 55) | 0}% ${rnd(14, 48) | 0}%)`; const hh = rnd(0.24, 0.37); g.fillRect(X(x), Y(2.0 - r * 0.49 + hh), X(w) - 1, X(hh)); } x += w; } }
  g.fillStyle = '#24170d'; g.fillRect(X(2.05), Y(2.3), X(1.15), X(0.85)); g.fillStyle = '#c9a877'; g.fillRect(X(2.1), Y(2.25), X(1.05), X(0.75)); // cuadro: una familia, con uno de más
  g.fillStyle = '#5a3d22'; for (const [x, hh] of [[2.28, 0.46], [2.47, 0.5], [2.63, 0.3], [2.77, 0.26], [2.98, 0.6]]) { g.beginPath(); g.ellipse(X(x), Y(1.5 + hh), 11, 14, 0, 0, 7); g.fill(); g.fillRect(X(x) - 13, Y(1.5 + hh - 0.07), 26, X(hh - 0.07)); }
  g.fillStyle = '#3a2210'; for (let i = 0; i < 13; i++) g.fillRect(X(3.3 + i * 0.13), Y(0.22 + i * 0.22), X(0.36), 13); // escalera
  g.strokeStyle = '#23140a'; g.lineWidth = 7; g.beginPath(); g.moveTo(X(3.35), Y(1.15)); g.lineTo(X(4.95), Y(3.9)); g.stroke(); g.lineWidth = 3; for (let i = 0; i < 13; i++) { g.beginPath(); g.moveTo(X(3.42 + i * 0.13), Y(0.22 + i * 0.22)); g.lineTo(X(3.42 + i * 0.13), Y(1.25 + i * 0.22)); g.stroke(); }
  g.fillStyle = '#5b371a'; g.fillRect(0, Y(3.0), X(3.3), X(0.22)); g.fillStyle = '#1b0f07'; g.fillRect(X(1.2), Y(5.05), X(0.95), X(2.05)); // entrepiso y una puerta abierta, oscura
  return tex(c);
}

let puffTex;
export function puff() {
  if (puffTex) return puffTex;
  const [c, g] = canvas(256, 256);
  for (let i = 0; i < 46; i++) { const a = rnd(0, 6.3), d = rnd(0, 70), x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, r = rnd(24, 56), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.11)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); }
  return (puffTex = tex(c));
}

// La otra silueta: demasiado alta, con los brazos demasiado largos y el pelo caído
export function stranger() {
  const [c, g] = canvas(512, 1024);
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#000';
  const line = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  g.beginPath(); g.ellipse(272, 84, 40, 54, 0.22, 0, 7); g.fill(); // cabeza ladeada
  g.beginPath(); g.moveTo(236, 70); g.quadraticCurveTo(212, 170, 224, 262); g.lineTo(250, 190); g.lineTo(262, 280); g.lineTo(286, 190); g.lineTo(306, 250); g.quadraticCurveTo(326, 150, 308, 66); g.fill();
  line(26, 264, 120, 258, 190);
  g.beginPath(); g.moveTo(176, 196); g.quadraticCurveTo(256, 166, 336, 196); g.lineTo(312, 330); g.lineTo(300, 440); g.lineTo(318, 540); g.lineTo(194, 540); g.lineTo(212, 440); g.lineTo(200, 330); g.fill();
  line(27, 184, 212, 150, 430, 158, 650); line(27, 328, 212, 366, 430, 352, 668);
  for (const [x, y] of [[158, 650], [352, 668]]) for (const k of [-20, -8, 5, 18]) line(7, x, y, x + k, y + 74, x + k * 1.2, y + 112);
  line(40, 222, 520, 212, 760, 220, 1000); line(40, 290, 520, 302, 760, 290, 1000); line(24, 220, 1008, 196, 1012); line(24, 290, 1008, 316, 1012);
  return tex(c);
}

export function fromSVG(svg, w, h) {
  return new Promise((ok) => {
    const i = new Image();
    i.onload = () => { const [c, g] = canvas(w, h); g.drawImage(i, 0, 0, w, h); ok(tex(c)); };
    i.onerror = () => ok(null);
    i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

// Cortina con pliegues
export const curtain = () => lines('#d8cdb8', 32, (g, x, w) => { const q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, 'rgba(60,40,20,.55)'); q.addColorStop(0.5, 'rgba(255,250,235,.5)'); q.addColorStop(1, 'rgba(60,40,20,.45)'); g.fillStyle = q; g.fillRect(x, 0, w, 256); });

// Una hoja con punta y nervadura
function leaf(g, x, y, a, b, turn) { g.save(); g.translate(x, y); g.rotate(turn); g.beginPath(); g.moveTo(-a, 0); g.bezierCurveTo(-a * 0.5, -b * 1.25, a * 0.35, -b * 1.1, a * 1.1, 0); g.bezierCurveTo(a * 0.35, b * 1.1, -a * 0.5, b * 1.25, -a, 0); g.fill(); g.strokeStyle = 'rgba(40,16,4,.38)'; g.lineWidth = 0.45; g.beginPath(); g.moveTo(-a * 1.35, 0); g.lineTo(a * 0.9, 0); g.stroke(); g.restore(); }
// Árbol de otoño: ramas peladas y, si hay follaje, manchones de hojas
export function autumn(leaves) {
  const [c, g] = sharp(512, 512, 3); g.lineCap = 'round'; const tips = [];
  const branch = (x, y, a, len, w) => {
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; g.strokeStyle = `hsl(28 ${rnd(8, 16) | 0}% ${rnd(15, 26) | 0}%)`; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    if (w < 1.6) return tips.push([x2, y2]); if (w < 6) tips.push([x2, y2]);
    const n = w > 9 ? 3 : 2; for (let i = 0; i < n; i++) branch(x2, y2, a + (i - (n - 1) / 2) * rnd(0.5, 0.85) + rnd(-0.16, 0.16), len * rnd(0.68, 0.86), w * 0.62);
  };
  branch(256, 512, -Math.PI / 2 + 0.04, 125, 17);
  if (leaves) for (const [x, y] of tips) for (let i = 0; i < 9; i++) { g.fillStyle = `hsl(${rnd(14, 40) | 0} ${rnd(45, 72) | 0}% ${rnd(20, 42) | 0}%)`; leaf(g, x + rnd(-24, 24), y + rnd(-20, 22), rnd(2, 6) * 1.35, rnd(2, 5) * 0.95, rnd(0, 3) * 2.1); }
  return tex(c);
}

// Asfalto gastado
export function asphalt() {
  const [c, g] = canvas(256, 256); g.fillStyle = '#55555a'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) { const v = rnd(40, 140) | 0; g.fillStyle = `rgba(${v},${v},${v + 4},${rnd(0.1, 0.4)})`; g.fillRect(rnd(0, 256), rnd(0, 256), rnd(1, 3), rnd(1, 3)); }
  g.strokeStyle = 'rgba(20,20,22,.55)'; for (let i = 0; i < 5; i++) { g.lineWidth = rnd(1, 3); g.beginPath(); let x = rnd(0, 256), y = rnd(0, 256); g.moveTo(x, y); for (let k = 0; k < 7; k++) g.lineTo((x += rnd(-22, 22)), (y += rnd(4, 26))); g.stroke(); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// Cartel de ruta con texto
// Pintura vieja comida por el óxido
export function rust() {
  const [c, g] = canvas(1024, 1024); g.fillStyle = '#8f8d78'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? `rgba(60,58,44,${rnd(0.03, 0.14)})` : `rgba(210,206,184,${rnd(0.03, 0.12)})`; g.fillRect(rnd(0, 1024), rnd(0, 1024), rnd(1, 5), rnd(4, 60)); }
  for (let i = 0; i < 120; i++) { const x = rnd(0, 1024), y = rnd(0, 1024), R = rnd(8, 95) * rnd(0.4, 1); for (let j = 0; j < 46; j++) { const a = rnd(0, 6.3), d = R * Math.sqrt(rnd()), q = rnd(3, 6 + R * 0.24) * (1.15 - d / R); g.fillStyle = `rgba(${rnd(70, 128) | 0},${rnd(34, 58) | 0},${rnd(14, 28) | 0},${rnd(0.35, 0.85)})`; for (const ox of [-1024, 0, 1024]) { g.beginPath(); g.ellipse(x + Math.cos(a) * d + ox, y + Math.sin(a) * d * 0.8, q, q * rnd(0.6, 1), a, 0, 7); g.fill(); } } if (R > 26) for (let j = 0; j < 7; j++) { const px = x + rnd(-R, R) * 0.7, l = rnd(30, 170), k = g.createLinearGradient(0, y, 0, y + l); k.addColorStop(0, 'rgba(96,46,18,.6)'); k.addColorStop(1, 'rgba(96,46,18,0)'); g.fillStyle = k; g.fillRect(px, y, rnd(2, 7), l); } }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(28,14,8,${rnd(0.2, 0.6)})`; g.beginPath(); g.arc(rnd(0, 1024), rnd(0, 1024), rnd(0.6, 2.6), 0, 7); g.fill(); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// Pinito aromatizante: cartón impreso, con las ramas marcadas y el borde claro
export function airPine() {
  const [c, g] = canvas(384, 512); g.fillStyle = '#2f6b34'; g.fillRect(0, 0, 384, 512);
  for (let i = 0; i < 2600; i++) { const x = rnd(0, 384), y = rnd(0, 512), k = (x - 192) / 192; g.strokeStyle = rnd() < 0.5 ? `rgba(14,48,22,${rnd(0.2, 0.6)})` : `rgba(120,178,92,${rnd(0.12, 0.42)})`; g.lineWidth = rnd(1, 2.4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + k * 16 + rnd(-3, 3), y + rnd(8, 20)); g.stroke(); }
  for (const y of [150, 280, 425]) { const q = g.createLinearGradient(0, y - 46, 0, y + 12); q.addColorStop(0, 'rgba(6,26,12,0)'); q.addColorStop(0.75, 'rgba(6,26,12,.6)'); q.addColorStop(1, 'rgba(6,26,12,0)'); g.fillStyle = q; g.fillRect(0, y - 46, 384, 58); }
  g.fillStyle = '#e9e2c4'; g.beginPath(); g.roundRect(108, 330, 168, 62, 10); g.fill(); g.fillStyle = '#23512a'; g.font = '800 40px "National Park", sans-serif'; g.textAlign = 'center'; g.fillText('BOSQUE', 192, 375, 150); g.fillStyle = '#5b4a33'; g.fillRect(140, 436, 104, 76);
  return tex(c);
}
// Soga: hebras torcidas
export function rope() {
  const [c, g] = canvas(64, 64); g.fillStyle = '#4a3b26'; g.fillRect(0, 0, 64, 64);
  for (let k = -2; k < 4; k++) { for (let i = 0; i < 14; i++) { const o = k * 21.3 + i * 1.35, e = Math.sin((i / 13) * Math.PI); g.strokeStyle = `rgb(${60 + e * 92 + rnd(-14, 14) | 0},${48 + e * 76 + rnd(-12, 12) | 0},${30 + e * 50 | 0})`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, o); g.lineTo(64, o + 64 / 3 * 2); g.stroke(); } }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export function roadSign(rows, w, h, back, ink) {
  const [c, g] = canvas(w, h); g.fillStyle = ink; g.fillRect(0, 0, w, h); g.fillStyle = back; g.beginPath(); g.roundRect(10, 10, w - 20, h - 20, 18); g.fill();
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  rows.forEach(([t, size], i) => { g.font = `800 ${size}px "National Park", Overpass, sans-serif`; g.fillText(t, w / 2, (h * (i + 0.5 + (rows.length > 1 ? 0.12 * (0.5 - i / (rows.length - 1)) : 0))) / rows.length, w - 60); });
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(40,25,12,${rnd(0.05, 0.3)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 14), rnd(1, 5)); }
  return tex(c);
}
export { canvas, tex };
// Mancha oscura para apoyar las cosas en el piso
export function blob() {
  const [c, g] = canvas(128, 128), q = g.createRadialGradient(64, 64, 2, 64, 64, 63); for (const [t, a] of [[0, 0.85], [0.22, 0.72], [0.5, 0.3], [0.78, 0.07], [1, 0]]) q.addColorStop(t, `rgba(4,5,6,${a})`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return tex(c);
}
