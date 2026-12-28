// What grows on the sand: tufts of dune grass and a creeping vine. And the shade of a palm that stands out of view.
import { chance } from './horizon';
import { show } from './pictures';

export type Plant = { kind: 'grass' | 'vine'; u: number; v: number; size: number; seed: number; flip?: boolean };

/** A tuft of dune grass, or beach morning glory with its runners lying along the sand. `wind` bends the grass to the right, 0 to 1. */
export function drawPlant(c: CanvasRenderingContext2D, p: Plant, x: number, y: number, s: number, night: number, time: number, wind: number) {
  c.save(); c.translate(x, y); c.scale(s * p.size * (p.flip ? -1 : 1), s * p.size);
  if (p.kind === 'vine') show(c, 'vine', -54, 0, 1, night);
  else { c.transform(1, 0, -((p.flip ? -1 : 1) * wind * (0.24 + 0.05 * Math.sin(time * 4)) + Math.sin(time * 0.9 + p.seed) * 0.018), 1, 0, 0); show(c, p.seed % 2 ? 'grass0' : 'grass1', 0, 2, 1, night); }
  c.restore();
}

/** The shade of tall trees, lying flat on the sand: how far each crown is from the middle, across and down, its size and its turn. */
const CROWNS = [[-40, 10, 1.75, 0.25], [230, -60, 1.5, 1.3], [150, 90, 1.4, 2.4]] as const;
/** Drawn once as a solid shape, so the leaves never darken each other, then blurred: the leaves are high up, so all that reaches the sand is soft, uneven shade, with no leaf to be made out. */
export function createShade() {
  const L = 200, wide = 900, deep = 380, canvas = document.createElement('canvas'); canvas.width = wide * 2; canvas.height = deep * 2;
  const c = canvas.getContext('2d')!, soft = document.createElement('canvas'); soft.width = wide; soft.height = deep;
  const spare = document.createElement('canvas'); spare.width = wide; spare.height = deep;
  let dark: boolean | null = null;
  const paint = () => {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, wide * 2, deep * 2);
    c.fillStyle = '#000';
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
    // Faint copies spread out from the middle, three times over. (Safari has no blur for a canvas.) The colour goes on last, so it stays even.
    const b = soft.getContext('2d')!, o = spare.getContext('2d')!, copies = 14;
    let from: HTMLCanvasElement = canvas;
    for (const to of [b, o, b]) {
      to.globalCompositeOperation = 'source-over'; to.globalAlpha = 1; to.clearRect(0, 0, wide, deep); to.globalCompositeOperation = 'lighter'; to.globalAlpha = 1 / copies;
      for (let i = 0; i < copies; i++) { const r = 14 * Math.sqrt((i + 0.5) / copies), a = i * 2.4; to.drawImage(from, Math.cos(a) * r, Math.sin(a) * r * 0.6, wide, deep); }
      from = to.canvas;
    }
    b.globalCompositeOperation = 'source-in'; b.globalAlpha = 1; b.fillStyle = dark ? 'rgb(5 7 20)' : 'rgb(140 92 56)'; b.fillRect(0, 0, wide, deep);
  };
  return (to: CanvasRenderingContext2D, x: number, y: number, s: number, night: number, time: number, wind: number) => {
    if (dark !== night > 0.5) { dark = night > 0.5; paint(); }
    const sway = Math.sin(time * 0.6) * 1.5 + wind * (9 + 2 * Math.sin(time * 3));
    to.save(); to.globalAlpha = 0.68; to.translate(x + sway * s, y); to.transform(1, 0, -sway * 0.004, 1, 0, 0);
    to.drawImage(soft, (-wide / 2) * s, (-deep / 2) * s, wide * s, deep * s); to.restore();
  };
}
