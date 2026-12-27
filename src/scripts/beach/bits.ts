// Small things: shells, a starfish, coconuts and what is dug up, which can all be set on a castle, and what is marked or walks on the sand.
import { coconut, mix } from './horizon';

export type BitKind = 'scallop' | 'conch' | 'starfish' | 'coconut';
/** How far each reaches to the side and up, to pick it up by. */
export const REACH: Record<BitKind, [number, number]> = { scallop: [11, 17], conch: [14, 15], starfish: [15, 13], coconut: [9, 15] };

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
  scallop: SHELLS, conch: [SHELLS[1]!, SHELLS[0]!, SHELLS[5]!, SHELLS[2]!, SHELLS[4]!, SHELLS[3]!], coconut: SHELLS.slice(0, 1),
  starfish: [
    [[238, 132, 84], [136, 78, 96], [255, 206, 158], [184, 128, 134]], // orange
    [[222, 92, 88], [124, 56, 84], [255, 184, 166], [176, 112, 130]], // red
    [[240, 184, 88], [136, 106, 104], [255, 232, 176], [186, 160, 144]], // gold
    [[164, 124, 190], [88, 72, 136], [224, 198, 236], [142, 126, 182]], // violet
  ],
};

export function drawBit(c: CanvasRenderingContext2D, kind: BitKind, x: number, y: number, s: number, night: number, tint: number) {
  const tone = (day: number[], dark: number[]) => mix(day, dark, night), [day, dark, markDay, markDark] = TINTS[kind][tint]!, body = tone(day, dark), mark = tone(markDay, markDark);
  c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = c.lineJoin = 'round';
  if (kind === 'coconut') coconut(c, 0, -7, 7, night);
  else if (kind === 'scallop') {
    c.beginPath(); c.moveTo(-3, 0);
    for (let i = 0; i <= 8; i++) { const a = Math.PI * (1.04 + (i / 8) * 0.92), px = Math.cos(a) * 11, py = Math.sin(a) * 14 - 1.5; i ? c.quadraticCurveTo(Math.cos(a - 0.18) * 12.4, Math.sin(a - 0.18) * 15.6 - 1.5, px, py) : c.lineTo(px, py); }
    c.lineTo(3, 0); c.closePath(); c.fillStyle = body; c.fill();
    c.strokeStyle = mark; c.lineWidth = 0.9; c.beginPath();
    for (let i = 1; i < 8; i++) { const a = Math.PI * (1.04 + (i / 8) * 0.92); c.moveTo(Math.cos(a) * 2, -1.5); c.lineTo(Math.cos(a) * 9.8, Math.sin(a) * 12.4 - 1.5); }
    c.stroke();
  } else if (kind === 'conch') {
    c.fillStyle = body; c.beginPath(); c.moveTo(-14, -3); c.quadraticCurveTo(-6, -12, 4, -13); c.quadraticCurveTo(14, -12, 13, -5); c.quadraticCurveTo(10, 1, 0, 0); c.quadraticCurveTo(-8, 0, -14, -3); c.fill();
    c.fillStyle = tone([238, 158, 136], [104, 82, 118]); c.beginPath(); c.ellipse(6, -4, 6, 2.8, -0.35, 0, 7); c.fill();
    c.strokeStyle = mark; c.lineWidth = 1; c.beginPath();
    for (const [a, b] of [[-9, 5], [-4.5, 7.5], [1, 9.5]] as const) { c.moveTo(a, -1.5); c.quadraticCurveTo(a - 2.5, -b * 0.7, a + 2, -b - 2); } c.stroke();
  } else if (kind === 'starfish') {
    c.scale(1, 0.62); c.translate(0, -9); c.beginPath();
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + 0.2 + (i * Math.PI * 2) / 5, b = a + Math.PI / 5; if (!i) c.moveTo(Math.cos(a - Math.PI / 5) * 5.6, Math.sin(a - Math.PI / 5) * 5.6); c.quadraticCurveTo(Math.cos(a - 0.2) * 12, Math.sin(a - 0.2) * 12, Math.cos(a) * 15.5, Math.sin(a) * 15.5); c.quadraticCurveTo(Math.cos(a + 0.2) * 12, Math.sin(a + 0.2) * 12, Math.cos(b) * 5.6, Math.sin(b) * 5.6); }
    c.closePath(); c.fillStyle = body; c.fill(); c.lineWidth = 1.6; c.strokeStyle = c.fillStyle; c.stroke();
    c.fillStyle = mark;
    for (let i = 0; i < 5; i++) for (const d of [3, 6.5, 10]) { const a = -Math.PI / 2 + 0.2 + (i * Math.PI * 2) / 5; c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, 0.95, 0, 7); c.fill(); }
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
  const line = (w: number, colour: string, dy: number) => { c.strokeStyle = colour; c.lineWidth = w; c.beginPath(); c.moveTo(1, dy * 0.4); c.quadraticCurveTo(24, -3.5 + dy, 40, dy); c.quadraticCurveTo(52, 2 + dy, 63, -2 + dy); c.stroke(); };
  c.strokeStyle = tone([128, 88, 58], [58, 54, 78]); c.lineWidth = 2.6; c.beginPath(); c.moveTo(41, 0); c.quadraticCurveTo(47, -7, 53, -9); c.stroke();
  line(5, tone([128, 88, 58], [58, 54, 78]), 0); line(1.8, tone([190, 146, 104], [104, 100, 130]), -1.1);
  c.restore();
}

/** A bare footprint, or the marks of a turtle's flippers, pressed into the sand. `a` is the way it points. */
export function drawPrint(c: CanvasRenderingContext2D, x: number, y: number, s: number, a: number, side: number, night: number, small: boolean) {
  const shape = (dx: number, dy: number) => {
    c.save(); c.translate(x + dx, y + dy); c.scale(s, s * 0.62); c.rotate(a); c.beginPath();
    if (small) for (const k of [-1, 1]) { c.moveTo(3, k * 8); c.ellipse(0, k * 8, 3.4, 1.4, k * 0.7, 0, 7); }
    else {
      c.ellipse(-10, side * 0.5, 7, 5.6, 0, 0, 7); c.moveTo(12, 0); c.ellipse(4, 0, 9.5, 7, side * 0.12, 0, 7); c.rect(-10, side < 0 ? -4.6 : -1.6, 12, 6.2);
      for (let i = 0; i < 5; i++) { const ty = side * (5.6 - i * 2.9), tx = 17.6 - Math.max(0, i - 1) * 1.5, rad = 2.5 - i * 0.24; c.moveTo(tx + rad, ty); c.arc(tx, ty, rad, 0, 7); }
    }
    c.restore(); c.fill();
  };
  c.fillStyle = mix([255, 242, 208], [66, 76, 116], night); shape(1.3 * s, 1.5 * s);
  c.fillStyle = mix([206, 158, 104], [15, 18, 38], night); shape(0, 0);
}

/** Writing in the sand: short strokes, each from one point to the next, as grooves with a lit lower lip. */
export function drawWriting(c: CanvasRenderingContext2D, strokes: { x: number; y: number; toX: number; toY: number }[], s: number, night: number) {
  c.save(); c.lineCap = 'round';
  for (const [colour, w, down] of [[mix([255, 243, 210], [72, 84, 126], night), 3.2, 1], [mix([200, 154, 104], [16, 19, 40], night), 2.6, 0]] as const) {
    c.strokeStyle = colour; c.lineWidth = w * s; c.beginPath();
    for (const l of strokes) { c.moveTo(l.x, l.y + down * s); c.lineTo(l.toX, l.toY + down * s); }
    c.stroke();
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
