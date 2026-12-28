// What grows on the sand: tufts of dune grass and a creeping vine. And the shade of a palm that stands out of view.
import { chance, mix } from './horizon';

export type Plant = { kind: 'grass' | 'vine'; u: number; v: number; size: number; seed: number; flip?: boolean };

/** Dune grass, with a few seed heads. `wind` bends it to the right, 0 to 1. */
function grass(c: CanvasRenderingContext2D, seed: number, night: number, time: number, wind: number) {
  const tones = [mix([70, 112, 74], [18, 34, 50], night), mix([112, 148, 84], [32, 54, 70], night), mix([164, 184, 106], [56, 82, 98], night)];
  for (let i = 0; i < 21; i++) {
    const r = chance(seed + i), k = (i % 7) / 3 - 1 + (r - 0.5) * 0.3, layer = Math.floor(i / 7), high = (56 - layer * 11) * (0.72 + 0.42 * chance(seed + i * 3)) * (1 - 0.25 * k * k);
    const root = k * 7, sway = (wind * (13 + 3 * Math.sin(time * 4 + i)) + Math.sin(time * 0.9 + i * 0.7) * 0.9) * (high / 50);
    const tx = root + k * 25 + sway, ty = -high + Math.abs(k) * 13 + wind * 4, mx = root + k * 6 + sway * 0.25, my = -high * 0.68, w = 1.5;
    c.fillStyle = tones[layer]!; c.beginPath(); c.moveTo(root - w, 2); c.quadraticCurveTo(mx - w, my, tx, ty); c.quadraticCurveTo(mx + w, my, root + w, 2); c.fill();
    if (layer === 0 && i % 3 === 1) {
      c.fillStyle = mix([214, 180, 116], [92, 90, 112], night); c.beginPath();
      for (let n = 0; n < 5; n++) { const px = tx - (tx - mx) * n * 0.07, py = ty - (ty - my) * n * 0.1; c.moveTo(px + 2, py); c.ellipse(px + (n % 2 ? 1.3 : -1.3), py, 1.5, 2.9, k * 0.5 + (n % 2 ? 0.4 : -0.4), 0, 7); }
      c.fill();
    }
  }
}

/** Beach morning glory: runners that lie along the sand, with paired round leaves and a few violet flowers. */
function vine(c: CanvasRenderingContext2D, seed: number, night: number) {
  const tone = (day: number[], dark: number[]) => mix(day, dark, night);
  const leaves: [number, number, number, number][] = [], flowers: [number, number][] = [];
  c.lineCap = 'round'; c.strokeStyle = tone([134, 104, 74], [44, 46, 68]); c.lineWidth = 1.7; c.beginPath();
  for (const [n, [dx, dy]] of ([[-112, -9], [-84, 14], [-52, -21]] as const).entries()) {
    c.moveTo(0, 0);
    for (let i = 1; i <= 12; i++) {
      const t = i / 12, x = dx * t, y = dy * t + Math.sin(t * 7 + n * 2 + seed) * 4.2;
      c.lineTo(x, y);
      if (i % 2 === 0) { const side = i % 4 ? 1 : -1, r = 5.6 * (1.1 - t * 0.42) * (0.85 + 0.3 * chance(seed + n * 20 + i)); leaves.push([x, y + side * 4, r, side * 0.5 + chance(seed + i) - 0.5]); if (i === 6 || (i === 10 && n === 0)) flowers.push([x - 3, y - side * 3.4]); }
    }
  }
  c.stroke();
  const leaf = (x: number, y: number, r: number, a: number) => {
    // Two rounded halves that meet at a notch
    for (const [side, colour] of [[-1, tone([78, 132, 82], [24, 46, 62])], [1, tone([118, 166, 94], [42, 68, 84])]] as const) {
      c.save(); c.translate(x, y); c.scale(1, 0.62); c.rotate(a); c.fillStyle = colour;
      c.beginPath(); c.moveTo(0, r * 0.9); c.quadraticCurveTo(side * r * 1.25, r * 0.7, side * r * 1.05, -r * 0.3); c.quadraticCurveTo(side * r * 0.75, -r * 1.1, 0, -r * 0.6); c.closePath(); c.fill(); c.restore();
    }
  };
  c.fillStyle = night > 0.5 ? 'rgb(5 7 20 / .3)' : 'rgb(150 96 58 / .32)'; c.beginPath();
  for (const [x, y, r] of leaves) { c.moveTo(x - 1 + r, y + 2.4); c.ellipse(x - 1.6, y + 2.4, r, r * 0.55, 0, 0, 7); } c.fill();
  for (const l of leaves.sort((a, b) => a[1] - b[1])) leaf(...l);
  for (const [x, y] of flowers) {
    c.fillStyle = tone([190, 118, 188], [104, 82, 150]); c.beginPath();
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3, px = x + Math.cos(a) * 2.7, py = y - 2 + Math.sin(a) * 1.9; c.moveTo(px + 2.4, py); c.ellipse(px, py, 2.5, 1.9, 0, 0, 7); } c.fill();
    c.fillStyle = tone([246, 218, 236], [170, 156, 206]); c.beginPath(); c.ellipse(x, y - 2, 1.5, 1.1, 0, 0, 7); c.fill();
  }
}

