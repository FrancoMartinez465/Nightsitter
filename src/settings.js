// Preferencias y personaje elegido. Quedan guardados en este navegador.
const KEY = 'hollow-creek';
export const DEFAULTS = { quality: 'high', qualityChosen: false, brightness: 100, volume: 70, sensitivity: 100, shake: 100, fov: 62, subtitles: true };

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* sin guardado */ }

export const settings = { ...DEFAULTS, ...saved.settings };
export const player = { character: saved.player?.character ?? null };

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ settings, player })); } catch { /* sin guardado */ }
}
