export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const mod = (a, n) => ((a % n) + n) % n;

/**
 * Столкновение шарика b {x,y,vx,vy,r} с «точкой» радиуса rad (т.е. с кругом).
 * sv — скорость поверхности. Возвращает силу удара (>=0) или -1, если касания нет.
 */
export function collideCirclePoint(b, qx, qy, rad, svx = 0, svy = 0, e = 1, solid = true) {
  const dx = b.x - qx, dy = b.y - qy;
  const d2 = dx * dx + dy * dy, R = b.r + rad;
  if (d2 >= R * R) return -1;
  if (!solid) return 0;
  const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d;
  b.x = qx + nx * R; b.y = qy + ny * R;
  const rvx = b.vx - svx, rvy = b.vy - svy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    b.vx -= (1 + e) * vn * nx;
    b.vy -= (1 + e) * vn * ny;
    return -vn;
  }
  return 0;
}

/** Ближайшая точка на дуге (центр c, радиус R, от угла a0 длиной span). */
export function nearestOnArc(px, py, cx, cy, R, a0, span, out) {
  const a = Math.atan2(py - cy, px - cx);
  const rel = mod(a - a0, TAU);
  let ang;
  if (rel <= span) ang = a;
  else ang = rel - span < TAU - rel ? a0 + span : a0;
  out[0] = cx + R * Math.cos(ang);
  out[1] = cy + R * Math.sin(ang);
  return out;
}
const tmp = [0, 0];

/** Столкновение с дугой толщиной 2*half (скруглённые концы), вращающейся с угловой скоростью omega. */
export function collideArc(b, cx, cy, R, half, a0, span, omega = 0, e = 1, solid = true) {
  if (span <= 0) return -1;
  nearestOnArc(b.x, b.y, cx, cy, R, a0, span, tmp);
  const qx = tmp[0], qy = tmp[1];
  return collideCirclePoint(b, qx, qy, half, -omega * (qy - cy), omega * (qx - cx), e, solid);
}

/** Столкновение с отрезком. */
export function collideSegment(b, x1, y1, x2, y2, half, e = 1) {
  const dx = x2 - x1, dy = y2 - y1;
  const L2 = dx * dx + dy * dy || 1e-6;
  let t = ((b.x - x1) * dx + (b.y - y1) * dy) / L2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return collideCirclePoint(b, x1 + dx * t, y1 + dy * t, half, 0, 0, e);
}

/** Шарик внутри круглой стенки радиуса R. */
export function containInCircle(b, cx, cy, R, e = 1) {
  const dx = b.x - cx, dy = b.y - cy;
  const d = Math.hypot(dx, dy), lim = R - b.r;
  if (d <= lim) return -1;
  const nx = dx / d, ny = dy / d;
  b.x = cx + nx * lim; b.y = cy + ny * lim;
  const vn = b.vx * nx + b.vy * ny;
  if (vn > 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; return vn; }
  return 0;
}

export function clampSpeed(b, min, max) {
  const s = Math.hypot(b.vx, b.vy);
  if (s < 1e-6) { b.vx = min; return; }
  if (s < min) { b.vx *= min / s; b.vy *= min / s; }
  else if (s > max) { b.vx *= max / s; b.vy *= max / s; }
}
export function setSpeed(b, v) {
  const s = Math.hypot(b.vx, b.vy) || 1;
  b.vx *= v / s; b.vy *= v / s;
}

/** Попарные столкновения шариков через пространственную сетку. */
export function collideAll(arr, maxR, e = 0.9, onHit) {
  const n = arr.length;
  if (n < 2) return;
  const cs = maxR * 2 + 1;
  const map = new Map();
  for (let i = 0; i < n; i++) {
    const b = arr[i];
    const k = (Math.floor(b.x / cs) + 1000) * 4096 + (Math.floor(b.y / cs) + 1000);
    let cell = map.get(k);
    if (!cell) map.set(k, (cell = []));
    cell.push(i);
  }
  for (let i = 0; i < n; i++) {
    const a = arr[i];
    const gx = Math.floor(a.x / cs) + 1000, gy = Math.floor(a.y / cs) + 1000;
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const cell = map.get((gx + ox) * 4096 + gy + oy);
      if (!cell) continue;
      for (const j of cell) {
        if (j <= i) continue;
        const b = arr[j];
        const dx = b.x - a.x, dy = b.y - a.y, R = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = (R - d) / 2;
        a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn < 0) {
          const j2 = (-(1 + e) * vn) / 2;
          a.vx -= j2 * nx; a.vy -= j2 * ny; b.vx += j2 * nx; b.vy += j2 * ny;
          if (onHit) onHit(a, b, -vn);
        }
      }
    }
  }
}

/** Пересечение луча (o + t*d, |d|=1) с окружностью. Возвращает [t1,t2] или null. */
export function rayCircle(ox, oy, dx, dy, cx, cy, R) {
  const fx = ox - cx, fy = oy - cy;
  const b = fx * dx + fy * dy, c = fx * fx + fy * fy - R * R;
  const disc = b * b - c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  return [-b - s, -b + s];
}

/** Ближайшая точка на отрезке. */
export function nearestOnSegment(px, py, x1, y1, x2, y2, out) {
  const dx = x2 - x1, dy = y2 - y1;
  const L2 = dx * dx + dy * dy || 1e-6;
  let t = ((px - x1) * dx + (py - y1) * dy) / L2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  out[0] = x1 + dx * t; out[1] = y1 + dy * t;
  return out;
}
const tmpS = [0, 0];
/** Столкновение с отрезком, вращающимся вокруг (cx,cy) с угловой скоростью omega. */
export function collideRotSegment(b, x1, y1, x2, y2, half, cx, cy, omega, e = 1) {
  nearestOnSegment(b.x, b.y, x1, y1, x2, y2, tmpS);
  const qx = tmpS[0], qy = tmpS[1];
  return collideCirclePoint(b, qx, qy, half, -omega * (qy - cy), omega * (qx - cx), e);
}
