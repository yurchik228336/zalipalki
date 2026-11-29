import { TAU, DEG, collideArc, collideAll, clampSpeed, mod } from '../engine/physics.js';
import { hslToHex } from '../engine/color.js';
import { banner } from './traps.js';

const BADGE = ['#5ee6a8', '#e07bd0', '#3ee26b', '#ffb84d', '#58c7ff', '#ff6b6b'];

export default {
  id: 'multi',
  title: 'Множители x1-x4',
  desc: 'Шарики сыплются по трубе в качающиеся желоба: проход через ворота xN даёт N шариков. Лишние улетают в щель.',
  params: [
    { key: 'R', label: 'Радиус', type: 'range', min: 250, max: 520, step: 1, def: 430, rand: [360, 490] },
    { key: 'tube', label: 'Ширина трубы', type: 'range', min: 24, max: 120, step: 1, def: 46, rand: [34, 70] },
    { key: 'count', label: 'Шариков в начале', type: 'range', min: 1, max: 20, step: 1, def: 2, rand: [1, 6] },
    { key: 'levels', label: 'Уровней (x1…xN)', type: 'range', min: 2, max: 6, step: 1, def: 4, rand: [3, 5] },
    { key: 'spawn', label: 'Новый шарик каждые', type: 'range', min: 0.2, max: 5, step: 0.1, def: 1.2, unit: 'с' },
    { key: 'swing', label: 'Качание желобов', type: 'range', min: 0, max: 80, step: 1, def: 28, unit: '°', rand: [10, 50] },
    { key: 'swingSpeed', label: 'Скорость качания', type: 'range', min: 0, max: 3, step: 0.05, def: 0.9, rand: [0.4, 1.6] },
    { key: 'spiral', label: 'Спираль (сдвиг фаз)', type: 'range', min: 0, max: 180, step: 1, def: 50, unit: '°' },
    { key: 'arc', label: 'Длина желобов', type: 'range', min: 40, max: 170, step: 1, def: 110, unit: '°', rand: [80, 150] },
    { key: 'outGap', label: 'Щель внешнего кольца', type: 'range', min: 5, max: 90, step: 1, def: 18, unit: '°', rand: [10, 35] },
    { key: 'spin', label: 'Вращение кольца', type: 'range', min: 0, max: 180, step: 1, def: 35, unit: '°/с' },
    { key: 'gravity', label: 'Гравитация', type: 'range', min: 200, max: 2500, step: 10, def: 1000, rand: [600, 1600] },
    { key: 'ballR', label: 'Размер шариков', type: 'range', min: 4, max: 16, step: 1, def: 8, rand: [6, 11] },
    { key: 'limit', label: 'Лимит шариков', type: 'range', min: 50, max: 1000, step: 10, def: 450, rand: [250, 600] },
    { key: 'ringColor', label: 'Цвет колец', type: 'color', def: '#ff5a4a' },
    { key: 'rainbow', label: 'Радужные шарики', type: 'toggle', def: true },
  ],
  create(p, api) {
    const { cx, cy, rng, fx } = api;
    const L = Math.round(p.levels), R = p.R, thick = 6, half = thick / 2;
    const rIn = Math.max(R * 0.2, p.tube * 1.3);
    const spacing = Math.min(p.tube + thick, (R * 0.86 - rIn) / Math.max(1, L - 1));
    const bowls = [];
    for (let i = 0; i < L; i++) {
      const r = rIn + i * spacing;
      bowls.push({ r, m: L - i, gw: Math.max((p.ballR * 2.8 + thick) / r, (p.tube * 0.8) / r), phase: i * p.spiral * DEG, flash: 0 });
    }
    const outGap = Math.max(p.outGap * DEG, (p.ballR * 3 + thick) / R);
    const arcHalf = (p.arc * DEG) / 2;
    const balls = [], falling = [];
    let t = 0, spawnT = 0, created = 0, lost = 0, maxHit = false;
    const add = (x, y, vx, vy, mask, hue) => { balls.push({ x, y, vx, vy, r: p.ballR, mask, hue, d: Math.hypot(x - cx, y - cy) }); created++; };
    const spawn = () => add(cx + rng.range(-rIn * 0.3, rIn * 0.3), cy - rIn * 0.4, rng.range(-60, 60), 0, 0, rng() * 360);
    for (let i = 0; i < p.count; i++) spawn();
    const centerAng = (b) => Math.PI / 2 + Math.sin(t * p.swingSpeed * TAU * 0.5 + b.phase) * p.swing * DEG;
    const omegaOf = (b) => Math.cos(t * p.swingSpeed * TAU * 0.5 + b.phase) * p.swing * DEG * p.swingSpeed * TAU * 0.5;

    return {
      finished: false,
      step(h) {
        t += h;
        spawnT += h;
        if (spawnT >= p.spawn) { spawnT = 0; if (balls.length < p.limit) spawn(); }
        for (const b of bowls) b.flash = Math.max(0, b.flash - h * 3);
        const sub = 2, hh = h / sub;
        const oRot = t * p.spin * DEG;
        for (let s = 0; s < sub; s++) {
          for (let i = 0; i < balls.length; i++) {
            const b = balls[i];
            b.vy += p.gravity * hh;
            b.x += b.vx * hh; b.y += b.vy * hh;
            const d = Math.hypot(b.x - cx, b.y - cy);
            for (let k = 0; k < L; k++) {
              const bw = bowls[k], ca = centerAng(bw), om = omegaOf(bw);
              if (Math.abs(d - bw.r) < b.r + half + 4) {
                collideArc(b, cx, cy, bw.r, half, ca + bw.gw / 2, arcHalf - bw.gw / 2, om, 0.6);
                collideArc(b, cx, cy, bw.r, half, ca - arcHalf, arcHalf - bw.gw / 2, om, 0.6);
              }
              // ворота-множитель
              if (b.d < bw.r && d >= bw.r && !(b.mask & (1 << k))) {
                const a = Math.atan2(b.y - cy, b.x - cx);
                if (Math.abs(mod(a - ca + Math.PI, TAU) - Math.PI) < bw.gw / 2 + 0.05) {
                  b.mask |= 1 << k;
                  bw.flash = 1;
                  api.sound('clone', { i: bw.m * 2 + (created % 5) });
                  for (let j = 1; j < bw.m; j++) {
                    if (balls.length >= p.limit) { maxHit = true; break; }
                    add(b.x + rng.range(-3, 3), b.y + rng.range(-3, 3), b.vx + rng.range(-160, 160), b.vy + rng.range(-40, 80), b.mask, (b.hue + j * 30) % 360);
                  }
                  if (balls.length < 300) fx.burst(rng, b.x, b.y, 6, { speed: 160, life: 0.4, size: 4, color: BADGE[(bw.m - 1) % BADGE.length], kind: 2 });
                }
              }
            }
            b.d = Math.hypot(b.x - cx, b.y - cy);
            // внешнее кольцо со щелью
            if (b.d > R - 40) collideArc(b, cx, cy, R, half, oRot + outGap / 2, TAU - outGap, p.spin * DEG, 0.7);
            clampSpeed(b, 0, 2000);
          }
          collideAll(balls, p.ballR, 0.5);
        }
        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i];
          if (Math.hypot(b.x - cx, b.y - cy) > R + half + b.r + 2) { balls.splice(i, 1); falling.push(b); lost++; }
        }
        for (let i = falling.length - 1; i >= 0; i--) {
          const b = falling[i];
          b.vy += p.gravity * h; b.x += b.vx * h; b.y += b.vy * h;
          if (b.y > 2100 || b.x < -100 || b.x > 1180) falling.splice(i, 1);
        }
        if (balls.length < p.limit * 0.8) maxHit = false;
      },
      render(g) {
        g.lineCap = 'round';
        // труба
        const pw = p.ballR * 1.8;
        g.strokeStyle = p.ringColor; g.lineWidth = 5; g.globalAlpha = 0.7;
        g.beginPath();
        g.moveTo(cx - pw, cy - R - 120); g.lineTo(cx - pw, cy - rIn * 0.4);
        g.moveTo(cx + pw, cy - R - 120); g.lineTo(cx + pw, cy - rIn * 0.4);
        g.stroke(); g.globalAlpha = 1;
        const oRot = t * p.spin * DEG;
        g.strokeStyle = p.ringColor; g.lineWidth = thick;
        g.beginPath(); g.arc(cx, cy, R, oRot + outGap / 2, oRot + TAU - outGap / 2); g.stroke();
        // треугольник-маркер щели
        const ma = oRot;
        g.fillStyle = '#fff';
        g.beginPath();
        g.moveTo(cx + Math.cos(ma) * (R - 10), cy + Math.sin(ma) * (R - 10));
        g.lineTo(cx + Math.cos(ma - 0.05) * (R - 40), cy + Math.sin(ma - 0.05) * (R - 40));
        g.lineTo(cx + Math.cos(ma + 0.05) * (R - 40), cy + Math.sin(ma + 0.05) * (R - 40));
        g.fill();
        for (const bw of bowls) {
          const ca = centerAng(bw);
          g.strokeStyle = bw.flash > 0 ? '#fff' : p.ringColor;
          g.lineWidth = thick;
          g.beginPath(); g.arc(cx, cy, bw.r, ca + bw.gw / 2, ca + arcHalf); g.stroke();
          g.beginPath(); g.arc(cx, cy, bw.r, ca - arcHalf, ca - bw.gw / 2); g.stroke();
        }
        const all = balls.concat(falling);
        if (p.rainbow) {
          for (const b of all) { g.fillStyle = hslToHex(Math.round(b.hue / 15) * 15, 95, 62); g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill(); }
        } else {
          g.fillStyle = '#fff'; g.beginPath();
          for (const b of all) { g.moveTo(b.x + b.r, b.y); g.arc(b.x, b.y, b.r, 0, TAU); }
          g.fill();
        }
        // бейджи xN
        for (const bw of bowls) {
          const ca = centerAng(bw);
          const x = cx + Math.cos(ca) * bw.r, y = cy + Math.sin(ca) * bw.r;
          const rr = Math.max(14, Math.min(26, p.tube * 0.42)) * (1 + bw.flash * 0.35);
          g.fillStyle = BADGE[(bw.m - 1) % BADGE.length];
          g.globalAlpha = 0.92;
          g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill();
          g.globalAlpha = 1;
          g.fillStyle = '#111';
          g.font = `800 ${Math.round(rr * 0.95)}px Inter, system-ui, sans-serif`;
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText('x' + bw.m, x, y + 1);
        }
        if (maxHit) banner(g, cx, cy - R - 60, 'ЛИМИТ!', '#ffd166');
      },
      stats: () => [['Шариков', balls.length], ['Создано', created], ['Улетело', lost]],
    };
  },
};
