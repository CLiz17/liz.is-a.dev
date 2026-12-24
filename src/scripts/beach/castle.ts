// What is drawn on top of the sand: castles, the ball of sand in your hand, and two toys.
// Kept to plain shapes, so the sand itself does the talking.

/** Positions are fractions of the beach, so a castle keeps its place when the window changes size. */
export interface Castle { u: number; v: number; stage: number }
export const TALLEST = 4;

export interface Ground { width: number; top: number; bottom: number; unit: number }
/** How a castle looks right now: `grow` per stage (0 to 1), and `sink` as the tide takes it. */
export interface Pose { grow: (stage: number) => number; sink: number }

type Rgb = [number, number, number];
const mix = (a: Rgb, b: Rgb, k: number) => a.map((v, i) => v + (b[i]! - v) * k) as Rgb;
const css = (c: Rgb, alpha = 1) => `rgb(${c.map(Math.round).join(' ')} / ${alpha})`;

export const place = (g: Ground, u: number, v: number) => ({
  x: u * g.width,
  y: g.top + v * (g.bottom - g.top),
  s: g.unit * (0.72 + 0.38 * v),
});
export const castleHeight = (k: Castle, s: number) => (k.stage > 1 ? 104 : 58) * s;
export const castleWidth = (k: Castle, s: number) => (k.stage > 2 ? 190 : 78) * s;

/** Dots that match the grains drawn on the beach, laid over everything made of sand. */
function makeGrain(c: CanvasRenderingContext2D) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 320;
  const t = tile.getContext('2d')!;
  t.scale(2, 2);
  for (let i = 0; i < 620; i++) {
    t.fillStyle = Math.random() < 0.68 ? 'rgb(120 66 30 / .34)' : 'rgb(255 246 220 / .5)';
    t.beginPath(); t.arc(Math.random() * 160, Math.random() * 160, 0.55 + Math.random() * 0.5, 0, 7); t.fill();
  }
  const pattern = c.createPattern(tile, 'repeat')!;
  pattern.setTransform(new DOMMatrix().scale(0.5));
  return pattern;
}

