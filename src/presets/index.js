// Каждый пресет — модуль с одинаковым интерфейсом:
// { id, title, desc, cat, params[], create(params, api) -> { step(h), render(g), stats(), finished } }
import rings from './ringEscape.js';
import traps from './traps.js';
import shaft from './spikeShaft.js';
import multi from './multipliers.js';
import smash from './smasher.js';
import comet from './comet.js';
import lasers from './lasers.js';
import hero from './ballRings.js';
import plinko from './plinko.js';
import polygon from './polygon.js';
import chain from './chain.js';
import race from './race.js';
import paint from './paintWar.js';
import neon from './neonDraw.js';
import spiro from './spiro.js';
import pendulum from './pendulum.js';
import sand from './sand.js';
import dvd from './dvd.js';

rings.cat = 'rings'; hero.cat = 'rings'; comet.cat = 'rings';
traps.cat = 'multiply'; shaft.cat = 'multiply'; multi.cat = 'multiply';
smash.cat = 'battle'; lasers.cat = 'battle';

export const CATEGORIES = [
  ['all', 'Все'],
  ['rings', 'Кольца и отскоки'],
  ['multiply', 'Размножение'],
  ['battle', 'Битвы и разрушение'],
  ['art', 'Гипноз и рисование'],
];

export const PRESETS = [
  rings, traps, shaft, multi, smash, comet, lasers, hero,
  plinko, polygon, chain, race, paint, neon, spiro, pendulum, sand, dvd,
];
export const byId = (id) => PRESETS.find((p) => p.id === id) || PRESETS[0];
