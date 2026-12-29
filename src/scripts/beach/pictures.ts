// The rendered things on the beach. What moves is a sheet of small pictures, and what stands still is a single one.
import bitsSheet from '../../assets/beach/bits.webp';
import chestSheet from '../../assets/beach/chest.webp';
import crabSheet from '../../assets/beach/crab.webp';
import starSheet from '../../assets/beach/starfish.webp';
import turtleSheet from '../../assets/beach/turtle.webp';

import { TILT } from './horizon';

type Ctx = CanvasRenderingContext2D;
interface Picture { day: HTMLImageElement; dark: HTMLCanvasElement | null; damp?: [HTMLCanvasElement, HTMLCanvasElement] }
interface Sheet extends Picture { across: number; cell: number }
const waiting: (() => void)[] = [];
/** Loads a picture, and makes its colours for the night. */
function load({ src }: { src: string }, tone = 'rgb(92 108 172)', drift = false): Picture {
  const it: Picture = { day: new Image(), dark: null };
  it.day.onload = () => {
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
    canvas.width = it.day.naturalWidth; canvas.height = it.day.naturalHeight;
    c.drawImage(it.day, 0, 0);
    c.globalCompositeOperation = 'multiply'; c.fillStyle = tone; c.fillRect(0, 0, canvas.width, canvas.height);
    c.globalCompositeOperation = 'destination-in'; c.drawImage(it.day, 0, 0);
    // Sand blown against a thing is thin, and as dark at night as the beach around it
    const soaked = (from: CanvasImageSource) => {
      // The same picture with that sand wet
      const wet = document.createElement('canvas'), w = wet.getContext('2d')!; wet.width = canvas.width; wet.height = canvas.height; w.drawImage(from, 0, 0);
      const all = w.getImageData(0, 0, wet.width, wet.height), d = all.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3]! < 220) { d[i]! *= 0.78; d[i + 1]! *= 0.74; d[i + 2]! *= 0.72; d[i + 3]! *= 0.45; }
      w.putImageData(all, 0, 0); return wet;
    };
    if (drift) { const all = c.getImageData(0, 0, canvas.width, canvas.height), d = all.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3]! < 220) { d[i]! *= 0.45; d[i + 1]! *= 0.45; d[i + 2]! *= 0.5; } c.putImageData(all, 0, 0); it.damp = [soaked(it.day), soaked(canvas)]; }
    it.dark = canvas;
    for (const tell of waiting) tell();
  };
  it.day.src = src;
  return it;
}
/** A sheet with this many pictures side by side. */
const sheet = (file: { src: string; width: number }, across: number, drift = false): Sheet => Object.assign(load(file, undefined, drift), { across, cell: file.width / across });

/** Every single picture: how tall it is, and how far its foot lies below its middle, in the units the thing is drawn in. */
const SIZES = {
  umbrella: [295, 141.6], mat: [86, 0], bucket: [66, 28.5], spade: [76, 30.4], rake: [84, 34.3], trowel: [42, 4.5], stick: [24, 1.8],
  sail: [78, 32.4], yacht: [47.2, 18.4], island: [72, 26.2], grass0: [84, 30.5], grass1: [84, 30.5], vine: [72, 0],
  // For a castle's parts and the palms: shares of their width, or of the height of the palm
  keep: [1.36, 0.43], block: [1.36, 0.43], spire: [1.8, 0.669], drip: [1.72, 0.592], wall: [0.76, 0.229],
  trunk0: [1.06, 0.5], trunk1: [1.06, 0.5], crown: [0.95, -0.045], hill1: [1, 0.375], hill2: [1, 0.375],
} as const;
export type Thing = keyof typeof SIZES;
/** What lies far off is darker at night. */
const FAR: Partial<Record<Thing, string>> = { hill1: 'rgb(26 33 60)', hill2: 'rgb(26 33 60)', island: 'rgb(52 62 104)' };
const PACKED = 'rgb(50 62 122)'; // castles are as dark at night as the sand they are made of
const files = import.meta.glob<{ default: { src: string } }>('../../assets/beach/*.webp', { eager: true });
const things = Object.fromEntries((Object.keys(SIZES) as Thing[]).map((name) => [name, load(files[`../../assets/beach/${name}.webp`]!.default, FAR[name] ?? (['keep', 'block', 'spire', 'drip', 'wall'].includes(name) ? PACKED : undefined))])) as Record<Thing, Picture>;
/** Draws a thing with its foot on the point given. `wide` and `tall` stretch it. */
export function show(c: Ctx, name: Thing, x: number, y: number, s: number, night: number, wide = 1, tall = 1) {
  const { day, dark } = things[name], [high, foot] = SIZES[name], much = c.globalAlpha;
  if (!dark) return;
  const h = high * s, w = (h * dark.width) / dark.height * wide, at = [x - w / 2, y - (foot * s + h / 2) * tall, w, h * tall] as const;
  if (night < 1) c.drawImage(day, ...at);
  if (night > 0) { c.globalAlpha = much * night; c.drawImage(dark, ...at); c.globalAlpha = much; }
}

