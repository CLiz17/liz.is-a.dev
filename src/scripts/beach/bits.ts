// Small things: shells, a starfish, coconuts and what is dug up, which can all be set on a castle, and what is marked or walks on the sand.
import { chance, coconut, mix } from './horizon';

export type BitKind = 'scallop' | 'conch' | 'starfish' | 'coconut' | 'glasses';
/** How far each reaches to the side and up, to pick it up by. */
export const REACH: Record<BitKind, [number, number]> = { scallop: [11, 17], conch: [14, 15], starfish: [15, 13], coconut: [9, 15], glasses: [17, 12] };

/** The colours each comes in, as [by day, by night] for its body and then its markings. */
type Tint = readonly [number[], number[], number[], number[]];
const SHELLS: Tint[] = [
  [[250, 190, 170], [122, 100, 134], [214, 132, 122], [82, 68, 106]], // peach
  [[250, 240, 222], [148, 154, 186], [214, 184, 150], [96, 102, 140]], // cream
  [[200, 170, 214], [104, 92, 150], [148, 114, 170], [70, 60, 112]], // lilac
  [[240, 142, 150], [128, 78, 112], [196, 90, 108], [88, 50, 84]], // coral
  [[150, 200, 204], [70, 112, 144], [92, 148, 160], [44, 76, 108]], // sea green
  [[244, 202, 120], [136, 114, 112], [204, 150, 72], [94, 76, 88]], // honey
];
export const TINTS: Record<BitKind, Tint[]> = {
  scallop: SHELLS, conch: [SHELLS[1]!, SHELLS[0]!, SHELLS[5]!, SHELLS[2]!, SHELLS[4]!, SHELLS[3]!], coconut: SHELLS.slice(0, 1), glasses: SHELLS.slice(3, 4),
  starfish: [
    [[238, 132, 84], [136, 78, 96], [255, 206, 158], [184, 128, 134]], // orange
    [[222, 92, 88], [124, 56, 84], [255, 184, 166], [176, 112, 130]], // red
    [[240, 184, 88], [136, 106, 104], [255, 232, 176], [186, 160, 144]], // gold
    [[164, 124, 190], [88, 72, 136], [224, 198, 236], [142, 126, 182]], // violet
  ],
};

