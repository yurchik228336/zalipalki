import { TAU, containInCircle, setSpeed } from '../engine/physics.js';
import { hslToHex } from '../engine/color.js';

export default {
  id: 'neon',
  cat: 'art',
  isNew: true,
  title: 'Неоновый калейдоскоп',
  desc: 'Шарики отскакивают от стенок и рисуют неоновые линии, отражённые как в калейдоскопе — получается мандала.',
  params: [
    { key: 'balls', label: 'Шариков-кисточек', type: 'range', min: 1, max: 8, step: 1, def: 3, rand: [1, 5] },
    { key: 'sym', label: 'Симметрия', type: 'range', min: 1, max: 12, step: 1, def: 6, unit: '×', rand: [3, 10] },
    { key: 'mirror', label: 'Зеркальные отражения', type: 'toggle', def: true },
    { key: 'R', label: 'Радиус', type: 'range', min: 200, max: 520, step: 1, def: 450 },
    { key: 'speed', label: 'Скорость', type: 'range', min: 100, max: 1500, step: 10, def: 520, rand: [300, 900] },
    { key: 'gravity', label: 'Гравитация', type: 'range', min: 0, max: 2000, step: 10, def: 0, rand: [0, 900] },
    { key: 'width', label: 'Толщина линий', type: 'range', min: 1, max: 14, step: 0.5, def: 3, rand: [1.5, 6] },
    { key: 'hue', label: 'Оттенок', type: 'range', min: 0, max: 360, step: 1, def: 280, unit: '°' },
    { key: 'hueSpeed', label: 'Перелив цвета', type: 'range', min: 0, max: 120, step: 1, def: 30, unit: '°/с', rand: [10, 80] },
    { key: 'fade', label: 'Затухание рисунка', type: 'range', min: 0, max: 1, step: 0.01, def: 0.08 },
    { key: 'duration', label: 'Длительность', type: 'range', min: 10, max: 120, step: 1, def: 45, unit: 'с', rand: [30, 60] },
    { key: 'showBalls', label: 'Показывать шарики', type: 'toggle', def: true },
  ],
  create(p, api) {
    const { cx, cy, rng } = api;
    const R = p.R, size = Math.ceil(R * 2 + 20), ox = cx - size / 2, oy = cy - size / 2;
    const board = document.createElement('canvas');
    board.width = size; board.height = size;
    const bg = board.getContext('2d');
    bg.lineCap = 'round';
    const balls = [];
    for (let i = 0; i < p.balls; i++) {
      const a = rng() * TAU, d = rng() * R * 0.5;
      const v = rng() * TAU;
      balls.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, vx: Math.cos(v) * p.speed, vy: Math.sin(v) * p.speed, r: 6, px: 0, py: 0, hue: p.hue + i * (360 / p.balls) * 0.35 });
    }
    for (const b of balls) { b.px = b.x; b.py = b.y; }
    let t = 0, bounces = 0, fadeAcc = 0;
    const S = Math.round(p.sym);
    function stroke(x1, y1, x2, y2, color) {
      bg.strokeStyle = color;
      bg.beginPath();
      for (let k = 0; k < S; k++) {
        const a = (k * TAU) / S, c = Math.cos(a), s = Math.sin(a);
        const rx = (x, y) => [size / 2 + (x - cx) * c - (y - cy) * s, size / 2 + (x - cx) * s + (y - cy) * c];
        const A = rx(x1, y1), B = rx(x2, y2);
        bg.moveTo(A[0], A[1]); bg.lineTo(B[0], B[1]);
        if (p.mirror && S > 1) {
          const A2 = rx(x1, 2 * cy - y1), B2 = rx(x2, 2 * cy - y2);
          bg.moveTo(A2[0], A2[1]); bg.lineTo(B2[0], B2[1]);
        }
      }
      bg.stroke();
    }
    return {
      get finished() { return t > p.duration; },
      step(h) {
        t += h;
        fadeAcc += h;
        if (p.fade > 0 && fadeAcc > 0.1) {
          bg.globalCompositeOperation = 'source-over';
          bg.fillStyle = `rgba(0,0,0,${Math.min(1, p.fade * fadeAcc * 0.5)})`;
          bg.fillRect(0, 0, size, size);
          fadeAcc = 0;
        }
        bg.globalCompositeOperation = 'lighter';
        bg.lineWidth = p.width;
        for (const b of balls) {
          b.vy += p.gravity * h;
          b.x += b.vx * h; b.y += b.vy * h;
          if (containInCircle(b, cx, cy, R, 1) > 30) {
            bounces++;
            api.sound('note', { i: bounces, v: 0.4 });
            setSpeed(b, p.speed);
          }
          const dist = Math.hypot(b.x - b.px, b.y - b.py);
          if (dist > 2) {
            stroke(b.px, b.py, b.x, b.y, hslToHex(b.hue + t * p.hueSpeed, 95, 58));
            b.px = b.x; b.py = b.y;
          }
        }
      },
      render(g) {
        g.drawImage(board, ox, oy);
        g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 3;
        g.beginPath(); g.arc(cx, cy, R + 6, 0, TAU); g.stroke();
        if (p.showBalls) for (const b of balls) {
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(b.x, b.y, 7, 0, TAU); g.fill();
        }
      },
      stats: () => [['Отскоков', bounces], ['Время', Math.floor(t) + ' с']],
    };
  },
};
