// The sand as a grid of heights. It can be dug, heaped and raked, and slides until it lies at rest.

const CELL = 4, LOW = -24, HIGH = 98;
/** Neighbours to slide towards: across, down, and both diagonals, with how steep each may get. */
const SLIDES = [[1, 0, 2.5], [0, 1, 4.0], [1, 1, 4.7], [-1, 1, 4.7]] as const;

export type Sand = ReturnType<typeof createSand>;

export function createSand(width: number, top: number, bottom: number) {
  const cols = Math.ceil(width / CELL), rows = Math.ceil((bottom - top) / CELL);
  const high = new Float32Array(cols * rows), fresh = new Float32Array(cols * rows);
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
    /** How much is heaped above the flat around a point. */
    heap(x: number, y: number, r: number) {
      let sum = 0;
      each(x, y, r, (i) => { sum += Math.max(0, high[i]!); });
      return sum;
    },
    /** Flattens a heap, leaving a little of it. */
    level(x: number, y: number, r: number, keep: number) {
      each(x, y, r, (i) => { if (high[i]! > 0) high[i]! *= keep; });
      wake();
    },
    /** Water smooths everything down to a line. */
    wash(line: number, amount: number) {
      const end = Math.min(rows, Math.ceil((line - top) / CELL)) * cols;
      let any = false;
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
            const b = a + dx + dy * cols, gap = high[a]! - high[b]!, most = steep * grip[a]!;
            const move = gap > most ? (gap - most) * 0.22 : gap < -most ? (gap + most) * 0.22 : gap * 0.006;
            high[a]! -= move; high[b]! += move;
          }
        }
      }
      // Wind slowly fills the hollows, and fresh sand dries
      sinceHeal += dt;
      if (sinceHeal < 0.25) return;
      const fill = 1 - sinceHeal * 0.018, dry = 1 - sinceHeal * 0.22;
      sinceHeal = 0;
      for (let i = 0; i < high.length; i++) {
        if (high[i]! < 0) { high[i] = high[i]! > -0.15 ? 0 : high[i]! * fill; changed = true; }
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
        const across = high[i < cols - 1 ? a + 1 : a]! - high[i > 0 ? a - 1 : a]!;
        const down = high[j < rows - 1 ? a + cols : a]! - high[j > 0 ? a - cols : a]!;
        bytes[a * 4] = ((h - LOW) / 124) * 255 + 0.5;
        bytes[a * 4 + 1] = slope(across / (2 * CELL)) + 0.5;
        bytes[a * 4 + 2] = slope(down / (2 * CELL)) + 0.5;
        bytes[a * 4 + 3] = fresh[a]! * 255;
      }
      this.peak = peak;
      return bytes;
    },
    /** For a repaint after the drawing surface was lost or resized. */
    touch() { changed = true; },
  };
}
