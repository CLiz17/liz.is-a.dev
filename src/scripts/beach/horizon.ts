// What lies beyond the toys: hills in the haze, a small island, and the coconut palms.
import { show } from './pictures';

/** How much shorter the ground looks from front to back than from side to side. */
export const TILT = 0.42;

/** Mixes two colours, 0 to 1. */
export const mix = (a: number[], b: number[], k: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * k)).join(' ')})`;
/** The same scatter of numbers every time, 0 to 1. */
export const chance = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };

/** Hills at both sides, with the sea open in between, where the sun goes down, and one small wooded island. */
export function drawHorizon(c: CanvasRenderingContext2D, width: number, y: number, unit: number, night: number, time: number) {
  const tone = (day: number[], dark: number[]) => mix(day, dark, night), far = Math.max(0.72 * width, 430 * unit), x = width * 0.42, foot = y + 4 * unit;
  c.save(); c.beginPath(); c.rect(0, 0, width, y + 0.5); c.clip(); // their feet are beyond the horizon
  for (const [name, at, tall] of [['hill1', 0.1 * width, 118], ['hill2', 1.02 * width, 104]] as const) show(c, name, at, y + 9 * unit, tall * unit, night, far / ((tall * unit * 1500) / 320));
  c.restore();
  // The island's reflection, broken by the ripples, and a line of surf
  c.save();
  c.fillStyle = tone([26, 88, 104], [6, 12, 26]);
  for (let i = 0; i < 5; i++) { const w = (84 - i * 13) * unit; c.globalAlpha = 0.34 - i * 0.055; c.fillRect(x - w + Math.sin(time * 0.6 + i * 2) * 3 * unit, foot + (1.4 + i * 1.9) * unit, w * 1.9, unit); }
  c.globalAlpha = 1; show(c, 'island', x, foot + 0.6 * unit, unit, night);
  c.fillStyle = tone([240, 250, 248], [84, 190, 232]); c.globalAlpha = 0.6;
  for (let i = 0; i < 9; i++) c.fillRect(x + (-86 + i * 20 + 5 * chance(i)) * unit, foot + (0.5 + 0.7 * chance(i + 4)) * unit, (12 + 8 * chance(i + 9)) * unit, 0.8 * unit);
  c.restore();
}

/** A coconut palm, `h` from its foot to its crown. `lean` is how far the crown stands to the side, as a share of that. `shake` stirs it, 0 to 1, and `wind` bends it to the right. */
export function palm(c: CanvasRenderingContext2D, x: number, y: number, h: number, lean: number, night: number, time: number, shake = 0, wind = 0) {
  c.save(); c.translate(x, y); c.rotate(wind * (0.034 + 0.009 * Math.sin(time * 1.9)));
  show(c, lean < 0 ? 'trunk0' : 'trunk1', (lean * h) / 2, 0, h, night);
  // The leaves move a little even when it is still, stream downwind, and flutter
  c.translate(lean * h, -h); c.scale(lean < 0 ? -1 : 1, 1);
  const way = lean < 0 ? -1 : 1, blow = way * wind * (0.13 + 0.03 * Math.sin(time * 2.6) + 0.012 * Math.sin(time * 8));
  c.transform(1 + 0.008 * Math.sin(time * 0.8 + h), blow * 0.35, way * wind * 0.07 + 0.012 * Math.sin(time * 0.6 + h), 1, 0, 0);
  c.rotate(blow * 0.6 + Math.sin(time * 0.6 + h) * 0.012 + Math.sin(time * 16) * 0.035 * shake);
  show(c, 'crown', 0, 0, h, night);
  c.restore();
}

/** How a gull is flying: where its wings are in the beat, how hard it is working (0 gliding, 1 flapping), and how it leans,
    climbs and turns towards the viewer, in radians. */
export interface Flight { beat: number; busy: number; bank: number; climb: number; turn: number }
type Point = [number, number];
/** A gull flying past, seen from a little below. `dir` is 1 to the right and -1 to the left. */
export function gull(c: CanvasRenderingContext2D, x: number, y: number, s: number, dir: number, { beat, busy, bank, climb, turn }: Flight, night: number) {
  const tone = (day: number[], dark: number[]) => mix(day, dark, night);
  const white = tone([253, 253, 251], [120, 130, 160]), belly = tone([214, 222, 230], [84, 94, 124]);
  const back = tone([158, 172, 188], [66, 76, 106]), under = tone([236, 240, 243], [104, 114, 144]), hem = tone([252, 252, 250], [116, 126, 156]), black = tone([44, 50, 62], [22, 26, 42]);
  // Forward, sideways towards the viewer, and up, turned into a place on the screen
  const cos = Math.cos(turn), sin = Math.sin(turn);
  const at = (f: number, l: number, z: number): Point => [f * cos - l * sin, -(z * 0.96 + (f * sin + l * cos) * 0.27)];
  const between = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const heave = -Math.sin(beat - 0.5) * 1.3 * busy; // the body drops as the wings go up
  c.save(); c.translate(x, y + heave * -0.6 * s); c.scale(s * dir, s); c.rotate(-climb);
  /** One wing: a short arm, then a long hand that follows it a moment later and folds in on the way up. */
  const wing = (side: 1 | -1) => {
    const arm = 0.3 * (1 - busy) + busy * (0.16 + 0.62 * Math.sin(beat)) + bank * side;
    const hand = -0.1 * (1 - busy) + busy * (0.02 + 0.8 * Math.sin(beat - 0.95)) + bank * side, fold = busy * Math.max(0, Math.cos(beat - 0.35));
    const wl = 1.4 + 10.5 * Math.cos(arm), wz = 0.9 + 10.5 * Math.sin(arm), long = 15.5 * (1 - 0.3 * fold);
    const tl = wl + long * Math.cos(hand), tz = wz + long * Math.sin(hand), sweep = 5.2 + 5 * fold;
    const lead = at(4, 1.2 * side, 0.9), trail = at(-3, 1.2 * side, 0.7), wrist = at(6, wl * side, wz), heel = at(0.4, wl * side, wz), tip = at(6 - sweep, tl * side, tz);
    const front = at(5.9 - sweep * 0.3, (wl + (tl - wl) * 0.55) * side, wz + (tz - wz) * 0.55 + 0.3), rear = at(0.6 - sweep * 0.42, (wl + (tl - wl) * 0.5) * side, wz + (tz - wz) * 0.5);
    const inner = at(5.4, wl * 0.5 * side, wz * 0.5 + 0.6), tuck = at(-2.2, wl * 0.55 * side, wz * 0.55);
    // The top of a wing is grey and the underside pale, so each shows when it tips towards the viewer
    const turned = ((wrist[0] - lead[0]) * (trail[1] - lead[1]) - (wrist[1] - lead[1]) * (trail[0] - lead[0])) * side;
    c.beginPath(); c.moveTo(...lead); c.quadraticCurveTo(...inner, ...wrist); c.quadraticCurveTo(...front, ...tip); c.quadraticCurveTo(...rear, ...heel); c.quadraticCurveTo(...tuck, ...trail); c.closePath();
    c.save(); c.fillStyle = turned > 0 ? back : under; c.fill(); c.clip();
    // A white edge along the back, and black at the ends of the longest feathers
    c.strokeStyle = hem; c.lineWidth = 1.5; c.beginPath(); c.moveTo(...trail); c.quadraticCurveTo(...tuck, ...heel); c.quadraticCurveTo(...rear, ...tip); c.stroke();
    const a = between(wrist, tip, 0.66), b = between(heel, tip, 0.78), out: Point = [(tip[0] - a[0]) * 2, (tip[1] - a[1]) * 2];
    const wide: Point = [(a[0] - b[0]) * 1.5, (a[1] - b[1]) * 1.5];
    c.fillStyle = black; c.beginPath(); c.moveTo(a[0] + wide[0], a[1] + wide[1]); c.lineTo(b[0] - wide[0], b[1] - wide[1]); c.lineTo(b[0] - wide[0] + out[0], b[1] - wide[1] + out[1]); c.lineTo(a[0] + wide[0] + out[0], a[1] + wide[1] + out[1]); c.fill();
    c.restore();
  };
  const body = () => {
    const nose = at(9.4, 0, 0.2), tail = at(-10.5, 0, 0.3), long = Math.hypot(nose[0] - tail[0], nose[1] - tail[1]) / 19.9;
    c.save(); c.rotate(Math.atan2(nose[1] - tail[1], nose[0] - tail[0])); c.scale(long, 0.86);
    c.fillStyle = white; c.beginPath(); c.moveTo(-11.4, -1.1); c.quadraticCurveTo(-11, 0, -11.6, 1.1); c.quadraticCurveTo(-7.6, 0.5, -3, 1.9); c.quadraticCurveTo(2.5, 2.7, 6, 1.1); c.quadraticCurveTo(8.7, 0.8, 8.7, -0.7); c.quadraticCurveTo(8.3, -2.2, 6.4, -2); c.quadraticCurveTo(3, -2.3, -1, -1.9); c.quadraticCurveTo(-7, -0.9, -11.4, -1.1); c.fill();
    c.fillStyle = belly; c.beginPath(); c.moveTo(-7, 0.9); c.quadraticCurveTo(-2, 0.8, 4.6, 1.5); c.quadraticCurveTo(0, 2.9, -3, 2); c.closePath(); c.fill();
    c.fillStyle = tone([238, 172, 66], [120, 96, 90]); c.beginPath(); c.moveTo(8.4, -1.2); c.quadraticCurveTo(10.2, -1, 10.8, 0.1); c.lineTo(8.5, 0.1); c.fill();
    c.fillStyle = black; c.beginPath(); c.arc(7, -0.9, 0.42, 0, 7); c.fill();
    c.restore();
  };
  wing(-1); body(); wing(1);
  c.restore();
}