export function drawBit(c: CanvasRenderingContext2D, kind: BitKind, x: number, y: number, s: number, night: number, tint: number, tilt = 0, shade: [number, number] | null = null) {
  const tone = (day: number[], dark: number[]) => mix(day, dark, night), [day, dark, markDay, markDark] = TINTS[kind][tint]!, body = tone(day, dark), mark = tone(markDay, markDark);
  c.save(); c.translate(x, y); c.scale(s, s); c.rotate(tilt); c.lineCap = c.lineJoin = 'round';
  // Against a castle it throws a small shadow on the wall behind, down and to the left: how far, and how soft
  const cast = () => { if (shade) { c.shadowColor = night > 0.5 ? 'rgb(5 7 20 / .5)' : 'rgb(120 70 40 / .5)'; c.shadowOffsetX = -shade[0]; c.shadowOffsetY = shade[0]; c.shadowBlur = shade[1]; } }, clean = () => { c.shadowColor = 'transparent'; };
  cast();
  if (kind === 'coconut') coconut(c, 0, -7, 7, night);
  else if (kind === 'scallop') {
    c.beginPath(); c.moveTo(-3, 0);
    for (let i = 0; i <= 8; i++) { const a = Math.PI * (1.04 + (i / 8) * 0.92), px = Math.cos(a) * 11, py = Math.sin(a) * 14 - 1.5; i ? c.quadraticCurveTo(Math.cos(a - 0.18) * 12.4, Math.sin(a - 0.18) * 15.6 - 1.5, px, py) : c.lineTo(px, py); }
    c.lineTo(3, 0); c.closePath(); c.fillStyle = body; c.fill(); clean();
    c.strokeStyle = mark; c.lineWidth = 0.9; c.beginPath();
    for (let i = 1; i < 8; i++) { const a = Math.PI * (1.04 + (i / 8) * 0.92); c.moveTo(Math.cos(a) * 2, -1.5); c.lineTo(Math.cos(a) * 9.8, Math.sin(a) * 12.4 - 1.5); }
    c.stroke();
  } else if (kind === 'conch') {
    c.fillStyle = body; c.beginPath(); c.moveTo(-14, -3); c.quadraticCurveTo(-6, -12, 4, -13); c.quadraticCurveTo(14, -12, 13, -5); c.quadraticCurveTo(10, 1, 0, 0); c.quadraticCurveTo(-8, 0, -14, -3); c.fill(); clean();
    c.fillStyle = tone([238, 158, 136], [104, 82, 118]); c.beginPath(); c.ellipse(6, -4, 6, 2.8, -0.35, 0, 7); c.fill();
    c.strokeStyle = mark; c.lineWidth = 1; c.beginPath();
    for (const [a, b] of [[-9, 5], [-4.5, 7.5], [1, 9.5]] as const) { c.moveTo(a, -1.5); c.quadraticCurveTo(a - 2.5, -b * 0.7, a + 2, -b - 2); } c.stroke();
  } else if (kind === 'starfish') {
    c.scale(1, 0.62); c.translate(0, -9); c.beginPath();
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + 0.2 + (i * Math.PI * 2) / 5, b = a + Math.PI / 5; if (!i) c.moveTo(Math.cos(a - Math.PI / 5) * 5.6, Math.sin(a - Math.PI / 5) * 5.6); c.quadraticCurveTo(Math.cos(a - 0.2) * 12, Math.sin(a - 0.2) * 12, Math.cos(a) * 15.5, Math.sin(a) * 15.5); c.quadraticCurveTo(Math.cos(a + 0.2) * 12, Math.sin(a + 0.2) * 12, Math.cos(b) * 5.6, Math.sin(b) * 5.6); }
    c.closePath(); c.fillStyle = body; c.fill(); clean(); c.lineWidth = 1.6; c.strokeStyle = c.fillStyle; c.stroke();
    c.fillStyle = mark;
    for (let i = 0; i < 5; i++) for (const d of [3, 6.5, 10]) { const a = -Math.PI / 2 + 0.2 + (i * Math.PI * 2) / 5; c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, 0.95, 0, 7); c.fill(); }
  } else {
    // Sunglasses, open and resting on their rims, with the arms going back
    const frame = tone([58, 48, 66], [24, 24, 44]), lens = tone([92, 82, 112], [40, 44, 76]), glare = tone([206, 226, 232], [108, 128, 164]);
    c.strokeStyle = frame; c.lineWidth = 1.9; c.beginPath(); c.moveTo(-14.5, -8); c.lineTo(-10, -13.5); c.lineTo(-7, -13); c.moveTo(14.5, -8); c.lineTo(17.5, -13.5); c.lineTo(14.5, -13.2); c.stroke();
    c.lineWidth = 2.2; c.beginPath(); c.moveTo(-3, -7); c.quadraticCurveTo(0, -9, 3, -7); c.stroke();
    for (const d of [-1, 1]) {
      c.beginPath(); c.moveTo(d * 2.4, -8.6); c.lineTo(d * 14.6, -9.2); c.quadraticCurveTo(d * 15.4, -0.4, d * 8.6, -0.2); c.quadraticCurveTo(d * 2.8, -0.4, d * 2.4, -8.6); c.closePath();
      c.fillStyle = lens; c.fill(); c.lineWidth = 1.8; c.stroke();
    }
    clean(); c.strokeStyle = glare; c.lineWidth = 1.3; c.globalAlpha = 0.8; c.beginPath(); for (const d of [-10.6, 6]) { c.moveTo(d, -3.4); c.lineTo(d + 2.8, -6.8); } c.stroke();
  }
  c.restore();
}

