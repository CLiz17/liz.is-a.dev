// What is drawn on top of the sand: castles, the ball of sand in your hand, and two toys.
// Kept to plain shapes, so the sand itself does the talking.
import { show } from './pictures';

/** Positions are fractions of the beach, so a castle keeps its place when the window changes size. */
export const KINDS = ['keep', 'spires', 'fort', 'drip'] as const;
export interface Castle { u: number; v: number; stage: number; kind: (typeof KINDS)[number]; worn?: boolean }
export const TALLEST = 4;

/** `horizon` and `shore` are where the sea ends and begins, in pixels from the top. */
export interface Ground { width: number; top: number; bottom: number; unit: number; horizon: number; shore: number }
/** How a castle looks right now: `grow` per stage (0 to 1), and `sink` as the tide takes it. */
export interface Pose { grow: (stage: number) => number; sink: number }

type Rgb = [number, number, number];
const mix = (a: Rgb, b: Rgb, k: number) => a.map((v, i) => v + (b[i]! - v) * k) as Rgb;
const css = (c: Rgb, alpha = 1) => `rgb(${c.map((v) => Math.round(v)).join(' ')} / ${alpha})`;

/** How small things look out at sea: 1 at the water's edge, and about a tenth of that beside the boats. */
export const farOut = (g: Ground, y: number) => Math.min(1, Math.max(0.12, (y - g.horizon) / (g.shore - g.horizon))) ** 1.8;
export const place = (g: Ground, u: number, v: number) => {
  const y = g.top + v * (g.bottom - g.top);
  return { x: u * g.width, y, s: g.unit * (0.72 + 0.38 * v) * farOut(g, y) };
};
export const castleHeight = (k: Castle, s: number) => (k.stage > 1 ? { keep: 104, fort: 100, spires: 120, drip: 106 } : { keep: 62, fort: 52, spires: 78, drip: 70 })[k.kind] * s;
export const castleWidth = (k: Castle, s: number) => (k.stage > 2 ? 190 : 78) * s;

/** Dots that match the grains drawn on the beach, laid over everything made of sand. */
function makeGrain(c: CanvasRenderingContext2D) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 320;
  const t = tile.getContext('2d')!;
  t.scale(2, 2);
  for (let i = 0; i < 5200; i++) {
    t.fillStyle = Math.random() < 0.68 ? 'rgb(120 66 30 / .2)' : 'rgb(255 246 220 / .3)';
    t.beginPath(); t.arc(Math.random() * 160, Math.random() * 160, 0.3 + Math.random() * 0.4, 0, 7); t.fill();
  }
  const pattern = c.createPattern(tile, 'repeat')!;
  pattern.setTransform(new DOMMatrix().scale(0.5));
  return pattern;
}