const chest = sheet(chestSheet, 4, true), turtle = sheet(turtleSheet, 16), crab = sheet(crabSheet, 4), star = sheet(starSheet, 1), bits = sheet(bitsSheet, 6);
/** Runs whenever another sheet is ready. */
export const onPictures = (tell: () => void) => { waiting.push(tell); };

/** Draws one picture of a sheet, `wide` across, with its middle on the point given. */
function put(c: Ctx, { day, dark, damp, across, cell }: Sheet, i: number, x: number, y: number, wide: number, night: number, wet = 0) {
  if (!dark) return;
  const from = [(i % across) * cell, Math.floor(i / across) * cell, cell, cell, x - wide / 2, y - wide / 2, wide, wide] as const, much = c.globalAlpha;
  const paint = (light: CanvasImageSource, dim: CanvasImageSource, k: number) => {
    if (night < 1) { c.globalAlpha = k; c.drawImage(light, ...from); }
    if (night > 0) { c.globalAlpha = k * night; c.drawImage(dim, ...from); }
    c.globalAlpha = much;
  };
  if (!damp || wet < 0.01) { paint(day, dark, much); return; }
  paint(...damp, much); if (wet < 1) paint(day, dark, much * (1 - wet));
}

/** A small star of light with four points. */
function glint(c: Ctx, x: number, y: number, r: number, colour: string) {
  c.fillStyle = colour; c.beginPath(); c.moveTo(x, y - r);
  for (const [a, b] of [[r, 0], [0, r], [-r, 0], [0, -r]] as const) c.quadraticCurveTo(x, y, x + a, y + b);
  c.fill();
}

const FRAMES = 12, SHINES = [[-28, -38, 0], [-12, -44, 1.7], [4, -37, 3.1], [18, -42, 4.4], [-20, -33, 5.2], [12, -31, 2.3]] as const;
/** The treasure chest, 88 wide, standing on the point given. `wet` is how wet the sand around it is. `open` runs from 0, shut, to 1, thrown open, when the gold inside shines. */
export function drawChest(c: Ctx, x: number, y: number, s: number, open: number, night: number, clock: number, wet = 0) {
  put(c, chest, Math.round(open * (FRAMES - 1)), x, y - 38 * s, 130 * s, night, wet);
  if (open < 0.05) return;
  c.save(); c.globalCompositeOperation = 'lighter';
  const pulse = 0.85 + 0.15 * Math.sin(clock * 3), light = c.createRadialGradient(x, y - 36 * s, 2 * s, x, y - 36 * s, 58 * s);
  light.addColorStop(0, `rgb(255 196 84 / ${(0.42 + 0.2 * night) * open * pulse})`); light.addColorStop(0.45, `rgb(255 170 60 / ${0.17 * open * pulse})`); light.addColorStop(1, 'rgb(255 150 40 / 0)');
  c.fillStyle = light; c.fillRect(x - 60 * s, y - 96 * s, 120 * s, 120 * s);
  c.restore();
  for (const [dx, dy, at] of SHINES) { const k = Math.max(0, Math.sin(clock * 2.6 + at)) ** 3 * open; if (k > 0.05) glint(c, x + dx * s, y + dy * s, 6.5 * k * s, '#fff8dc'); }
}

