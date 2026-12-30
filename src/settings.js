// Preferencias y personaje elegido. Quedan guardados en este navegador.
const KEY = 'hollow-creek';
export const DEFAULTS = { quality: 'mid', qualityChosen: false, brightness: 100, volume: 70, sensitivity: 100, subtitles: true };

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* sin guardado */ }

export const settings = { ...DEFAULTS, ...saved.settings };
export const player = { character: null, name: '', ...saved.player };

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ settings, player })); } catch { /* sin guardado */ }
}
