import { TAU, DEG, collideCirclePoint, containInCircle, setSpeed } from '../engine/physics.js';
import { mix } from '../engine/color.js';
import { SegRing } from './segRing.js';
import { banner } from './traps.js';

export default {
  id: 'comet',
  title: 'Комета в кольцах',
  desc: 'Комета пробивает кольца; мишень в центре бьётся за 3 удара, ядро зажигает комету.',
  params: [
    { key: 'rings', label: 'Колец', type: 'range', min: 1, max: 14, step: 1, def: 6, rand: [4, 9] },
    { key: 'segs', label: 'Сегментов в кольце', type: 'range', min: 6, max: 72, step: 1, def: 24, rand: [12, 40] },
    { key: 'R', label: 'Внешний радиус', type: 'range', min: 250, max: 520, step: 1, def: 450, rand: [380, 500] },
    { key: 'innerR', label: 'Внутренний радиус', type: 'range', min: 60, max: 260, step: 1, def: 140, rand: [100, 190] },
    { key: 'thick', label: 'Толщина колец', type: 'range', min: 3, max: 30, step: 1, def: 12, rand: [6, 20] },
    { key: 'speed', label: 'Скорость кометы', type: 'range', min: 300, max: 2200, step: 10, def: 950, rand: [700, 1400] },
    { key: 'cometR', label: 'Размер кометы', type: 'range', min: 5, max: 30, step: 1, def: 11, rand: [8, 16] },
    { key: 'trail', label: 'Длина хвоста', type: 'range', min: 5, max: 140, step: 1, def: 60 },
    { key: 'spin', label: 'Вращение колец', type: 'range', min: 0, max: 120, step: 1, def: 18, unit: '°/с' },
    { key: 'target', label: 'Шарик-мишень в центре', type: 'toggle', def: true },
    { key: 'targetHP', label: 'Ударов по мишени', type: 'range', min: 1, max: 12, step: 1, def: 3, rand: [2, 5] },
    { key: 'fireTime', label: 'Горение кометы', type: 'range', min: 1, max: 20, step: 0.5, def: 5, unit: 'с' },
    { key: 'colorIn', label: 'Цвет колец внутри', type: 'color', def: '#ffffff' },
    { key: 'colorOut', label: 'Цвет колец снаружи', type: 'color', def: '#b9a3ff' },
    { key: 'cometColor', label: 'Цвет кометы', type: 'color', def: '#ff4d8d' },
  ],
  create(p, api) {
    const { cx, cy, rng, fx } = api;
    const N = Math.round(p.rings);
    const innerR = Math.min(p.innerR, p.R - 20);
    const rings = [];
    for (let i = 0; i < N; i++) {
      const f = N === 1 ? 0 : i / (N - 1);
      const r = innerR + (p.R - innerR) * f;
      const segs = Math.max(6, Math.round(p.segs * (0.6 + 0.4 * (r / p.R))));
      rings.push({ ring: new SegRing(r, p.thick, segs, (i % 2 ? -1 : 1) * p.spin * DEG, rng() * TAU, 1, 8), color: mix(p.colorIn, p.colorOut, f) });
    }
    const total = rings.reduce((a, r) => a + r.ring.n, 0);
    const tr = Math.max(18, innerR * 0.32);
    const comet = { x: cx, y: cy - (p.target ? tr + p.cometR + 6 : 0), vx: 0, vy: 0, r: p.cometR };
    const a0 = -Math.PI / 2 + rng.range(-0.8, 0.8);
    comet.vx = Math.cos(a0) * p.speed; comet.vy = Math.sin(a0) * p.speed;
    let lastBreak = 0, t = 0, hp = p.target ? p.targetHP : 0, targetFlash = 0, fire = 0, broken = 0, doneT = -1;
    const waves = [];
    const trail = [];
    const wall = p.R + p.thick + 30;

    const breakSeg = (R, j, i) => {
      const [x, y, a] = R.ring.midPoint(j, t, cx, cy);
      R.ring.kill(j); broken++; lastBreak = t;
      const n = Math.round(6 + R.ring.span * R.ring.r * 0.12);
      for (let k = 0; k < n; k++) {
        const aa = a + (k / n - 0.5) * R.ring.span, s = rng.range(80, 380);
        fx.add(cx + Math.cos(aa) * R.ring.r, cy + Math.sin(aa) * R.ring.r, Math.cos(aa) * s + rng.range(-80, 80), Math.sin(aa) * s + rng.range(-80, 80), {
          life: rng.range(0.5, 1.3), size: rng.range(3, 3 + p.thick * 0.6), color: fire > 0 ? '#ffb347' : R.color, kind: 1, g: 300, drag: 0.8, rot: aa + Math.PI / 2, vr: rng.range(-10, 10),
        });
      }
      void x; void y;
      api.shake(fire > 0 ? 3 : 2);
      api.sound('tick', { i: N - i + (broken % 4), v: 0.8 });
      if (R.ring.count === 0) { api.sound('shatter', { v: 0.7 }); api.shake(8); fire = Math.max(fire, 1.6); waves.push({ r: R.ring.r * 0.5, a: 0.8 }); }
    };

    return {
      get finished() { return doneT >= 0 && t - doneT > 1.6; },
      step(h) {
        t += h;
        targetFlash = Math.max(0, targetFlash - h * 4);
        if (fire > 0) fire = Math.max(0, fire - h);
        for (const w of waves) { w.r += h * 900; w.a -= h * 1.2; }
        while (waves.length && waves[0].a <= 0) waves.shift();
        const spd = p.speed * (fire > 0 ? 1.35 : 1);
        const sub = Math.max(1, Math.ceil((spd * h) / Math.max(3, (p.thick / 2 + comet.r) * 0.5)));
        const hh = h / sub;
        for (let s = 0; s < sub; s++) {
          comet.x += comet.vx * hh; comet.y += comet.vy * hh;
          if (hp > 0) {
            const imp = collideCirclePoint(comet, cx, cy, tr, 0, 0, 1);
            if (imp > 0) {
              hp--; targetFlash = 1;
              api.sound('thud', { v: 1 }); api.shake(7);
              fx.burst(rng, comet.x, comet.y, 18, { speed: 300, life: 0.6, size: 6, color: p.cometColor, kind: 2 });
              if (hp === 0) {
                fire = p.fireTime;
                waves.push({ r: tr, a: 1 });
                api.sound('boom'); api.shake(18);
                fx.burst(rng, cx, cy, 120, { speed: 650, life: 1.4, size: 7, color: (i) => (i % 3 ? '#ffb347' : '#fff3b0'), kind: 2, drag: 1.5 });
              }
            }
          }
          rings.forEach((R, i) => {
            R.ring.collide(comet, cx, cy, t, 1, fire <= 0, (j) => breakSeg(R, j, i));
          });
          if (containInCircle(comet, cx, cy, wall, 1) > 0) api.sound('bounce', { v: 0.5 });
        }
        // долго ничего не ломается — комета мягко «наводится» на ближайший живой сегмент
        if (t - lastBreak > 1.5 && broken < total && (hp === 0 || !p.target)) {
          let best = null, bd = Infinity;
          for (const R of rings) for (let j = 0; j < R.ring.n; j++) {
            if (!R.ring.alive[j]) continue;
            const [mx, my] = R.ring.midPoint(j, t, cx, cy);
            const d = Math.hypot(mx - comet.x, my - comet.y);
            if (d < bd) { bd = d; best = [mx, my]; }
          }
          if (best) {
            const k = Math.min(1, (t - lastBreak - 1.5) * 0.6) * 30 * h;
            comet.vx += ((best[0] - comet.x) / bd) * spd * k;
            comet.vy += ((best[1] - comet.y) / bd) * spd * k;
          }
        }
        setSpeed(comet, spd);
        trail.push(comet.x, comet.y);
        while (trail.length > p.trail * 2) trail.splice(0, 2);
        if (fire > 0) fx.add(comet.x, comet.y, rng.range(-90, 90), rng.range(-90, 90), { life: 0.5, size: comet.r * 0.9, color: rng() < 0.5 ? '#ff7a1a' : '#ffd23f', kind: 2, drag: 2 });
        if (doneT < 0 && broken >= total) doneT = t;
      },
      render(g) {
        g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 2;
        g.beginPath(); g.arc(cx, cy, wall, 0, TAU); g.stroke();
        for (const R of rings) R.ring.draw(g, cx, cy, t, R.color);
        if (hp > 0) {
          const k = hp / p.targetHP;
          g.fillStyle = targetFlash > 0 ? '#fff' : mix('#3a0a1a', p.cometColor, 0.35 + 0.65 * k);
          g.beginPath(); g.arc(cx, cy, tr * (1 + targetFlash * 0.12), 0, TAU); g.fill();
          g.strokeStyle = '#fff'; g.lineWidth = 4;
          g.beginPath(); g.arc(cx, cy, tr * 0.62, 0, TAU); g.stroke();
          g.fillStyle = '#fff';
          g.font = `900 ${Math.round(tr * 0.8)}px Inter, system-ui, sans-serif`;
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(String(hp), cx, cy + 2);
        }
        for (const w of waves) {
          g.strokeStyle = '#ffb347'; g.globalAlpha = Math.max(0, w.a); g.lineWidth = 14 * w.a;
          g.beginPath(); g.arc(cx, cy, w.r, 0, TAU); g.stroke(); g.globalAlpha = 1;
        }
        // хвост кометы
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.lineCap = 'round';
        const n = trail.length / 2;
        for (let k = 1; k < n; k++) {
          const f = k / n;
          g.strokeStyle = fire > 0 ? mix('#ff2a00', '#ffe066', f) : p.cometColor;
          g.globalAlpha = f * 0.9;
          g.lineWidth = comet.r * 2 * f * (fire > 0 ? 1.4 : 1);
          g.beginPath(); g.moveTo(trail[(k - 1) * 2], trail[(k - 1) * 2 + 1]); g.lineTo(trail[k * 2], trail[k * 2 + 1]); g.stroke();
        }
        g.restore();
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(comet.x, comet.y, comet.r * (fire > 0 ? 1.25 : 1), 0, TAU); g.fill();
        if (doneT >= 0) banner(g, cx, cy, 'ВСЁ!', '#ffd23f');
      },
      stats: () => [['Сегментов', total - broken], ...(p.target ? [['Мишень', hp > 0 ? hp : '💥']] : [])],
    };
  },
};
