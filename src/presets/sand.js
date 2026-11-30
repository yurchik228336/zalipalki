import { palette, PALETTE_OPTIONS, hexToRgb } from '../engine/color.js';

export default {
  id: 'sand',
  cat: 'art',
  isNew: true,
  title: 'Песочные часы',
  desc: 'Разноцветный песок пересыпается через горлышко слоями, а потом часы переворачиваются. Бесконечно.',
  params: [
    { key: 'cell', label: 'Размер песчинки', type: 'range', min: 3, max: 12, step: 1, def: 6, rand: [4, 8] },
    { key: 'neck', label: 'Ширина горлышка', type: 'range', min: 1, max: 12, step: 1, def: 3, unit: 'пес.', rand: [2, 5] },
    { key: 'width', label: 'Ширина часов', type: 'range', min: 400, max: 900, step: 10, def: 720, rand: [560, 820] },
    { key: 'height', label: 'Высота часов', type: 'range', min: 600, max: 1150, step: 10, def: 1050 },
    { key: 'fill', label: 'Сколько песка', type: 'range', min: 0.3, max: 0.95, step: 0.01, def: 0.8 },
    { key: 'speed', label: 'Скорость', type: 'range', min: 1, max: 6, step: 1, def: 2, unit: '×' },
    { key: 'layers', label: 'Цветных слоёв', type: 'range', min: 1, max: 30, step: 1, def: 10, rand: [4, 18] },
    { key: 'palette', label: 'Палитра', type: 'select', def: 'rainbow', options: PALETTE_OPTIONS },
    { key: 'curve', label: 'Изгиб колбы', type: 'range', min: 0.4, max: 1.6, step: 0.05, def: 0.75 },
    { key: 'flip', label: 'Переворачивать', type: 'toggle', def: true },
    { key: 'glass', label: 'Цвет стекла', type: 'color', def: '#cfe8ff' },
  ],
  create(p, api) {
    const { cx, cy, rng } = api;
    const cs = p.cell;
    const GW = Math.round(p.width / cs), GH = Math.round(p.height / cs) & ~1;
    const half = GH / 2, neck = Math.max(1, Math.round(p.neck));
    const mask = new Uint8Array(GW * GH);
    const hw = new Float32Array(GH);
    for (let y = 0; y < GH; y++) {
      const d = Math.abs(y + 0.5 - half) / half;
      hw[y] = neck / 2 + (GW / 2 - 1 - neck / 2) * Math.pow(d, p.curve);
      for (let x = 0; x < GW; x++) if (Math.abs(x + 0.5 - GW / 2) <= hw[y]) mask[y * GW + x] = 1;
    }
    const grid = new Uint32Array(GW * GH);
    // наполняем верхнюю колбу слоями
    const cols = Array.from({ length: Math.max(1, p.layers) }, (_, i) => {
      const [r, g, b] = hexToRgb(palette(p.palette, i / Math.max(1, p.layers)));
      return (255 << 24) | (b << 16) | (g << 8) | r;
    });
    const startY = Math.floor(half * (1 - p.fill));
    let total = 0;
    for (let y = startY; y < half - 1; y++) {
      const layer = Math.floor(((y - startY) / (half - 1 - startY)) * cols.length);
      for (let x = 0; x < GW; x++) if (mask[y * GW + x]) {
        let c = cols[Math.min(cols.length - 1, layer)];
        // лёгкий шум яркости
        const k = 0.85 + rng() * 0.15;
        c = (255 << 24) | ((((c >> 16) & 255) * k) << 16) | ((((c >> 8) & 255) * k) << 8) | ((c & 255) * k);
        grid[y * GW + x] = c >>> 0; total++;
      }
    }
    const img = document.createElement('canvas');
    img.width = GW; img.height = GH;
    const ictx = img.getContext('2d');
    const idata = ictx.createImageData(GW, GH);
    const buf = new Uint32Array(idata.data.buffer);
    let t = 0, flips = 0, still = 0, rot = 0, flipping = 0, moved = 0, acc = 0;

    function tick() {
      moved = 0;
      const dir = rng() < 0.5;
      for (let y = GH - 2; y >= 0; y--) {
        const row = y * GW, below = row + GW;
        for (let i = 0; i < GW; i++) {
          const x = dir ? i : GW - 1 - i;
          const c = grid[row + x];
          if (!c) continue;
          if (mask[below + x] && !grid[below + x]) { grid[below + x] = c; grid[row + x] = 0; moved++; continue; }
          const s = rng() < 0.5 ? 1 : -1;
          for (const dx of [s, -s]) {
            const nx = x + dx;
            if (nx < 0 || nx >= GW) continue;
            if (mask[below + nx] && !grid[below + nx] && !grid[row + nx]) { grid[below + nx] = c; grid[row + x] = 0; moved++; break; }
          }
        }
      }
    }
    return {
      finished: false,
      step(h) {
        t += h;
        if (flipping > 0) {
          flipping -= h;
          rot = Math.PI * (1 - Math.max(0, flipping) / 1.1);
          if (flipping <= 0) { grid.reverse(); rot = 0; flips++; still = 0; api.sound('thud', { v: 0.8 }); }
          return;
        }
        acc += h * 60 * p.speed;
        while (acc >= 1) {
          acc -= 1; tick();
          if (moved) { if (rng() < 0.15) api.sound('tick', { i: 9, v: 0.15 }); still = 0; } else still++;
        }
        if (still > 60 && p.flip) { flipping = 1.1; api.sound('note', { i: 7 }); api.shake(2); }
      },
      render(g) {
        for (let i = 0; i < buf.length; i++) buf[i] = grid[i];
        ictx.putImageData(idata, 0, 0);
        const W = GW * cs, H = GH * cs;
        g.save();
        g.translate(cx, cy); g.rotate(rot);
        g.imageSmoothingEnabled = false;
        g.drawImage(img, -W / 2, -H / 2, W, H);
        g.imageSmoothingEnabled = true;
        g.strokeStyle = p.glass; g.lineWidth = 6; g.lineJoin = 'round'; g.globalAlpha = 0.85;
        g.beginPath();
        for (let y = 0; y <= GH; y += 2) g.lineTo(-W / 2 + (GW / 2 - hw[Math.min(GH - 1, y)] - 0.6) * cs, -H / 2 + y * cs);
        for (let y = GH; y >= 0; y -= 2) g.lineTo(-W / 2 + (GW / 2 + hw[Math.min(GH - 1, y)] + 0.6) * cs, -H / 2 + y * cs);
        g.closePath(); g.stroke();
        g.globalAlpha = 1;
        g.fillStyle = '#8a5a2b'; g.strokeStyle = '#d9a066'; g.lineWidth = 4;
        for (const yy of [-H / 2 - 30, H / 2]) { g.fillRect(-W / 2 - 30, yy, W + 60, 30); g.strokeRect(-W / 2 - 30, yy, W + 60, 30); }
        g.restore();
      },
      stats: () => {
        let top = 0;
        for (let i = 0; i < half * GW; i++) if (grid[i]) top++;
        return [['Сверху', Math.round((top / Math.max(1, total)) * 100) + '%'], ['Переворотов', flips]];
      },
    };
  },
};