export function createPainter(c: CanvasRenderingContext2D) {
  const grain = makeGrain(c);
  let night = 0, time = 0, wet = 0, damp = 0; // how deep in water what is being drawn stands, and how wet the sand at its foot is, 0 to 1
  let dark: Rgb, mid: Rgb, light: Rgb;

  function setLight(n: number, t: number) {
    night = n; time = t;
    // The same tones as the sand in scene.ts
    dark = mix([205, 158, 104], [17, 20, 40], n);
    mid = mix([236, 203, 148], [33, 38, 64], n);
    light = mix([250, 226, 178], [56, 65, 102], n);
  }
  /** Shade on the left, running into light on the right. */
  const bands = (x0: number, x1: number, a: Rgb, b: Rgb, d: Rgb) => {
    const g = c.createLinearGradient(x0, 0, x1, 0);
    for (const [at, tone] of [[0, a], [0.42, b], [0.8, d], [1, b]] as const) g.addColorStop(at, css(tone));
    return g;
  };
  /** Fills the current path with colour, then with grain. */
  const sand = (fill: string | CanvasGradient) => { c.fillStyle = fill; c.fill(); c.save(); c.globalAlpha *= 1 - night * 0.6; c.fillStyle = grain; c.fill(); c.restore(); };
  const shade = (a: number) => `rgb(${night > 0.5 ? '5 7 20' : '92 54 28'} / ${a})`;

  /** A soft shadow on the ground, darkest in the middle. */
  function shadow(x: number, y: number, rx: number, ry: number, alpha = 0.3) {
    if (rx <= 0 || ry <= 0) return;
    alpha *= 1 - 0.7 * wet; // light spreads under water
    c.save(); c.translate(x, y); c.scale(rx * 1.3, ry * 1.45);
    const g = c.createRadialGradient(0, 0, 0.1, 0, 0, 1);
    g.addColorStop(0, shade(alpha * 1.5)); g.addColorStop(0.5, shade(alpha * 0.95)); g.addColorStop(0.8, shade(alpha * 0.28)); g.addColorStop(1, shade(0));
    c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
  }

  /** Sand pushed up against the front of something that has sunk in a little. */
  function bed(x: number, y: number, w: number, h: number) {
    c.beginPath(); c.moveTo(x - w, y + h * 0.35);
    c.quadraticCurveTo(x - w * 0.72, y - h * 0.75, x - w * 0.34, y - h * 0.4); c.quadraticCurveTo(x, y - h * 0.95, x + w * 0.4, y - h * 0.45); c.quadraticCurveTo(x + w * 0.76, y - h * 0.85, x + w, y + h * 0.35);
    c.quadraticCurveTo(x, y + h * 1.1, x - w, y + h * 0.35); sand(bands(x - w, x + w, soak(dark), soak(mid), soak(light)));
  }
  const soak = (tone: Rgb) => mix(tone, mix([188, 148, 104], [16, 24, 46], night), damp * 0.75);

  /** Loose sand round the foot of a castle, thinning out into the beach, so it rises from the ground without an edge. */
  function skirt(x: number, y: number, w: number, h: number, k: number) {
    if (k <= 0) return;
    for (const [dx, dy, rx, ry, a] of [[0, 0, 1, 1, 0.95], [-0.62, -0.1, 0.5, 0.8, 0.8], [0.58, 0.05, 0.55, 0.85, 0.85]] as const) {
      c.save(); c.globalAlpha *= a * k; c.translate(x + dx * w, y + dy * h); c.scale(rx * w, ry * h);
      const g = c.createRadialGradient(0.1, -0.1, 0.1, 0, 0, 1), tone = soak(mix(mid, light, 0.35)), around = soak(mid);
      g.addColorStop(0, css(tone)); g.addColorStop(0.5, css(around, 0.8)); g.addColorStop(1, css(around, 0));
      c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
    }
  }

  /** The parts a castle is made of, each `w` wide and `h` tall: a round tower, a square one, one with a pointed roof, and dripped sand. */
  const part = (name: 'keep' | 'block' | 'spire' | 'drip', full: number) => (x: number, y: number, w: number, h: number) => { if (h >= 1) show(c, name, x, y, w, night, 1, h / (w * full)); };
  const drum = part('keep', 0.8), block = part('block', 0.62), spire = part('spire', 1.32), drip = part('drip', 1.22);

  function door(x: number, y: number, w: number, h: number) {
    const arch = (grow: number) => { c.beginPath(); c.moveTo(x - w - grow, y); c.lineTo(x - w - grow, y - h); c.arc(x, y - h, w + grow, Math.PI, 0); c.lineTo(x + w + grow, y); c.closePath(); };
    arch(w * 0.16); c.fillStyle = css(mix([236, 200, 146], [58, 66, 104], night), 0.55); c.fill();
    const g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, css(mix([58, 32, 16], [5, 6, 15], night))); g.addColorStop(1, css(mix([124, 78, 44], [15, 18, 38], night)));
    arch(0); c.fillStyle = g; c.fill();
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
      show(c, 'wall', (x + far) / 2, y + 4 * s, side, night, 1, h / (side * 0.4));
    } };
    const x0 = x;
    let top = 0;
    if (k.kind === 'fort') {
      // The tall keep stands behind a broad square front
      if (g2) block(x + 9 * s, y - 34 * s * g1, 40 * s, 56 * s * g2);
      walls(20);
      block(x, y, 88 * s, 42 * s * g1);
      if (g2 > 0.8) door(x + 9 * s, y - 68 * s, 3 * s, 7 * s);
      if (g3) for (const d of sides) block(x + d * side, y + 6 * s, 36 * s, 44 * s * g3);
      top = 34 * g1 + 56 * g2 + 3; x += 9 * s;
    } else if (k.kind === 'spires') {
      if (g2) spire(x - 13 * s, y - 24 * s * g1, 38 * s, 94 * s * g2);
      walls(17);
      spire(x + (g2 ? 6 * s : 0), y, 62 * s, 78 * s * g1);
      if (g3) for (const d of sides) spire(x + d * side, y + 6 * s, 34 * s, (d < 0 ? 54 : 64) * s * g3);
      top = 24 * g1 + 94 * g2; x -= 13 * s;
    } else if (k.kind === 'drip') {
      if (g2) drip(x + 17 * s, y - 2 * s, 54 * s, 104 * s * g2);
      if (g3) { drip(x - side * 0.86, y + 4 * s, 46 * s, 50 * s * g3); drip(x + side, y + 5 * s, 42 * s, 66 * s * g3); }
      drip(x - 6 * s, y + 3 * s, 78 * s, 68 * s * g1);
      top = 98 * g2; x += 20 * s;
    } else {
      const h = 54 * s * g1;
      walls(23);
      drum(x, y, 78 * s, h);
      if (g2) drum(x, y - h + 1 * s, 47 * s, 44 * s * g2);
      if (g3) for (const d of sides) drum(x + d * side, y + 6 * s, 44 * s, 38 * s * g3);
      top = 54 * g1 + 42 * g2;
    }
    for (const d of g3 ? [-1, 0, 1] : [0]) skirt(x0 + d * side, y + (d ? 19 : k.kind === 'fort' ? 17 : 20) * s, (d ? 32 : k.kind === 'fort' ? 58 : 50) * s, 8 * s, keep * (d ? g3 : g1));
    if (g1 > 0.8) {
      const at = x + { keep: 0, fort: -9, spires: g2 ? 19 : 13, drip: -26 }[k.kind] * s;
      door(at, y + (k.kind === 'fort' ? 6 : 10) * s, (k.kind === 'fort' ? 10 : k.kind === 'keep' ? 8 : 7) * s, (k.kind === 'drip' ? 13 : 17) * s);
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

  /** A big striped umbrella. `lean` tips it. */
  function umbrella(x: number, y: number, s: number, lean: number, held: boolean) {
    c.save(); c.translate(x, y); c.rotate(0.05 + lean); show(c, 'umbrella', 0, 0, s, night); c.restore();
    if (!held) bed(x, y + 1 * s, 22 * s, 9 * s);
  }
  /** The shade an umbrella throws, which lies under everything else. */
  const shadeOf = (x: number, y: number, s: number) => shadow(x - 78 * s, y + 8 * s, 150 * s, 30 * s, 0.3 - night * 0.05);

  /** `full` is how much sand it carries, 0 to 1, and `water` how much water. Over a castle it casts no shadow on the ground. */
  function bucket(x: number, y: number, s: number, full: number, up = 0, tip = 0, over = false, water = 0, contents?: (s: number) => void) {
    if (!over) shadow(x - 9 * s, y + 1 * s, 27 * s, 6.5 * s, 0.38);
    c.save(); c.translate(x, y - up - 20 * s); c.rotate(tip); c.translate(0, 20 * s);
    show(c, 'bucket', 0, 0, s, night);
    if (water > 0.04) {
      c.beginPath(); c.ellipse(0, -37 * s, (12 + 6 * water) * s, (5 + 2.4 * water) * s, 0, 0, 7); c.fillStyle = css(mix([92, 204, 208], [26, 116, 156], night)); c.fill();
      c.beginPath(); c.ellipse(5 * s, -39 * s, 6 * s, 1.4 * s, 0, 0, 7); c.fillStyle = css(mix([226, 250, 244], [120, 220, 235], night)); c.fill();
    } else if (full > 0.04) {
      // The sand climbs up inside, and heaps over the rim when the bucket is full
      const wide = (11 + 6.6 * Math.min(1, full * 1.6)) * s, heap = Math.max(0, full - 0.45) * 16 * s;
      c.beginPath(); c.ellipse(0, -37.4 * s, wide, 7.4 * s, 0, 0, Math.PI); c.ellipse(0, -37.4 * s, wide, 6.6 * s + heap, 0, Math.PI, 0); c.closePath();
      sand(bands(-wide, wide, dark, mid, light));
    }
    if (contents) {
      // What has been collected shows over the rim, and the front of the bucket hides the rest
      c.beginPath(); c.rect(-60 * s, -160 * s, 120 * s, 122.4 * s); c.ellipse(0, -37.6 * s, 18.6 * s, 7.8 * s, 0, 0, Math.PI); c.clip();
      c.translate(0, -36.6 * s - (water > 0.04 ? 0 : Math.max(0, full - 0.45) * 10 * s)); contents(s);
    }
    c.restore();
  }

  /** Stuck upright in the sand, or leaning over in the hand with its blade at the point. */
  function spade(x: number, y: number, s: number, held: boolean, up = 0) {
    shadow(x - 12 * s, y + 1 * s, (held ? 15 : 21) * s, (held ? 4 : 5) * s, held ? 0.28 : 0.38);
    c.save(); c.translate(x, y - up); c.rotate(held ? 0.5 : 0.16); show(c, 'spade', 0, held ? 0 : 8 * s, s, night); c.restore();
    if (!held) bed(x, y + 3 * s, 18 * s, 8 * s);
  }

  /** Draws something with its top broken off, `h` above its foot. */
  function worn(x: number, y: number, h: number, w: number, draw: () => void) {
    c.save(); c.beginPath(); c.moveTo(x - w, y + w);
    [0.05, -0.06, 0.1, -0.04, 0.16, 0.02, -0.1, 0.06, -0.02].forEach((d, i) => c.lineTo(x + w * (i / 8 - 0.5) * 1.15, y - h * (1 + d * 1.6)));
    c.lineTo(x + w, y + w); c.closePath(); c.clip(); draw(); c.restore();
  }

  /** A striped mat, lying flat. */
  function mat(x: number, y: number, s: number, held: boolean) {
    if (held) shadow(x - 8 * s, y + 18 * s, 74 * s, 19 * s, 0.25);
    show(c, 'mat', x, y, s, night);
  }

  /** A rake, standing on its teeth. */
  function rake(x: number, y: number, s: number, held: boolean, up = 0) {
    shadow(x - (held ? 6 : 12) * s, y + 1 * s, 26 * s, 5 * s, held ? 0.24 : 0.34);
    c.save(); c.translate(x, y - up); c.rotate(held ? 0.12 : -0.1); show(c, 'rake', 0, 2 * s, s, night); c.restore();
  }

  /** A flat trowel with a handle along its back. */
  const trowel = (x: number, y: number, s: number) => show(c, 'trowel', x, y, s, night);

  /** Loose grains in the air, and drops of water. */
  function grains(list: { x: number; y: number; up: number; size: number; tone: number }[]) {
    const tones = [dark, mid, light, mix([120, 206, 214], [70, 170, 205], night)].map((t) => css(t));
    for (const g of list) { c.fillStyle = tones[g.tone]!; c.fillRect(g.x, g.y - g.up, g.size, g.size); }
  }
  return { setLight, setWet: (k: number, d = k) => { wet = k; damp = d; }, castle, worn, bucket, spade, umbrella, shadeOf, mat, rake, trowel, shadow, bed, grains };
}