export function drawPlant(c: CanvasRenderingContext2D, p: Plant, x: number, y: number, s: number, night: number, time: number, wind: number) {
  c.save(); c.translate(x, y); c.scale(s * p.size * (p.flip ? -1 : 1), s * p.size);
  if (p.kind === 'grass') grass(c, p.seed, night, time, p.flip ? -wind : wind); else vine(c, p.seed, night);
  c.restore();
}

/** The shade of two palms side by side, lying flat on the sand: how far each crown is from the middle, across and down, its size and its turn. */
const CROWNS = [[10, 6, 1.8, 0.25], [290, -78, 1.35, 1.3]] as const;
/** Drawn once as a solid shape, so the leaves never darken each other, then blurred: the leaves are high up, so their edges are soft by the time they reach the sand. */
export function createShade() {
  const L = 200, wide = 900, deep = 380, canvas = document.createElement('canvas'); canvas.width = wide * 2; canvas.height = deep * 2;
  const c = canvas.getContext('2d')!, soft = document.createElement('canvas'); soft.width = wide; soft.height = deep;
  let dark: boolean | null = null;
  const paint = () => {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, wide * 2, deep * 2);
    c.fillStyle = dark ? 'rgb(5 7 20)' : 'rgb(150 96 58)';
    for (const [ox, oy, size, twist] of CROWNS) { c.setTransform(2 * size, 0, 0, 0.9 * size, wide + ox * 2, deep + oy * 2); for (let n = 0; n < 9; n++) {
      const start = twist + (n / 9) * Math.PI * 2 + (chance(n + 3) - 0.5) * 0.35, long = L * (0.74 + 0.2 * chance(n + 8)), turn = (chance(n + 5) - 0.5) * 1.1;
      let x = 0, y = 0;
      for (let i = 0; i < 26; i++) {
        const t = i / 26, a = start + turn * t, step = long / 26, size = long * (0.06 + 0.21 * Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.08))), nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step;
        c.beginPath(); c.lineWidth = 1; c.moveTo(x - Math.sin(a) * 1.3, y + Math.cos(a) * 1.3); c.lineTo(nx, ny); c.lineTo(x + Math.sin(a) * 1.3, y - Math.cos(a) * 1.3); c.fill();
        for (const side of [-1, 1]) {
          const b = a + side * (1.1 - 0.7 * t), ex = x + Math.cos(b) * size, ey = y + Math.sin(b) * size;
          c.beginPath(); c.moveTo(x - Math.cos(a) * 2.6, y - Math.sin(a) * 2.6); c.lineTo(ex, ey); c.lineTo(x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6); c.fill();
        }
        x = nx; y = ny;
      }
    } c.beginPath(); c.ellipse(0, 0, 11, 11, 0, 0, 7); c.fill(); }
    // Many faint copies, spread out from the middle. (Safari has no blur for a canvas.)
    const b = soft.getContext('2d')!, copies = 48; b.clearRect(0, 0, wide, deep); b.globalCompositeOperation = 'lighter'; b.globalAlpha = 1 / copies;
    for (let i = 0; i < copies; i++) { const r = 3.6 * Math.sqrt(i / copies), a = i * 2.4; b.drawImage(canvas, Math.cos(a) * r, Math.sin(a) * r * 0.6, wide, deep); }
  };
  return (to: CanvasRenderingContext2D, x: number, y: number, s: number, night: number, time: number, wind: number) => {
    if (dark !== night > 0.5) { dark = night > 0.5; paint(); }
    const sway = Math.sin(time * 0.6) * 1.5 + wind * (9 + 2 * Math.sin(time * 3));
    to.save(); to.globalAlpha = dark ? 0.4 : 0.38; to.translate(x + sway * s, y); to.transform(1, 0, -sway * 0.004, 1, 0, 0);
    to.drawImage(soft, (-wide / 2) * s, (-deep / 2) * s, wide * s, deep * s); to.restore();
  };
}
