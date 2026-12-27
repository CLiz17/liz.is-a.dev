// What is drawn on top of the sand: castles, the ball of sand in your hand, and two toys.
// Kept to plain shapes, so the sand itself does the talking.

/** Positions are fractions of the beach, so a castle keeps its place when the window changes size. */
export const KINDS = ['keep', 'spires', 'fort', 'drip'] as const;
export interface Castle { u: number; v: number; stage: number; kind: (typeof KINDS)[number]; worn?: boolean }
export const TALLEST = 4;

/** What the mould can turn out, with how tall each is. */
export const MOULDS = ['block', 'round', 'cone', 'gate', 'dome', 'star'] as const;
export type Shape = (typeof MOULDS)[number];
export const TALL = { block: 40, round: 42, cone: 54, gate: 50, dome: 30, star: 15 } as const;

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
export const castleHeight = (k: Castle, s: number) => (k.stage > 1 ? { keep: 104, fort: 100, spires: 120, drip: 106 } : { keep: 62, fort: 52, spires: 78, drip: 70 })[k.kind] * s;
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
  let dark: Rgb, mid: Rgb, light: Rgb, smooth = false;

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
  const sand = (fill: string | CanvasGradient) => { c.fillStyle = fill; c.fill(); if (smooth) return; c.save(); c.globalAlpha *= 1 - night * 0.6; c.fillStyle = grain; c.fill(); c.restore(); };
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
    if (notch > 0) for (let i = 0; i < 4; i++) {
      const a = Math.PI * (0.94 - i * 0.293), bx = x + Math.cos(a) * top * 0.43, by = y - h + Math.sin(a) * lid * 0.8, bw = top * 0.17;
      c.beginPath(); c.roundRect(bx - bw / 2, by - notch, bw, notch + 2, [notch * 0.3, notch * 0.3, 0, 0]);
      sand(css(mix(mid, i > 1 ? light : dark, i > 1 ? 0.55 : 0.25)));
    }
  }

  /** A square block of sand with teeth along the top. */
  function block(x: number, y: number, w: number, h: number, notch: number) {
    if (h < 1) return;
    const top = w * 0.94, lid = w * 0.09;
    c.beginPath(); c.moveTo(x - top / 2, y - h); c.lineTo(x - w / 2, y); c.quadraticCurveTo(x, y + w * 0.09, x + w / 2, y); c.lineTo(x + top / 2, y - h); c.closePath();
    sand(across(x - w / 2, x + w / 2));
    c.beginPath(); c.moveTo(x - top / 2, y - h); c.lineTo(x - top * 0.42, y - h - lid); c.lineTo(x + top * 0.42, y - h - lid); c.lineTo(x + top / 2, y - h); c.closePath();
    sand(css(mix(mid, light, 0.6)));
    if (notch > 0) for (let i = 0; i < 4; i++) {
      const bw = top * 0.17, bx = x - top / 2 + i * ((top - bw) / 3);
      c.beginPath(); c.roundRect(bx, y - h - notch, bw, notch + 2, [notch * 0.25, notch * 0.25, 0, 0]);
      sand(css(mix(mid, i > 1 ? light : dark, i > 1 ? 0.55 : 0.25)));
    }
  }

  /** A round tower under a pointed roof. */
  function spire(x: number, y: number, w: number, h: number, roof: number) {
    if (h < 1) return;
    drum(x, y, w, h, 0);
    const eave = w * 0.52, at = y - h + w * 0.03;
    c.beginPath(); c.moveTo(x, at - roof);
    c.quadraticCurveTo(x + eave * 0.36, at - roof * 0.42, x + eave, at); c.ellipse(x, at, eave, w * 0.1, 0, 0, Math.PI); c.quadraticCurveTo(x - eave * 0.36, at - roof * 0.42, x, at - roof); c.closePath();
    sand(bands(x - eave, x + eave, mix(dark, [120, 76, 44], 0.3 * (1 - night)), mix(mid, dark, 0.45), mix(mid, light, 0.5)));
  }

  /** Wet sand dripped from the fingers: lumps piled into a crooked point. */
  function drip(x: number, y: number, w: number, h: number, lean: number) {
    if (h < 1) return;
    const lumps = 9;
    for (let i = 0; i < lumps; i++) {
      const k = i / (lumps - 1), r = (w / 2) * (1 - k) ** 0.8 + w * 0.05, ry = Math.max(r * 0.42, h * 0.085);
      const lx = x + Math.sin(i * 2.4 + lean) * w * 0.05 * (1 - k * 0.4) + lean * k * w * 0.06;
      c.beginPath(); c.ellipse(lx, y - h * k * 0.94 - ry * 0.3, r, ry, 0, 0, 7);
      sand(across(lx - r, lx + r));
    }
  }

  function door(x: number, y: number, w: number, h: number) {
    c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w, y - h); c.arc(x, y - h, w, Math.PI, 0); c.lineTo(x + w, y);
    c.closePath(); c.fillStyle = css(mix([150, 98, 62], [9, 11, 24], night)); c.fill();
  }

  function castle(k: Castle, x: number, y: number, s: number, pose: Pose) {
    const keep = 1 - pose.sink, grow = (n: number) => (k.stage >= n ? pose.grow(n) * keep : 0);
    const g1 = grow(1), g2 = grow(2), g3 = grow(3), sides = [-1, 1] as const, side = 68 * s;
    c.globalAlpha = 1 - pose.sink ** 2;
    shadow(x - 22 * s, y + 3 * s, (52 + 48 * g3) * s, 15 * s, 0.42 * keep);
    /** A low wall out to the towers on either side. */
    const walls = (tall: number) => { for (const d of sides) {
      const far = x + d * side, h = tall * s * g3;
      if (h < 1) continue;
      c.beginPath(); c.moveTo(x, y - h); c.lineTo(far, y - h); c.lineTo(far, y + 6 * s); c.lineTo(x, y + 6 * s); c.closePath();
      sand(css(mix(mid, d > 0 ? light : dark, 0.25)));
    } };
    let top = 0;
    if (k.kind === 'fort') {
      // The tall keep stands behind a broad square front
      if (g2) block(x + 9 * s, y - 34 * s * g1, 40 * s, 56 * s * g2, 8 * s * g2);
      walls(20);
      block(x, y, 88 * s, 42 * s * g1, 9 * s * g1);
      if (g2 > 0.8) door(x + 9 * s, y - 68 * s, 3 * s, 7 * s);
      if (g3) for (const d of sides) block(x + d * side, y + 6 * s, 36 * s, 44 * s * g3, 7 * s * g3);
      top = 34 * g1 + 56 * g2 + 3; x += 9 * s;
    } else if (k.kind === 'spires') {
      if (g2) spire(x - 13 * s, y - 24 * s * g1, 36 * s, 58 * s * g2, 38 * s * g2);
      walls(17);
      spire(x + (g2 ? 6 * s : 0), y, 60 * s, 42 * s * g1, 36 * s * g1);
      if (g3) for (const d of sides) spire(x + d * side, y + 6 * s, 32 * s, (d < 0 ? 28 : 38) * s * g3, 26 * s * g3);
      top = 24 * g1 + 94 * g2; x -= 13 * s;
    } else if (k.kind === 'drip') {
      if (g2) drip(x + 17 * s, y - 2 * s, 54 * s, 104 * s * g2, 1);
      if (g3) { drip(x - side * 0.86, y + 4 * s, 46 * s, 50 * s * g3, 1); drip(x + side, y + 5 * s, 42 * s, 66 * s * g3, -1); }
      drip(x - 6 * s, y + 3 * s, 78 * s, 68 * s * g1, -1);
      top = 98 * g2; x += 20 * s;
    } else {
      const h = 54 * s * g1;
      walls(23);
      drum(x, y, 78 * s, h, 9 * s * g1);
      if (g2) drum(x, y - h + 1 * s, 47 * s, 44 * s * g2, 8 * s * g2);
      if (g3) for (const d of sides) drum(x + d * side, y + 6 * s, 44 * s, 38 * s * g3, 7 * s * g3);
      top = 54 * g1 + 42 * g2;
    }
    if (g1 > 0.8) {
      const at = x + { keep: 0, fort: -9, spires: g2 ? 19 : 13, drip: -26 }[k.kind] * s;
      door(at, y + (k.kind === 'fort' ? 3 : 8) * s, (k.kind === 'fort' ? 10 : k.kind === 'keep' ? 8 : 7) * s, (k.kind === 'drip' ? 13 : 17) * s);
    }
    if (k.stage > 3) flag(x, y - top * s, s * grow(4));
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

  /** A big striped umbrella. `lean` tips it as it is carried. */
  function umbrella(x: number, y: number, s: number, lean: number, held: boolean) {
    const tall = 270 * s, wide = 165 * s, deep = 78 * s, rim = -tall + deep;
    const red = mix([244, 116, 112], [140, 62, 92], night), cream = mix([255, 243, 214], [134, 146, 184], night);
    const wood = mix([240, 220, 184], [120, 132, 168], night), woodDeep = mix([206, 174, 128], [82, 92, 128], night);
    c.save(); c.translate(x, y); c.rotate(0.05 + lean);
    c.fillStyle = css(wood); c.fillRect(-3.4 * s, -tall, 6.8 * s, tall);
    c.fillStyle = css(woodDeep); c.fillRect(-3.4 * s, -tall, 2.6 * s, tall);
    // The edge hangs in shallow curves between the ribs, and stirs in the wind
    const ribs = 7, at = (i: number) => { const a = (i / ribs - 0.5) * Math.PI; return [Math.sin(a) * wide, rim + Math.cos(a) * 13 * s] as const; };
    const breeze = Math.sin(time * 1.7) * 1.5 * s;
    for (let i = 0; i < ribs; i++) {
      const [x0, y0] = at(i), [x1, y1] = at(i + 1), base = i % 2 ? cream : red;
      c.beginPath(); c.moveTo(0, -tall);
      c.bezierCurveTo(x0 * 0.55, -tall, x0, y0 - deep * 0.6, x0, y0);
      c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 13 * s + breeze * (i % 2 ? 1 : -1), x1, y1);
      c.bezierCurveTo(x1, y1 - deep * 0.6, x1 * 0.55, -tall, 0, -tall);
      c.closePath();
      c.fillStyle = css(i < 2 ? mix(base, dark, 0.45) : i > 3 && i < 6 ? mix(base, [255, 255, 255], 0.16 * (1 - night * 0.6)) : base); c.fill();
    }
    c.beginPath(); c.arc(0, -tall - 3 * s, 5 * s, 0, 7); c.fillStyle = css(wood); c.fill();
    c.restore();
    if (!held) {
      c.beginPath(); c.moveTo(x - 24 * s, y + 4 * s);
      c.quadraticCurveTo(x - 12 * s, y - 9 * s, x, y - 8 * s); c.quadraticCurveTo(x + 14 * s, y - 9 * s, x + 24 * s, y + 4 * s);
      c.quadraticCurveTo(x, y + 9 * s, x - 24 * s, y + 4 * s); sand(bands(x - 24 * s, x + 24 * s, dark, mid, light));
    }
  }
  /** The shade an umbrella throws, which lies under everything else. */
  const shadeOf = (x: number, y: number, s: number) => shadow(x - 78 * s, y + 8 * s, 150 * s, 30 * s, 0.3 - night * 0.05);

  /** `full` is how much sand it carries, 0 to 1, and `water` how much water. Over a castle it casts no shadow on the ground. */
  function bucket(x: number, y: number, s: number, full: number, up = 0, tip = 0, over = false, water = 0) {
    if (!over) shadow(x - 9 * s, y + 1 * s, 27 * s, 6.5 * s, 0.38);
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
    if (water > 0.04) {
      c.beginPath(); c.ellipse(0, -36.4 * s, (11 + 6 * water) * s, (2.4 + 1.4 * water) * s, 0, 0, 7); c.fillStyle = css(mix([92, 204, 208], [26, 116, 156], night)); c.fill();
      c.beginPath(); c.ellipse(4 * s, -37.2 * s, 6 * s, 1 * s, 0, 0, 7); c.fillStyle = css(mix([226, 250, 244], [120, 220, 235], night)); c.fill();
    } else if (full > 0.04) {
      // The sand climbs up inside, and heaps over the rim when the bucket is full
      const wide = (11 + 6.6 * Math.min(1, full * 1.6)) * s, heap = Math.max(0, full - 0.45) * 16 * s;
      c.beginPath(); c.ellipse(0, -36.4 * s, wide, 3.9 * s, 0, 0, Math.PI); c.ellipse(0, -36.4 * s, wide, 3.2 * s + heap, 0, Math.PI, 0); c.closePath();
      sand(bands(-wide, wide, dark, mid, light));
    }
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

  /** Draws something with its top broken off, `h` above its foot. */
  function worn(x: number, y: number, h: number, w: number, draw: () => void) {
    c.save(); c.beginPath(); c.moveTo(x - w, y + w);
    [0.05, -0.06, 0.1, -0.04, 0.16, 0.02, -0.1, 0.06, -0.02].forEach((d, i) => c.lineTo(x + w * (i / 8 - 0.5) * 1.15, y - h * (1 + d * 1.6)));
    c.lineTo(x + w, y + w); c.closePath(); c.clip(); draw(); c.restore();
  }

  /** One shape of packed sand, `h` tall. */
  function shape(kind: Shape, x: number, y: number, s: number) {
    const w = 52 * s, h = TALL[kind] * s;
    if (kind === 'block') block(x, y, w, h, 0);
    else if (kind === 'round') drum(x, y, w, h, 0);
    else if (kind === 'gate') { block(x, y, w * 1.15, h, 0); if (!smooth) door(x, y + 4 * s, 11 * s, 20 * s); }
    else if (kind === 'cone') {
      c.beginPath(); c.moveTo(x - 2.5 * s, y - h); c.quadraticCurveTo(x, y - h - 3 * s, x + 2.5 * s, y - h); c.lineTo(x + w * 0.52, y); c.ellipse(x, y, w * 0.52, w * 0.13, 0, 0, Math.PI); c.closePath();
      sand(across(x - w / 2, x + w / 2));
    } else if (kind === 'dome') {
      c.beginPath(); c.moveTo(x + w * 0.52, y); c.ellipse(x, y, w * 0.52, w * 0.13, 0, 0, Math.PI); c.ellipse(x, y, w * 0.52, h, 0, Math.PI, 0); c.closePath();
      sand(across(x - w / 2, x + w / 2));
    } else {
      // A star lying flat, drawn as a stack of outlines
      const outline = (up: number) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = w * (i % 2 ? 0.31 : 0.68); c.lineTo(x + Math.cos(a) * r, y - 6 * s - up + Math.sin(a) * r * 0.5); } c.closePath(); };
      const side = css(dark);
      c.lineJoin = 'round';
      for (let up = 0; up < h; up += 1.5) { outline(up); c.fillStyle = side; c.fill(); }
      outline(h); sand(css(mix(mid, light, 0.6)));
    }
  }
  /** The mould itself: the same shape in yellow, with sand showing round its foot as it fills. */
  function mould(kind: Shape, x: number, y: number, s: number, full: number, held: boolean) {
    shadow(x - 9 * s, y + (held ? 12 : 1) * s, 32 * s, 7 * s, held ? 0.22 : 0.38);
    if (full > 0.04) { c.beginPath(); c.ellipse(x, y + 1 * s, (22 + 10 * full) * s, (4 + 5 * full) * s, 0, 0, 7); sand(bands(x - 32 * s, x + 32 * s, dark, mid, light)); }
    const was = [dark, mid, light] as const;
    dark = mix([226, 160, 62], [84, 72, 84], night); mid = mix([250, 200, 92], [122, 108, 112], night); light = mix([255, 226, 144], [164, 150, 146], night);
    smooth = true; shape(kind, x, y, s); smooth = false;
    [dark, mid, light] = was;
  }

  /** A striped mat, lying flat. */
  function mat(x: number, y: number, s: number, held: boolean) {
    const half = 74 * s, deep = 19 * s, slant = 13 * s;
    const teal = mix([88, 186, 190], [44, 96, 126], night), cream = mix([255, 243, 214], [128, 140, 178], night);
    if (held) shadow(x - 8 * s, y + 18 * s, half, deep, 0.25);
    const strip = (a: number, b: number, up: number, tone: Rgb) => {
      c.beginPath(); c.moveTo(x + a * half + slant, y - deep - up); c.lineTo(x + b * half + slant, y - deep - up); c.lineTo(x + b * half - slant, y + deep - up); c.lineTo(x + a * half - slant, y + deep - up); c.closePath();
      c.fillStyle = css(tone); c.fill();
    };
    strip(-1.02, 1.02, -2.5 * s, mix(teal, [40, 60, 70], 0.4));
    for (let i = 0; i < 9; i++) strip(-1 + (i * 2) / 9, -1 + ((i + 1) * 2) / 9 + 0.004, 0, i % 2 ? cream : teal);
    c.strokeStyle = css(cream); c.lineWidth = 1.6 * s; c.lineCap = 'round'; c.beginPath();
    for (const d of [-1, 1]) for (let i = 0; i <= 7; i++) { const k = i / 7, px = x + d * half + slant * (1 - 2 * k), py = y - deep + 2 * deep * k; c.moveTo(px, py); c.lineTo(px + d * 6 * s, py + 1 * s); }
    c.stroke();
  }

  /** A rake, standing on its teeth. */
  function rake(x: number, y: number, s: number, held: boolean) {
    if (!held) shadow(x - 12 * s, y + 1 * s, 26 * s, 5 * s, 0.34);
    c.save(); c.translate(x, y); c.rotate(held ? 0.12 : -0.1);
    const body = mix([134, 116, 200], [92, 84, 150], night), deep = mix([102, 86, 168], [62, 58, 112], night), wood = mix([255, 243, 214], [150, 164, 200], night), woodDeep = mix([226, 200, 158], [104, 116, 154], night);
    c.fillStyle = css(wood); c.fillRect(-2.6 * s, -66 * s, 5.2 * s, 56 * s); c.fillStyle = css(woodDeep); c.fillRect(-2.6 * s, -66 * s, 1.9 * s, 56 * s);
    c.fillStyle = css(deep); for (let i = -2; i <= 2; i++) { c.beginPath(); c.roundRect(i * 9.5 * s - 1.8 * s, -10 * s, 3.6 * s, 12 * s, 1.6 * s); c.fill(); }
    c.fillStyle = css(body); c.beginPath(); c.roundRect(-23 * s, -15 * s, 46 * s, 8 * s, 3.5 * s); c.fill();
    c.beginPath(); c.roundRect(-4 * s, -72 * s, 8 * s, 12 * s, 3.5 * s); c.fill();
    c.restore();
  }

  /** Loose grains in the air, and drops of water. */
  function grains(list: { x: number; y: number; up: number; size: number; tone: number }[]) {
    const tones = [dark, mid, light, mix([120, 206, 214], [70, 170, 205], night)].map((t) => css(t));
    for (const g of list) { c.fillStyle = tones[g.tone]!; c.fillRect(g.x, g.y - g.up, g.size, g.size); }
  }
  return { setLight, castle, worn, bucket, spade, umbrella, shadeOf, shape, mould, mat, rake, shadow, grains };
}
