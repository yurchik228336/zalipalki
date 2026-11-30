import { TAU, DEG, collideCirclePoint, collideSegment, collideRotSegment, collideAll, clampSpeed } from '../engine/physics.js';
import { banner } from './traps.js';

const RACERS = [
  ['Красный', '#ff3b3b'], ['Синий', '#3b82ff'], ['Зелёный', '#22e06b'], ['Жёлтый', '#ffd60a'],
  ['Розовый', '#ff4fd8'], ['Бирюзовый', '#22e5e5'], ['Оранжевый', '#ff8a1f'], ['Фиолетовый', '#a46bff'],
  ['Белый', '#f5f5f5'], ['Лаймовый', '#b6ff3b'], ['Коралловый', '#ff7a7a'], ['Небесный', '#7ac8ff'],
];

export default {
  id: 'race',
  cat: 'battle',
  isNew: true,
  title: 'Гонка шариков',
  desc: 'Цветные шарики несутся вниз сквозь крутящиеся лопасти и гвоздики. Кто первым пересечёт финиш?',
  params: [
    { key: 'racers', label: 'Участников', type: 'range', min: 2, max: 12, step: 1, def: 8, rand: [4, 10] },
    { key: 'rows', label: 'Рядов препятствий', type: 'range', min: 3, max: 10, step: 1, def: 6, rand: [4, 8] },
    { key: 'width', label: 'Ширина трассы', type: 'range', min: 500, max: 1000, step: 10, def: 860 },
    { key: 'spin', label: 'Скорость лопастей', type: 'range', min: 0, max: 360, step: 5, def: 120, unit: '°/с', rand: [60, 220] },
    { key: 'blade', label: 'Длина лопастей', type: 'range', min: 40, max: 200, step: 1, def: 110, rand: [70, 150] },
    { key: 'ballR', label: 'Размер шариков', type: 'range', min: 8, max: 26, step: 1, def: 16, rand: [12, 20] },
    { key: 'gravity', label: 'Гравитация', type: 'range', min: 300, max: 2500, step: 10, def: 900, rand: [600, 1300] },
    { key: 'bounce', label: 'Упругость', type: 'range', min: 0.3, max: 1, step: 0.01, def: 0.7 },
    { key: 'laps', label: 'Кругов (трасса повторяется)', type: 'range', min: 1, max: 5, step: 1, def: 2, rand: [1, 3] },
    { key: 'names', label: 'Подписи цветов', type: 'toggle', def: true },
    { key: 'wallColor', label: 'Цвет препятствий', type: 'color', def: '#e6f0b8' },
  ],
  create(p, api) {
    const { cx, cy, rng, fx } = api;
    const W = p.width, top = cy - 560, bottom = cy + 500, xl = cx - W / 2, xr = cx + W / 2;
    const rows = Math.round(p.rows), rowH = (bottom - top - 120) / rows;
    const spinners = [], pegs = [];
    for (let i = 0; i < rows; i++) {
      const y = top + 120 + rowH * (i + 0.5);
      if (i % 2 === 0) {
        const n = Math.max(2, Math.floor(W / (p.blade * 2.6)));
        for (let j = 0; j < n; j++) {
          const x = xl + (W * (j + 0.5)) / n + (i % 4 ? 0 : 0);
          spinners.push({ x, y, len: p.blade, a: rng() * TAU, w: (j % 2 ? 1 : -1) * p.spin * DEG * rng.range(0.8, 1.2) });
        }
      } else {
        const n = Math.max(3, Math.floor(W / 70));
        for (let j = 0; j < n; j++) pegs.push({ x: xl + (W * (j + (i % 4 === 1 ? 0.5 : 0.25))) / n + 20, y: y + rng.range(-rowH * 0.25, rowH * 0.25), r: 9 });
      }
    }
    const balls = [];
    const n = Math.round(p.racers);
    const order = Array.from({ length: n }, (_, i) => i).sort(() => rng() - 0.5);
    order.forEach((ci, k) => {
      balls.push({ x: cx + (k - (n - 1) / 2) * (p.ballR * 2.4), y: top + 40, vx: rng.range(-40, 40), vy: 0, r: p.ballR, name: RACERS[ci][0], c: RACERS[ci][1], lap: 1, done: false, trail: [] });
    });
    let t = 0, finished = [], doneT = -1, gateFlash = 0;
    return {
      get finished() { return doneT >= 0 && t - doneT > 3.5; },
      step(h) {
        t += h;
        gateFlash = Math.max(0, gateFlash - h * 3);
        for (const s of spinners) s.a += s.w * h;
        const sub = 3, hh = h / sub;
        for (let st = 0; st < sub; st++) {
          for (const b of balls) {
            if (b.done) continue;
            b.vy += p.gravity * hh;
            b.x += b.vx * hh; b.y += b.vy * hh;
            for (const s of spinners) {
              if (Math.abs(b.y - s.y) > s.len + b.r + 6 || Math.abs(b.x - s.x) > s.len + b.r + 6) continue;
              const c = Math.cos(s.a) * s.len, sn = Math.sin(s.a) * s.len;
              const imp = collideRotSegment(b, s.x - c, s.y - sn, s.x + c, s.y + sn, 6, s.x, s.y, s.w, p.bounce);
              if (imp > 150) api.sound('tick', { i: 4, v: 0.5 });
            }
            for (const pg of pegs) {
              if (Math.abs(b.y - pg.y) > 40) continue;
              if (collideCirclePoint(b, pg.x, pg.y, pg.r, 0, 0, p.bounce) > 150) api.sound('tick', { i: 7, v: 0.4 });
            }
            collideSegment(b, xl, top - 200, xl, bottom + 60, 4, 0.8);
            collideSegment(b, xr, top - 200, xr, bottom + 60, 4, 0.8);
            if (Math.abs(b.vx) + Math.abs(b.vy) < 30) b.vx += rng.range(-60, 60);
            clampSpeed(b, 0, 2000);
          }
          collideAll(balls.filter((b) => !b.done), p.ballR, 0.8);
        }
        for (const b of balls) {
          if (b.done) continue;
          b.trail.push(b.x, b.y); if (b.trail.length > 24) b.trail.splice(0, 2);
          if (b.y > bottom) {
            if (b.lap < p.laps) {
              b.lap++; b.y = top + 20; b.trail.length = 0; b.vy *= 0.3;
              fx.burst(rng, b.x, bottom, 10, { speed: 200, life: 0.5, size: 5, color: b.c, kind: 2 });
            } else {
              b.done = true; finished.push(b); gateFlash = 1;
              fx.burst(rng, b.x, bottom, finished.length === 1 ? 120 : 20, { speed: finished.length === 1 ? 700 : 250, life: 1.2, size: 6, color: b.c, kind: 2, g: 400 });
              if (finished.length === 1) { api.sound('boom'); api.shake(14); } else api.sound('note', { i: 10 - finished.length });
              if (finished.length === balls.length) doneT = t;
            }
          }
        }
        // три призёра есть — заканчиваем, не дожидаясь отстающих
        if (doneT < 0 && finished.length >= Math.min(3, balls.length)) doneT = t;
        if (t > 90 && doneT < 0) doneT = t;
      },
      render(g) {
        g.strokeStyle = p.wallColor; g.lineWidth = 6; g.lineCap = 'round';
        g.beginPath(); g.moveTo(xl, top - 40); g.lineTo(xl, bottom + 30); g.moveTo(xr, top - 40); g.lineTo(xr, bottom + 30); g.stroke();
        // финиш — шахматная лента
        const sq = 24;
        for (let x = xl, k = 0; x < xr; x += sq, k++) {
          for (let r = 0; r < 2; r++) { g.fillStyle = (k + r) % 2 ? '#111' : gateFlash > 0 ? '#ffd60a' : '#fff'; g.fillRect(x, bottom + 8 + r * sq * 0.5, Math.min(sq, xr - x), sq * 0.5); }
        }
        g.lineWidth = 12;
        for (const s of spinners) {
          const c = Math.cos(s.a) * s.len, sn = Math.sin(s.a) * s.len;
          g.beginPath(); g.moveTo(s.x - c, s.y - sn); g.lineTo(s.x + c, s.y + sn); g.stroke();
        }
        g.fillStyle = p.wallColor;
        for (const s of spinners) { g.beginPath(); g.arc(s.x, s.y, 9, 0, TAU); g.fill(); }
        for (const pg of pegs) { g.beginPath(); g.arc(pg.x, pg.y, pg.r, 0, TAU); g.fill(); }
        for (const b of balls) {
          if (b.done) continue;
          g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = b.c; g.lineCap = 'round';
          for (let k = 2; k < b.trail.length; k += 2) {
            g.globalAlpha = (k / b.trail.length) * 0.4; g.lineWidth = b.r * 1.6 * (k / b.trail.length);
            g.beginPath(); g.moveTo(b.trail[k - 2], b.trail[k - 1]); g.lineTo(b.trail[k], b.trail[k + 1]); g.stroke();
          }
          g.restore();
          g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill();
          g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke();
        }
        if (p.names) {
          g.font = '800 26px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'bottom';
          for (const b of balls) if (!b.done) { g.fillStyle = b.c; g.fillText(b.name, b.x, b.y - b.r - 6); }
        }
        // таблица финиша
        g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '800 30px Inter, system-ui, sans-serif';
        finished.slice(0, 3).forEach((b, i) => {
          g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(xl + 10, top - 150 + i * 44, 300, 40);
          g.fillStyle = b.c; g.fillText(`${['🥇', '🥈', '🥉'][i]} ${b.name}`, xl + 22, top - 130 + i * 44);
        });
        if (doneT >= 0 && finished.length) banner(g, cx, cy, `${finished[0].name.toUpperCase()} ПОБЕДИЛ!`, finished[0].c);
      },
      stats: () => {
        const live = balls.filter((b) => !b.done);
        const lead = finished[0] || live.reduce((a, b) => (b.lap * 1e4 + b.y > a.lap * 1e4 + a.y ? b : a), live[0]);
        return [['Лидер', lead ? lead.name : '—'], ['Финиш', `${finished.length}/${balls.length}`]];
      },
    };
  },
};
