// What lies beyond the toys: hills in the haze, a cargo ship passing very slowly, a small island, and the coconut palms.

/** The low sun's colour, and how strongly it falls on what is drawn next. Used for what is held, so it keeps its colour when picked up. */
const LOW_SUN = [255, 116, 62];
let warm = 0;
export const setWarmth = (k: number) => { warm = k; };
export const warmed = (v: number, i: number) => v + (LOW_SUN[i]! - v) * warm;
/** Mixes two colours, 0 to 1. */
export const mix = (a: number[], b: number[], k: number) => `rgb(${a.map((v, i) => Math.round(warmed(v + (b[i]! - v) * k, i))).join(' ')})`;
/** The ranges, from the furthest to the nearest. Each peak is its place and half width, as shares of the width of the view, and its height.
    They stand at both sides, and leave the sea open in between, where the sun goes down. */
const RANGES = [
  { tall: 46, haze: 0.56, seed: 3, peaks: [[-0.02, 0.2, 0.75], [0.13, 0.15, 1], [0.25, 0.12, 0.6], [0.34, 0.09, 0.32], [1.03, 0.13, 0.95], [0.95, 0.08, 0.5]] },
  { tall: 33, haze: 0.2, seed: 11, peaks: [[0.02, 0.13, 1], [0.14, 0.08, 0.66], [0.215, 0.05, 0.36], [1.04, 0.09, 1], [0.975, 0.04, 0.42]] },
] as const;

const smooth = (x: number) => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return chance(i) * (1 - k) + chance(i + 1) * k; };
const field = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), at = (p: number, q: number) => chance(p + q * 57.3); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };

/** The mountains, painted once for each time of day and then laid over one another as the light changes. */
let ranges: { key: string; high: number; views: HTMLCanvasElement[] } | null = null;
function paintRanges(width: number, unit: number) {
  const high = Math.ceil(52 * unit), sharp = 2, w = Math.ceil(width * sharp), h = high * sharp;
  // Lit slopes, open slopes, wooded gullies and the haze at their feet, for day, evening and night
  const LIGHTS = [
    [[156, 188, 142], [98, 146, 134], [62, 108, 114], [194, 222, 230]],
    [[214, 146, 134], [138, 98, 126], [92, 68, 106], [232, 158, 128]],
    [[46, 60, 92], [27, 38, 66], [16, 24, 46], [15, 24, 48]],
  ];
  const views = LIGHTS.map(() => { const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; return canvas; });
  const pictures = views.map((v) => v.getContext('2d')!.createImageData(w, h));
  for (const { tall, haze, seed, peaks } of RANGES) {
    const crest = Float32Array.from({ length: w + 8 }, (_, px) => {
      const u = px / w, wide = px / sharp / unit;
      let top = 0;
      for (const [at, half, k] of peaks) { const d = Math.abs(u - at) / half; if (d < 1) top = Math.max(top, k * (1 - d) ** 0.82 * (0.72 + 0.28 * (1 - d))); }
      return top <= 0 ? 0 : tall * unit * top * (0.76 + 0.34 * smooth(wide / 26 + seed) + 0.15 * smooth(wide / 9 + seed * 5) + 0.05 * smooth(wide / 2.6 + seed * 9));
    });
    for (let px = 0; px < w; px++) {
      const top = crest[px]!;
      if (top < 0.5) continue;
      const slope = (crest[Math.max(0, px - 7)]! - crest[px + 7]!) / 7, wide = px / sharp / unit;
      for (let up = 0; up < top; up += 1 / sharp) {
        const row = h - 1 - Math.round(up * sharp); if (row < 0) break;
        // Spurs run down from the crest and spread out, with gullies between them
        const down = (top - up) / unit, spur = (x: number) => field((x + down * 0.55) / (9 + down * 0.4) + seed * 3, down / 13 + seed) + 0.32 * field((x - down * 0.3) / 4.2 + seed, down / 6);
        const facing = (spur(wide - 1.5) - spur(wide + 1.5)) * 1.8 + Math.max(-0.2, Math.min(0.24, slope * 0.5)); // light comes from the right
        const tone = facing > 0.2 ? 0 : facing < -0.16 ? 2 : 1, part = facing > 0.2 && facing < 0.34 ? 0.5 : 0;
        const mist = Math.min(1, haze + (1 - haze) * 0.62 * (1 - up / top) ** 1.6), edge = Math.min(1, (top - up) * sharp);
        const at = (row * w + px) * 4;
        LIGHTS.forEach((light, n) => {
          const data = pictures[n]!.data;
          for (let i = 0; i < 3; i++) { const own = light[tone]![i]! + (light[1]![i]! - light[tone]![i]!) * part, seen = own + (light[3]![i]! - own) * mist; data[at + i] = data[at + 3] ? data[at + i]! + (seen - data[at + i]!) * edge : seen; }
          data[at + 3] = Math.max(data[at + 3]!, 255 * edge);
        });
      }
    }
  }
  views.forEach((v, n) => v.getContext('2d')!.putImageData(pictures[n]!, 0, 0));
  return { high, views };
}

