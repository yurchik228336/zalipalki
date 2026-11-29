// Каждый пресет — модуль с одинаковым интерфейсом: { id, title, desc, params[], create(params, api) -> { step(h), render(g), stats(), finished } }
import rings from './ringEscape.js';
import traps from './traps.js';
import shaft from './spikeShaft.js';
import multi from './multipliers.js';
import smash from './smasher.js';
import comet from './comet.js';
import lasers from './lasers.js';
import hero from './ballRings.js';

export const PRESETS = [rings, traps, shaft, multi, smash, comet, lasers, hero];
export const byId = (id) => PRESETS.find((p) => p.id === id) || PRESETS[0];
