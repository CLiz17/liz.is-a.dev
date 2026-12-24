// Words pressed into the sand for good. The page's own text says what they are, and they flow around
// whatever stands on the beach, always in the same order.

const PAD = 12, NARROW = 84; // NARROW: a gap between two things has to be this wide to hold words
const sheet = () => { const canvas = document.createElement('canvas'); return { canvas, c: canvas.getContext('2d')! }; };

export interface Block { left: number; top: number; right: number; bottom: number }
interface Word {
  letters: { char: string; font: string; x: number }[];
  link: HTMLElement | null; width: number; joined: boolean; // joined: no space before it, like a comma after a link
  lead: number | null; // set on the first word of a paragraph: the space above it
  homeX: number; homeY: number; x: number; y: number; toX: number; toY: number; atX: number; atY: number;
}

/** A tile of loose grains, taken out of every letter so the sand shows through. */
function grains(ratio: number) {
  const { canvas, c } = sheet(), size = 160;
  canvas.width = canvas.height = size * ratio;
  c.scale(ratio, ratio);
  for (let i = 0; i < size * size * 0.2; i++) {
    c.globalAlpha = 0.3 + Math.random() * 0.45;
    const r = 0.7 + Math.random() * 0.6;
    c.fillRect(Math.random() * size, Math.random() * size, r, r);
  }
  return canvas;
}