const CARGO = [[196, 84, 70], [52, 116, 150], [226, 168, 84], [88, 142, 118], [206, 206, 200], [150, 66, 62], [60, 88, 134]];
/** A container ship, 100 long, with its bow to the right. `near` is how close it has come, 0 to 1: far off it is a hazy shape, and close by its details and its wake show. */
function ship(c: CanvasRenderingContext2D, x: number, y: number, s: number, near: number, night: number, time: number) {
  const dusk = 4 * night * (1 - night), air = [[190, 218, 230], [224, 156, 134], [18, 28, 54]];
  const haze = (1 - near) * 0.52, rgb = (day: number[], dark: number[]) => day.map((v, i) => { const lit = v + (dark[i]! - v) * night, warm = lit + ([255, 140, 90][i]! - lit) * dusk * 0.22, sky = air[0]![i]! + (air[2]![i]! - air[0]![i]!) * night; return warm + (sky + (air[1]![i]! - sky) * dusk - warm) * haze; });
  const tone = (day: number[], dark: number[]) => { const v = rgb(day, dark); return mix(v, v, 0); };
  c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round';
  const box = (a: number, b: number, w: number, h: number, colour: string) => { c.fillStyle = colour; c.fillRect(a, -b, w, h); };
  // Its reflection, broken up by the water
  c.fillStyle = tone([34, 78, 100], [8, 14, 30]);
  for (let i = 0; i < 4; i++) { c.globalAlpha = (0.12 + 0.26 * near) * (1 - i * 0.22); c.fillRect(3 + i * 3 + Math.sin(time * 0.8 + i * 2) * 1.6, 0.9 + i * 1.5, 88 - i * 9, 0.85); }
  c.globalAlpha = 1;
  // Containers, stacked in bays, with a gap at each hatch
  for (let bay = 0; bay < 9; bay++) {
    const left = 25 + bay * 7, rows = [3, 4, 4, 3, 4, 3, 4, 3, 2][bay]!;
    for (let r = 0; r < rows; r++) {
      const colour = CARGO[Math.floor(chance(bay * 5 + r * 3 + 2) * CARGO.length)]!, a = left, b = 11.4 + r * 2.75;
      box(a, b + 2.6, 6.4, 2.6, tone(colour, colour.map((v) => v * 0.27 + 12)));
      if (near > 0.25) { c.globalAlpha = Math.min(1, (near - 0.25) * 2.2); box(a, b + 0.55, 6.4, 0.55, tone(colour.map((v) => v * 0.68), colour.map((v) => v * 0.17 + 7))); box(a + 3, b + 2.6, 0.3, 2.6, tone(colour.map((v) => v * 0.74), colour.map((v) => v * 0.19 + 8))); c.globalAlpha = 1; }
    }
  }
  // The bridge at the stern, with its wings, funnel and mast
  const white = tone([246, 244, 236], [92, 102, 134]), grey = tone([196, 204, 206], [62, 70, 100]), glass = tone([48, 74, 92], [255, 214, 138]);
  box(10, 24.5, 10, 14.5, white); box(10, 24.5, 3, 14.5, grey); box(8, 27.4, 14, 3, white); box(5.4, 21, 4, 11, tone([190, 78, 66], [70, 38, 56])); box(5.4, 18.6, 4, 1.4, white);
  c.strokeStyle = grey; c.lineWidth = 0.8; c.beginPath(); c.moveTo(15, -27); c.lineTo(15, -34); c.moveTo(12.6, -31.6); c.lineTo(17.4, -31.6); c.moveTo(93, -10); c.lineTo(93, -18); c.stroke();
  box(9, 26.6, 12.4, 1.2, glass);
  if (near > 0.25 || night > 0.3) { c.globalAlpha = Math.max(Math.min(1, (near - 0.25) * 2.2), night > 0.3 ? 0.8 : 0); for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) box(13.6 + k * 2, 21.6 - i * 3.4, 1, 1.1, glass); c.globalAlpha = 1; }
  // The hull: a flared bow, a red band at the water, and a pale rail
  c.fillStyle = tone([34, 56, 82], [24, 32, 56]); c.beginPath(); c.moveTo(2, -10.4); c.lineTo(88, -10.4); c.lineTo(91, -12.6); c.lineTo(100, -12.8); c.quadraticCurveTo(95, -6, 92.5, 0.6); c.lineTo(5, 0.6); c.quadraticCurveTo(2, -3, 2, -10.4); c.fill();
  c.fillStyle = tone([58, 86, 114], [36, 46, 74]); c.beginPath(); c.moveTo(70, -10.4); c.lineTo(88, -10.4); c.lineTo(91, -12.6); c.lineTo(100, -12.8); c.quadraticCurveTo(96, -8, 94.4, -4); c.quadraticCurveTo(84, -8, 70, -10.4); c.fill();
  c.fillStyle = tone([168, 62, 56], [60, 30, 48]); c.beginPath(); c.moveTo(4, -1.8); c.lineTo(93.3, -1.8); c.lineTo(92.5, 0.6); c.lineTo(5, 0.6); c.fill();
  box(2, 11, 86, 0.6, tone([226, 230, 226], [80, 90, 120]));
  if (near > 0.3) {
    c.globalAlpha = (near - 0.3) / 0.7;
    // The anchor, and plates down the side
    box(89, 8.4, 1.3, 2, tone([18, 32, 50], [12, 16, 32])); for (let i = 0; i < 5; i++) box(18 + i * 15, 9, 0.25, 7, tone([24, 42, 64], [16, 22, 42]));
  }
  // White water at the bow and behind it
  c.fillStyle = tone([244, 252, 250], [96, 190, 224]); c.globalAlpha = 0.25 + 0.65 * near;
  c.beginPath(); c.moveTo(97 + near * 2, 0.9); c.quadraticCurveTo(93, -2.6 * (0.4 + near), 86, 0.2); c.lineTo(78, 0.9); c.fill();
  for (let i = 0; i < 7; i++) { c.globalAlpha = (0.1 + 0.6 * near) * (1 - i / 7.5); c.fillRect(-6 - i * 9 + Math.sin(time * 1.4 + i) * 1.2, 0.1 + (i % 2) * 0.8, 9, 0.75); c.fillRect(12 + i * 11, 0.5 + 0.2 * Math.sin(time * 2 + i * 3), 6, 0.6); }
  c.globalAlpha = 1;
  if (night > 0.3) { c.globalAlpha = (night - 0.3) / 0.7; box(14.5, 34.8, 1.1, 1.1, '#fff1c4'); box(92.5, 18.6, 1.1, 1.1, '#fff1c4'); }
  c.restore();
}

