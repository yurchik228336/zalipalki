import { TAU } from '../engine/physics.js';
import { palette, PALETTE_OPTIONS } from '../engine/color.js';

export default {
  id: 'spiro',
  cat: 'art',
  isNew: true,
  title: 'Спирограф',
  desc: 'Гипнотические узоры спирографа и гармонографа рисуются светящимся пером прямо на глазах.',
  params: [
    { key: 'mode', label: 'Режим', type: 'select', def: 'spiro', options: [['spiro', 'Спирограф (шестерёнки)'], ['harmono', 'Гармонограф (маятники)'], ['rose', 'Роза']] },
    { key: 'teeth', label: 'Зубцов малой шестерни', type: 'range', min: 5, max: 95, step: 1, def: 37, rand: [11, 80] },
    { key: 'ring', label: 'Зубцов большой шестерни', type: 'range', min: 40, max: 150, step: 1, def: 96, rand: [60, 144] },
    { key: 'pen', label: 'Положение пера', type: 'range', min: 0.1, max: 1.4, step: 0.01, def: 0.82, rand: [0.4, 1.2] },
    { key: 'size', label: 'Размер', type: 'range', min: 200, max: 500, step: 1, def: 440 },
    { key: 'speed', label: 'Скорость рисования', type: 'range', min: 0.2, max: 8, step: 0.1, def: 2, unit: '×', rand: [1, 4] },
    { key: 'damp', label: 'Затухание (гармонограф)', type: 'range', min: 0, max: 0.1, step: 0.001, def: 0.012 },
    { key: 'detune', label: 'Расстройка частот', type: 'range', min: 0, max: 0.05, step: 0.001, def: 0.012, rand: [0.002, 0.03] },
    { key: 'width', label: 'Толщина линии', type: 'range', min: 0.5, max: 8, step: 0.5, def: 2.5, rand: [1.5, 4] },
    { key: 'palette', label: 'Палитра', type: 'select', def: 'neon', options: PALETTE_OPTIONS },
    { key: 'cycles', label: 'Перелив цвета', type: 'range', min: 0.2, max: 10, step: 0.1, def: 2.5 },
    { key: 'gears', label: 'Показывать шестерни', type: 'toggle', def: true },
  ],
  create(p, api) {
    const { cx, cy, rng } = api;
    const S = p.size, size = Math.ceil(S * 2 + 60), ox = cx - size / 2, oy = cy - size / 2;
    const board = document.createElement('canvas');
    board.width = size; board.height = size;
    const bg = board.getContext('2d');
    bg.lineCap = 'round'; bg.lineJoin = 'round';
    const Rg = S, rg = (S * p.teeth) / Math.max(p.teeth + 1, p.ring), d = rg * p.pen;
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    const g0 = gcd(Math.round(p.teeth), Math.round(p.ring));
    const loops = Math.round(p.teeth) / g0; // число оборотов до замыкания
    const fr = [2 + rng.int(0, 2), 3 + rng.int(0, 2), 2 + rng.int(0, 2), 3 + rng.int(0, 2)].map((f) => f * (1 + (rng() - 0.5) * p.detune * 2));
    const ph = [0, rng() * TAU, rng() * TAU, rng() * TAU];
    const roseK = Math.round(p.teeth) / Math.round(p.ring / 10 || 1);
    const tEnd = p.mode === 'spiro' ? loops * TAU : p.mode === 'rose' ? TAU * Math.max(1, Math.round(p.ring / 10)) : 160;
    let u = 0, prev = null, done = false;
    function at(s) {
      if (p.mode === 'spiro') {
        const k = (Rg - rg) / rg;
        return [cx + (Rg - rg) * Math.cos(s) + d * Math.cos(k * s), cy + (Rg - rg) * Math.sin(s) - d * Math.sin(k * s)];
      }
      if (p.mode === 'rose') {
        const r = S * 0.95 * Math.cos(roseK * s) * (0.6 + 0.4 * p.pen);
        return [cx + r * Math.cos(s), cy + r * Math.sin(s)];
      }
      const e = Math.exp(-p.damp * s), A = S * 0.48;
      return [
        cx + A * e * (Math.sin(fr[0] * s + ph[0]) + Math.sin(fr[1] * s + ph[1])),
        cy + A * e * (Math.sin(fr[2] * s + ph[2]) + Math.sin(fr[3] * s + ph[3])),
      ];
    }
    return {
      get finished() { return done; },
      step(h) {
        if (done) { u += h; return; }
        const rate = (p.mode === 'harmono' ? 1.2 : 1.6) * p.speed;
        const steps = 6;
        bg.lineWidth = p.width;
        bg.globalCompositeOperation = 'lighter';
        for (let i = 0; i < steps; i++) {
          u += (h * rate) / steps;
          const pt = at(u);
          if (prev) {
            bg.strokeStyle = palette(p.palette, (u / tEnd) * p.cycles);
            bg.beginPath(); bg.moveTo(prev[0] - ox, prev[1] - oy); bg.lineTo(pt[0] - ox, pt[1] - oy); bg.stroke();
          }
          prev = pt;
        }
        if (u >= tEnd) { done = true; api.sound('note', { i: 12 }); }
      },
      render(g) {
        g.drawImage(board, ox, oy);
        if (!prev) return;
        if (p.gears && p.mode === 'spiro' && !done) {
          const k = (Rg - rg) / rg;
          const mx = cx + (Rg - rg) * Math.cos(u), my = cy + (Rg - rg) * Math.sin(u);
          g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 3;
          g.beginPath(); g.arc(cx, cy, Rg, 0, TAU); g.stroke();
          g.strokeStyle = 'rgba(255,255,255,0.35)';
          g.beginPath(); g.arc(mx, my, rg, 0, TAU); g.stroke();
          g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + d * Math.cos(k * u), my - d * Math.sin(k * u)); g.stroke();
        }
        const c = palette(p.palette, (u / tEnd) * p.cycles);
        g.fillStyle = c;
        g.beginPath(); g.arc(prev[0], prev[1], 10, 0, TAU); g.fill();
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(prev[0], prev[1], 4, 0, TAU); g.fill();
      },
      stats: () => [['Нарисовано', Math.min(100, Math.round((u / tEnd) * 100)) + '%']],
    };
  },
};
