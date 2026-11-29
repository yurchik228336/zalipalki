import { TAU, DEG, mod, containInCircle, setSpeed, rayCircle } from '../engine/physics.js';
import { SegRing } from './segRing.js';
import { banner } from './traps.js';

const TEAMS = {
  neon: ['#39ff88', '#ff2fa0', '#33c8ff', '#ffd23f', '#ff6a3d', '#b26bff'],
  classic: ['#ff3b3b', '#3b8bff', '#3bff6e', '#ffe23b', '#ff3bf2', '#3bfff5'],
  pastel: ['#a0ffcf', '#ffb3de', '#a8d8ff', '#fff2a8', '#ffc8a8', '#d6b8ff'],
};

export default {
  id: 'lasers',
  title: 'Лазерные битвы',
  desc: 'Шарики с орбитальными пушками палят лазерами, крошат кольца и друг друга. Последний выживший побеждает.',
  params: [
    { key: 'fighters', label: 'Бойцов', type: 'range', min: 2, max: 6, step: 1, def: 3, rand: [2, 4] },
    { key: 'R', label: 'Радиус арены', type: 'range', min: 250, max: 520, step: 1, def: 440, rand: [380, 500] },
    { key: 'rings', label: 'Колец', type: 'range', min: 0, max: 12, step: 1, def: 5, rand: [2, 9] },
    { key: 'segs', label: 'Сегментов в кольце', type: 'range', min: 8, max: 90, step: 1, def: 48, rand: [24, 70] },
    { key: 'ringHP', label: 'Прочность колец', type: 'range', min: 1, max: 30, step: 1, def: 6, rand: [3, 12] },
    { key: 'rate', label: 'Выстрелов в секунду', type: 'range', min: 2, max: 60, step: 1, def: 40, rand: [20, 60] },
    { key: 'orbit', label: 'Скорость орбиты', type: 'range', min: 30, max: 900, step: 5, def: 220, unit: '°/с', rand: [100, 400] },
    { key: 'speed', label: 'Скорость бойцов', type: 'range', min: 50, max: 900, step: 10, def: 260, rand: [150, 450] },
    { key: 'size', label: 'Размер бойцов', type: 'range', min: 10, max: 45, step: 1, def: 20, rand: [14, 28] },
    { key: 'hp', label: 'Здоровье бойцов', type: 'range', min: 10, max: 400, step: 5, def: 45, rand: [25, 90] },
    { key: 'fade', label: 'Затухание лучей', type: 'range', min: 0.05, max: 1.5, step: 0.05, def: 0.7, unit: 'с' },
    { key: 'spread', label: 'Разброс лучей', type: 'range', min: 0, max: 20, step: 0.5, def: 3, unit: '°' },
    { key: 'team', label: 'Палитра', type: 'select', def: 'neon', options: [['neon', 'Неон'], ['classic', 'Классика'], ['pastel', 'Пастель']] },
    { key: 'ringColor', label: 'Цвет колец', type: 'color', def: '#cdbdff' },
    { key: 'rimColor', label: 'Цвет арены', type: 'color', def: '#e6f0b8' },
  ],
  create(p, api) {
    const { cx, cy, rng, fx } = api;
    const R = p.R, cols = TEAMS[p.team] || TEAMS.neon;
    const rIn = R * 0.42, rOut = R * 0.93, thick = 7;
    const rings = [];
    const NR = Math.round(p.rings);
    for (let i = 0; i < NR; i++) {
      const r = NR === 1 ? (rIn + rOut) / 2 : rIn + ((rOut - rIn) * i) / (NR - 1);
      rings.push(new SegRing(r, thick, Math.max(8, Math.round(p.segs * (r / rOut))), (i % 2 ? -1 : 1) * 10 * DEG, rng() * TAU, p.ringHP, 7));
    }
    const fr = p.size, inner = NR ? rIn - thick - fr - 4 : R - fr - 10;
    const fighters = [];
    for (let i = 0; i < p.fighters; i++) {
      let x, y, tries = 0;
      do {
        const a = rng() * TAU, d = rng() * inner * 0.75;
        x = cx + Math.cos(a) * d; y = cy + Math.sin(a) * d; tries++;
      } while (tries < 50 && fighters.some((f) => Math.hypot(f.x - x, f.y - y) < fr * 3));
      const a = rng() * TAU;
      fighters.push({ x, y, vx: Math.cos(a) * p.speed, vy: Math.sin(a) * p.speed, r: fr, hp: p.hp, color: cols[i % cols.length], orb: rng() * TAU, dir: i % 2 ? -1 : 1, acc: rng(), alive: true, hit: 0 });
    }
    const beams = [];
    let t = 0, doneT = -1, winner = null, shots = 0;

    function cast(f) {
      const spread = (rng() - 0.5) * 2 * p.spread * DEG;
      const a = f.orb + spread;
      const dx = Math.cos(a), dy = Math.sin(a);
      const ox = f.x + Math.cos(f.orb) * fr * 1.9, oy = f.y + Math.sin(f.orb) * fr * 1.9;
      let best = Infinity, kind = 0, target = null, segJ = -1;
      const w = rayCircle(ox, oy, dx, dy, cx, cy, R);
      if (w) best = Math.max(0, w[1]);
      for (const e of fighters) {
        if (e === f || !e.alive) continue;
        const hit = rayCircle(ox, oy, dx, dy, e.x, e.y, e.r);
        if (hit && hit[0] > 0 && hit[0] < best) { best = hit[0]; kind = 1; target = e; }
      }
      for (const ring of rings) {
        if (!ring.count) continue;
        const hit = rayCircle(ox, oy, dx, dy, cx, cy, ring.r);
        if (!hit) continue;
        for (const tt of hit) {
          if (tt <= 0.5 || tt >= best) continue;
          const hx = ox + dx * tt, hy = oy + dy * tt;
          const ang = Math.atan2(hy - cy, hx - cx);
          const j = ring.index(ang, t);
          if (!ring.alive[j]) continue;
          const rel = mod(ang - ring.start(j, t), TAU);
          if (rel > ring.span + ring.half / ring.r) continue;
          best = tt; kind = 2; target = ring; segJ = j;
          break;
        }
      }
      const ex = ox + dx * best, ey = oy + dy * best;
      if (beams.length < 2500) beams.push({ x1: ox, y1: oy, x2: ex, y2: ey, c: f.color, life: p.fade });
      shots++;
      if (kind === 1) {
        target.hp -= 1; target.hit = 1;
        if (rng() < 0.5) fx.add(ex, ey, rng.range(-200, 200), rng.range(-200, 200), { life: 0.3, size: 4, color: f.color });
        if (target.hp <= 0 && target.alive) {
          target.alive = false;
          api.sound('boom'); api.shake(16);
          fx.burst(rng, target.x, target.y, 140, { speed: 600, life: 1.3, size: 6, color: (i) => (i % 2 ? target.color : '#fff'), kind: 2, drag: 1.2 });
        }
      } else if (kind === 2) {
        target.hp[segJ] -= 1; target.flash[segJ] = 1;
        if (target.hp[segJ] <= 0) {
          target.kill(segJ);
          const [mx, my, ma] = target.midPoint(segJ, t, cx, cy);
          for (let k = 0; k < 8; k++) fx.add(mx, my, Math.cos(ma) * rng.range(-200, 300) + rng.range(-100, 100), Math.sin(ma) * rng.range(-200, 300) + rng.range(-100, 100), { life: rng.range(0.4, 1), size: 6, color: p.ringColor, kind: 1, rot: ma + 1.57, vr: rng.range(-10, 10), drag: 1 });
          api.sound('tick', { i: 3 + (shots % 5), v: 0.7 }); api.shake(1.5);
        }
      }
    }

    return {
      get finished() { return doneT >= 0 && t - doneT > 2.6; },
      step(h) {
        t += h;
        for (const r of rings) r.step(h);
        for (let i = beams.length - 1; i >= 0; i--) { beams[i].life -= h; if (beams[i].life <= 0) beams.splice(i, 1); }
        const live = fighters.filter((f) => f.alive);
        for (const f of live) {
          f.hit = Math.max(0, f.hit - h * 5);
          f.x += f.vx * h; f.y += f.vy * h;
          f.orb += f.dir * p.orbit * DEG * h;
          for (const ring of rings) ring.collide(f, cx, cy, t, 1, true, () => {});
          containInCircle(f, cx, cy, R - 3, 1);
          if (doneT < 0) {
            f.acc += p.rate * h;
            while (f.acc >= 1) { f.acc -= 1; cast(f); }
            if (rng() < h * 8) api.sound('laser');
          }
        }
        for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) {
          const A = live[a], B = live[b];
          const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), RR = A.r + B.r;
          if (d < RR && d > 0) {
            const nx = dx / d, ny = dy / d, ov = (RR - d) / 2;
            A.x -= nx * ov; A.y -= ny * ov; B.x += nx * ov; B.y += ny * ov;
            const vn = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
            if (vn < 0) { A.vx += vn * nx; A.vy += vn * ny; B.vx -= vn * nx; B.vy -= vn * ny; }
          }
        }
        for (const f of live) setSpeed(f, p.speed);
        if (doneT < 0 && live.length <= 1) { doneT = t; winner = live[0] || null; if (winner) api.sound('note', { i: 10 }); }
      },
      render(g) {
        g.strokeStyle = p.rimColor; g.lineWidth = 6;
        g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
        for (const r of rings) r.draw(g, cx, cy, t, p.ringColor, true);
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.lineCap = 'round';
        for (const c of cols) {
          g.strokeStyle = c;
          for (const b of beams) {
            if (b.c !== c) continue;
            const k = b.life / p.fade;
            g.globalAlpha = 0.15 + k * 0.6;
            g.lineWidth = 1.5 + 3.5 * k;
            g.beginPath(); g.moveTo(b.x1, b.y1); g.lineTo(b.x2, b.y2); g.stroke();
          }
        }
        g.restore();
        for (const f of fighters) {
          if (!f.alive) continue;
          g.strokeStyle = f.color; g.globalAlpha = 0.25; g.lineWidth = 2;
          g.beginPath(); g.arc(f.x, f.y, f.r * 1.9, 0, TAU); g.stroke(); g.globalAlpha = 1;
          g.fillStyle = f.hit > 0 ? '#fff' : '#0b0b10';
          g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill();
          g.strokeStyle = f.color; g.lineWidth = Math.max(3, f.r * 0.25);
          g.beginPath(); g.arc(f.x, f.y, f.r * 0.85, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, f.hp / p.hp)); g.stroke();
          g.fillStyle = f.color;
          g.beginPath(); g.arc(f.x + Math.cos(f.orb) * f.r * 1.9, f.y + Math.sin(f.orb) * f.r * 1.9, f.r * 0.45, 0, TAU); g.fill();
          g.beginPath(); g.arc(f.x, f.y, f.r * 0.3, 0, TAU); g.fill();
        }
        if (doneT >= 0) banner(g, cx, cy - R - 70, winner ? 'ПОБЕДА!' : 'НИЧЬЯ', winner ? winner.color : '#fff');
      },
      stats: () => [['Бойцов', fighters.filter((f) => f.alive).length], ['Сегментов', rings.reduce((a, r) => a + r.count, 0)]],
    };
  },
};