/** Where the ship is: it sails from left to right, small and hazy out on the horizon, and comes in close as it passes the island. */
const ISLAND = 0.42;
export function shipAt(width: number, unit: number, time: number) {
  const span = width + 260 * unit, middle = ((0.2 * width + 130 * unit + time * 3.2 * unit) % span) - 130 * unit;
  const near = Math.max(0, 1 - Math.abs(middle - ISLAND * width) / Math.min(250 * unit, width * 0.42)), k = near * near * (3 - 2 * near);
  return { middle, near: k, s: unit * (0.5 + 0.62 * k), low: 1 + 12 * k };
}

export function drawHorizon(c: CanvasRenderingContext2D, width: number, y: number, unit: number, night: number, time: number) {
  const key = `${width} ${unit}`;
  if (ranges?.key !== key) ranges = { key, ...paintRanges(width, unit) };
  // Day gives way to evening, then evening to night
  const [day, evening, dark] = ranges.views as [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement], put = (v: HTMLCanvasElement, alpha: number) => { if (alpha > 0.01) { c.globalAlpha = Math.min(1, alpha); c.drawImage(v, 0, y + 1 - ranges!.high, width, ranges!.high); } };
  c.save();
  if (night < 0.3) put(day, 1);
  if (night > 0 && night < 1) put(evening, night / 0.3);
  put(dark, (night - 0.3) / 0.7);
  c.restore();
  const at = shipAt(width, unit, time), sail = () => ship(c, at.middle - 50 * at.s, y + at.low * unit, at.s, at.near, night, time);
  // Out on the horizon it passes behind the island's end, and close by it is in front
  if (at.near < 0.35) sail();
  island(c, width * ISLAND, y + 4 * unit, unit, night, time);
  if (at.near >= 0.35) sail();
}

/** The same scatter of numbers every time, 0 to 1. */
export const chance = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };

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
