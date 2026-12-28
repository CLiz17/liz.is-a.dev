// Two white boats that take turns on the water, a sailing boat and an old motor yacht. There is only ever one of them out.
import { mix } from './horizon';
import { show } from './pictures';

/** Which of them is out when the page opens. */
const first = Math.random() < 0.5 ? 0 : 1;
/** Where the boat is. It drifts from right to left, and once it is out of sight the other one comes. `s` is 1 for a boat 60 long. */
export function boatAtSea(width: number, horizon: number, shore: number, unit: number, phone: boolean, time: number) {
  const s = unit * (phone ? 0.85 : 1.1), span = width + 150 * s, gone = span - width * (phone ? 0.53 : 0.7) - 75 * s + time * 2.6 * unit;
  return { x: span - (gone % span) - 75 * s, y: horizon + (shore - horizon) * 0.36, s, yacht: (first + Math.floor(gone / span)) % 2 === 1 };
}

/** `rock` is how hard it is rocking, 0 to 1, after its bell is rung. */
export function drawBoat(c: CanvasRenderingContext2D, at: { x: number; y: number; s: number; yacht: boolean }, night: number, time: number, wind: number, rock: number) {
  c.save(); c.translate(at.x, at.y); c.scale(at.s, at.s);
  // Its reflection, broken up by the water
  c.fillStyle = mix([226, 240, 238], [86, 108, 148], night);
  for (let i = 0; i < 6; i++) { c.globalAlpha = 0.3 - i * 0.045; const w = (at.yacht ? 54 : 42) - i * 7; c.fillRect(-w / 2 + Math.sin(time * 0.9 + i * 1.9) * 2, 2.2 + i * 2.4, w, 0.9); }
  c.globalAlpha = 1;
  // The water hides the foot of the hull
  c.save(); c.beginPath(); c.rect(-60, -90, 120, 91.4); c.clip();
  c.translate(0, Math.sin(time * 0.9) * 0.8); c.rotate(Math.sin(time * 0.6) * 0.018 + (at.yacht ? 0.01 : 0.045) * wind + Math.sin(time * 9) * 0.09 * rock);
  show(c, at.yacht ? 'yacht' : 'sail', 0, 1, 1, night);
  if (at.yacht && night > 0.3) {
    // Lamps behind the windows, and one on the mast
    c.globalAlpha = (night - 0.3) / 0.7; c.fillStyle = '#ffd68c';
    for (let i = 0; i < 6; i++) c.fillRect(-14.6 + i * 4.97, -14.2, 3, 2.2);
    for (let i = 0; i < 3; i++) c.fillRect(-9 + i * 4.78, -21.2, 3, 2.4);
    c.fillStyle = '#fff1c4'; c.beginPath(); c.arc(0.4, -36, 0.9, 0, 7); c.fill();
  }
  c.restore();
  // White water along its side, and a long, quiet wake behind
  c.fillStyle = mix([248, 254, 252], [104, 198, 230], night);
  for (let i = 0; i < 7; i++) { c.globalAlpha = 0.6 - i * 0.06; c.fillRect(-25 + i * 8 + Math.sin(time * 1.3 + i * 2) * 1.4, 1.2 + (i % 2) * 0.8, 6.5, 0.8); }
  for (let i = 0; i < 5; i++) { c.globalAlpha = 0.4 - i * 0.075; c.fillRect(31 + i * 9 + Math.sin(time + i) * 1.6, 1.4 + (i % 2) * 1.6, 7, 0.7); }
  c.restore();
}
