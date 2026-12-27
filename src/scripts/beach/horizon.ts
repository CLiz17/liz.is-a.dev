// What lies along the horizon: a few low islands in the haze, and a cargo ship passing very slowly.

/** Mixes two colours, 0 to 1. */
const mix = (a: number[], b: number[], k: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * k)).join(' ')})`;
/** Each island's middle and half width, as shares of the width of the view, and its height. */
const ISLANDS = [[0.1, 0.17, 1], [0.27, 0.13, 0.62], [0.5, 0.08, 0.36]] as const;
const CARGO = [[212, 106, 92], [84, 160, 170], [236, 206, 140], [212, 106, 92], [120, 140, 170], [84, 160, 170]];

export function drawHorizon(c: CanvasRenderingContext2D, width: number, y: number, unit: number, night: number, time: number) {
  const dusk = 4 * night * (1 - night);
  c.save();
  // Nothing shows below the water line
  c.beginPath(); c.rect(0, 0, width, y); c.clip();
  ISLANDS.forEach(([at, half, tall], i) => {
    const w = half * width, x = at * width, h = 24 * unit * tall;
    c.fillStyle = mix(mix([118 + i * 16, 163 + i * 11, 190 + i * 8], [20, 29, 52], night).match(/\d+/g)!.map(Number), [92, 78, 112], dusk * 0.7);
    c.beginPath(); c.moveTo(x - w, y + 1);
    for (let k = -1; k <= 1.001; k += 0.04) {
      const ridge = 0.78 + 0.16 * Math.sin(k * 5 + i * 2.1) + 0.06 * Math.sin(k * 13 + i);
      c.lineTo(x + k * w, y + 1 - h * (1 - k * k) ** 1.4 * ridge);
    }
    c.lineTo(x + w, y + 1); c.fill();
  });

  // The ship takes several minutes to cross, then comes round again
  const s = unit * 0.9, long = 74 * s, x = ((0.46 * width + time * 3 * unit) % (width + long * 2)) - long;
  const box = (dx: number, dy: number, w: number, h: number) => c.fillRect(x + dx * s, y - dy * s, w * s, h * s);
  CARGO.forEach((colour, i) => {
    c.fillStyle = mix(colour, [44, 54, 84], night * 0.85);
    box(14 + i * 8.4, 12, 7.6, 5); if (i % 3) box(14 + i * 8.4, 17, 7.6, 4.6);
  });
  c.fillStyle = mix([250, 246, 236], [92, 104, 138], night); box(3, 20, 8, 13); box(5, 24, 3, 4);
  c.fillStyle = mix([38, 62, 88], [34, 44, 74], night);
  c.beginPath(); c.moveTo(x - 1 * s, y - 7 * s); c.lineTo(x + 70 * s, y - 7 * s); c.lineTo(x + 65 * s, y + 1); c.lineTo(x + 2 * s, y + 1); c.fill();
  if (night > 0.3) { c.globalAlpha = (night - 0.3) / 0.7; c.fillStyle = '#ffd98a'; for (const dx of [4.4, 7.6]) box(dx, 17, 1.6, 1.6); box(66, 10, 1.6, 1.6); }
  c.restore();
}
