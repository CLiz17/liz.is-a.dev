// Constellations of a winter night, drawn from where their stars really are.

/** A star: hours round the sky, degrees up it, and how bright it is (a smaller number is brighter). */
type Star = readonly [hours: number, degrees: number, magnitude: number, tint?: 'warm' | 'blue'];
interface Constellation { stars: readonly Star[]; lines: readonly (readonly [number, number])[]; turn: number }

const ORION: Constellation = {
  turn: 0,
  stars: [[5.919, 7.41, 0.5, 'warm'], [5.419, 6.35, 1.6, 'blue'], [5.679, -1.94, 1.7, 'blue'], [5.604, -1.2, 1.7, 'blue'], [5.533, -0.3, 2.2, 'blue'], [5.796, -9.67, 2.1], [5.242, -8.2, 0.1, 'blue'], [5.586, 9.93, 3.3]],
  lines: [[7, 0], [7, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [5, 6]],
};
const DIPPER: Constellation = {
  turn: -0.2,
  stars: [[11.062, 61.75, 1.8, 'warm'], [11.031, 56.38, 2.4], [11.897, 53.69, 2.4], [12.257, 57.03, 3.1], [12.9, 55.96, 1.8], [13.399, 54.93, 2.2], [13.792, 49.31, 1.9, 'blue']],
  lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]],
};
const CASSIOPEIA: Constellation = {
  turn: 0,
  stars: [[0.153, 59.15, 2.3], [0.675, 56.54, 2.2, 'warm'], [0.945, 60.72, 2.2, 'blue'], [1.43, 60.24, 2.7], [1.907, 63.67, 3.2]],
  lines: [[0, 1], [1, 2], [2, 3], [3, 4]],
};
/** Where each stands: across the view, down the sky, and its longer side as a share of the sky's height. Kept off the palms and the moon. */
const PLACES = {
  phone: [[ORION, 0.625, 0.7, 0.3], [DIPPER, 0.42, 0.155, 0.4], [CASSIOPEIA, 0.75, 0.24, 0.17]],
  wide: [[ORION, 0.6, 0.47, 0.6], [DIPPER, 0.385, 0.34, 0.62], [CASSIOPEIA, 0.905, 0.42, 0.29]],
} as const;

/** Lays a constellation out flat, as it looks from the ground, with its middle at 0 and its longer side 1. */
function flatten({ stars, turn }: Constellation) {
  const rad = Math.PI / 180, midH = stars.reduce((n, s) => n + s[0], 0) / stars.length, midD = (stars.reduce((n, s) => n + s[1], 0) / stars.length) * rad;
  const points = stars.map(([h, d]) => {
    const a = (h - midH) * 15 * rad, e = d * rad, x = -Math.cos(e) * Math.sin(a), y = -(Math.sin(e) * Math.cos(midD) - Math.cos(e) * Math.sin(midD) * Math.cos(a));
    return [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)] as const;
  });
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys), long = Math.max(r - l, b - t);
  return points.map(([x, y]) => [(x - (l + r) / 2) / long, (y - (t + b) / 2) / long] as const);
}
const FLAT = new Map([ORION, DIPPER, CASSIOPEIA].map((k) => [k, flatten(k)]));

export function drawConstellations(c: CanvasRenderingContext2D, width: number, sky: number, phone: boolean, night: number, time: number) {
  const seen = Math.min(1, Math.max(0, (night - 0.6) / 0.4));
  if (!seen) return;
  c.save(); c.lineCap = 'round';
  for (const [k, u, v, size] of PLACES[phone ? 'phone' : 'wide']) {
    const long = size * sky, points = FLAT.get(k)!.map(([x, y]) => [u * width + x * long, v * sky + y * long] as const), unit = Math.min(1.25, Math.max(0.8, long / 150));
    const radius = (m: number) => (3.4 - m * 0.44) * unit;
    c.strokeStyle = 'rgb(168 194 236)'; c.lineWidth = Math.max(0.8, unit); c.globalAlpha = 0.42 * seen; c.beginPath();
    for (const [a, b] of k.lines) {
      // Each line stops a little short of its stars
      const [ax, ay] = points[a]!, [bx, by] = points[b]!, far = Math.hypot(bx - ax, by - ay), from = (radius(k.stars[a]![2]) + 3 * unit) / far, to = 1 - (radius(k.stars[b]![2]) + 3 * unit) / far;
      if (to > from) { c.moveTo(ax + (bx - ax) * from, ay + (by - ay) * from); c.lineTo(ax + (bx - ax) * to, ay + (by - ay) * to); }
    }
    c.stroke();
    k.stars.forEach(([, , m, tint], i) => {
      const [x, y] = points[i]!, r = radius(m), glint = 0.88 + 0.12 * Math.sin(time * (0.7 + (i % 4) * 0.23) + i * 2.1);
      c.fillStyle = tint === 'warm' ? 'rgb(255 214 176)' : tint === 'blue' ? 'rgb(206 224 255)' : 'rgb(244 246 255)';
      c.globalAlpha = 0.1 * seen * glint; c.beginPath(); c.arc(x, y, r * 2.1, 0, 7); c.fill();
      c.globalAlpha = seen * glint; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    });
  }
  c.restore();
}
