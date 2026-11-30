// Работа с параметрами: значения по умолчанию, рандом по сиду, кодирование в ссылку.
import { makeRng } from './engine/rng.js';
import { hslToHex } from './engine/color.js';
import { PRESETS, byId } from './presets/index.js';

export function defaults(preset) {
  const o = {};
  for (const p of preset.params) o[p.key] = p.def;
  return o;
}

const snap = (v, p) => {
  const st = p.step || 1;
  const r = Math.round((v - p.min) / st) * st + p.min;
  return +Math.min(p.max, Math.max(p.min, r)).toFixed(4);
};

export function randomize(preset, seed) {
  const rng = makeRng(seed * 31 + 7);
  const o = {};
  const baseHue = rng() * 360;
  let ci = 0;
  for (const p of preset.params) {
    if (p.type === 'range') {
      const [a, b] = p.rand || [p.min, p.max];
      o[p.key] = snap(a + (b - a) * rng(), p);
    } else if (p.type === 'color') {
      o[p.key] = hslToHex((baseHue + ci++ * (60 + rng() * 80)) % 360, 85 + rng() * 15, 55 + rng() * 15);
    } else if (p.type === 'toggle') {
      o[p.key] = p.key === 'trail' || p.key === 'target' || p.key === 'face' ? true : rng() < 0.5;
    } else if (p.type === 'text') {
      o[p.key] = p.def;
    } else if (p.type === 'select') {
      o[p.key] = p.options[Math.floor(rng() * p.options.length)][0];
    }
  }
  return o;
}

export function coerce(preset, key, raw) {
  const p = preset.params.find((x) => x.key === key);
  if (!p) return undefined;
  if (p.type === 'range') { const v = parseFloat(raw); return Number.isFinite(v) ? Math.min(p.max, Math.max(p.min, v)) : p.def; }
  if (p.type === 'toggle') return raw === true || raw === '1' || raw === 'true';
  if (p.type === 'color') { const s = String(raw).replace('#', ''); return /^[0-9a-f]{6}$/i.test(s) ? '#' + s.toLowerCase() : p.def; }
  if (p.type === 'text') return String(raw).slice(0, 24);
  if (p.type === 'select') return p.options.some((o) => o[0] === raw) ? raw : p.def;
}

export function encodeState({ presetId, seed, params }) {
  const preset = byId(presetId);
  const q = new URLSearchParams();
  q.set('p', presetId);
  q.set('seed', String(seed));
  for (const p of preset.params) {
    const v = params[p.key];
    if (v === p.def) continue;
    q.set(p.key, p.type === 'toggle' ? (v ? '1' : '0') : p.type === 'color' ? String(v).replace('#', '') : String(v));
  }
  return q.toString();
}

export function decodeState(hash) {
  const q = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  const id = q.get('p');
  if (!id || !PRESETS.some((p) => p.id === id)) return null;
  const preset = byId(id);
  const params = defaults(preset);
  for (const p of preset.params) if (q.has(p.key)) params[p.key] = coerce(preset, p.key, q.get(p.key));
  const seed = parseInt(q.get('seed'), 10);
  return { presetId: id, seed: Number.isFinite(seed) && seed > 0 ? seed : 1, params };
}
