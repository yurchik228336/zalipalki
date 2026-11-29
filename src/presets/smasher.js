import { TAU, containInCircle, clampSpeed } from '../engine/physics.js';
import { palette, PALETTE_OPTIONS } from '../engine/color.js';

export default {
  id: 'smash',
  title: 'Разбивалка',
  desc: 'Тяжёлый шар-разрушитель прорубает плотную мозаику из тысяч цветных шариков.',
  params: [
    { key: 'R', label: 'Радиус арены', type: 'range', min: 250, max: 520, step: 1, def: 430, rand: [360, 490] },
    { key: 'dot', label: 'Размер шариков', type: 'range', min: 3, max: 16, step: 0.5, def: 7, rand: [5, 10] },
    { key: 'style', label: 'Стиль', type: 'select', def: 'spiral', options: [['spiral', 'Спираль'], ['stripes', 'Полосы'], ['rings', 'Кольца'], ['radial', 'Лучи'], ['checker', 'Шахматы'], ['noise', 'Конфетти']] },
    { key: 'palette', label: 'Цветовой стиль', type: 'select', def: 'rainbow', options: PALETTE_OPTIONS },
    { key: 'band', label: 'Ширина полосы', type: 'range', min: 10, max: 220, step: 1, def: 70, rand: [30, 140] },
    { key: 'wreckR', label: 'Размер разбивалки', type: 'range', min: 12, max: 90, step: 1, def: 34, rand: [22, 55] },
    { key: 'speed', label: 'Скорость разбивалки', type: 'range', min: 200, max: 2200, step: 10, def: 900, rand: [600, 1400] },
    { key: 'gravity', label: 'Гравитация', type: 'range', min: 0, max: 2500, step: 10, def: 900, rand: [0, 1500] },
    { key: 'wreckers', label: 'Разбивалок', type: 'range', min: 1, max: 5, step: 1, def: 1, rand: [1, 2] },
    { key: 'grow', label: 'Растёт от ударов', type: 'toggle', def: false },
    { key: 'face', label: 'Мордочка', type: 'toggle', def: true },
    { key: 'rimColor', label: 'Цвет обода', type: 'color', def: '#e6f0b8' },
  ],
  create(p, api) {
    const { cx, cy, rng, fx } = api;
    const R = p.R, dot = p.dot, sp = dot * 2 + 1.2;
    // доска со статичными шариками рисуется один раз в отдельный canvas, потом только «стираем»
    const size = Math.ceil(R * 2 + 8), ox = cx - size / 2, oy = cy - size / 2;
    const board = document.createElement('canvas');
    board.width = size; board.height = size;
    const bg = board.getContext('2d');
    const xs = [], ys = [], cols = [];
    const rowH = (sp * Math.sqrt(3)) / 2;
    const spiralK = 0.9 + rng() * 0.6;
    for (let row = 0, y = -R; y <= R; row++, y += rowH) {
      for (let x = -R + (row % 2 ? sp / 2 : 0); x <= R; x += sp) {
        const d = Math.hypot(x, y);
        if (d > R - dot - 2) continue;
        const ang = Math.atan2(y, x) / TAU + 0.5;
        let tt;
        switch (p.style) {
          case 'stripes': tt = Math.floor((y + R) / p.band) * 0.137; break;
          case 'rings': tt = Math.floor(d / p.band) * 0.11; break;
          case 'radial': tt = ang * 3; break;
          case 'checker': tt = ((Math.floor((x + R) / p.band) + Math.floor((y + R) / p.band)) % 2) * 0.5 + Math.floor(d / p.band) * 0.05; break;
          case 'noise': tt = rng(); break;
          default: tt = ang + (d / (p.band * 4)) * spiralK;
        }
        xs.push(cx + x); ys.push(cy + y); cols.push(palette(p.palette, tt));
      }
    }
    const N = xs.length;
    const alive = new Uint8Array(N).fill(1);
    for (let i = 0; i < N; i++) {
      bg.fillStyle = cols[i];
      bg.beginPath(); bg.arc(xs[i] - ox, ys[i] - oy, dot, 0, TAU); bg.fill();
    }
    bg.globalCompositeOperation = 'destination-out';
    // сетка для быстрого поиска
    const cs = sp * 2, gw = Math.ceil(size / cs) + 2;
    const grid = Array.from({ length: gw * gw }, () => []);
    for (let i = 0; i < N; i++) grid[Math.floor((ys[i] - oy) / cs) * gw + Math.floor((xs[i] - ox) / cs)].push(i);
    const wreckers = [];
    for (let k = 0; k < p.wreckers; k++) {
      const a = rng() * TAU;
      wreckers.push({ x: cx + Math.cos(a) * R * 0.2 * k, y: cy - R * 0.6 + k * 30, vx: Math.cos(a) * p.speed, vy: Math.sin(a) * p.speed * 0.4, r: p.wreckR, trail: [] });
    }
    let t = 0, killed = 0, doneT = -1, popAcc = 0;

    function smash(w) {
      const rr = w.r + dot;
      const gx0 = Math.floor((w.x - rr - ox) / cs), gx1 = Math.floor((w.x + rr - ox) / cs);
      const gy0 = Math.floor((w.y - rr - oy) / cs), gy1 = Math.floor((w.y + rr - oy) / cs);
      let hits = 0;
      for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
        if (gx < 0 || gy < 0 || gx >= gw || gy >= gw) continue;
        for (const i of grid[gy * gw + gx]) {
          if (!alive[i]) continue;
          const dx = xs[i] - w.x, dy = ys[i] - w.y;
          if (dx * dx + dy * dy > rr * rr) continue;
          alive[i] = 0; killed++; hits++;
          bg.beginPath(); bg.arc(xs[i] - ox, ys[i] - oy, dot + 1, 0, TAU); bg.fill();
          const d = Math.hypot(dx, dy) || 1, s = rng.range(150, 520);
          fx.add(xs[i], ys[i], (dx / d) * s + w.vx * 0.35, (dy / d) * s + w.vy * 0.35, {
            life: rng.range(0.5, 1.2), size: dot * 1.1, color: cols[i], g: 1200, drag: 1.2, kind: 2,
          });
        }
      }
      if (hits) {
        popAcc += hits;
        api.shake(Math.min(3, hits * 0.15));
        if (p.grow) w.r = Math.min(p.wreckR * 2.2, w.r + hits * 0.012);
        const a = (rng() - 0.5) * 0.06 * Math.min(4, hits);
        const c = Math.cos(a), s = Math.sin(a);
        [w.vx, w.vy] = [w.vx * c - w.vy * s, w.vx * s + w.vy * c];
      }
    }

    return {
      get finished() { return doneT >= 0 && t - doneT > 1.5; },
      step(h) {
        t += h;
        for (const w of wreckers) {
          const sub = Math.max(1, Math.ceil((Math.hypot(w.vx, w.vy) * h) / dot));
          const hh = h / sub;
          for (let s = 0; s < sub; s++) {
            w.vy += p.gravity * hh;
            w.x += w.vx * hh; w.y += w.vy * hh;
            const imp = containInCircle(w, cx, cy, R + 4, 1);
            if (imp > 50) { api.sound('thud', { v: Math.min(1, imp / 1500) }); api.shake(3); }
            smash(w);
          }
          clampSpeed(w, p.speed * 0.6, p.speed * 1.8);
          w.trail.push(w.x, w.y);
          if (w.trail.length > 40) w.trail.splice(0, 2);
        }
        for (let a = 0; a < wreckers.length; a++) for (let b = a + 1; b < wreckers.length; b++) {
          const A = wreckers[a], B = wreckers[b];
          const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), RR = A.r + B.r;
          if (d < RR && d > 0) {
            const nx = dx / d, ny = dy / d, ov = (RR - d) / 2;
            A.x -= nx * ov; A.y -= ny * ov; B.x += nx * ov; B.y += ny * ov;
            const vn = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
            if (vn < 0) { A.vx += vn * nx; A.vy += vn * ny; B.vx -= vn * nx; B.vy -= vn * ny; }
          }
        }
        if (popAcc > 0) { api.sound('pop', { v: Math.min(1, 0.4 + popAcc * 0.1) }); popAcc = 0; }
        if (doneT < 0 && (killed >= N * 0.995 || t > 120)) doneT = t;
      },
      render(g) {
        g.drawImage(board, ox, oy);
        g.strokeStyle = p.rimColor; g.lineWidth = 5;
        g.beginPath(); g.arc(cx, cy, R + 6, 0, TAU); g.stroke();
        for (const w of wreckers) {
          const tr = w.trail;
          g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = '#ffffff'; g.lineCap = 'round';
          for (let k = 2; k < tr.length; k += 2) {
            g.globalAlpha = (k / tr.length) * 0.25; g.lineWidth = w.r * 1.6 * (k / tr.length);
            g.beginPath(); g.moveTo(tr[k - 2], tr[k - 1]); g.lineTo(tr[k], tr[k + 1]); g.stroke();
          }
          g.restore();
          g.fillStyle = '#0b0b0f'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(3, w.r * 0.12);
          g.beginPath(); g.arc(w.x, w.y, w.r, 0, TAU); g.fill(); g.stroke();
          if (p.face) {
            const s = Math.hypot(w.vx, w.vy) || 1, lx = (w.vx / s) * w.r * 0.25, ly = (w.vy / s) * w.r * 0.25;
            g.fillStyle = '#fff';
            for (const sx of [-1, 1]) { g.beginPath(); g.arc(w.x + sx * w.r * 0.33 + lx, w.y - w.r * 0.15 + ly, w.r * 0.2, 0, TAU); g.fill(); }
            g.fillStyle = '#0b0b0f';
            for (const sx of [-1, 1]) { g.beginPath(); g.arc(w.x + sx * w.r * 0.33 + lx * 1.4, w.y - w.r * 0.15 + ly * 1.4, w.r * 0.09, 0, TAU); g.fill(); }
          }
        }
      },
      stats: () => [['Осталось', Math.max(0, Math.round((1 - killed / N) * 100)) + '%'], ['Сбито', killed]],
    };
  },
};
