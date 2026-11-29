// Общее ядро для «Побег из колец» и «Шарик в кольцах»: шарик с гравитацией внутри вращающихся колец с проходами.
import { TAU, DEG, collideArc, clampSpeed } from '../engine/physics.js';
import { mix, hslToHex } from '../engine/color.js';

export function createRingSim(p, api, mode) {
  const { rng, cx, cy, fx } = api;
  const character = mode === 'character';
  const half = p.thick / 2;
  const innerR0 = Math.min(p.innerR, p.outerR - 10);
  // шарик должен помещаться между кольцами: иначе уменьшаем шарик (классика) или число колец
  let N = Math.max(1, Math.round(p.rings));
  let br = p.ballR;
  const spacingOf = (n) => (n > 1 ? (p.outerR - innerR0) / (n - 1) : Infinity);
  const need = (r) => 2 * r + p.thick + 6;
  if (!character && spacingOf(N) < need(br)) br = Math.max(4, (spacingOf(N) - p.thick - 6) / 2);
  while (N > 1 && spacingOf(N) < need(br)) N--;
  const ball = { x: cx, y: cy, vx: 0, vy: 0, r: br };
  const a0 = rng() * TAU, s0 = rng.range(380, 650);
  ball.vx = Math.cos(a0) * s0; ball.vy = Math.sin(a0) * s0;
  const innerR = innerR0;
  const rings = [];
  for (let i = 0; i < N; i++) {
    const t = N === 1 ? 0 : i / (N - 1);
    let R = innerR + (p.outerR - innerR) * t;
    R = Math.max(R, ball.r + half + 6);
    const dir = p.alt ? (i % 2 ? -1 : 1) : 1;
    const omega = dir * p.spin * DEG * (character ? 1 + i * 0.06 : 1);
    const minGap = (ball.r * 2.6 + p.thick) / R;
    const color = character
      ? hslToHex((p.hue + t * p.hueRange) % 360, 95, 60)
      : mix(p.colorIn, p.colorOut, t);
    rings.push({ R, g0: -Math.PI / 2 + i * p.shift * DEG, omega, gap: Math.max(p.gap * DEG, minGap), color, flash: 0 });
  }
  const trail = [];
  let t = 0, cur = 0, bounces = 0, ringTime = 0, doneT = -1, squash = 0, blink = 0;
  const maxSpeed = 2600, minSpeed = character ? 320 : 260;

  function shatter(i) {
    const r = rings[i];
    const gc = r.g0 + r.omega * t;
    const n = Math.min(320, Math.floor((r.R * TAU) / (character ? 10 : 6)));
    for (let k = 0; k < n; k++) {
      const a = gc + r.gap / 2 + (k / n) * (TAU - r.gap);
      const x = cx + Math.cos(a) * r.R, y = cy + Math.sin(a) * r.R;
      const sp = rng.range(60, 520);
      const tx = -Math.sin(a) * r.omega * r.R, ty = Math.cos(a) * r.omega * r.R;
      fx.add(x, y, Math.cos(a) * sp + tx + rng.range(-60, 60), Math.sin(a) * sp + ty + rng.range(-60, 60), {
        life: rng.range(0.7, 1.8), size: rng.range(3, 3 + p.thick * 0.7), color: character ? hslToHex(rng() * 360, 95, 62) : r.color,
        g: p.gravity * 0.5 + 200, drag: 0.6, kind: character ? 2 : 1, rot: a + Math.PI / 2, vr: rng.range(-12, 12),
      });
    }
    api.shake(character ? 6 : 9 + p.thick * 0.3);
    api.sound(character ? 'note' : 'shatter', { i: i + 5, v: 0.9 });
    if (character) api.sound('pop', { v: 1 });
  }

  return {
    get finished() { return doneT >= 0 && t - doneT > 1.4; },
    step(h) {
      t += h;
      ringTime += h;
      for (const r of rings) r.flash = Math.max(0, r.flash - h * 3);
      squash = Math.max(0, squash - h * 5);
      blink -= h;
      const sp = Math.hypot(ball.vx, ball.vy);
      const sub = Math.max(1, Math.ceil((sp * h) / Math.max(2, (ball.r + half) * 0.5)));
      const hh = h / sub;
      for (let s = 0; s < sub; s++) {
        ball.vy += p.gravity * hh;
        ball.x += ball.vx * hh; ball.y += ball.vy * hh;
        if (cur < N) {
          const r = rings[cur];
          // если шарик долго не может выбраться — проход потихоньку расширяется
          const extra = ringTime > 9 ? Math.min(1.2, (ringTime - 9) * 0.08) : 0;
          const gap = Math.min(TAU * 0.6, r.gap + extra);
          const gc = r.g0 + r.omega * t;
          const imp = collideArc(ball, cx, cy, r.R, half, gc + gap / 2, TAU - gap, r.omega, p.bounce);
          if (imp > 30) {
            r.flash = 1; bounces++;
            if (character) {
              squash = 1;
              const k = 1 + p.boost / 100;
              ball.vx *= k; ball.vy *= k;
              api.sound('note', { i: bounces, v: Math.min(1, imp / 1200) });
              fx.burst(rng, ball.x, ball.y, 6, { speed: 160, life: 0.4, size: 5, color: r.color, kind: 2 });
            } else {
              api.sound('bounce', { i: cur, v: Math.min(1, imp / 1400) });
              fx.burst(rng, ball.x, ball.y, 4, { speed: 120, life: 0.35, size: 4, color: r.color });
            }
            clampSpeed(ball, minSpeed, maxSpeed);
          }
          const d = Math.hypot(ball.x - cx, ball.y - cy);
          if (d > r.R + half + ball.r + 1) { shatter(cur); cur++; ringTime = 0; if (cur >= N) doneT = t; }
        }
      }
      if (p.trail) {
        trail.push(ball.x, ball.y);
        const maxLen = Math.round(p.trailLen) * 2;
        while (trail.length > maxLen) trail.splice(0, 2);
      }
      if (character && blink < -3) blink = 0.15;
    },
    render(g) {
      g.lineCap = 'round';
      for (let i = N - 1; i >= cur; i--) {
        const r = rings[i];
        const extra = i === cur && ringTime > 9 ? Math.min(1.2, (ringTime - 9) * 0.08) : 0;
        const gap = Math.min(TAU * 0.6, r.gap + extra);
        const gc = r.g0 + r.omega * t;
        const capA = half / r.R;
        g.strokeStyle = r.color;
        g.lineWidth = p.thick;
        g.globalAlpha = i === cur ? 1 : character ? 0.85 : 0.92;
        g.beginPath();
        g.arc(cx, cy, r.R, gc + gap / 2, gc + gap / 2 + TAU - gap);
        g.stroke();
        if (r.flash > 0) {
          g.globalAlpha = r.flash * 0.9;
          g.strokeStyle = '#fff';
          g.lineWidth = p.thick * (1 + r.flash * 0.6);
          g.stroke();
        }
        void capA;
      }
      g.globalAlpha = 1;
      // хвост
      if (p.trail && trail.length > 4) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        const n = trail.length / 2;
        const tc = character ? hslToHex((p.hue + t * 90) % 360, 95, 62) : p.ballColor;
        g.strokeStyle = tc;
        for (let k = 1; k < n; k++) {
          const f = k / n;
          g.globalAlpha = f * 0.8;
          g.lineWidth = ball.r * 2 * f;
          g.beginPath();
          g.moveTo(trail[(k - 1) * 2], trail[(k - 1) * 2 + 1]);
          g.lineTo(trail[k * 2], trail[k * 2 + 1]);
          g.stroke();
        }
        g.restore();
      }
      // шарик
      const sp = Math.hypot(ball.vx, ball.vy) || 1;
      const ang = Math.atan2(ball.vy, ball.vx);
      g.save();
      g.translate(ball.x, ball.y);
      if (character) {
        g.rotate(ang);
        g.scale(1 + squash * 0.25, 1 - squash * 0.2);
        g.rotate(-ang);
      }
      g.fillStyle = p.ballColor;
      g.beginPath(); g.arc(0, 0, ball.r, 0, TAU); g.fill();
      if (character && ball.r >= 6) {
        // глазки смотрят по направлению движения
        const lx = (ball.vx / sp) * ball.r * 0.22, ly = (ball.vy / sp) * ball.r * 0.22;
        const er = ball.r * 0.26;
        for (const sx of [-1, 1]) {
          const ex = sx * ball.r * 0.36 + lx, ey = -ball.r * 0.15 + ly;
          g.fillStyle = '#fff';
          g.beginPath(); g.ellipse(ex, ey, er, blink > 0 ? er * 0.15 : er * 1.15, 0, 0, TAU); g.fill();
          if (blink <= 0) {
            g.fillStyle = '#111';
            g.beginPath(); g.arc(ex + lx * 0.5, ey + ly * 0.5, er * 0.55, 0, TAU); g.fill();
          }
        }
        g.strokeStyle = '#111'; g.lineWidth = Math.max(1.5, ball.r * 0.09); g.lineCap = 'round';
        g.beginPath(); g.arc(lx, ball.r * 0.25 + ly, ball.r * 0.28, 0.2, Math.PI - 0.2); g.stroke();
      }
      g.restore();
    },
    stats: () => [['Колец', N - cur], ['Ударов', bounces]],
  };
}
