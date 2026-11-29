export function hexToRgb(h) {
  h = String(h).replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgbToHex = (r, g, b) =>
  '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

export function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
export const hsl = (h, s = 90, l = 60, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;

export function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(255 * f(0), 255 * f(8), 255 * f(4));
}

const gradients = {
  fire: ['#2a0000', '#ff2200', '#ff8800', '#ffee55', '#ffffff'],
  ocean: ['#001a4d', '#0066ff', '#00d4ff', '#a8fff3', '#ffffff'],
  neon: ['#ff00e6', '#7a2bff', '#00f0ff', '#39ff14', '#fff200', '#ff00e6'],
  candy: ['#ff7eb6', '#ffd1e8', '#a0e7ff', '#c3b1ff', '#ff7eb6'],
  toxic: ['#0b3d00', '#39ff14', '#d4ff00', '#ffffff', '#39ff14'],
};

/** Цвет из палитры по t ∈ [0,1). */
export function palette(name, t) {
  t = ((t % 1) + 1) % 1;
  if (name === 'rainbow') return hslToHex(t * 360, 92, 58);
  if (name === 'pastel') return hslToHex(t * 360, 75, 78);
  const g = gradients[name] || gradients.neon;
  const x = t * (g.length - 1), i = Math.floor(x);
  return mix(g[i], g[Math.min(g.length - 1, i + 1)], x - i);
}

export const PALETTE_OPTIONS = [
  ['rainbow', 'Радуга'], ['neon', 'Неон'], ['pastel', 'Пастель'], ['fire', 'Огонь'],
  ['ocean', 'Океан'], ['candy', 'Конфетки'], ['toxic', 'Токсик'],
];
