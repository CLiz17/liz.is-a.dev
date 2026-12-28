// One constellation a night, drawn from where its stars really are, among the fainter stars of the sky.

/** A star: hours round the sky, degrees up it, and how bright it is (a smaller number is brighter). */
type Star = readonly [hours: number, degrees: number, magnitude: number, tint?: 'warm' | 'blue'];
interface Constellation { name: string; turn: number; size: number; stars: readonly Star[] }

const CONSTELLATIONS: readonly Constellation[] = [
  { name: 'Orion', turn: 0, size: 0.62, stars: [[5.919, 7.41, 0.5, 'warm'], [5.419, 6.35, 1.6, 'blue'], [5.679, -1.94, 1.7, 'blue'], [5.604, -1.2, 1.7, 'blue'], [5.533, -0.3, 2.2, 'blue'], [5.796, -9.67, 2.1], [5.242, -8.2, 0.1, 'blue'], [5.586, 9.93, 3.3], [5.59, -5.4, 3.4]] },
  { name: 'the Big Dipper', turn: -0.2, size: 0.72, stars: [[11.062, 61.75, 1.8, 'warm'], [11.031, 56.38, 2.4], [11.897, 53.69, 2.4], [12.257, 57.03, 3.1], [12.9, 55.96, 1.8], [13.399, 54.93, 2.2], [13.792, 49.31, 1.9, 'blue']] },
  { name: 'Cassiopeia', turn: 0, size: 0.46, stars: [[0.153, 59.15, 2.3], [0.675, 56.54, 2.2, 'warm'], [0.945, 60.72, 2.2, 'blue'], [1.43, 60.24, 2.7], [1.907, 63.67, 3.2]] },
  { name: 'Leo', turn: 0, size: 0.72, stars: [[10.139, 11.97, 1.4, 'blue'], [10.122, 16.76, 3.5], [10.333, 19.84, 2.1, 'warm'], [10.278, 23.42, 3.4], [9.879, 26, 3.8], [9.764, 23.77, 3], [11.235, 20.52, 2.6], [11.237, 15.43, 3.3], [11.818, 14.57, 2.1]] },
  { name: 'Cygnus', turn: 0, size: 0.62, stars: [[20.69, 45.28, 1.3], [20.37, 40.26, 2.2], [20.77, 33.97, 2.5, 'warm'], [19.75, 45.13, 2.9, 'blue'], [19.938, 35.08, 3.8], [19.512, 27.96, 3.1, 'warm']] },
  { name: 'Scorpius', turn: 0, size: 0.7, stars: [[16.49, -26.43, 1, 'warm'], [16.005, -22.62, 2.3, 'blue'], [16.09, -19.81, 2.6, 'blue'], [15.98, -26.11, 2.9], [16.353, -25.59, 2.9], [16.598, -28.22, 2.8], [16.836, -34.29, 2.3, 'warm'], [16.864, -38.05, 3], [16.91, -42.36, 3.6], [17.203, -43.24, 3.3], [17.622, -43, 1.9], [17.793, -40.13, 3], [17.708, -39.03, 2.4], [17.56, -37.1, 1.6, 'blue'], [17.513, -37.3, 2.7]] },
];

/** A different one each time the page is opened. */
function choose() {
  let last = -1;
  try { last = Number(localStorage.getItem('stars') ?? -1); } catch { /* not kept */ }
  const others = CONSTELLATIONS.map((_, i) => i).filter((i) => i !== last), next = others[Math.floor(Math.random() * others.length)]!;
  try { localStorage.setItem('stars', String(next)); } catch { /* not kept */ }
  return CONSTELLATIONS[next]!;
}
const tonight = choose(), flat = flatten(tonight);
/** The name of the constellation that is up. */
export const TONIGHT = tonight.name;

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

export function drawConstellation(c: CanvasRenderingContext2D, width: number, sky: number, phone: boolean, night: number, time: number) {
  const seen = Math.min(1, Math.max(0, (night - 0.6) / 0.4));
  if (!seen) return;
  // In the open sky between the palms and the moon
  const long = tonight.size * sky * (phone ? 0.55 : 1), midX = width * (phone ? 0.5 : 0.52), midY = sky * (phone ? 0.2 : 0.43), unit = Math.min(1.15, Math.max(0.85, sky / 300));
  c.save();
  tonight.stars.forEach(([, , m, tint], i) => {
    const x = midX + flat[i]![0] * long, y = midY + flat[i]![1] * long, r = (1.8 - m * 0.2) * unit, glint = 0.86 + 0.14 * Math.sin(time * (0.7 + (i % 4) * 0.23) + i * 2.1);
    const [red, green, blue] = tint === 'warm' ? [255, 216, 182] : tint === 'blue' ? [206, 224, 255] : [240, 244, 255], glow = c.createRadialGradient(x, y, 0, x, y, r * 3.6);
    glow.addColorStop(0, `rgb(${red} ${green} ${blue} / .22)`); glow.addColorStop(1, `rgb(${red} ${green} ${blue} / 0)`);
    c.globalAlpha = seen * glint * (0.92 - m * 0.06);
    c.fillStyle = glow; c.beginPath(); c.arc(x, y, r * 3.6, 0, 7); c.fill();
    c.fillStyle = `rgb(${red} ${green} ${blue})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  });
  c.restore();
}