export function createPainter(c: CanvasRenderingContext2D) {
  const grain = makeGrain(c);
  let night = 0, time = 0;
  let dark: Rgb, mid: Rgb, light: Rgb;

  function setLight(n: number, t: number) {
    night = n; time = t;
    // The same tones as the sand in scene.ts
    dark = mix([214, 166, 112], [17, 20, 40], n);
    mid = mix([242, 206, 147], [33, 38, 64], n);
    light = mix([255, 233, 187], [56, 65, 102], n);
  }
  /** Flat bands of tone with clean edges: shade on the left, light on the right. */
  const bands = (x0: number, x1: number, a: Rgb, b: Rgb, d: Rgb) => {
    const g = c.createLinearGradient(x0, 0, x1, 0);
    for (const [at, tone] of [[0, a], [0.27, a], [0.285, b], [0.72, b], [0.735, d], [0.93, d], [0.945, b], [1, b]] as const) g.addColorStop(at, css(tone));
    return g;
  };
  const across = (x0: number, x1: number) => bands(x0, x1, dark, mid, light);
  /** Fills the current path with colour, then with grain. */
  const sand = (fill: string | CanvasGradient) => { c.fillStyle = fill; c.fill(); c.save(); c.globalAlpha *= 1 - night * 0.6; c.fillStyle = grain; c.fill(); c.restore(); };
  const shade = (a: number) => `rgb(${night > 0.5 ? '5 7 20' : '150 96 58'} / ${a})`;

  /** One flat shape on the ground, falling to the left. */
  function shadow(x: number, y: number, rx: number, ry: number, alpha = 0.3) {
    c.fillStyle = shade(alpha); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill();
  }

  /** A bucket's worth of packed sand, with a notched rim. */
  function drum(x: number, y: number, w: number, h: number, notch: number) {
    if (h < 1) return;
    const top = w * 0.84, foot = w * 0.13, lid = top * 0.13;
    c.beginPath();
    c.moveTo(x - top / 2, y - h);
    c.quadraticCurveTo(x - w * 0.46, y - h * 0.3, x - w * 0.53, y);
    c.ellipse(x, y, w * 0.53, foot, 0, Math.PI, 0, true);
    c.quadraticCurveTo(x + w * 0.46, y - h * 0.3, x + top / 2, y - h);
    c.ellipse(x, y - h, top / 2, lid, 0, 0, Math.PI, true);
    c.closePath();
    sand(across(x - w / 2, x + w / 2));
    c.beginPath(); c.ellipse(x, y - h, top / 2, lid, 0, 0, 7); sand(css(mix(mid, light, 0.6)));
    // Four blocks round the front of the rim
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * (0.94 - i * 0.293), bx = x + Math.cos(a) * top * 0.43, by = y - h + Math.sin(a) * lid * 0.8, bw = top * 0.17;
      c.beginPath(); c.roundRect(bx - bw / 2, by - notch, bw, notch + 2, [notch * 0.3, notch * 0.3, 0, 0]);
      sand(css(mix(mid, i > 1 ? light : dark, i > 1 ? 0.55 : 0.25)));
    }
  }

  function castle(k: Castle, x: number, y: number, s: number, pose: Pose) {
    const keep = 1 - pose.sink, grow = (n: number) => (k.stage >= n ? pose.grow(n) * keep : 0);
    c.globalAlpha = 1 - pose.sink ** 2;
    const wide = 78 * s, side = 68 * s;
    shadow(x - 22 * s, y + 3 * s, (52 + 48 * grow(3)) * s, 15 * s, 0.42 * keep);
    if (k.stage > 2) for (const d of [-1, 1]) {
      const far = x + d * side, h = 23 * s * grow(3);
      c.beginPath(); c.moveTo(x, y - h); c.lineTo(far, y - h); c.lineTo(far, y + 6 * s); c.lineTo(x, y + 6 * s); c.closePath();
      sand(css(mix(mid, d > 0 ? light : dark, 0.25)));
    }
    const h = 54 * s * grow(1);
    drum(x, y, wide, h, 9 * s * grow(1));
    if (k.stage > 1) drum(x, y - h + 1 * s, wide * 0.6, 44 * s * grow(2), 8 * s * grow(2));
    if (k.stage > 2) for (const d of [-1, 1]) drum(x + d * side, y + 6 * s, wide * 0.56, 38 * s * grow(3), 7 * s * grow(3));
    if (grow(1) > 0.8) {
      c.beginPath();
      c.moveTo(x - 8 * s, y + 9 * s); c.lineTo(x - 8 * s, y - 9 * s); c.arc(x, y - 9 * s, 8 * s, Math.PI, 0); c.lineTo(x + 8 * s, y + 9 * s);
      c.closePath(); c.fillStyle = css(mix([150, 98, 62], [9, 11, 24], night)); c.fill();
    }
    if (k.stage > 3) flag(x, y - h - 42 * s * grow(2), s * grow(4));
    c.globalAlpha = 1;
  }

  function flag(x: number, y: number, s: number) {
    c.strokeStyle = css(mix([110, 78, 48], [130, 130, 155], night)); c.lineWidth = 1.8 * s;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 34 * s); c.stroke();
    const sway = Math.sin(time * 2.6) * 2.5 * s;
    c.beginPath(); c.moveTo(x, y - 34 * s); c.quadraticCurveTo(x + 12 * s, y - 32 * s + sway, x + 23 * s, y - 26 * s - sway * 0.6);
    c.quadraticCurveTo(x + 12 * s, y - 22 * s + sway, x, y - 18 * s); c.closePath();
    c.fillStyle = css(mix([244, 116, 112], [214, 104, 128], night)); c.fill();
  }

  /** The sand in your hand, a lumpy ball that turns as it rolls. */
  function ball(x: number, y: number, r: number, turn: number, up = 0) {
    shadow(x - r * 0.25, y + r * 0.1, r * (1.25 - Math.min(0.5, up / 300)), r * 0.42, 0.45 / (1 + up / 90));
    const cy = y - up - r * 0.72;
    c.save(); c.translate(x, cy);
    c.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2, w = a + turn;
      const k = r * (1 + 0.045 * Math.sin(w * 3 + 1) + 0.03 * Math.sin(w * 5) + 0.02 * Math.sin(w * 9 + 2));
      c.lineTo(Math.cos(a) * k, Math.sin(a) * k * 0.95);
    }
    c.closePath();
    c.fillStyle = css(dark); c.fill();
    c.save(); c.clip();
    c.fillStyle = css(mid); c.beginPath(); c.arc(r * 0.24, -r * 0.2, r * 0.98, 0, 7); c.fill();
    c.fillStyle = css(light); c.beginPath(); c.arc(r * 0.62, -r * 0.55, r * 0.72, 0, 7); c.fill();
    c.restore();
    c.beginPath(); c.arc(0, 0, r * 0.96, 0, 7); c.globalAlpha *= 1 - night * 0.6;
    c.rotate(turn); c.fillStyle = grain; c.fill();
    c.restore();
  }

  function bucket(x: number, y: number, s: number, up = 0, tip = 0) {
    shadow(x - 9 * s, y + 1 * s, 27 * s, 6.5 * s, 0.38);
    c.save(); c.translate(x, y - up - 20 * s); c.rotate(tip); c.translate(0, 20 * s);
    const body = mix([244, 116, 112], [140, 62, 92], night), deep = mix([214, 82, 90], [92, 40, 72], night);
    const lit = mix([255, 158, 142], [184, 92, 116], night), inside = mix([168, 60, 74], [56, 26, 52], night);
    const cream = mix([255, 243, 214], [150, 164, 200], night);
    c.lineCap = 'round'; c.strokeStyle = css(cream); c.lineWidth = 3 * s;
    c.beginPath(); c.ellipse(0, -37 * s, 20 * s, 18 * s, 0, Math.PI, 0); c.stroke();
    // Body, in the same flat bands as the castles, with a wavy stripe
    c.beginPath(); c.moveTo(-20 * s, -37 * s); c.lineTo(-14.5 * s, -2 * s); c.quadraticCurveTo(0, 7 * s, 14.5 * s, -2 * s); c.lineTo(20 * s, -37 * s); c.closePath();
    c.fillStyle = bands(-20 * s, 20 * s, deep, body, lit); c.fill();
    c.save(); c.clip();
    c.beginPath();
    for (let i = 0; i <= 20; i++) { const k = i / 10 - 1; c.lineTo(k * 21 * s, (-19 + 4.5 * (1 - k * k) + Math.sin(i * 1.26) * 1.7) * s); }
    c.strokeStyle = css(cream, 0.92); c.lineWidth = 4.2 * s; c.lineJoin = 'round'; c.stroke();
    // Sand still stuck to the foot
    c.beginPath(); c.moveTo(-20 * s, 8 * s);
    for (let i = 0; i <= 12; i++) c.lineTo((-18 + i * 3) * s, (-3.5 + 4 * (1 - (i / 6 - 1) ** 2) - (i % 3 === 1 ? 2.6 : i % 2) * 1) * s);
    c.lineTo(20 * s, 8 * s); c.closePath(); sand(css(mid));
    c.restore();
    c.beginPath(); c.ellipse(0, -37 * s, 21.5 * s, 6 * s, 0, 0, 7); c.fillStyle = css(lit); c.fill();
    c.beginPath(); c.ellipse(0, -36.6 * s, 17.8 * s, 4.1 * s, 0, 0, 7); c.fillStyle = css(inside); c.fill();
    c.restore();
  }

  /** Stuck upright in the sand, or leaning over in the hand with its blade at the point. */
  function spade(x: number, y: number, s: number, held: boolean) {
    if (!held) shadow(x - 12 * s, y + 1 * s, 21 * s, 5 * s, 0.38);
    c.save(); c.translate(x, y); c.rotate(held ? 0.5 : 0.16);
    const body = mix([62, 186, 190], [40, 104, 132], night), deep = mix([32, 146, 160], [26, 70, 98], night);
    const lit = mix([140, 224, 214], [76, 150, 172], night), wood = mix([255, 243, 214], [150, 164, 200], night), woodDeep = mix([226, 200, 158], [104, 116, 154], night);
    c.lineCap = 'butt';
    c.fillStyle = css(wood); c.fillRect(-2.8 * s, -57 * s, 5.6 * s, 34 * s);
    c.fillStyle = css(woodDeep); c.fillRect(-2.8 * s, -57 * s, 2 * s, 34 * s);
    c.beginPath(); c.roundRect(-10 * s, -64 * s, 20 * s, 7.5 * s, 3.7 * s); c.fillStyle = css(body); c.fill();
    c.beginPath(); c.roundRect(-10 * s, -60 * s, 20 * s, 3.5 * s, [0, 0, 3.5 * s, 3.5 * s]); c.fillStyle = css(deep); c.fill();
    const foot = held ? 3 : 0;
    c.beginPath(); c.moveTo(-11.5 * s, -22 * s); c.quadraticCurveTo(-11 * s, -28 * s, -4 * s, -29 * s); c.lineTo(4 * s, -29 * s); c.quadraticCurveTo(11 * s, -28 * s, 11.5 * s, -22 * s);
    if (held) { c.lineTo(10.5 * s, -8 * s); c.quadraticCurveTo(7 * s, 0, 0, foot * s); c.quadraticCurveTo(-7 * s, 0, -10.5 * s, -8 * s); } else { c.lineTo(11 * s, 1 * s); c.lineTo(-11 * s, 1 * s); }
    c.closePath(); c.fillStyle = bands(-11.5 * s, 11.5 * s, deep, body, lit); c.fill();
    c.beginPath(); c.roundRect(-1.6 * s, -24 * s, 3.2 * s, 13 * s, 1.6 * s); c.fillStyle = css(deep); c.fill();
    c.restore();
    if (!held) {
      c.beginPath(); c.moveTo(x - 18 * s, y + 3 * s);
      c.quadraticCurveTo(x - 11 * s, y - 6 * s, x - 3 * s, y - 4 * s); c.quadraticCurveTo(x + 9 * s, y - 8 * s, x + 18 * s, y + 3 * s);
      c.quadraticCurveTo(x, y + 7 * s, x - 18 * s, y + 3 * s); sand(bands(x - 18 * s, x + 18 * s, dark, mid, light));
    }
  }

  /** Loose grains in the air. */
  function grains(list: { x: number; y: number; up: number; size: number; tone: number }[]) {
    const tones = [dark, mid, light].map((t) => css(t));
    for (const g of list) { c.fillStyle = tones[g.tone]!; c.fillRect(g.x, g.y - g.up, g.size, g.size); }
  }
  return { setLight, castle, ball, bucket, spade, grains };
}