/** A flat trowel with a handle along its back. */
export function drawTrowel(c: CanvasRenderingContext2D, x: number, y: number, s: number, night: number) {
  const tone = (day: number[], dark: number[]) => mix(day, dark, night);
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = tone([146, 158, 170], [54, 64, 92]); c.beginPath(); c.moveTo(-30, 3); c.lineTo(24, 3); c.lineTo(31, -8); c.lineTo(31, -6); c.lineTo(24, 5.5); c.lineTo(-30, 5.5); c.fill();
  c.fillStyle = tone([208, 217, 224], [98, 110, 144]); c.beginPath(); c.moveTo(-30, 3); c.lineTo(24, 3); c.lineTo(31, -8); c.lineTo(-22, -8); c.fill();
  c.fillStyle = tone([146, 158, 170], [54, 64, 92]); c.fillRect(-13, -13, 3, 11); c.fillRect(12, -13, 3, 11);
  c.beginPath(); c.roundRect(-19, -19, 40, 7.5, 3.7); c.fillStyle = tone([240, 128, 74], [140, 78, 82]); c.fill();
  c.beginPath(); c.roundRect(-19, -15, 40, 3.5, [0, 0, 3.5, 3.5]); c.fillStyle = tone([204, 94, 56], [98, 54, 70]); c.fill();
  c.restore();
}

/** A driftwood stick: lying down, or in the hand with its tip at the point. */
export function drawStick(c: CanvasRenderingContext2D, x: number, y: number, s: number, night: number, held: boolean) {
  const tone = (day: number[], dark: number[]) => mix(day, dark, night);
  c.save(); c.translate(x, y); c.scale(s, s);
  if (held) c.rotate(-1.05); else { c.translate(-31, 4); c.rotate(-0.12); }
  c.lineCap = c.lineJoin = 'round';
  // Its middle line, and how thick it is: worn to a blunt point at one end, snapped off at the other, with two knots
  const N = 22, at = (t: number) => [t * 66, -3.6 * Math.sin(t * 2.7) + 1.5 * Math.sin(t * 8)] as const;
  const wide = (t: number) => 1.1 + 2.5 * Math.min(1, t * 3.2) ** 0.7 + 0.8 * Math.exp(-(((t - 0.36) / 0.035) ** 2)) + 1.1 * Math.exp(-(((t - 0.62) / 0.05) ** 2)) + 0.25 * Math.sin(t * 31);
  const band = (from: number, to: number, colour: string) => {
    c.fillStyle = colour; c.beginPath();
    for (let i = 0; i <= N; i++) { const [px, py] = at(i / N); c.lineTo(px, py + wide(i / N) * from); }
    if (to === 1) { const [px, py] = at(1); c.lineTo(px + 2.6, py - 1.2); c.lineTo(px + 0.8, py + 0.6); c.lineTo(px + 2, py + 2); }
    for (let i = N; i >= 0; i--) { const [px, py] = at(i / N); c.lineTo(px, py + wide(i / N) * to); }
    c.closePath(); c.fill();
  };
  const bark = tone([142, 104, 74], [66, 62, 88]), deep = tone([98, 68, 50], [40, 38, 62]), pale = tone([198, 162, 122], [112, 108, 138]);
  // The stub of a twig
  const [kx, ky] = at(0.62); c.strokeStyle = deep; c.lineWidth = 2.8; c.beginPath(); c.moveTo(kx, ky - 1); c.quadraticCurveTo(kx + 4, ky - 7, kx + 10, ky - 9.5); c.stroke();
  c.strokeStyle = bark; c.lineWidth = 1.4; c.beginPath(); c.moveTo(kx + 1, ky - 2.4); c.quadraticCurveTo(kx + 4.6, ky - 7.6, kx + 9.6, ky - 9.9); c.stroke();
  band(-1, 1, bark); band(0.25, 1, deep); band(-0.86, -0.36, pale);
  // Grain along the wood
  c.strokeStyle = deep; c.lineWidth = 0.6; c.globalAlpha = 0.75; c.beginPath();
  for (const [from, to, off] of [[0.1, 0.3, -0.15], [0.24, 0.5, 0.12], [0.42, 0.58, -0.3], [0.68, 0.94, -0.1], [0.72, 0.86, 0.2]] as const) for (let t = from, first = true; t <= to; t += 0.04, first = false) { const [px, py] = at(t), oy = py + wide(t) * off; if (first) c.moveTo(px, oy); else c.lineTo(px, oy); }
  c.stroke(); c.globalAlpha = 1;
  const [ex, ey] = at(1); c.fillStyle = pale; c.beginPath(); c.ellipse(ex + 0.6, ey, 1.1, 2.4, 0.1, 0, 7); c.fill();
  c.restore();
}

