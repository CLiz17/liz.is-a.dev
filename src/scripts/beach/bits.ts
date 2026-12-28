// Small things: shells, a starfish, coconuts and what is dug up, which can all be set on a castle, and what is marked or walks on the sand.
import { chance, mix } from './horizon';
import { drawSmall, drawStar, show } from './pictures';

export type BitKind = 'scallop' | 'conch' | 'starfish' | 'coconut' | 'glasses';
/** How far each reaches to the side and up, to pick it up by. */
export const REACH: Record<BitKind, [number, number]> = { scallop: [11, 17], conch: [14, 15], starfish: [15, 13], coconut: [9, 15], glasses: [17, 12] };

/** The tint that marks the big starfish a wave brings, which is a rendered picture. */
export const BIG = 9;

/** How many colours each comes in. */
export const TINTS: Record<BitKind, number> = { scallop: 6, conch: 6, starfish: 4, coconut: 1, glasses: 1 };

export function drawBit(c: CanvasRenderingContext2D, kind: BitKind, x: number, y: number, s: number, night: number, tint: number, tilt = 0, shade: [number, number] | null = null) {
  c.save(); c.translate(x, y); c.rotate(tilt);
  if (tint === BIG) { drawStar(c, 0, -5 * s, s, night); c.restore(); return; }
  c.scale(s, s);
  // Against a castle it throws a small shadow on the wall behind, down and to the left: how far, and how soft
  if (shade) { c.shadowColor = night > 0.5 ? 'rgb(5 7 20 / .5)' : 'rgb(90 50 24 / .5)'; c.shadowOffsetX = -shade[0]; c.shadowOffsetY = shade[0]; c.shadowBlur = shade[1]; }
  drawSmall(c, kind, tint, night);
  c.restore();
}

/** A driftwood stick: lying down, or in the hand with its tip at the point. */
export function drawStick(c: CanvasRenderingContext2D, x: number, y: number, s: number, night: number, held: boolean) {
  c.save(); c.translate(x, y);
  if (held) c.rotate(-1.05); else { c.translate(-31 * s, 4 * s); c.rotate(-0.12); }
  show(c, 'stick', 33 * s, 0, s, night);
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
export function drawWriting(c: CanvasRenderingContext2D, strokes: Stroke[], s: number, night: number, gone = 0) {
  const open = 1 - gone * gone * (3 - 2 * gone); // as the sand closes, the lines narrow and the crumbs roll in
  const wet = strokes.filter((l) => l.wet), dry = strokes.filter((l) => !l.wet);
  const pale = mix([255, 243, 210], [72, 84, 126], night), deep = mix([200, 154, 104], [16, 19, 40], night), deeper = mix([172, 124, 80], [9, 11, 27], night), heap = mix([246, 214, 158], [46, 54, 86], night);
  const lines = (list: Stroke[], colour: string, w: number, dx: number, dy: number) => {
    if (!list.length) return;
    c.strokeStyle = colour; c.lineWidth = w * s * (0.15 + 0.85 * open); c.beginPath();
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
        const out = (far + (chance(l.seed * 5 + side * 3 + pick) - 0.5) * 1.7) * side * s * (0.2 + 0.8 * open), along = chance(l.seed * 7 + side + pick), px = l.x + dx * along - (dl / long) * out, py = l.y + dl * along + (dx / long) * out * 0.8 + dy * s, w = size * (0.55 + 0.8 * r) * s;
        c.moveTo(px + w, py); c.ellipse(px, py, w, w * 0.72, 0, 0, 7);
      }
    }
    c.fill();
  };
  c.save(); c.lineCap = c.lineJoin = 'round'; c.globalAlpha = Math.min(1, open * 1.6);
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
