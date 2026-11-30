import { TAU, DEG } from '../engine/physics.js';
import { palette, PALETTE_OPTIONS } from '../engine/color.js';

export default {
  id: 'pendulum',
  cat: 'art',
  isNew: true,
  title: 'Волна маятников',
  desc: 'Ряд маятников разной длины: они расходятся в змейку, хаос и снова сходятся в одну линию.',
  params: [
    { key: 'n', label: 'Маятников', type: 'range', min: 6, max: 40, step: 1, def: 18, rand: [12, 30] },
    { key: 'cycle', label: 'Полный цикл', type: 'range', min: 10, max: 120, step: 1, def: 40, unit: 'с', rand: [25, 60] },
    { key: 'k', label: 'Колебаний у самого длинного', type: 'range', min: 5, max: 60, step: 1, def: 20, rand: [12, 35] },
    { key: 'amp', label: 'Размах', type: 'range', min: 5, max: 60, step: 1, def: 28, unit: '°', rand: [18, 40] },
    { key: 'view', label: 'Вид', type: 'select', def: 'side', options: [['side', 'Сбоку'], ['top', 'Сверху (змейка)'], ['circle', 'По кругу']] },
    { key: 'bobR', label: 'Размер грузиков', type: 'range', min: 6, max: 30, step: 1, def: 15, rand: [10, 20] },
    { key: 'palette', label: 'Палитра', type: 'select', def: 'rainbow', options: PALETTE_OPTIONS },
    { key: 'trail', label: 'Шлейф', type: 'toggle', def: true },
    { key: 'notes', label: 'Нота при проходе центра', type: 'toggle', def: true },
    { key: 'strings', label: 'Показывать нити', type: 'toggle', def: true },
  ],
  create(p, api) {
    const { cx, cy } = api;
    const N = Math.round(p.n), amp = p.amp * DEG;
    const om = Array.from({ length: N }, (_, i) => (TAU * (p.k + i)) / p.cycle);
    const cols = Array.from({ length: N }, (_, i) => palette(p.palette, i / N));
    const trails = Array.from({ length: N }, () => []);
    const sign = new Int8Array(N).fill(1);
    let t = 0;
    const pivotY = cy - 520, maxL = 980;
    // длина маятника ∝ 1/ω² — визуально как у настоящих
    const L = om.map((w) => maxL * Math.pow(om[0] / w, 2));
    const pos = (i) => {
      const th = amp * Math.cos(om[i] * t);
      if (p.view === 'top') {
        const y = cy - 480 + (i / (N - 1)) * 960;
        return [cx + (th / (amp || 1e-3)) * 420, y, cx, y];
      }
      if (p.view === 'circle') {
        const a = (i / N) * TAU - Math.PI / 2, rr = 300 + (th / (amp || 1e-3)) * 150;
        return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, cx + Math.cos(a) * 300, cy + Math.sin(a) * 300];
      }
      const sx = cx + (i - (N - 1) / 2) * Math.min(48, 900 / N);
      return [sx + Math.sin(th) * L[i] * 0.55, pivotY + Math.cos(th) * L[i], sx, pivotY];
    };
    return {
      get finished() { return t >= p.cycle; },
      step(h) {
        t += h;
        for (let i = 0; i < N; i++) {
          const s = Math.sin(om[i] * t) >= 0 ? 1 : -1;
          if (s !== sign[i]) { sign[i] = s; if (p.notes) api.sound('note', { i, v: 0.35 }); }
        }
      },
      render(g) {
        if (p.view === 'side') {
          g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 6;
          g.beginPath(); g.moveTo(cx - 470, pivotY); g.lineTo(cx + 470, pivotY); g.stroke();
        }
        for (let i = 0; i < N; i++) {
          const [x, y, px, py] = pos(i);
          if (p.trail) {
            const tr = trails[i];
            tr.push(x, y); if (tr.length > 40) tr.splice(0, 2);
            g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = cols[i]; g.lineCap = 'round';
            for (let k = 2; k < tr.length; k += 2) {
              g.globalAlpha = (k / tr.length) * 0.4; g.lineWidth = p.bobR * 1.4 * (k / tr.length);
              g.beginPath(); g.moveTo(tr[k - 2], tr[k - 1]); g.lineTo(tr[k], tr[k + 1]); g.stroke();
            }
            g.restore();
          }
          if (p.strings && p.view !== 'top') {
            g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 2;
            g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke();
          }
          if (p.view === 'top') {
            g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 2;
            g.beginPath(); g.moveTo(cx - 440, y); g.lineTo(cx + 440, y); g.stroke();
          }
          g.fillStyle = cols[i];
          g.beginPath(); g.arc(x, y, p.bobR, 0, TAU); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.7)';
          g.beginPath(); g.arc(x - p.bobR * 0.3, y - p.bobR * 0.3, p.bobR * 0.3, 0, TAU); g.fill();
        }
      },
      stats: () => [['Цикл', Math.round((t / p.cycle) * 100) + '%']],
    };
  },
};