export function createWriting(source: HTMLElement) {
  const day = sheet(), dark = sheet(), foam = sheet();
  let words: Word[] = [], left = 0, top = 0, column = 0, tall = 0, line = 0, space = 0, ratio = 1, key = '', covered = false, fresh = true;

  /** Puts the words into lines, going around the blocks. Returns false if they do not all fit. */
  function fill(blocks: Block[], wide: number, floor: number) {
    let next = 0, begun = 0;
    for (let y = top; next < words.length; y += line) {
      if (next > begun && words[next]!.lead) { y += words[next]!.lead!; begun = next; }
      if (blocks.length && y + line > floor) return false;
      const first = next, ended = () => next > first && words[next]?.lead != null;
      const gaps: [number, number][] = [];
      let from = left;
      for (const b of blocks.filter((b) => b.top < y + line - 4 && b.bottom > y + 4).sort((a, b) => a.left - b.left)) {
        if (b.left - from >= NARROW) gaps.push([from, Math.min(b.left, left + wide)]);
        from = Math.max(from, b.right);
      }
      if (left + wide - from >= NARROW || !gaps.length && !blocks.length) gaps.push([from, left + wide]);
      for (const [a, b] of gaps) {
        let x = a;
        while (next < words.length && !ended()) {
          // A word goes together with whatever is joined to it
          let end = next + 1, length = words[next]!.width;
          while (end < words.length && words[end]!.joined) length += words[end++]!.width;
          if (x + length > b + 0.5 && !(x === a && !blocks.length)) break;
          for (; next < end; next++) { const w = words[next]!; w.toX = x; w.toY = y; x += w.width; }
          x += space;
        }
      }
    }
    return true;
  }

  return {
    /** True when the words had no room left on the sand, and lie over things instead. */
    get covered() { return covered; },
    /** Whether a point is on a word. */
    over: (x: number, y: number) => words.some((w) => x > w.x - 6 && x < w.x + w.width + 6 && y > w.y - 2 && y < w.y + tall + 2),
    /** Reads the text on the page and draws each word, for day, for night and for under water. */
    measure(origin: DOMRect, pixels: number) {
      const box = source.getBoundingClientRect(), style = getComputedStyle(source), size = parseFloat(style.fontSize);
      if (!box.width) return;
      ratio = pixels; left = box.left - origin.left; top = box.top - origin.top; column = box.width; line = parseFloat(style.lineHeight); key = '';
      for (const a of source.querySelectorAll('a')) a.style.transform = '';
      const before = words, range = document.createRange(), walk = document.createTreeWalker(source, NodeFilter.SHOW_TEXT);
      words = [];
      let spaced = true, inside: Element | null = null, lead: number | null = null;
      for (let node = walk.nextNode(); node; node = walk.nextNode()) {
        const s = getComputedStyle(node.parentElement!), text = node.textContent!, link = node.parentElement!.closest('a');
        day.c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
        const font = day.c.font, parent = node.parentElement!.closest('h1, p');
        if (parent !== inside) { if (parent) lead = parseFloat(getComputedStyle(parent).marginTop); spaced = true; inside = parent; }
        space = day.c.measureText(' ').width;
        for (const part of text.matchAll(/\s+|\S+/g)) {
          if (!part[0].trim()) { spaced = true; continue; }
          const letters: Word['letters'] = [];
          let start = 0, end = 0, y = 0;
          for (let i = 0; i < part[0].length; i++) {
            range.setStart(node, part.index + i); range.setEnd(node, part.index + i + 1);
            const r = range.getBoundingClientRect();
            if (!i) { start = r.left; y = r.top; tall = r.height; }
            letters.push({ char: part[0][i]!, font, x: r.left - start }); end = r.right;
          }
          const x = start - origin.left; y -= origin.top;
          words.push({ letters, link, width: end - start, joined: !spaced, lead, homeX: x, homeY: y, x, y, toX: x, toY: y, atX: 0, atY: 0 });
          spaced = false; lead = null;
        }
      }
      // The first line starts where the page puts it
      if (words[0]) top = words[0].homeY;
      if (before.length === words.length && !fresh) words.forEach((w, i) => { w.x = before[i]!.x; w.y = before[i]!.y; }); else fresh = true;

      // Every word gets its own place on the sheet, with room for its glow
      const row = tall + PAD * 2;
      let x = 0, y = 0;
      for (const w of words) { if (x + w.width + PAD * 2 > 1000) { x = 0; y += row; } w.atX = x; w.atY = y; x += Math.ceil(w.width + PAD * 2); }
      for (const s of [day, dark, foam]) { s.canvas.width = 1000 * ratio; s.canvas.height = Math.ceil((y + row) * ratio); }
      const write = ({ c }: typeof day, colour: string, down: number, blur = 0, glow = 'transparent') => {
        c.setTransform(ratio, 0, 0, ratio, 0, 0);
        c.fillStyle = colour; c.shadowColor = glow; c.shadowBlur = blur * ratio;
        for (const w of words) {
          c.font = w.letters[0]!.font;
          const base = w.atY + PAD + c.measureText('x').fontBoundingBoxAscent;
          for (const l of w.letters) c.fillText(l.char, w.atX + PAD + l.x, base + down);
          if (w.link) c.fillRect(w.atX + PAD, base + size * 0.2 + down, w.width, 1);
        }
        c.shadowBlur = 0;
      };
      // An imprint: light on the lower lip, shade under the upper one, and a flat floor between
      write(day, '#fff8e6', 0.9); write(day, '#3a200e', 0);
      day.c.globalCompositeOperation = 'source-atop'; write(day, '#5f3a1d', 0.4);
      write(dark, '#0a0d1c', -0.7); write(dark, '#a5ecff', 0, 6, '#0aa5e6');
      write(foam, '#ffffff', 0, 5, '#05384f'); write(foam, '#ffffff', 0);
      const tile = grains(ratio);
      for (const [s, colour] of [[day, '#4f2e15'], [dark, '#a5ecff'], [foam, '#ffffff']] as const) {
        s.c.setTransform(1, 0, 0, 1, 0, 0); s.c.globalCompositeOperation = 'destination-out';
        s.c.fillStyle = s.c.createPattern(tile, 'repeat')!; s.c.fillRect(0, 0, s.canvas.width, s.canvas.height);
        // Letters this small would lose whole strokes to the grain, so part of it is filled back in
        s.c.globalCompositeOperation = 'source-over'; s.c.globalAlpha = 0.45; write(s, colour, 0); s.c.globalAlpha = 1;
      }
    },
    /** Moves the words out of the way of the blocks, and glides them there. */
    flow(blocks: Block[], room: { right: number; bottom: number }, dt: number) {
      const now = JSON.stringify([blocks.map((b) => [b.left, b.top, b.right, b.bottom].map(Math.round)), room]);
      if (now !== key) {
        key = now;
        covered = !fill(blocks, column, room.bottom) && !fill(blocks, room.right - left, room.bottom);
        if (covered) fill([], column, Infinity);
        for (const w of words) if (w.link) w.link.style.transform = `translate(${w.toX - w.homeX}px, ${w.toY - w.homeY}px)`;
      }
      const k = fresh || dt === Infinity ? 1 : 1 - Math.exp(-dt * 7);
      fresh = false;
      for (const w of words) { w.x += (w.toX - w.x) * k; w.y += (w.toY - w.y) * k; }
    },
    /** `under` is how far the sea covers the words, 0 to 1. By day they turn white there, like foam. */
    draw(c: CanvasRenderingContext2D, night: number, under: number, time: number, hand: { x: number; y: number } | null) {
      const put = (s: typeof day, w: Word, alpha: number) => {
        if (alpha <= 0.01) return;
        const wide = w.width + PAD * 2, high = tall + PAD * 2;
        c.globalAlpha = Math.min(1, alpha);
        c.drawImage(s.canvas, w.atX * ratio, w.atY * ratio, wide * ratio, high * ratio, w.x - PAD, w.y - PAD, wide, high);
      };
      c.save();
      for (const w of words) {
        put(day, w, (1 - night) * (1 - under)); put(foam, w, (1 - night) * under);
        put(dark, w, night * (0.86 + 0.08 * Math.sin(time * 1.1)));
        // At night the words brighten around the hand
        if (night < 0.05 || !hand) continue;
        const far = Math.hypot(hand.x - clampTo(hand.x, w.x, w.x + w.width), hand.y - w.y - tall / 2);
        if (far < 90) { c.globalCompositeOperation = 'lighter'; put(dark, w, night * (1 - far / 90)); c.globalCompositeOperation = 'source-over'; }
      }
      c.restore();
    },
  };
}
const clampTo = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
