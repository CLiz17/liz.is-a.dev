// The sand as a grid of heights. It can be dug, heaped and raked, and slides until it lies at rest.

const CELL = 4, LOW = -24, HIGH = 98;
/** Neighbours to slide towards: across, down, and both diagonals, with how steep each may get. */
const SLIDES = [[1, 0, 3.0], [0, 1, 4.8], [1, 1, 5.6], [-1, 1, 5.6]] as const;

export type Sand = ReturnType<typeof createSand>;

export function createSand(width: number, top: number, bottom: number) {
  const cols = Math.ceil(width / CELL), rows = Math.ceil((bottom - top) / CELL);
  const high = new Float32Array(cols * rows), fresh = new Float32Array(cols * rows);
  // How damp water has left it
  const damp = new Float32Array(cols * rows);
  let wet = false;
  // Uneven grip, so heaps come out lumpy rather than as perfect cones
  const grip = Float32Array.from(high, () => 0.86 + Math.random() * 0.28);
  const bytes = new Uint8Array(cols * rows * 4);
  let restless = 0, changed = true, sinceHeal = 0;

  function each(x: number, y: number, r: number, visit: (i: number, k: number) => void) {
    // Things on the ground look flatter than they are wide
    const cx = x / CELL, cy = (y - top) / CELL, rx = r / CELL, ry = rx * 0.6;
    for (let j = Math.max(0, Math.ceil(cy - ry)); j <= Math.min(rows - 1, cy + ry); j++) {
      for (let i = Math.max(0, Math.ceil(cx - rx)); i <= Math.min(cols - 1, cx + rx); i++) {
        const k = 1 - ((i - cx) / rx) ** 2 - ((j - cy) / ry) ** 2;
        if (k > 0) visit(j * cols + i, k);
      }
    }
  }
  const wake = () => { restless = 90; changed = true; };

  return {
    cols, rows, top, peak: 0,
    /** Takes sand away down to `floor`, and returns how much came out. */
    dig(x: number, y: number, r: number, floor: number) {
      let got = 0;
      each(x, y, r, (i, k) => {
        const to = floor * Math.min(1, k * 1.6);
        if (high[i]! > to) { got += high[i]! - to; high[i] = to; fresh[i] = 1; }
      });
      if (got > 0) wake();
      return got;
    },
    /** Pours sand on, in a mound. */
    pour(x: number, y: number, r: number, amount: number) {
      let share = 0;
      each(x, y, r, (_, k) => { share += k; });
      if (share === 0) return;
      each(x, y, r, (i, k) => { high[i] = Math.min(HIGH, high[i]! + (amount * k) / share); fresh[i] = 1; });
      wake();
    },
    /** Water sinks straight in and leaves the sand damp. */
    soak(x: number, y: number, r: number, amount: number) {
      each(x, y, r, (i, k) => { damp[i] = Math.min(1, damp[i]! + amount * Math.min(1, k * 2)); });
      wet = changed = true;
    },
    /** How high the sand is heaped at a point. */
    at(x: number, y: number) {
      const i = Math.round(x / CELL), j = Math.round((y - top) / CELL);
      return i < 0 || j < 0 || i >= cols || j >= rows ? 0 : Math.max(0, high[j * cols + i]!);
    },
    /** The ground beneath what is seen at a point: the top of a heap, if one stands there. */
    under(x: number, y: number) {
      let best = 3, ground = y;
      for (let g = y - 6; g <= Math.min(bottom, y + HIGH); g += CELL) { const h = this.at(x, g); if (h > best && g - h <= y + 6) { best = h; ground = g; } }
      return ground;
    },
    /** Presses the sand flat under something laid on it. */
    press(x: number, y: number, r: number) {
      each(x, y, r, (i, k) => { high[i]! *= 1 - Math.min(1, k * 3); });
      wake();
    },
    /** Water smooths everything down to a line. */
    wash(line: number, amount: number) {
      const end = Math.min(rows, Math.ceil((line - top) / CELL)) * cols;
      let any = false;
      if (wet) for (let i = 0; i < end; i++) damp[i]! *= 1 - amount;
      for (let i = 0; i < end; i++) if (high[i] !== 0) { high[i] = Math.abs(high[i]!) < 0.2 ? 0 : high[i]! * (1 - amount); any = true; }
      if (any) changed = true;
    },
    settle(dt: number) {
      if (restless > 0) {
        restless--; changed = true;
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          const a = j * cols + i;
          for (const [dx, dy, steep] of SLIDES) {
            const x = i + dx;
            if (x < 0 || x >= cols || j + dy >= rows) continue;
            const b = a + dx + dy * cols, gap = high[a]! - high[b]!, most = steep * grip[a]! * (1 + damp[a]! * 1.3); // damp sand holds together
            const move = gap > most ? (gap - most) * 0.22 : gap < -most ? (gap + most) * 0.22 : gap * 0.0015;
            high[a]! -= move; high[b]! += move;
          }
        }
      }
      // Wind slowly fills the hollows, and fresh sand dries
      sinceHeal += dt;
      if (sinceHeal < 0.25) return;
      const fill = 1 - sinceHeal * 0.018, slow = 1 - sinceHeal * 0.004, dry = 1 - sinceHeal * 0.22;
      sinceHeal = 0;
      const drier = (wet ? 1 : 0) * 0.25 / 40;
      wet = false;
      for (let i = 0; i < high.length; i++) {
        if (damp[i]! > 0) { damp[i] = Math.max(0, damp[i]! - drier); wet = changed = true; }
        if (high[i]! < 0) { high[i] = high[i]! > -0.15 ? 0 : high[i]! * (high[i]! > -3.5 ? fill : slow); changed = true; }
        if (fresh[i]! > 0) { fresh[i] = fresh[i]! < 0.02 ? 0 : fresh[i]! * dry; changed = true; }
      }
    },
    /** Height and slope for the shader, or null when nothing has moved. */
    pixels() {
      if (!changed) return null;
      changed = false;
      let peak = 0;
      const slope = (v: number) => Math.max(0, Math.min(255, (v / 2.5 + 0.5) * 255));
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const a = j * cols + i, h = Math.max(LOW, high[a]!);
        if (h > peak) peak = h;
        const e = i < cols - 1 ? a + 1 : a, w = i > 0 ? a - 1 : a, n = j > 0 ? a - cols : a, f = j < rows - 1 ? a + cols : a;
        const across = high[e]! - high[w]!;
        const down = high[f]! - high[n]!;
        bytes[a * 4] = ((h - LOW) / 124) * 255 + 0.5;
        bytes[a * 4 + 1] = slope(across / (2 * CELL)) + 0.5;
        bytes[a * 4 + 2] = slope(down / (2 * CELL)) + 0.5;
        // One channel for both: freshly moved, then damp
        bytes[a * 4 + 3] = 255 * (damp[a]! > 0 ? 0.2 + 0.8 * damp[a]! : fresh[a]! * 0.2);
      }
      this.peak = peak;
      return bytes;
    },
    /** For a repaint after the drawing surface was lost or resized. */
    touch() { changed = true; },
  };
}
