// The sand as a grid of heights. It can be dug and heaped, and slides until it lies at rest.

const CELL = 4, LOW = -24, HIGH = 98, DRY = 4; // seconds until poured water has dried
const FULL = 21, STAYS = 65; // how high water stands in a trench, and the seconds until the deepest part is dry
const START = 9, RISES = 11; // where it begins, down at the bottom, and how fast it comes up
/** Neighbours to slide towards: across, down, and both diagonals, with how steep each may get. */
const SLIDES = [[1, 0, 3.0], [0, 1, 4.8], [1, 1, 5.6], [-1, 1, 5.6]] as const;

/** How much each cell counts towards the edge of standing water, which makes the edge a smooth line. */
const ROUND = [0.1, 0.24, 0.32, 0.24, 0.1];

export type Sand = ReturnType<typeof createSand>;

export function createSand(width: number, top: number, bottom: number) {
  const cols = Math.ceil(width / CELL), rows = Math.ceil((bottom - top) / CELL);
  const high = new Float32Array(cols * rows), fresh = new Float32Array(cols * rows);
  // How damp water has left it
  const damp = new Float32Array(cols * rows);
  let wet = false;
  // Water standing in what has been dug, as its height above the lowest it can be, and how far it has still to run
  const pool = new Float32Array(cols * rows);
  const rising = new Uint8Array(cols * rows);
  let pools = false, flow: number[] = [], seen = new Set<number>(), left = 0;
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
    /** Lets water run into a trench near a point, over at most `cells`. Returns false if nothing is dug there. */
    flood(x: number, y: number, r: number, cells: number) {
      // Everything dug within reach of the splash takes water, the nearest first
      const near: [number, number][] = [];
      each(x, y, r, (i) => { if (high[i]! < -4.5) near.push([i, Math.hypot((i % cols) * CELL - x, Math.floor(i / cols) * CELL + top - y)]); });
      if (!near.length) return false;
      flow = near.sort((a, b) => a[1] - b[1]).map(([i]) => i); seen = new Set(flow); left = cells;
      return true;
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
      if (pools) for (let i = 0; i < end; i++) if (pool[i]! > 0) { pool[i] = 0; changed = true; }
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
      // Water runs along the trench it was poured into, stands there for a while, then sinks away from the edges in
      if (dt > 0 && flow.length) {
        for (let n = Math.ceil(dt * 900); n > 0 && flow.length && left > 0; n--) {
          const i = flow.shift()!, col = i % cols;
          if (high[i]! > -4) continue;
          if (pool[i]! < START) pool[i] = START; rising[i] = 1; left--; pools = true;
          for (const b of [col > 0 ? i - 1 : -1, col < cols - 1 ? i + 1 : -1, i - cols, i + cols]) if (b >= 0 && b < pool.length && !seen.has(b)) { seen.add(b); flow.push(b); }
        }
        if (left <= 0) flow = [];
      }
      if (pools && dt > 0) {
        pools = false; changed = true;
        for (let i = 0; i < pool.length; i++) if (pool[i]! > 0) {
          if (rising[i]) { pool[i]! += dt * RISES; if (pool[i]! >= FULL) { pool[i] = FULL; rising[i] = 0; } }
          else {
            // The sand it draws back from is left wet for a moment
            const was = LOW + pool[i]!; pool[i] = Math.max(0, pool[i]! - (dt * FULL) / STAYS);
            if (high[i]! < was && high[i]! >= LOW + pool[i]!) { damp[i] = 1; wet = true; }
          }
          pools = true;
        }
      }
      // Water dries up within a few seconds and leaves nothing behind
      if (wet && dt > 0) {
        wet = false;
        for (let i = 0; i < damp.length; i++) if (damp[i]! > 0) { damp[i] = Math.max(0, damp[i]! - dt / DRY); wet = changed = true; }
      }
      // Wind slowly fills the hollows, and fresh sand dries
      sinceHeal += dt;
      if (sinceHeal < 0.25) return;
      const fill = 1 - sinceHeal * 0.018, slow = 1 - sinceHeal * 0.004, dry = 1 - sinceHeal * 0.22;
      sinceHeal = 0;
      for (let i = 0; i < high.length; i++) {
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
        const a = j * cols + i, level = LOW + pool[a]!, h = Math.max(LOW, high[a]!);
        let near = 0; // how much of the ground around is under water, for a rounded edge
        if (pools) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { if (j + y < 0 || j + y >= rows || i + x < 0 || i + x >= cols) continue; const b = a + y * cols + x; if (pool[b]! > 0 && high[b]! < LOW + pool[b]!) near += ROUND[x + 2]! * ROUND[y + 2]!; }
        if (near >= 0.5) { bytes[a * 4] = ((Math.max(h, level) - LOW) / 124) * 255 + 0.5; bytes[a * 4 + 1] = 128; bytes[a * 4 + 2] = 128 + Math.min(127, Math.max(0, level - high[a]!) * 8); /* how deep it is */ bytes[a * 4 + 3] = 255 * Math.min(1, 0.945 + (near - 0.5) * 0.9); continue; }
        if (h > peak) peak = h;
        const e = i < cols - 1 ? a + 1 : a, w = i > 0 ? a - 1 : a, n = j > 0 ? a - cols : a, f = j < rows - 1 ? a + cols : a;
        const across = high[e]! - high[w]!;
        const down = high[f]! - high[n]!;
        bytes[a * 4] = ((h - LOW) / 124) * 255 + 0.5;
        bytes[a * 4 + 1] = slope(across / (2 * CELL)) + 0.5;
        bytes[a * 4 + 2] = slope(down / (2 * CELL)) + 0.5;
        // One channel for both: freshly moved, then damp, then standing water
        bytes[a * 4 + 3] = 255 * Math.max(near > 0.05 ? 0.945 + (near - 0.5) * 0.9 : 0, damp[a]! > 0 ? 0.2 + 0.68 * damp[a]! : fresh[a]! * 0.2);
      }
      this.peak = peak;
      return bytes;
    },
    /** For a repaint after the drawing surface was lost or resized. */
    touch() { changed = true; },
  };
}