/** The marks of a turtle's flippers, pressed into the sand. `a` is the way it points. */
export function drawPrint(c: CanvasRenderingContext2D, x: number, y: number, s: number, a: number, night: number) {
  const shape = (dx: number, dy: number) => {
    c.save(); c.translate(x + dx, y + dy); c.scale(s, s * 0.62); c.rotate(a); c.beginPath();
    for (const k of [-1, 1]) { c.moveTo(3, k * 8); c.ellipse(0, k * 8, 3.4, 1.4, k * 0.7, 0, 7); }
    c.restore(); c.fill();
  };
  c.fillStyle = mix([255, 242, 208], [66, 76, 116], night); shape(1.3 * s, 1.5 * s);
  c.fillStyle = mix([206, 158, 104], [15, 18, 38], night); shape(0, 0);
}

interface Stroke { x: number; y: number; toX: number; toY: number; wet: boolean; seed: number }
/** Writing in the sand: short strokes, each from one point to the next. Wet sand takes a fine, clean line. Dry sand gives way: the groove is wide, and loose sand is pushed up along both sides. */
export function drawWriting(c: CanvasRenderingContext2D, strokes: Stroke[], s: number, night: number) {
  const wet = strokes.filter((l) => l.wet), dry = strokes.filter((l) => !l.wet);
  const pale = mix([255, 243, 210], [72, 84, 126], night), deep = mix([200, 154, 104], [16, 19, 40], night), deeper = mix([172, 124, 80], [9, 11, 27], night), heap = mix([246, 214, 158], [46, 54, 86], night);
  const lines = (list: Stroke[], colour: string, w: number, dx: number, dy: number) => {
    if (!list.length) return;
    c.strokeStyle = colour; c.lineWidth = w * s; c.beginPath();
    for (const l of list) { c.moveTo(l.x + dx * s, l.y + dy * s); c.lineTo(l.toX + dx * s, l.toY + dy * s); }
    c.stroke();
  };
  /** Crumbs of sand along both edges, never the same size twice. */
  const crumbs = (colour: string, far: number, size: number, dy: number, pick: number) => {
    c.fillStyle = colour; c.beginPath();
    for (const l of dry) {
      const dx = l.toX - l.x, dl = l.toY - l.y, long = Math.hypot(dx, dl) || 1;
      for (const side of [-1, 1]) {
        const r = chance(l.seed * 2 + side + pick);
        if (r < 0.22) continue;
        const out = (far + (chance(l.seed * 5 + side * 3 + pick) - 0.5) * 1.7) * side * s, along = chance(l.seed * 7 + side + pick), px = l.x + dx * along - (dl / long) * out, py = l.y + dl * along + (dx / long) * out * 0.8 + dy * s, w = size * (0.55 + 0.8 * r) * s;
        c.moveTo(px + w, py); c.ellipse(px, py, w, w * 0.72, 0, 0, 7);
      }
    }
    c.fill();
  };
  c.save(); c.lineCap = c.lineJoin = 'round';
  lines(wet, pale, 3.2, 0, 1); lines(wet, deep, 2.6, 0, 0);
  if (dry.length) {
    crumbs(deep, 5, 2.5, 1.1, 0); crumbs(heap, 4.9, 2.5, 0, 0);
    lines(dry, pale, 8, -0.3, 1.1); lines(dry, deep, 6.8, 0, 0);
    // The wall on the side of the light is in shade
    lines(dry, deeper, 3.4, 0.9, -1);
    crumbs(pale, 5.1, 1.2, -0.6, 11);
  }
  c.restore();
}

