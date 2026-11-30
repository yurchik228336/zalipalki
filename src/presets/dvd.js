import { TAU } from '../engine/physics.js';
import { hslToHex } from '../engine/color.js';
import { banner, } from './traps.js';

export default {
  id: 'dvd',
  cat: 'art',
  isNew: true,
  title: 'DVD-логотип',
  desc: 'Тот самый логотип DVD отскакивает от стенок и меняет цвет. Попадёт ли ровно в угол? (Спойлер: да.)',
  params: [
    { key: 'text', label: 'Текст логотипа', type: 'text', def: 'DVD' },
    { key: 'logos', label: 'Логотипов', type: 'range', min: 1, max: 12, step: 1, def: 1, rand: [1, 5] },
    { key: 'speed', label: 'Скорость', type: 'range', min: 100, max: 1500, step: 10, def: 420, rand: [300, 800] },
    { key: 'scale', label: 'Размер логотипа', type: 'range', min: 0.4, max: 2, step: 0.05, def: 1, rand: [0.7, 1.3] },
    { key: 'corner', label: 'Гарантированный угол', type: 'select', def: '3', options: [['0', 'Нет (как повезёт)'], ['2', 'Через 2 отскока'], ['3', 'Через 3 отскока'], ['5', 'Через 5 отскоков'], ['7', 'Через 7 отскоков']] },
    { key: 'area', label: 'Поле', type: 'select', def: 'box', options: [['box', 'Рамка'], ['full', 'Весь кадр']] },
    { key: 'trail', label: 'Шлейф', type: 'toggle', def: true },
    { key: 'border', label: 'Показывать рамку', type: 'toggle', def: true },
  ],
  create(p, api) {
    const { cx, cy, rng, fx } = api;
    const lw = 230 * p.scale, lh = 110 * p.scale;
    // подбираем поле так, чтобы первый логотип гарантированно попал в угол
    let fw = p.area === 'full' ? 1080 - lw : 960 - lw, fh = p.area === 'full' ? 1920 - lh : 1000 - lh;
    const k = +p.corner;
    if (k) {
      // за k отскоков: (a-1) отскоков по X и (b-1) по Y, a+b-2 = k, свободные размеры в отношении a:b
      let a = Math.ceil((k + 2) / 2), b = k + 2 - a;
      if (a === b) { a++; b--; }
      const unit = Math.min(fw / a, fh / b);
      fw = unit * a; fh = unit * b;
    }
    const x0 = cx - (fw + lw) / 2, y0 = cy - (fh + lh) / 2;
    const logos = [];
    for (let i = 0; i < p.logos; i++) {
      const guaranteed = i === 0 && k;
      const s = p.speed;
      logos.push({
        x: guaranteed ? 0 : rng() * fw, y: guaranteed ? 0 : rng() * fh,
        vx: s * (guaranteed ? 1 : rng.sign()), vy: s * (guaranteed ? 1 : rng.sign()),
        hue: rng() * 360, trail: [], flash: 0,
      });
    }
    let t = 0, corners = 0, wallHits = 0, cornerBanner = 0;
    return {
      finished: false,
      step(h) {
        t += h;
        cornerBanner = Math.max(0, cornerBanner - h);
        for (const L of logos) {
          L.flash = Math.max(0, L.flash - h * 2);
          L.x += L.vx * h; L.y += L.vy * h;
          let hx = false, hy = false;
          if (L.x < 0) { L.x = -L.x; L.vx = Math.abs(L.vx); hx = true; }
          if (L.x > fw) { L.x = 2 * fw - L.x; L.vx = -Math.abs(L.vx); hx = true; }
          if (L.y < 0) { L.y = -L.y; L.vy = Math.abs(L.vy); hy = true; }
          if (L.y > fh) { L.y = 2 * fh - L.y; L.vy = -Math.abs(L.vy); hy = true; }
          if (hx || hy) {
            L.hue = (L.hue + 60 + rng() * 120) % 360;
            wallHits++;
            const nearX = L.x < 6 || L.x > fw - 6, nearY = L.y < 6 || L.y > fh - 6;
            if (nearX && nearY && t > 0.2) {
              corners++; L.flash = 1; cornerBanner = 2.2;
              const px = x0 + (L.x < 6 ? 0 : fw + lw), py = y0 + (L.y < 6 ? 0 : fh + lh);
              fx.burst(rng, px, py, 220, { speed: 800, life: 1.8, size: 8, color: (i) => hslToHex(i * 13, 95, 62), kind: 2, g: 600, drag: 0.8 });
              api.sound('boom'); api.shake(18);
              for (let n = 0; n < 5; n++) api.sound('note', { i: n * 2 });
            } else api.sound('thud', { v: 0.5 });
          }
          L.trail.push(L.x, L.y, L.hue); if (L.trail.length > 30) L.trail.splice(0, 3);
        }
      },
      render(g) {
        if (p.border) { g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 4; g.strokeRect(x0, y0, fw + lw, fh + lh); }
        const draw = (L, x, y, hue, alpha) => {
          g.globalAlpha = alpha;
          const c = hslToHex(hue, 95, 60);
          g.fillStyle = c;
          g.font = `900 italic ${Math.round(lh * 0.62)}px Unbounded, Inter, system-ui, sans-serif`;
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(p.text || 'DVD', x + lw / 2, y + lh * 0.38, lw * 0.98);
          g.beginPath(); g.ellipse(x + lw / 2, y + lh * 0.82, lw * 0.42, lh * 0.13, 0, 0, TAU); g.fill();
          g.fillStyle = '#000';
          g.font = `900 ${Math.round(lh * 0.16)}px Inter, system-ui, sans-serif`;
          g.fillText('VIDEO', x + lw / 2, y + lh * 0.83);
        };
        for (const L of logos) {
          if (p.trail) for (let k = 0; k < L.trail.length - 3; k += 3) draw(L, x0 + L.trail[k], y0 + L.trail[k + 1], L.trail[k + 2], (k / L.trail.length) * 0.25);
          draw(L, x0 + L.x, y0 + L.y, L.hue, 1);
          if (L.flash > 0) { g.globalAlpha = L.flash; g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(x0 + L.x - 6, y0 + L.y - 6, lw + 12, lh + 12); }
        }
        g.globalAlpha = 1;
        if (cornerBanner > 0) banner(g, cx, cy, 'В УГОЛ!!!', '#ffd60a');
      },
      stats: () => [['Углов', corners], ['Отскоков', wallHits]],
    };
  },
};
