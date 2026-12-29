// What the water does to things that stand in it: it covers their foot, shows it dimly from below, and gathers a little foam around them.
type Ctx = CanvasRenderingContext2D;

export function createWading(c: Ctx) {
  let night = 0, time = 0;
  const behind = document.createElement('canvas').getContext('2d')!; // what is behind the thing, put by while the water takes its foot away
  const foam = (a: number) => `rgb(${night > 0.5 ? '120 214 236' : '255 255 255'} / ${a * (1 - 0.35 * night)})`;

  /** Loose bubbles along a line. `at` gives its points, for `k` from 0 to 1. Most of it stays bare. */
  function bubbles(at: (k: number) => [number, number], long: number, size: number, much: number, seed: number) {
    const count = Math.max(6, Math.round(long / 2.2));
    for (let i = 0; i <= count; i++) {
      const k = i / count, here = 0.5 + 0.5 * Math.sin(k * 9 + seed + time * 0.7) * Math.sin(k * 23 + seed * 2.1 - time * 0.4), odd = Math.sin(i * 12.9 + seed) * 0.5 + 0.5;
      if (here < 0.34) continue;
      const [x, y] = at(k);
      c.fillStyle = foam(much * (here - 0.3) * (0.6 + 0.6 * odd) * Math.min(1, 6 * Math.min(k, 1 - k) + 0.15));
      c.beginPath(); c.ellipse(x, y + (odd - 0.5) * size, size * (0.9 + 0.9 * odd), size * (0.4 + 0.3 * odd), 0, 0, 7); c.fill();
    }
  }

  return {
    /** Draws a thing by itself, so that what the water hides of it shows only what lies behind it. The box must hold all of it. */
    alone(x: number, y: number, w: number, h: number, draw: () => void) {
      const { a: ratio } = c.getTransform(), full = c.canvas, left = Math.max(0, Math.floor(x * ratio)), top = Math.max(0, Math.floor(y * ratio));
      const wide = Math.min(full.width, Math.ceil((x + w) * ratio)) - left, tall = Math.min(full.height, Math.ceil((y + h) * ratio)) - top;
      if (wide <= 0 || tall <= 0) return;
      const put = behind.canvas;
      if (put.width < wide || put.height < tall) { put.width = Math.max(put.width, wide); put.height = Math.max(put.height, tall); }
      behind.clearRect(0, 0, wide, tall); behind.drawImage(full, left, top, wide, tall, 0, 0, wide, tall);
      c.save(); c.beginPath(); c.rect(left / ratio, top / ratio, wide / ratio, tall / ratio); c.clip();
      c.clearRect(left / ratio, top / ratio, wide / ratio, tall / ratio);
      c.save(); draw(); c.restore();
      c.globalAlpha = 1; c.globalCompositeOperation = 'destination-over'; c.drawImage(put, 0, 0, wide, tall, left / ratio, top / ratio, wide / ratio, tall / ratio);
      c.restore();
    },
    setLight(n: number, t: number) { night = n; time = t; },
    /** Call it once the thing is drawn. `half` is half its width at the foot, `deep` how far up it the water comes, and `k` runs from 0, dry, to 1, well in. */
    stand(x: number, y: number, half: number, deep: number, k: number) {
      if (k <= 0.01) return;
      const bow = half * 0.24, wide = half * 1.25, small = Math.max(0.5, half / 26);
      const surface = (dx: number) => y - deep * k + bow * Math.sqrt(Math.max(0, 1 - (dx / half) ** 2)) + Math.sin(dx * 0.22 + time * 2.1) * 0.5 * small;
      c.save(); c.globalCompositeOperation = 'destination-out';
      const fade = c.createLinearGradient(0, y - deep * k, 0, y + bow + 2);
      fade.addColorStop(0, `rgb(0 0 0 / ${0.42 * k})`); fade.addColorStop(1, `rgb(0 0 0 / ${0.86 * k})`);
      c.fillStyle = fade; c.beginPath();
      for (let i = 0; i <= 24; i++) { const dx = (i / 12 - 1) * wide; c.lineTo(x + dx, surface(dx)); }
      c.ellipse(x, y - deep * k, wide, deep * k + bow + half * 0.35 + 3, 0, 0, Math.PI); c.closePath(); c.fill(); c.restore();
      bubbles((p) => { const dx = -Math.cos(p * Math.PI) * half * 1.04; return [x + dx, surface(dx) + 0.6]; }, half * 2.4, 1.2 * Math.min(1.3, Math.max(0.7, small)), 0.62 * k, x * 0.03);
    },
    /** The same for what lies flat: clear water runs over it, down to the water's edge. `edge` is the edge at a point across. */
    cover(x: number, y: number, half: number, tall: number, edge: (x: number) => number) {
      const from = x - half, to = x + half, top = y - tall, points: [number, number][] = [];
      let any = false;
      for (let i = 0; i <= 20; i++) { const px = from + ((to - from) * i) / 20, py = Math.min(edge(px), y + tall); any ||= py > top; points.push([px, Math.max(py, top)]); }
      if (!any) return;
      c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgb(0 0 0 / .4)';
      c.beginPath(); c.moveTo(from, top); for (const p of points) c.lineTo(...p); c.lineTo(to, top); c.closePath(); c.fill();
      c.globalCompositeOperation = 'source-atop';
      if (points.some((p) => p[1] < y + tall - 1)) { c.beginPath(); c.rect(from, top, to - from, tall * 2 - 1); c.clip(); bubbles((p) => { const px = from + (to - from) * p; return [px, edge(px) - 1.5]; }, half * 2, 1.6, 0.7, x * 0.03); }
      c.restore();
    },
    /** Foam round something that floats, `rx` by `ry` at the water. */
    ring(x: number, y: number, rx: number, ry: number, k: number) {
      if (k > 0.01) bubbles((p) => [x + Math.cos(p * Math.PI * 2) * rx, y + Math.sin(p * Math.PI * 2) * ry], (rx + ry) * 3, Math.min(1.5, Math.max(0.4, rx / 15)), 0.62 * k, rx);
    },
  };
}