type Point = [number, number];
/** The outline round a set of points. */
function hull(points: Point[]) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Point[]) => { const out: Point[] = []; for (const q of list) { while (out.length > 1) { const [a, b] = [out.at(-2)!, out.at(-1)!]; if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break; out.pop(); } out.push(q); } return out.slice(0, -1); };
  return [...half(p), ...half(p.reverse())];
}
/** How much shorter the ground looks from front to back than from side to side. */
export const TILT = 0.42;

/**
 * A young sea turtle, built from its real proportions and seen from wherever it is facing, so it can turn right round.
 * `a` is the way it points along the ground (0 is right, a quarter turn is towards us) and `stride` how far through its crawl it is.
 */
export function drawTurtle(c: CanvasRenderingContext2D, x: number, y: number, s: number, a: number, stride: number, night: number) {
  const tone = (day: number[], dark: number[]) => mix(day, dark, night);
  const skin = tone([122, 136, 96], [52, 72, 86]), skinDeep = tone([88, 102, 72], [34, 50, 66]), belly = tone([214, 196, 146], [84, 96, 118]);
  const shell = tone([112, 92, 56], [46, 56, 74]), shellDeep = tone([74, 60, 40], [26, 34, 52]), shellLit = tone([150, 125, 76], [70, 86, 104]);
  const cos = Math.cos(a), sin = Math.sin(a), push = Math.sin(stride), high = 0.9 + 0.7 * Math.abs(push);
  // From the turtle's own directions (forward, to its right, up) to the picture
  const at = (f: number, r: number, u: number): Point => [f * cos - r * sin, (f * sin + r * cos) * TILT - (u + high) * 0.91];
  const facing = (f: number, r: number, u: number) => (f * sin + r * cos) * 0.91 + u * TILT > 0;
  const fill = (points: Point[], colour: string) => { c.fillStyle = colour; c.beginPath(); for (const p of points) c.lineTo(...p); c.closePath(); c.fill(); };
  c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = c.lineCap = 'round';

  // The shell is widest just ahead of the middle and tapers to the tail. `p` and `q` run from -1 to 1 along and across it.
  const half = (p: number) => 11.4 * (1 - 0.2 * Math.max(0, -p) ** 1.5 + 0.03 * p);
  const dome = (p: number, q: number) => { const out = Math.min(1, p * p + q * q); return [p * 15.4 - 1, q * half(p), 3 + 9.6 * Math.sqrt(1 - out) * (1 + 0.12 * p)] as const; };
  const ring = (k: number, lift?: number) => Array.from({ length: 28 }, (_, i) => { const t = (i / 28) * Math.PI * 2, [f, r, u] = dome(Math.cos(t) * k, Math.sin(t) * k); return at(f, r, lift ?? u); });

  fill(hull([...ring(0.9, 1.2), ...ring(0.95, 3)]), belly);
  // Flippers: broad blades from the shoulder down to the sand. Each reaches forward through the air, then pushes back.
  const flipper = (f: number, side: number, long: number, wide: number, swing: number, up: number) => {
    const d = [Math.cos(swing), Math.sin(swing) * side], root = [f, side * (f > 0 ? 7.4 : 6)] as const;
    const point = (along: number, across: number) => at(root[0] + d[0]! * along * long - d[1]! * side * across * wide, root[1] + d[1]! * along * long + d[0]! * side * across * wide, (1 - along) * 3.4 - high + 0.2 + up * along);
    const [p0, p1, p2, p3, p4, p5, p6] = [point(-0.15, -0.5), point(0.45, -0.85), point(1, 0.15), point(1.03, 0.55), point(0.75, 0.6), point(0.35, 0.65), point(-0.15, 0.5)] as [Point, Point, Point, Point, Point, Point, Point];
    c.fillStyle = side * cos > 0 ? skin : skinDeep; c.beginPath(); c.moveTo(...p0); c.quadraticCurveTo(...p1, ...p2); c.quadraticCurveTo(...p3, ...p4); c.quadraticCurveTo(...p5, ...p6); c.closePath(); c.fill();
  };
  const legs = [1, -1].flatMap((side) => [
    { near: 8 * sin + side * 12 * cos, draw: () => flipper(8, side, 14.5, 5, 1.5 - push * side * 0.5, Math.max(0, Math.cos(stride) * side) * 3) },
    { near: -11 * sin + side * 8 * cos, draw: () => flipper(-10.5, side, 7.5, 4.2, 2.25 + push * side * 0.28, Math.max(0, -Math.cos(stride) * side) * 1.4) },
  ]);
  const head = () => {
    const nod = push * 0.5, ball = (f: number, u: number, rad: number, squash = 1) => Array.from({ length: 14 }, (_, i): Point => { const t = (i / 14) * Math.PI * 2, [px, py] = at(f, 0, u); return [px + Math.cos(t) * rad, py + Math.sin(t) * rad * squash]; });
    fill(hull([...(sin > 0.2 ? ball(13.6, 5.2, 2.9) : ball(9, 5.4, 3.4)), ...ball(18.5, 7.4 + nod, 3.2)]), skin);
    fill(hull([...ball(19.5, 8 + nod, 4.1, 0.92), ...ball(23.6, 7 + nod, 2.5, 0.9)]), skin);
    // The paler throat and beak, seen from the front and the side
    if (sin > -0.5) { c.globalAlpha = 0.75; fill(hull([...ball(20, 5.4 + nod, 1.7, 0.6), ...ball(24.4, 5.8 + nod, 1.5, 0.7)]), belly); c.globalAlpha = 1; }
    for (const side of [1, -1]) {
      if (!facing(0.45, side, 0.2)) continue;
      const [px, py] = at(21.4, side * 3.3, 9 + nod);
      c.fillStyle = '#17141c'; c.beginPath(); c.arc(px, py, 1.05, 0, 7); c.fill();
      c.fillStyle = 'rgb(255 255 255 / .85)'; c.beginPath(); c.arc(px + 0.35, py - 0.35, 0.36, 0, 7); c.fill();
    }
  };
  for (const leg of legs.sort((p, q) => p.near - q.near)) leg.draw();
  if (sin <= 0.2) head();

  const outline = hull([1, 0.92, 0.8, 0.62, 0.4, 0.15].flatMap((k) => ring(k)));
  fill(outline, shell);
  c.save(); c.beginPath(); for (const p of outline) c.lineTo(...p); c.closePath(); c.clip();
  // Light falls from the right, high up
  const top = hull([0.66, 0.4, 0.15].flatMap((k) => ring(k)));
  fill(top.map(([px, py]): Point => [px + 1.6, py - 1.4]), shellLit);
  // The plates: a row down the middle, with others to each side, and a rim
  c.strokeStyle = shellDeep; c.lineWidth = 0.8; c.beginPath();
  const line = (from: Point, to: Point) => {
    let on = false;
    for (let i = 0; i <= 8; i++) {
      const p = from[0] + ((to[0] - from[0]) * i) / 8, q = from[1] + ((to[1] - from[1]) * i) / 8, [f, r, u] = dome(p, q);
      if (!facing(p / 15.4, q / 11.4, Math.sqrt(Math.max(0, 1 - p * p - q * q)) / 9.6)) { on = false; continue; }
      const to2 = at(f, r, u); if (on) c.lineTo(...to2); else c.moveTo(...to2); on = true;
    }
  };
  const cross = [-0.62, -0.2, 0.22, 0.62];
  for (const side of [1, -1]) {
    const mid = [-0.86, ...cross, 0.86].map((p, i): Point => [p, side * (i === 0 || i === 5 ? 0.12 : 0.36)]);
    for (let i = 0; i < 5; i++) line(mid[i]!, mid[i + 1]!);
    for (const p of cross) { const far = Math.sqrt(0.8 - (p * 1.08) ** 2); line([p, side * 0.36], [p * 1.08, side * far]); }
    for (let i = 0; i < 12; i++) { const t0 = (side * i * Math.PI) / 12, t1 = (side * (i + 1) * Math.PI) / 12; line([Math.cos(t0) * 0.89, Math.sin(t0) * 0.89], [Math.cos(t1) * 0.89, Math.sin(t1) * 0.89]); }
  }
  for (const p of cross) line([p, -0.36], [p, 0.36]);
  c.stroke(); c.restore();
  if (sin > 0.2) head();
  c.restore();
}
