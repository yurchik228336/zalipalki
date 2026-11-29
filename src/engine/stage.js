// Stage — «сцена»: крутит симуляцию с фиксированным шагом, рисует фон, частицы, свечение и оверлеи.
import { Particles } from './fx.js';
import { makeRng } from './rng.js';

export const W = 1080, H = 1920;
/** Области кадра в мировых координатах (мир всегда 1080×1920). guide — пунктир «под вебкой». */
export const AREAS = {
  full: { label: 'Весь кадр 9:16', x: 0, y: 0, w: 1080, h: 1920, guide: { x: 0, y: 400, w: 1080, h: 1120 } },
  square: { label: 'Квадрат 1:1', x: 0, y: 420, w: 1080, h: 1080 },
  half: { label: 'Нижняя половина (1080×960)', x: 0, y: 480, w: 1080, h: 960 },
};
export const guideOf = (area) => AREAS[area].guide || AREAS[area];

const STEP = 1 / 120;

export class Stage {
  constructor(canvas, { thumb = false, audio = null } = {}) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.thumb = thumb;
    this.audio = audio;
    this.fx = new Particles(thumb ? 700 : 5000);
    this.speed = 1;
    this.playing = true;
    this.acc = 0;
    this.settings = { glow: 0.55, bg: 'black', counters: false, title: '', autoRestart: true, area: 'full' };
    this.view = thumb ? { x: 0, y: 960 - 600, w: 1080, h: 1200 } : { x: 0, y: 0, w: W, h: H };
    this.stars = Array.from({ length: 160 }, (_, i) => {
      const r = makeRng(i * 7919 + 13);
      return [r() * W, r() * H, r() * 2.2 + 0.6, r() * 6.28];
    });
  }

  load(preset, params, seed) {
    this.preset = preset; this.params = { ...params }; this.seed = seed;
    this.restart();
  }

  restart() {
    this.fx.clear();
    this.shakeAmt = 0;
    this.time = 0;
    this.acc = 0;
    this.finishedAt = null;
    this.rng = makeRng(this.seed);
    this.api = {
      W, H, cx: 540, cy: 960, rng: this.rng, fx: this.fx, thumb: this.thumb,
      shake: (a) => { this.shakeAmt = Math.min(36, this.shakeAmt + a); },
      sound: (n, o) => { if (!this.thumb && this.audio) this.audio.play(n, o); },
    };
    this.sim = this.preset.create(this.params, this.api);
  }

  update(dt) {
    if (!this.playing || !this.sim) return;
    dt = Math.min(dt, 0.05) * this.speed;
    this.acc += dt;
    let n = 0;
    while (this.acc >= STEP && n < 24) {
      this.sim.step(STEP);
      this.fx.step(STEP);
      this.time += STEP;
      this.acc -= STEP;
      n++;
    }
    if (n >= 24) this.acc = 0;
    this.shakeAmt *= Math.exp(-dt * 9);
    if (this.sim.finished) {
      if (this.finishedAt == null) this.finishedAt = this.time;
      else if (this.settings.autoRestart && this.time - this.finishedAt > 0.9) this.restart();
    }
  }

  drawBg(g) {
    const bg = this.settings.bg;
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    if (bg === 'violet') {
      const gr = g.createRadialGradient(540, 960, 50, 540, 960, 1100);
      gr.addColorStop(0, '#2a1250'); gr.addColorStop(0.55, '#12072a'); gr.addColorStop(1, '#000');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    } else if (bg === 'space') {
      const gr = g.createRadialGradient(540, 960, 0, 540, 960, 1200);
      gr.addColorStop(0, '#0b1030'); gr.addColorStop(1, '#000');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff';
      for (const [x, y, s, ph] of this.stars) {
        g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(ph + this.time * 0.8));
        g.fillRect(x, y, s, s);
      }
      g.globalAlpha = 1;
    } else if (bg === 'grid') {
      g.fillStyle = '#05060a'; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(139,92,246,0.14)'; g.lineWidth = 1.5;
      g.beginPath();
      for (let x = 0; x <= W; x += 60) { g.moveTo(x, 0); g.lineTo(x, H); }
      for (let y = 0; y <= H; y += 60) { g.moveTo(0, y); g.lineTo(W, y); }
      g.stroke();
    }
  }

  bloom() {
    const c = this.canvas, glow = this.settings.glow;
    if (glow <= 0.01) return;
    if (!this.bc) { this.bc = document.createElement('canvas'); this.bg2 = this.bc.getContext('2d'); }
    const bw = Math.max(8, Math.round(c.width / 5)), bh = Math.max(8, Math.round(c.height / 5));
    if (this.bc.width !== bw || this.bc.height !== bh) { this.bc.width = bw; this.bc.height = bh; }
    const b = this.bg2;
    b.globalCompositeOperation = 'copy';
    if ('filter' in b) b.filter = `blur(${this.thumb ? 1 : 2}px)`;
    b.drawImage(c, 0, 0, bw, bh);
    if ('filter' in b) b.filter = 'none';
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = glow;
    g.imageSmoothingEnabled = true;
    g.drawImage(this.bc, 0, 0, c.width, c.height);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  render() {
    if (!this.sim) return;
    const c = this.canvas, g = this.g, v = this.view;
    const s = c.width / v.w;
    const sh = this.shakeAmt > 0.3 ? this.shakeAmt : 0;
    const shx = sh ? (Math.random() - 0.5) * 2 * sh : 0, shy = sh ? (Math.random() - 0.5) * 2 * sh : 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    g.setTransform(s, 0, 0, s, -v.x * s, -v.y * s);
    this.drawBg(g);
    g.setTransform(s, 0, 0, s, (-v.x + shx) * s, (-v.y + shy) * s);
    g.save();
    this.sim.render(g, this.api);
    g.restore();
    this.fx.render(g);
    this.bloom();
    if (!this.thumb) {
      g.setTransform(s, 0, 0, s, -v.x * s, -v.y * s);
      this.overlay(g);
    }
  }

  overlay(g) {
    const st = this.settings, gd = guideOf(st.area);
    if (st.title) {
      g.save();
      g.font = '900 66px Unbounded, Inter, system-ui, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'top';
      const lines = wrap(g, st.title, 960);
      lines.forEach((ln, i) => {
        const y = gd.y + 40 + i * 78;
        g.lineWidth = 12; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineJoin = 'round';
        g.strokeText(ln, 540, y);
        g.fillStyle = '#fff'; g.fillText(ln, 540, y);
      });
      g.restore();
    }
    if (st.counters && this.sim.stats) {
      const items = this.sim.stats();
      g.save();
      g.font = '800 38px Inter, system-ui, sans-serif';
      g.textBaseline = 'middle';
      const pad = 26, gap = 18, hh = 68;
      const texts = items.map(([k, val]) => `${k}: ${val}`);
      const ws = texts.map((t) => g.measureText(t).width + pad * 2);
      const total = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1);
      let x = 540 - total / 2;
      const y = gd.y + gd.h - 50 - hh;
      texts.forEach((t, i) => {
        g.fillStyle = 'rgba(10,10,14,0.72)';
        g.strokeStyle = 'rgba(167,139,250,0.75)'; g.lineWidth = 3;
        roundRect(g, x, y, ws[i], hh, hh / 2); g.fill(); g.stroke();
        g.fillStyle = '#fff'; g.fillText(t, x + pad, y + hh / 2 + 2);
        x += ws[i] + gap;
      });
      g.restore();
    }
  }

  /** Мгновенная прокрутка симуляции (для превью/тестов). */
  advance(seconds) { const n = Math.round(seconds / STEP); for (let i = 0; i < n; i++) { this.sim.step(STEP); this.fx.step(STEP); this.time += STEP; } }
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

function wrap(g, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const w of para.split(/\s+/)) {
      const t = line ? line + ' ' + w : w;
      if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  return out.slice(0, 4);
}
