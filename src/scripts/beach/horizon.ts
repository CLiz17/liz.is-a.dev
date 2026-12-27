// What lies beyond the toys: hills in the haze, a cargo ship passing very slowly, a small island, and the coconut palms.

/** Mixes two colours, 0 to 1. */
export const mix = (a: number[], b: number[], k: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * k)).join(' ')})`;
/** Each hill's middle and half width, as shares of the width of the view, and its height. */
const HILLS = [[0.1, 0.17, 1], [0.27, 0.13, 0.62]] as const;
const CARGO = [[212, 106, 92], [84, 160, 170], [236, 206, 140], [212, 106, 92], [120, 140, 170], [84, 160, 170]];

export function drawHorizon(c: CanvasRenderingContext2D, width: number, y: number, unit: number, night: number, time: number) {
  const dusk = 4 * night * (1 - night);
  c.save();
  // Nothing shows below the water line
  c.beginPath(); c.rect(0, 0, width, y); c.clip();
  HILLS.forEach(([at, half, tall], i) => {
    const w = half * width, x = at * width, h = 27 * unit * tall;
    const tone = mix(mix([112 + i * 22, 156 + i * 17, 186 + i * 11], [20, 29, 52], night).match(/\d+/g)!.map(Number), [92, 78, 112], dusk * 0.7).match(/\d+/g)!.map(Number);
    // Haze gathers at the foot of the hills
    const haze = c.createLinearGradient(0, y - h, 0, y);
    haze.addColorStop(0, mix(tone, tone, 0)); haze.addColorStop(1, mix(tone, mix([196, 224, 236], [12, 18, 36], night).match(/\d+/g)!.map(Number), 0.55));
    c.fillStyle = haze; c.beginPath(); c.moveTo(x - w, y + 1);
    for (let k = -1; k <= 1.001; k += 0.016) {
      const ridge = 0.7 + 0.17 * Math.sin(k * 5 + i * 2.1) + 0.08 * Math.sin(k * 13 + i) + 0.035 * Math.sin(k * 37 + i * 4) + 0.02 * Math.sin(k * 71);
      c.lineTo(x + k * w, y + 1 - h * Math.max(0, 1 - k * k) ** 1.2 * ridge);
    }
    c.lineTo(x + w, y + 1); c.fill();
  });

  // The ship takes several minutes to cross, then comes round again
  const s = unit * 0.9, long = 74 * s, x = ((0.68 * width + time * 3 * unit) % (width + long * 2)) - long;
  const box = (dx: number, dy: number, w: number, h: number) => c.fillRect(x + dx * s, y - dy * s, w * s, h * s);
  CARGO.forEach((colour, i) => {
    c.fillStyle = mix(colour, [44, 54, 84], night * 0.85);
    box(14 + i * 8.4, 12, 7.6, 5); if (i % 3) box(14 + i * 8.4, 17, 7.6, 4.6);
  });
  c.fillStyle = mix([250, 246, 236], [92, 104, 138], night); box(3, 20, 8, 13); box(5, 24, 3, 4);
  c.fillStyle = mix([38, 62, 88], [34, 44, 74], night);
  c.beginPath(); c.moveTo(x - 1 * s, y - 7 * s); c.lineTo(x + 70 * s, y - 7 * s); c.lineTo(x + 65 * s, y + 1); c.lineTo(x + 2 * s, y + 1); c.fill();
  if (night > 0.3) { c.globalAlpha = (night - 0.3) / 0.7; c.fillStyle = '#ffd98a'; for (const dx of [4.4, 7.6]) box(dx, 17, 1.6, 1.6); box(66, 10, 1.6, 1.6); }
  c.restore();
  island(c, width * 0.42, y + 4 * unit, unit, night, time);
}

/** The same scatter of numbers every time, 0 to 1. */
const chance = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };

/** A small island: a wooded hill, lit from the right, with rocks at its ends, a beach in front and palms along it. */
function island(c: CanvasRenderingContext2D, x: number, y: number, u: number, night: number, time: number) {
  const tone = (day: number[], dark: number[]) => mix(day, dark, night);
  const crest = (k: number) => (1 - k * k) ** 0.8 * (0.72 + 0.3 * Math.sin(k * 2.6 + 1.1) + 0.1 * Math.sin(k * 8)) * 21;
  // Its reflection, broken by the ripples
  c.fillStyle = tone([26, 88, 104], [6, 12, 26]);
  for (let i = 0; i < 5; i++) { const w = (84 - i * 13) * u; c.globalAlpha = 0.34 - i * 0.055; c.fillRect(x - w + Math.sin(time * 0.6 + i * 2) * 3 * u, y + (1.4 + i * 1.9) * u, w * 1.9, 1 * u); }
  c.globalAlpha = 1;
  // The hill, then its trees: round crowns, darker low on the left and paler where the light falls
  c.fillStyle = tone([58, 104, 82], [15, 26, 42]); c.beginPath(); c.moveTo(x - 74 * u, y);
  for (let k = -1; k <= 1.001; k += 0.05) c.lineTo(x + k * 74 * u, y - crest(k) * u);
  c.closePath(); c.fill();
  const greens = [[[50, 96, 74], [14, 25, 42]], [[68, 122, 82], [19, 33, 52]], [[96, 150, 90], [28, 46, 64]], [[134, 178, 104], [40, 62, 80]]] as const;
  greens.forEach(([day, dark], g) => {
    c.fillStyle = tone([...day], [...dark]); c.beginPath();
    for (let i = 0; i < 34; i++) {
      const k = chance(i + g * 50) * 1.8 - 0.9, high = crest(k), up = high * (0.18 + 0.8 * chance(i * 3 + g * 17)), size = (1.6 + 1.5 * chance(i + g * 9)) * (g === 3 ? 0.62 : 1);
      if (g > 1 && k < chance(i * 7) * 0.8 - 0.55) continue;
      const px = x + (k * 74 + g * 0.8) * u, py = y - (up + g * 0.7) * u;
      c.moveTo(px + size * 1.35 * u, py); c.ellipse(px, py, size * 1.35 * u, size * u, 0, 0, 7);
    }
    c.fill();
  });
  // The beach, with a wet edge and a line of surf
  const strip = (from: number, to: number, h: number, colour: string) => { c.fillStyle = colour; c.beginPath(); c.moveTo(x + from * u, y + 0.8 * u); c.bezierCurveTo(x + (from + 24) * u, y - h * u, x + (to - 34) * u, y - h * 1.25 * u, x + to * u, y + 0.8 * u); c.fill(); };
  strip(-64, 92, 5.4, tone([206, 172, 120], [38, 42, 68])); strip(-54, 84, 4.6, tone([244, 222, 172], [66, 71, 102]));
  // Rocks
  for (const [dx, w, h] of [[-80, 9, 6], [-71, 12, 9], [-60, 8, 5], [88, 7, 3.4]] as const) {
    c.fillStyle = tone([92, 90, 96], [22, 26, 44]); c.beginPath(); c.moveTo(x + (dx - w) * u, y + u); c.lineTo(x + (dx - w * 0.5) * u, y - h * 0.75 * u); c.lineTo(x + dx * u, y - h * u); c.lineTo(x + (dx + w * 0.7) * u, y - h * 0.5 * u); c.lineTo(x + (dx + w) * u, y + u); c.fill();
    c.fillStyle = tone([146, 140, 138], [42, 48, 72]); c.beginPath(); c.moveTo(x + dx * u, y - h * u); c.lineTo(x + (dx + w * 0.7) * u, y - h * 0.5 * u); c.lineTo(x + (dx + w) * u, y + u); c.lineTo(x + (dx + w * 0.2) * u, y + u); c.fill();
  }
  for (const [dx, h, lean] of [[-40, 15, -0.2], [-31, 19, 0.12], [-8, 16, -0.12], [22, 18, 0.16], [33, 21, 0.3], [45, 16, -0.1], [54, 18, 0.34]] as const) palm(c, x + dx * u, y - 2.4 * u, h * u, lean, night, time);
  c.fillStyle = tone([240, 250, 248], [84, 190, 232]); c.globalAlpha = 0.8;
  for (let i = 0; i < 9; i++) c.fillRect(x + (-86 + i * 20 + 5 * chance(i)) * u, y + (0.5 + 0.7 * chance(i + 4)) * u, (12 + 8 * chance(i + 9)) * u, 0.9 * u);
  c.globalAlpha = 1;
}

/** A coconut palm, `h` from its foot to its crown. `lean` is how far the crown stands to the side, as a share of that. `shake` stirs it, 0 to 1, and `wind` bends it to the right. */
export function palm(c: CanvasRenderingContext2D, x: number, y: number, h: number, lean: number, night: number, time: number, shake = 0, wind = 0) {
  lean += wind * (0.034 + 0.009 * Math.sin(time * 1.9));
  const tx = x + lean * h, ty = y - h, foot = h * 0.024, neck = h * 0.0135, big = h > 70;
  // The trunk swells at the foot, rises, then bends over
  const at = (t: number) => [x + lean * h * t ** 1.7, y - h * t] as const, wide = (t: number) => neck + (foot - neck) * (1 - t) + (t < 0.12 ? ((0.12 - t) / 0.12) ** 2 * h * 0.017 : 0);
  const side = (from: number, to: number) => { c.beginPath(); for (let i = 0; i <= 18; i++) { const t = i / 18, [px, py] = at(t); c.lineTo(px + wide(t) * from, py); } for (let i = 18; i >= 0; i--) { const t = i / 18, [px, py] = at(t); c.lineTo(px + wide(t) * to, py); } c.fill(); };
  c.fillStyle = mix([164, 134, 108], [58, 60, 90], night); side(-1, 1);
  c.fillStyle = mix([122, 94, 76], [38, 40, 68], night); side(-1, -0.2);
  if (big) {
    c.fillStyle = mix([196, 168, 138], [82, 86, 118], night); side(0.45, 0.85);
    // Old leaf scars ring the trunk, closer together towards the top
    c.strokeStyle = mix([92, 68, 56], [28, 30, 54], night); c.lineWidth = Math.max(0.8, h * 0.0028); c.globalAlpha = 0.7; c.beginPath();
    for (let t = 0.03, i = 0; t < 0.97; t += 0.03 - t * 0.012, i++) { const [px, py] = at(t), w = wide(t), tilt = (chance(i) - 0.5) * w * 0.5; c.moveTo(px - w, py - w * 0.2 + tilt); c.quadraticCurveTo(px, py + w * 0.45, px + w, py - w * 0.2 - tilt); }
    c.stroke(); c.globalAlpha = 1;
  }

  // A frond is an arching rib with narrow leaflets down both sides, which hang more the further out they are
  const nodes = big ? 30 : 8;
  const frond = (n: number, angle: number, long: number, droop: number, over: string, under: string, rib: string) => {
    const L = long * h, out = Math.cos(angle) < 0 ? -1 : 1;
    const start = angle + Math.sin(time * 0.6 + n * 1.7) * 0.014 + Math.sin(time * 16 + n) * 0.05 * shake
      + wind * (-Math.sin(angle) * 0.34 + Math.sin(time * 2.6 + n * 0.5) * 0.07 + Math.sin(time * 8 + n * 1.9) * 0.03); // the leaves stream downwind and flutter
    const spine: [number, number, number][] = [];
    let px = tx, py = ty;
    for (let i = 0; i <= nodes; i++) { const t = i / nodes, a = start + out * droop * t ** 1.35; spine.push([px, py, a]); px += (Math.cos(a) * L) / nodes; py += (Math.sin(a) * L) / nodes; }
    for (const s of [-1, 1]) {
      c.fillStyle = s === out ? under : over; c.beginPath();
      for (let i = Math.ceil(nodes * 0.1); i <= nodes; i++) {
        const t = i / nodes, [bx, by, a] = spine[i]!, vary = chance(n * 40 + i * 2 + (s + 1));
        const size = L * (0.12 + 0.27 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.1))) * (0.86 + 0.28 * vary), spread = (1.12 - 0.72 * t) * s;
        // Each leaflet leans towards the tip, then gravity pulls it down
        const lx = Math.cos(a + spread), ly = Math.sin(a + spread), down = 0.34 + 0.4 * t + 0.16 * vary;
        const ex = bx + lx * size * (1 - down * 0.35), ey = by + (ly * (1 - down) + down) * size, mx = bx + lx * size * 0.55, my = by + (ly * 0.8 + 0.12) * size * 0.55;
        const thick = L * (big ? 0.0105 : 0.05), wx = Math.cos(a) * thick, wy = Math.sin(a) * thick;
        c.moveTo(bx - wx, by - wy); c.quadraticCurveTo(mx - wx, my - wy, ex, ey); c.quadraticCurveTo(mx + wx, my + wy, bx + wx, by + wy);
      }
      c.fill();
    }
    if (!big) return;
    c.strokeStyle = rib; c.lineCap = 'round';
    for (const [from, to, w] of [[0, 0.4, 0.0085], [0.4, 0.75, 0.0055], [0.75, 1, 0.003]] as const) {
      c.lineWidth = Math.max(0.6, h * w); c.beginPath();
      for (let i = Math.round(from * nodes); i <= Math.round(to * nodes); i++) c.lineTo(spine[i]![0], spine[i]![1]);
      c.stroke();
    }
  };
  const tone = (day: number[], dark: number[]) => mix(day, dark, night);
  const deep = tone([34, 78, 56], [11, 24, 40]), shade = tone([48, 102, 64], [17, 36, 54]), leaf = tone([82, 138, 70], [30, 56, 74]), lit = tone([134, 176, 82], [52, 86, 104]), pale = tone([190, 200, 116], [82, 112, 124]);
  const dry = tone([168, 128, 78], [52, 52, 74]), dryer = tone([134, 98, 62], [38, 40, 62]);
  if (!big) {
    for (const [i, a] of [-2.9, -0.2, -2.0, -1.1].entries()) frond(i, a, 0.42, 1.5, shade, deep, deep);
    for (const [i, a] of [-2.45, -0.7, -1.55].entries()) frond(i + 5, a, 0.4, 1.6, leaf, shade, shade);
    return;
  }
  // Old leaves hang against the trunk, then the crown is built from the back to the front
  frond(1, 2.5, 0.25, -0.75, dry, dryer, dryer); frond(2, 0.75, 0.23, 0.7, dry, dryer, dryer);
  for (const [i, [a, l, d]] of ([[-2.05, 0.37, 1.5], [-1.15, 0.38, 1.5], [-1.62, 0.33, 0.8], [3.0, 0.36, 1.0], [0.12, 0.37, 1.0]] as const).entries()) frond(i + 4, a, l, d, shade, deep, shade);
  for (const [i, [a, l, d]] of ([[-2.75, 0.43, 1.4], [-0.42, 0.44, 1.4], [2.72, 0.33, 0.8], [0.45, 0.33, 0.8], [-1.38, 0.35, 1.3]] as const).entries()) frond(i + 12, a, l, d, leaf, shade, pale);
  for (const [i, [dx, dy]] of ([[-0.026, 0.016], [0.024, 0.018], [-0.006, 0.03], [0.012, 0.004], [-0.018, 0.036]] as const).entries()) coconut(c, tx + dx * h, ty + dy * h, h * 0.0165, night, i % 2 === 0);
  for (const [i, [a, l, d]] of ([[-2.4, 0.42, 1.75], [-0.78, 0.43, 1.75], [-1.85, 0.36, 1.7], [-3.02, 0.36, 1.25], [-0.08, 0.35, 1.25]] as const).entries()) frond(i + 20, a, l, d, lit, leaf, pale);
}

/** A coconut, brown once it has fallen and green while it is young. */
export function coconut(c: CanvasRenderingContext2D, x: number, y: number, r: number, night: number, young = false) {
  c.fillStyle = mix(young ? [112, 128, 58] : [112, 72, 48], [38, 40, 60], night); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.fillStyle = mix(young ? [168, 172, 88] : [160, 110, 74], [68, 72, 98], night); c.beginPath(); c.arc(x + r * 0.28, y - r * 0.28, r * 0.5, 0, 7); c.fill();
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
