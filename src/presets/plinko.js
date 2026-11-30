import { TAU, collideCirclePoint, collideSegment, collideAll, clampSpeed } from '../engine/physics.js';
import { palette, PALETTE_OPTIONS, mix } from '../engine/color.js';

const MULTS = ['x0.2', 'x0.5', 'x1', 'x2', 'x3', 'x5', 'x10', 'x25', 'x50', 'x100', 'x250', 'x1000'];

export default {
  id: 'plinko',
  cat: 'multiply',
  isNew: true,
  title: 'Плинко',
  desc: 'Доска Гальтона: шарики сыплются сквозь гвоздики в лузы с множителями. Собирается колокол распределения.',
  params: [
    { key: 'rows', label: 'Рядов гвоздиков', type: 'range', min: 6, max: 18, step: 1, def: 12, rand: [8, 16] },
    { key: 'spacing', label: 'Шаг гвоздиков', type: 'range', min: 36, max: 80, step: 1, def: 58, rand: [44, 70] },
    { key: 'pegR', label: 'Размер гвоздиков', type: 'range', min: 3, max: 12, step: 0.5, def: 6, rand: [4, 9] },
    { key: 'ballR', label: 'Размер шариков', type: 'range', min: 4, max: 14, step: 0.5, def: 9, rand: [6, 12] },
    { key: 'every', label: 'Новый шарик каждые', type: 'range', min: 0.03, max: 1, step: 0.01, def: 0.18, unit: 'с', rand: [0.06, 0.4] },
    { key: 'total', label: 'Всего шариков', type: 'range', min: 20, max: 1000, step: 10, def: 300, rand: [150, 500] },
    { key: 'gravity', label: 'Гравитация', type: 'range', min: 500, max: 3000, step: 10, def: 1500, rand: [1000, 2200] },
    { key: 'bounce', label: 'Упругость', type: 'range', min: 0.2, max: 0.9, step: 0.01, def: 0.5, rand: [0.35, 0.7] },
    { key: 'palette', label: 'Цвета шариков', type: 'select', def: 'rainbow', options: PALETTE_OPTIONS },
    { key: 'collide', label: 'Шарики толкаются', type: 'toggle', def: true },
    { key: 'pegColor', label: 'Цвет гвоздиков', type: 'color', def: '#ffffff' },
    { key: 'hot', label: 'Цвет крайних луз', type: 'color', def: '#ff2d55' },
    { key: 'cold', label: 'Цвет центральных луз', type: 'color', def: '#ffd60a' },
  ],
  create(p, api) {
    const { cx, cy, rng, fx } = api;
    const rows = Math.round(p.rows), sp = p.spacing, rh = sp * 0.866;
    const totalH = rows * rh + 150;
    const top = cy - totalH / 2 + 30;
    const pegs = [];
    for (let i = 0; i < rows; i++) {
      const n = i + 3;
      const row = [];
      for (let j = 0; j < n; j++) row.push({ x: cx + (j - (n - 1) / 2) * sp, y: top + i * rh, f: 0 });
      pegs.push(row);
    }
    const last = pegs[rows - 1];
    const binTop = top + (rows - 1) * rh + rh * 0.6, binH = 120;
    const nb = last.length - 1;
    const bins = Array.from({ length: nb }, (_, k) => {
      const dist = Math.abs(k - (nb - 1) / 2) / ((nb - 1) / 2);
      const mi = Math.min(MULTS.length - 1, Math.round(dist * (Math.min(MULTS.length - 1, nb / 2 + 2))));
      return { x0: last[k].x, x1: last[k + 1].x, n: 0, f: 0, label: MULTS[mi], color: mix(p.cold, p.hot, Math.pow(dist, 1.3)) };
    });
    const walls = [];
    for (const b of last) walls.push([b.x, binTop, b.x, binTop + binH]);
    walls.push([last[0].x, binTop + binH, last[nb].x, binTop + binH]);
    // боковые стенки пирамиды, чтобы шарики не улетали
    const l0 = pegs[0][0], r0 = pegs[0][2];
    walls.push([l0.x - sp * 0.9, top - sp * 1.2, last[0].x - sp * 0.4, binTop]);
    walls.push([r0.x + sp * 0.9, top - sp * 1.2, last[nb].x + sp * 0.4, binTop]);
    const balls = [];
    let t = 0, acc = 0, dropped = 0, landed = 0, best = '', doneT = -1;
    const spawn = () => {
      balls.push({ x: cx + rng.range(-sp * 0.3, sp * 0.3), y: top - sp * 0.9, vx: rng.range(-30, 30), vy: 0, r: p.ballR, c: palette(p.palette, dropped * 0.013), age: 0 });
      dropped++;
    };
    return {
      get finished() { return doneT >= 0 && t - doneT > 2.5; },
      step(h) {
        t += h;
        acc += h;
        while (acc >= p.every && dropped < p.total) { acc -= p.every; spawn(); }
        for (const r of pegs) for (const g of r) g.f = Math.max(0, g.f - h * 4);
        for (const b of bins) b.f = Math.max(0, b.f - h * 3);
        const sub = 2, hh = h / sub;
        for (let s = 0; s < sub; s++) {
          for (const b of balls) {
            b.vy += p.gravity * hh;
            b.x += b.vx * hh; b.y += b.vy * hh;
            const ri = Math.round((b.y - top) / rh);
            for (let i = Math.max(0, ri - 1); i <= Math.min(rows - 1, ri + 1); i++) {
              const row = pegs[i];
              const j0 = Math.round((b.x - row[0].x) / sp);
              for (let j = Math.max(0, j0 - 1); j <= Math.min(row.length - 1, j0 + 1); j++) {
                const g = row[j];
                const imp = collideCirclePoint(b, g.x, g.y, p.pegR, 0, 0, p.bounce);
                if (imp > 60) {
                  g.f = 1;
                  b.vx += rng.range(-25, 25);
                  if (balls.length < 40) api.sound('tick', { i: i % 10, v: 0.5 });
                }
              }
            }
            for (const w of walls) collideSegment(b, w[0], w[1], w[2], w[3], 2, 0.3);
            if (Math.abs(b.vx) + Math.abs(b.vy) < 25) b.vx += rng.range(-80, 80);
            clampSpeed(b, 0, 2500);
          }
          if (p.collide) collideAll(balls, p.ballR, 0.3);
        }
        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i];
          b.age += h;
          if (b.age > 15) { balls.splice(i, 1); landed++; continue; }
          if (b.y > binTop + binH * 0.35) {
            let k = bins.findIndex((bn) => b.x >= bn.x0 && b.x < bn.x1);
            if (k < 0) k = b.x < cx ? 0 : nb - 1;
            const bn = bins[k];
            bn.n++; bn.f = 1; landed++;
            if (!best || MULTS.indexOf(bn.label) > MULTS.indexOf(best)) best = bn.label;
            fx.burst(rng, b.x, b.y, 8, { speed: 220, life: 0.5, size: 5, color: bn.color, kind: 2, g: 500 });
            api.sound('note', { i: Math.abs(k - (nb - 1) / 2) | 0, v: 0.5 });
            balls.splice(i, 1);
          }
        }
        if (doneT < 0 && dropped >= p.total && !balls.length) doneT = t;
      },
      render(g) {
        const maxN = Math.max(1, ...bins.map((b) => b.n));
        g.textAlign = 'center'; g.textBaseline = 'middle';
        for (const b of bins) {
          const w = b.x1 - b.x0;
          // гистограмма
          const hh = (b.n / maxN) * 220;
          g.fillStyle = b.color; g.globalAlpha = 0.25;
          g.fillRect(b.x0 + 4, binTop + binH + 10, w - 8, hh);
          g.globalAlpha = 1;
          g.fillStyle = b.f > 0 ? '#fff' : b.color;
          const bh = 40, by = binTop + binH - bh - 4 - b.f * 8;
          g.beginPath(); g.roundRect ? g.roundRect(b.x0 + 4, by, w - 8, bh, 8) : g.rect(b.x0 + 4, by, w - 8, bh); g.fill();
          g.fillStyle = '#111';
          g.font = `800 ${Math.min(22, w * 0.3)}px Inter, system-ui, sans-serif`;
          g.fillText(b.label, (b.x0 + b.x1) / 2, by + bh / 2 + 1);
          if (b.n) { g.fillStyle = '#fff'; g.font = '700 18px Inter, system-ui, sans-serif'; g.fillText(String(b.n), (b.x0 + b.x1) / 2, binTop + binH + 30); }
        }
        g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3;
        g.beginPath();
        for (const w of walls.slice(0, -2)) { g.moveTo(w[0], w[1]); g.lineTo(w[2], w[3]); }
        g.stroke();
        for (const r of pegs) for (const pg of r) {
          g.fillStyle = pg.f > 0 ? mix(p.pegColor, p.cold, pg.f) : p.pegColor;
          g.beginPath(); g.arc(pg.x, pg.y, p.pegR * (1 + pg.f * 0.5), 0, TAU); g.fill();
        }
        for (const b of balls) { g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill(); }
      },
      stats: () => [['Упало', landed + '/' + p.total], ['Лучший', best || '—']],
    };
  },
};