const TURNS = 32, STEPS = 4;
export interface Look { asleep?: boolean; blink?: boolean; glasses?: boolean }
/** Where the sunglasses sit on the turtle, from the point it stands on, or null when it looks away from us. */
export const specsOn = (s: number, a: number): [number, number] | null => (Math.sin(a) > -0.3 ? [24.6 * Math.cos(a) * s, (24.6 * Math.sin(a) * TILT - 8.2) * s] : null);
/**
 * A young sea turtle. `a` is the way it points along the ground (0 is right, a quarter turn is towards us) and `stride` how far
 * through its crawl it is. `look` says whether it sleeps, blinks or has the sunglasses on.
 */
export function drawTurtle(c: Ctx, x: number, y: number, s: number, a: number, stride: number, night: number, look: Look = {}) {
  const round = Math.PI * 2, turn = ((Math.round((a / round) * TURNS) % TURNS) + TURNS) % TURNS;
  const step = look.asleep ? STEPS : look.blink ? STEPS + 1 : ((Math.floor((stride / round) * STEPS) % STEPS) + STEPS) % STEPS;
  put(c, turtle, step * TURNS + turn, x, y - 4.4 * s, 57.6 * s, night);
  if (!look.glasses) return;
  const cos = Math.cos((turn / TURNS) * round), sin = Math.sin((turn / TURNS) * round), nod = look.asleep ? -3.2 : 0;
  const at = (f: number, r: number, u: number): [number, number] => [(f * cos - r * sin) * s, ((f * sin + r * cos) * TILT - (u + nod) * 0.91) * s];
  const seen = ([1, -1] as const).filter((side) => (0.45 * sin + side * cos) * 0.91 + 0.2 * TILT > 0);
  if (!seen.length) return;
  const flat = Math.max(0.62, Math.abs(sin)) * s, rims = seen.map((side) => at(24.6, side * 3.4, 9));
  c.save(); c.translate(x, y); c.lineCap = 'round'; c.strokeStyle = c.fillStyle = night > 0.5 ? '#0d0f1c' : '#1c1620'; c.lineWidth = 0.9 * s; c.beginPath();
  if (rims.length > 1) { c.moveTo(...rims[0]!); c.lineTo(...rims[1]!); }
  seen.forEach((side, i) => { c.moveTo(...rims[i]!); c.lineTo(...at(18, side * 4.4, 9.8)); }); c.stroke();
  for (const [px, py] of rims) {
    c.beginPath(); c.roundRect(px - 3 * flat, py - 2.2 * s, 6 * flat, 4.6 * s, [1.2 * s, 1.2 * s, 2.3 * s, 2.3 * s]); c.fill();
    c.save(); c.strokeStyle = 'rgb(214 232 238 / .8)'; c.lineWidth = 0.6 * s; c.beginPath(); c.moveTo(px - 1.3 * flat, py + 0.6 * s); c.lineTo(px + 0.3 * flat, py - 1.2 * s); c.stroke(); c.restore();
  }
  c.restore();
}

/** A red crab, about 60 wide, that walks sideways. */
export const drawCrab = (c: Ctx, x: number, y: number, s: number, stride: number, night: number) => put(c, crab, ((Math.floor(stride) % 4) + 4) % 4, x, y - 6.4 * s, 72 * s, night);
/** The big starfish, lying flat with its middle on the point given. */
export const drawStar = (c: Ctx, x: number, y: number, s: number, night: number) => put(c, star, 0, x, y, 46 * s, night);
/** Where the pictures of each small thing begin on their sheet, how large they are, and how far their foot lies below the middle. */
const SMALL = { scallop: [0, 31, 6.8], conch: [6, 31, 3.6], starfish: [12, 35.6, 4.2], glasses: [16, 46.5, 7.3], coconut: [17, 24.8, 5.4] } as const;
export const drawSmall = (c: Ctx, kind: keyof typeof SMALL, tint: number, night: number) => { const [from, wide, foot] = SMALL[kind]; put(c, bits, from + tint, 0, -foot, wide, night); };
