import { TAU } from '../engine/physics.js';
import { hexToRgb, mix } from '../engine/color.js';

const TEAM_SETS = {
  classic: [['Ночь', '#1b1f3b', '#9fb4ff'], ['День', '#d6cfb8', '#1b1f3b'], ['Закат', '#ff5a36', '#2a0d00'], ['Мята', '#2ee6a6', '#00281b']],
  neon: [['Розовые', '#ff2fa0', '#ffffff'], ['Голубые', '#22d3ee', '#002b33'], ['Лайм', '#a3ff12', '#1a2b00'], ['Фиолет', '#8b5cf6', '#ffffff']],
  candy: [['Клубника', '#ff6b9a', '#ffffff'], ['Черника', '#5b6cff', '#ffffff'], ['Лимон', '#ffe14d', '#3b2f00'], ['Мята', '#5ff2c4', '#003325']],
};

export default {
  id: 'paint',
  cat: 'battle',
  isNew: true,
  title: 'Битва красок',
  desc: 'Шарики захватывают клетки чужого цвета и отскакивают. Территория качается туда-сюда — кто победит?',
  params: [
    { key: 'teams', label: 'Команд', type: 'range', min: 2, max: 4, step: 1, def: 2, rand: [2, 4] },
    { key: 'perTeam', label: 'Шариков в команде', type: 'range', min: 1, max: 4, step: 1, def: 1, rand: [1, 2] },
    { key: 'grid', label: 'Клеток по стороне', type: 'range', min: 12, max: 80, step: 1, def: 36, rand: [20, 56] },
    { key: 'size', label: 'Размер поля', type: 'range', min: 500, max: 1040, step: 10, def: 960 },
    { key: 'speed', label: 'Скорость шариков', type: 'range', min: 200, max: 2000, step: 10, def: 800, rand: [500, 1300] },
    { key: 'ballK', label: 'Размер шарика', type: 'range', min: 0.3, max: 1.5, step: 0.05, def: 0.55, unit: '× клетки' },
    { key: 'set', label: 'Цвета', type: 'select', def: 'classic', options: [['classic', 'Классика'], ['neon', 'Неон'], ['candy', 'Конфетки']] },
    { key: 'gapPx', label: 'Зазор между клетками', type: 'range', min: 0, max: 4, step: 0.5, def: 1 },
    { key: 'duration', label: 'Длительность раунда', type: 'range', min: 15, max: 180, step: 5, def: 60, unit: 'с', rand: [40, 90] },
    { key: 'scoreBar', label: 'Полоса счёта', type: 'toggle', def: true },
  ],
  create(p, api) {
    const { cx, cy, rng, fx } = api;
    const n = Math.round(p.grid), S = p.size, cs = S / n, x0 = cx - S / 2, y0 = cy - S / 2;
    const T = Math.round(p.teams);
    const teams = TEAM_SETS[p.set].slice(0, T).map(([name, c, bc]) => ({ name, c, bc, rgb: hexToRgb(c) }));
    const cells = new Uint8Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let k;
      if (T === 2) k = x < n / 2 ? 0 : 1;
      else if (T === 3) { const a = (Math.atan2(y - n / 2 + 0.5, x - n / 2 + 0.5) + Math.PI) / TAU; k = Math.floor(a * 3) % 3; }
      else k = (x < n / 2 ? 0 : 1) + (y < n / 2 ? 0 : 2);
      cells[y * n + x] = k;
    }
    const counts = new Int32Array(T);
    for (const c of cells) counts[c]++;
    const balls = [];
    const r = cs * p.ballK;
    for (let k = 0; k < T; k++) for (let j = 0; j < p.perTeam; j++) {
      // шарик стартует в своей зоне
      let x, y, tries = 0;
      do { x = rng() * n; y = rng() * n; tries++; } while (cells[Math.floor(y) * n + Math.floor(x)] !== k && tries < 500);
      const a = rng() * TAU;
      balls.push({ team: k, x: x0 + x * cs, y: y0 + y * cs, vx: Math.cos(a) * p.speed, vy: Math.sin(a) * p.speed });
    }
    const flash = new Float32Array(n * n);
    let t = 0, flips = 0;
    const dirs = Array.from({ length: 8 }, (_, i) => [Math.cos((i * TAU) / 8), Math.sin((i * TAU) / 8)]);
    return {
      get finished() { return t > p.duration; },
      step(h) {
        t += h;
        for (let i = 0; i < flash.length; i++) if (flash[i] > 0) flash[i] = Math.max(0, flash[i] - h * 3);
        const sub = Math.max(1, Math.ceil((p.speed * h) / (cs * 0.4))), hh = h / sub;
        for (let s = 0; s < sub; s++) for (const b of balls) {
          b.x += b.vx * hh; b.y += b.vy * hh;
          for (const [dx, dy] of dirs) {
            const px = b.x + dx * r, py = b.y + dy * r;
            const gx = Math.floor((px - x0) / cs), gy = Math.floor((py - y0) / cs);
            if (gx < 0 || gy < 0 || gx >= n || gy >= n) continue;
            const idx = gy * n + gx;
            if (cells[idx] !== b.team) {
              counts[cells[idx]]--; counts[b.team]++;
              cells[idx] = b.team; flash[idx] = 1; flips++;
              if (Math.abs(dx) > Math.abs(dy)) b.vx = -b.vx; else b.vy = -b.vy;
              b.x += b.vx * hh; b.y += b.vy * hh;
              if (rng() < 0.3) fx.add(px, py, rng.range(-120, 120), rng.range(-120, 120), { life: 0.4, size: cs * 0.3, color: teams[b.team].c, kind: 0 });
              api.sound('tick', { i: b.team * 3 + (flips % 3), v: 0.3 });
            }
          }
          if (b.x < x0 + r) { b.x = x0 + r; b.vx = Math.abs(b.vx); }
          if (b.x > x0 + S - r) { b.x = x0 + S - r; b.vx = -Math.abs(b.vx); }
          if (b.y < y0 + r) { b.y = y0 + r; b.vy = Math.abs(b.vy); }
          if (b.y > y0 + S - r) { b.y = y0 + S - r; b.vy = -Math.abs(b.vy); }
          // крошечный случайный поворот, чтобы не залипать в циклах
          const a = (rng() - 0.5) * 0.004, c = Math.cos(a), sn = Math.sin(a);
          [b.vx, b.vy] = [b.vx * c - b.vy * sn, b.vx * sn + b.vy * c];
        }
      },
      render(g) {
        const gp = p.gapPx;
        for (let k = 0; k < T; k++) {
          g.fillStyle = teams[k].c;
          g.beginPath();
          for (let i = 0; i < n * n; i++) if (cells[i] === k) g.rect(x0 + (i % n) * cs + gp / 2, y0 + Math.floor(i / n) * cs + gp / 2, cs - gp, cs - gp);
          g.fill();
        }
        g.fillStyle = '#fff';
        for (let i = 0; i < n * n; i++) if (flash[i] > 0) { g.globalAlpha = flash[i] * 0.6; g.fillRect(x0 + (i % n) * cs, y0 + Math.floor(i / n) * cs, cs, cs); }
        g.globalAlpha = 1;
        for (const b of balls) {
          g.fillStyle = teams[b.team].bc;
          g.beginPath(); g.arc(b.x, b.y, r, 0, TAU); g.fill();
          g.strokeStyle = mix(teams[b.team].c, '#ffffff', 0.5); g.lineWidth = 3; g.stroke();
        }
        if (p.scoreBar) {
          const by = y0 + S + 24, bh = 34;
          let x = x0;
          for (let k = 0; k < T; k++) {
            const w = (counts[k] / (n * n)) * S;
            g.fillStyle = teams[k].c; g.fillRect(x, by, w, bh);
            if (w > 90) { g.fillStyle = teams[k].bc; g.font = '800 22px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(Math.round((counts[k] / (n * n)) * 100) + '%', x + w / 2, by + bh / 2 + 1); }
            x += w;
          }
          g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2; g.strokeRect(x0, by, S, bh);
        }
      },
      stats: () => teams.map((tm, k) => [tm.name, Math.round((counts[k] / (n * n)) * 100) + '%']),
    };
  },
};
