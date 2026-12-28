// The beach ball. It is a real sphere, worked out pixel by pixel, so it turns the way it rolls: along the beach, or towards you.
import { TILT } from './horizon';

type Rgb = readonly [number, number, number];
/** The panels go round in this order. The same colours are on the umbrella and the mat. */
const CREAM: Rgb = [246, 238, 220], PANELS: Rgb[] = [[222, 58, 48], CREAM, [18, 152, 160], CREAM, [246, 178, 32], CREAM];
const DOWN = Math.asin(TILT), SIN = Math.sin(DOWN), COS = Math.cos(DOWN); // how steeply we look down on the beach
/** From where the light comes: high up, from the right and a little in front. */
const SUN = [0.5, 0.72, 0.48] as const;

export function createBall() {
  let w = 0.8, x = 0.12, y = 0.5, z = -0.31, drawn = ''; // which way up it is
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;

  /** Paints the ball `r` pixels large. */
  function paint(r: number, night: number) {
    const size = Math.ceil(r * 2) + 2, half = size / 2;
    canvas.width = canvas.height = size;
    const image = c.createImageData(size, size), d = image.data, soft = 1.2 / r;
    // The way back from the beach to the ball itself
    const m = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)] as const;
    const tint = [1 + (92 / 255 - 1) * night, 1 + (108 / 255 - 1) * night, 1 + (172 / 255 - 1) * night] as const;
    for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
      const px = (col + 0.5 - half) / r, py = (half - row - 0.5) / r, flat = Math.hypot(px, py), alpha = (1 - flat) * r + 0.5;
      if (alpha <= 0) continue;
      const pz = Math.sqrt(Math.max(0, 1 - flat * flat)), up = py * COS + pz * SIN, near = pz * COS - py * SIN;
      const a = m[0] * px + m[1] * up + m[2] * near, b = m[3] * px + m[4] * up + m[5] * near;
      // Which panel, and how far it is to the seam
      const round = Math.hypot(a, b), turn = ((Math.atan2(b, a) / (Math.PI / 3)) + 6) % 6, at = Math.floor(turn), part = turn - at, seam = Math.min(part, 1 - part) * (Math.PI / 3) * round;
      const one = PANELS[at % 6]!, two = PANELS[(at + (part < 0.5 ? 5 : 1)) % 6]!, share = 0.5 + 0.5 * Math.min(1, seam / soft), cap = Math.max(0, Math.min(1, (0.2 - round) / soft + 0.5));
      const groove = 1 - 0.2 * Math.max(0, 1 - seam / 0.035) * (1 - cap) - 0.16 * Math.max(0, 1 - Math.abs(round - 0.2) / 0.03);
      // Sunlight, the sky above, light thrown up by the sand, and the shine of the plastic
      const light = Math.max(0, px * SUN[0] + up * SUN[1] + near * SUN[2]), sky = 0.5 + 0.5 * up, under = Math.max(0, -up);
      const shine = Math.max(0, 2 * light * (near * COS + up * SIN) - (SUN[2] * COS + SUN[1] * SIN)) ** 70 * 0.85, edge = (1 - pz) ** 3 * (0.12 + 0.3 * sky);
      const through = 0.16 * (1 - light), i = (row * size + col) * 4; // the plastic is thin, so its dark side glows a little
      for (let k = 0; k < 3; k++) {
        const own = (one[k]! * share + two[k]! * (1 - share)) * (1 - cap) + CREAM[k]! * cap, warm = k === 0 ? 1 : k === 1 ? 0.84 : 0.62, cool = k === 2 ? 1.06 : 0.96;
        const v = own * groove * (0.44 * light + 0.66 * sky * cool + 0.62 * under * warm + through) + 255 * (shine + edge * (k === 2 ? 0.95 : 0.85));
        d[i + k] = Math.min(255, v) * tint[k]!;
      }
      d[i + 3] = Math.min(1, alpha) * 255;
    }
    c.putImageData(image, 0, 0);
  }

  return {
    /** Rolls it over the ground: `along` to the right and `closer` towards us, both as shares of its radius. */
    roll(along: number, closer: number) {
      const far = Math.hypot(along, closer);
      if (far < 1e-5) return;
      const s = Math.sin(far / 2) / far, q = Math.cos(far / 2), i = closer * s, k = -along * s;
      const next = [q * w - i * x - k * z, q * x + i * w - k * y, q * y - i * z + k * x, q * z + i * y + k * w], long = Math.hypot(...next);
      [w, x, y, z] = next.map((n) => n / long) as [number, number, number, number];
    },
    /** Draws it standing on the point given. `flat` is how far it is squashed by its fall, 0 to 1. */
    draw(on: CanvasRenderingContext2D, px: number, py: number, r: number, night: number, flat = 0) {
      const sharp = Math.min(3, on.getTransform().a || 1), key = [w, x, y, z, night].map((n) => n.toFixed(3)).join() + Math.round(r * sharp * 4);
      if (key !== drawn) { paint(r * sharp, night); drawn = key; }
      const wide = (canvas.width / sharp) * (1 + 0.1 * flat), tall = (canvas.height / sharp) * (1 - 0.16 * flat);
      on.drawImage(canvas, px - wide / 2, py - tall, wide, tall);
    },
  };
}
