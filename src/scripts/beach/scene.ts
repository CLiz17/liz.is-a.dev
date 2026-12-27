import type { Sand } from './sand';

// The sky, sea and sand, painted by one WebGL shader. `night` runs 0 (day) to 1 (night).

const vertex = `attribute vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }`;

const fragment = `
precision highp float;
uniform vec2 size;      // in CSS pixels
uniform float scale;    // canvas pixels per CSS pixel
uniform float time, night, horizon, shore, tide;
uniform float high, soak, ebb, left; // how far a wave has come, how wet that sand still is, whether it is running back, and the foam it leaves
uniform vec2 sun;       // fraction of the width and height
uniform vec4 drops[10]; // x, y, age, strength
uniform sampler2D field; // the sand: height, slope across, slope down, and freshly moved (to .2), damp (above that)
uniform float fieldTop, peak;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0., a = .5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; }
  return v;
}

vec2 hash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
/** Thin lines between drifting cells, the net that foam makes on water. */
float net(vec2 p, float width) {
  p += (vec2(noise(p * 1.3 + 4.), noise(p * 1.3 + 19.)) - .5) * .9;
  vec2 i = floor(p), f = fract(p);
  float a = 9., b = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), o = .5 + .42 * sin(time * .7 + 6.2832 * hash2(i + g));
    float d = length(g + o - f);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return 1. - smoothstep(width * .45, width, b - a);
}

float shape(float u) { return (noise(vec2(u * 2.2, time * .04)) - .5) * .04 + (noise(vec2(u * 8., 3.)) - .5) * .01; }
/** Where the sea ends when no wave is running up the beach. */
float restline(float u) {
  float swash = .5 + .5 * sin(time * .5 + noise(vec2(u * 1.2, 7.)) * 3.);
  return shore + shape(u) + swash * .035;
}
float waterline(float u) { return restline(u) + tide * (1.12 - shore); }
/** Foam that a wave lets go of as it runs back. It lies still on the sand and breaks up into less and less. */
float strand(vec2 q) {
  float patches = noise(vec2(q.x / 90., q.y / 34.)) * .65 + noise(vec2(q.x / 23. + 7., q.y / 11.)) * .35;
  return net(vec2(q.x / 26., q.y / 12.), .10 + .16 * left) * smoothstep(.0, .12, patches - .78 + left * .42) * min(1., left * 1.6);
}

vec3 skyAt(vec2 q, float u) {
  float y = clamp(q.y / (horizon * size.y), 0., 1.);
  float dusk = 4. * night * (1. - night);
  vec3 day = mix(vec3(.20, .56, .86), vec3(.80, .93, .96), pow(y, 1.5));
  vec3 dark = mix(vec3(.004, .007, .024), vec3(.026, .055, .125), pow(y, 2.4));
  vec3 col = mix(day, dark, night);
  col = mix(col, mix(vec3(.42, .30, .52), vec3(1., .56, .33), pow(y, 1.4)), dusk * .85);

  vec2 s = (q - sun * size) / size.y;
  float d = length(s);
  float rise = smoothstep(.5, 1., night), set = 1. - smoothstep(.2, .5, night);
  vec3 warm = mix(vec3(1., .97, .86), vec3(1., .72, .42), dusk);
  col = mix(col, warm, exp(-d * 6.) * .85 * set);
  col = mix(col, mix(vec3(1., .995, .95), vec3(1., .80, .50), dusk), smoothstep(.044, .042, d) * step(night, .5));
  float disc = smoothstep(.036, .034, d) * step(.5, night);
  col += vec3(.45, .6, .85) * exp(-d * 9.) * .28 * rise;

  // Stars: many small ones, and a few large ones that sparkle
  float clear = (1. - pow(y, 3.) * .8) * smoothstep(.955, .90, y);
  clear *= max(smoothstep(170., 200., abs(q.x - size.x * .5)), smoothstep(20., 34., abs(q.y - 43.))); // the menu
  vec3 stars = vec3(0.);
  for (int layer = 0; layer < 2; layer++) {
    float big = float(layer), pitch = mix(24., 105., big);
    vec2 cell = q / pitch + big * 40., id = floor(cell), r = hash2(id + 3.1);
    vec2 p = (fract(cell) - .5 - (r - .5) * .7) * pitch;
    float h = hash(id), l = length(p);
    float twinkle = .72 + .28 * sin(time * (.8 + h * 2.) + h * 60.);
    float core = smoothstep(mix(1.15, 1.9, big) + r.x * .5, .1, l);
    float halo = exp(-l * mix(1.1, .42, big)) * mix(.35, .55, big);
    float rays = big * (exp(-abs(p.x) * 2.2 - abs(p.y) * .26) + exp(-abs(p.y) * 2.2 - abs(p.x) * .26)) * .6;
    vec3 tint = mix(vec3(.70, .84, 1.), vec3(1., .92, .80), step(.72, r.y));
    stars += tint * (core * 1.35 + halo + rays) * twinkle * step(mix(.42, .5, big), h) * (.5 + .5 * r.x + .3 * big);
  }
  float band = smoothstep(.42, .78, fbm(vec2(u * 1.4 + q.y / size.y * 1.8, q.y / size.y * 3. - u)));
  col += (stars * clear + band * vec3(.045, .06, .11) * (1. - y)) * rise * (1. - disc);
  col = mix(col, vec3(.93, .94, .90) - (fbm(s * 38. + 4.) - .5) * .32, disc);

  // Clouds, thicker towards the horizon
  float c = fbm(vec2(u * 1.7 + time * .008, q.y / size.y * 6.5));
  c = smoothstep(.5, .78, c) * smoothstep(.1, .75, y) * smoothstep(1.02, .85, y);
  vec3 puff = mix(vec3(1.), vec3(.06, .095, .17), night);
  puff = mix(puff, vec3(1., .68, .55), dusk * .8);
  return mix(col, puff, c * mix(.85, .45, night));
}

/** A layer of drawn grains: small round dots, one to a cell, some cells left empty. */
float dots(vec2 q, float pitch, float size, float share) {
  vec2 id = floor(q / pitch), r = hash2(id + pitch);
  vec2 p = (fract(q / pitch) - .5 - (r - .5) * .6) * pitch;
  return (1. - smoothstep(size - .5, size + .5, length(p * vec2(1., 1.25)))) * step(1. - share, hash(id + 17.3));
}

/** Sand drawn the way the water is: a few flat tones with clean edges, and grains dotted on top. */
vec3 sandAt(vec2 q, float u, float line, vec4 dug) {
  float v = q.y / size.y, depth = 1. / (v - horizon + .12), near = smoothstep(shore, 1., v);
  vec3 mid = mix(vec3(.965, .835, .610), vec3(.105, .120, .205), night);
  vec3 pale = mix(vec3(1., .915, .735), vec3(.165, .190, .305), night);
  vec3 deep = mix(vec3(.880, .700, .475), vec3(.062, .072, .138), night);
  vec3 deeper = mix(vec3(.765, .560, .365), vec3(.034, .040, .088), night);
  float dusk = 4. * night * (1. - night);
  mid = mix(mid, vec3(.94, .63, .45), dusk * .6); pale = mix(pale, vec3(1., .75, .53), dusk * .6);
  deep = mix(deep, vec3(.80, .48, .36), dusk * .5); deeper = mix(deeper, vec3(.60, .34, .28), dusk * .45);

  // Wide, soft-shouldered dunes in flat tones
  float dune = fbm(vec2(u * depth * .8, depth * 2.6));
  vec3 col = mix(mid, pale, smoothstep(.555, .575, dune) * .55);
  col = mix(col, deep, smoothstep(.385, .365, dune) * .32);
  // Ripples left by the wind, drawn as broken strokes like the lines on the water
  float bend = depth * 15. + fbm(vec2(u * depth * 1.5, depth * 3.)) * 5.;
  float stroke = abs(fract(bend) - .5), broken = smoothstep(.48, .62, noise(vec2(u * depth * 3.4 + floor(bend) * 5.7, floor(bend) * 3.1)));
  col = mix(col, deep, (1. - smoothstep(.035, .075, stroke)) * broken * .42);
  col = mix(col, pale, (1. - smoothstep(.03, .06, abs(stroke - .10))) * broken * step(.5, fract(bend)) * .5);

  // Dug and heaped sand, in two lit tones and two shaded ones
  vec2 slope = (dug.yz - .5) * 2.5;
  float facing = -slope.x * .85 + slope.y * .30 + (noise(q / 15.) - .5) * .12;
  float raised = smoothstep(2.5, 4., dug.x * 124. - 24.);
  vec3 lit = mix(vec3(1., .965, .84), vec3(.215, .245, .380), night);
  facing += raised * .10;
  col = mix(col, mix(mid, pale, .62), raised);
  col = mix(col, mix(pale, lit, raised), smoothstep(.10, .14, facing - raised * .16));
  col = mix(col, deep, smoothstep(.12, .16, -facing) * .9);
  col = mix(col, deeper, smoothstep(.62, .67, -facing) * .42);

  // Grains, larger towards the front
  float size1 = mix(.75, 1.15, near);
  col = mix(col, deeper, dots(q + 3. * vec2(noise(q / 19.), noise(q / 23. + 8.)), 8., size1, .50) * .50);
  col = mix(col, deep, dots(q + 41., 5., size1 * .8, .55) * .55);
  col = mix(col, mix(vec3(1., .98, .90), vec3(.225, .255, .390), night), dots(q + 97., 11., size1, .55 - .2 * night) * (.75 - .35 * night));

  // Wet sand, with a clean wavy edge and a paler line of water still on it
  float usual = shore + shape(u) + .052, reach = usual + (noise(vec2(u * 9., 2.)) - .5) * .012;
  float damp = 1. - smoothstep(-.0012, .0012, v - reach), half1 = 1. - smoothstep(-.0012, .0012, v - reach - .010);
  // Where a wave has been, it stays dark and then dries in patches, the highest part first
  float most = shore + shape(u) + high * (1.16 - shore) + (noise(vec2(u * 9., 2.)) - .5) * .02;
  if (soak > 0. && v < most) {
    float dry = clamp((v - usual) / max(most - usual, .01), 0., 1.) * .5 + fbm(vec2(u * 7., v * 16.)) * .5;
    damp = max(damp, smoothstep(-.05, .05, soak * 1.35 - .15 - dry));
    half1 = max(half1, smoothstep(-.05, .05, soak * 1.35 - .05 - dry));
  }
  vec3 soaked = mix(vec3(.800, .625, .440), vec3(.030, .058, .115), night);
  col = mix(col, mix(deep, soaked, .4), half1 * .5);
  vec3 wetCol = mix(soaked, deep, smoothstep(.555, .575, dune) * .4);
  wetCol = mix(wetCol, deeper * .86, dots(q, 8., size1, .5) * .5);
  wetCol = mix(wetCol, mid, dots(q + 97., 11., size1, .45) * .6 * (1. - night * .9)); // pale dots on dark, wet sand look like stars
  wetCol = mix(wetCol, deeper, (1. - smoothstep(.035, .075, stroke)) * broken * .35);
  wetCol = mix(wetCol, deeper, smoothstep(.12, .16, -facing) * .7);
  wetCol = mix(wetCol, mid, smoothstep(.12, .16, facing) * .6);
  damp = max(damp, smoothstep(.34, .42, dug.w + (noise(q / 11.) - .5) * .16) * mix(.45, 1., smoothstep(.3, .8, dug.w)));
  float film = 1. - smoothstep(-.0015, .0015, v - line - .012 - ebb * .05 - (noise(vec2(u * 7., time * .12)) - .5) * .016);
  wetCol = mix(wetCol, mix(vec3(.74, .80, .74), vec3(.03, .17, .27), night), film * mix(.55, .8, night));
  col = mix(col, wetCol, damp);
  if (left > 0. && v < most) col = mix(col, mix(vec3(1., .99, .95), vec3(.10, .42, .56), night), strand(q) * smoothstep(0., .012, most - v) * .8);
  // Water standing in a trench, with a few pale lines drifting on it
  float pooled = smoothstep(.93, .96, dug.w);
  vec3 pond = mix(vec3(.345, .735, .760), vec3(.030, .150, .240), night);
  float drift = noise(vec2(q.x * .05 + time * .16, q.y * .24 - time * .07));
  pond = mix(pond, mix(vec3(.86, .97, .94), vec3(.16, .55, .74), night), smoothstep(.66, .72, drift) * .75);
  pond = mix(pond, mix(vec3(.20, .58, .64), vec3(.016, .09, .16), night), smoothstep(.36, .30, drift) * .5);
  col = mix(col, pond, pooled);

  // Plankton left on the wet sand, and stirred up wherever the sand is moved: a soft bloom, never dots
  float bloom = smoothstep(.42, .78, fbm(vec2(u * 5. + time * .03, v * 17. - time * .05)));
  col += vec3(.01, .11, .17) * bloom * night * damp * exp(-max(v - line, 0.) * 9.);
  col += vec3(.01, .15, .22) * min(1., dug.w * 5.) * (1. - .75 * smoothstep(.2, .3, dug.w)) * night * smoothstep(.15, .85, noise(q / 11. + time * .15)) * .6;
  col += vec3(.02, .20, .32) * exp(-max(v - line, 0.) * 15.) * night * .40;
  return col;
}

/** Finds which bit of heaped sand is seen at a pixel, looking from the front backwards. */
vec4 look(vec2 q, out vec2 p) {
  float tall = size.y - fieldTop, high = peak + 1., hop = (high + 24.) / 26.;
  vec4 s = vec4(0.); p = q;
  float k = high, before = high, gap = 1.;
  for (int i = 0; i < 27; i++) {
    vec2 at = vec2(q.x / size.x, (q.y + k - fieldTop) / tall);
    s = at.y > 0. ? texture2D(field, at) : vec4(.1935, .5, .5, 0.);
    float over = s.x * 124. - 24. - k;
    if (over >= 0.) { k = mix(k, before, over / (over + gap)); break; }
    gap = -over; before = k; k -= hop;
  }
  p = vec2(q.x, q.y + k);
  float y = (p.y - fieldTop) / tall;
  return y > 0. ? texture2D(field, vec2(q.x / size.x, y)) : vec4(.1935, .5, .5, 0.);
}

vec3 seaAt(vec2 q, float u, float line, vec4 dug) {
  // The sea itself stays where it is. A wave that runs up the beach is a shallow sheet beyond its usual edge.
  float v = q.y / size.y, rest = restline(u), far = max((v - horizon) / (rest - horizon), 0.), t = min(far, 1.);
  float z = 1. / (t * .93 + .07), wx = (u - .5 * size.x / size.y) * z;
  float sheet = smoothstep(rest, rest + .05, v);
  if (far > 1.) { wx *= pow(far, -.6); z = 1. - .93 * log(far); }
  float near = smoothstep(.04, .4, t), dusk = 4. * night * (1. - night);

  // Swell: rolling sine waves pushed about by noise. The slope decides which tone each part gets.
  vec2 w = vec2(wx * 2.4, z * 5.2 + time * .42);
  w += (vec2(noise(w * .7 + 3.), noise(w * .7 + 11.)) - .5) * 1.5;
  float slope = cos(w.y * 1.7 + w.x * .6) * .42 + cos(w.y * 3.1 - w.x * 1.3 + time * .5) * .30 + cos(w.y * 5.3 + w.x * 2.9 - time * .4) * .20;
  slope += (noise(vec2(wx * 13., z * 24. + time * 1.1)) - .5) * .55;
  float lit = smoothstep(.10, .24, slope) * .55 + smoothstep(.46, .58, slope) * .45;
  float shade = smoothstep(.12, .30, -slope) * .6 + smoothstep(.5, .62, -slope) * .4;

  // Deep blue out at sea, turquoise over the sandbank, almost clear at the edge
  vec3 day = mix(vec3(.035, .31, .57), vec3(.04, .53, .70), smoothstep(0., .38, t));
  day = mix(day, vec3(.16, .75, .77), smoothstep(.30, .78, t));
  day = mix(day, vec3(.54, .90, .84), smoothstep(.76, 1., t));
  day = mix(day, vec3(.20, .74, .77), sheet * (1. - ebb) * smoothstep(.04, .40, line - v));
  vec3 dark = mix(vec3(.008, .022, .055), vec3(.010, .052, .095), smoothstep(0., .5, t));
  dark = mix(dark, vec3(.012, .110, .160), smoothstep(.5, 1., t));
  vec3 col = mix(day, dark, night);
  col = mix(col, vec3(.55, .30, .42), dusk * .5 * (1. - t * .6));
  float tone = mix(.45, 1., near);
  col = mix(col, mix(vec3(.45, .90, .92), vec3(.035, .15, .23), night), lit * tone * .30);
  col = mix(col, mix(vec3(.01, .27, .50), vec3(.002, .012, .038), night), shade * tone * mix(.34, .55, night) * (1. - t * .45));
  col = mix(col, skyAt(vec2(q.x, horizon * size.y * .96), u), exp(-t * 13.) * .55);

  // Light on the water under the sun or moon, broken into dashes
  float dx = (q.x - sun.x * size.x) / size.y;
  float path = exp(-dx * dx * mix(90., 14., t)), low = 4. * night * (1. - night);
  float dash = noise(vec2(wx * 8., z * 30. + time * 1.5)) * .65 + slope * .28;
  float glint = smoothstep(.50, .56, dash + path * .16 - .06) * path;
  col = mix(col, mix(vec3(1., .985, .88), vec3(.62, .74, .90), night), glint * mix(.85, .55, night));
  // The setting sun lays a warm road on the water
  col = mix(col, vec3(1., .70, .40), low * path * (.22 + .6 * smoothstep(.40, .52, dash)) * (1. - t * .55) * (1. - smoothstep(.3, .55, night)));

  // Breakers: each has a shaded face, a thick white lip and a net of foam behind it
  float phase = z * 1.75 + time * .115 + noise(vec2(wx * 1.1, 2.)) * .75 + noise(vec2(wx * 4., 8.)) * .16 + (noise(vec2(wx * 13., z * 2. + time * .2)) - .5) * .07;
  float id = floor(phase), f = fract(phase);
  float force = smoothstep(.10, .55, t) * smoothstep(.22, .58, noise(vec2(wx * 1.5 + id * 7.3, id * 3.1))) * (1. - smoothstep(1., 1.35, far));
  float ragged = noise(vec2(wx * 16. + id * 5., f * 9. + time * .4));
  float face = smoothstep(.0, .05, f) * (1. - smoothstep(.10, .13, f)) * force;
  float lipEnd = .115 + (.03 + .13 * ragged) * force;
  float lip = smoothstep(.085, .10, f + (ragged - .5) * .03) * (1. - smoothstep(lipEnd, lipEnd + .02, f)) * step(.05, force);
  lip *= smoothstep(.05, .3, force);
  float web = near > 0. ? net(vec2(wx * 9., z * 13. + time * .10), .20) : 0.;
  float trail = web * force * smoothstep(.10, .16, f) * (1. - smoothstep(.22, .72, f)) * smoothstep(.2, .5, t);
  col = mix(col, mix(vec3(.02, .50, .60), vec3(.006, .05, .085), night), face * .62);
  // A faint net everywhere, like light through shallow water
  float light = web * smoothstep(.30, .9, t) * smoothstep(.35, .65, noise(vec2(wx * 1.7, z * 2.4 - time * .05)));

  // The edge of the water: a thick rim, an older line behind it, lace between
  float d = max(line - v, 0.) * size.y, wob = noise(vec2(q.x * .021, time * .16)), fine = noise(vec2(q.x * .085, time * .3 + 5.));
  float thin = ebb * sheet; // running back, the water is only a film, with hardly any foam at its edge
  float rim = 1. - smoothstep(0., 1.8, d - (4. + wob * 9. + fine * 5.) * (1. - .8 * thin));
  float old = 25. + wob * 26. + fine * 6.;
  float second = (1. - smoothstep(.8, 2.4, abs(d - old) - fine * 1.8)) * smoothstep(.25, .5, noise(vec2(q.x * .03 + 9., time * .1)));
  float lace = net(vec2(q.x / 21., d / 11. - time * .18), .26) * (1. - smoothstep(old - 10., old, d));
  rim *= 1. - .45 * thin; lace *= 1. - thin; second *= 1. - thin;
  if (thin > 0. && left > 0.) lace += strand(q) * thin * (1. - smoothstep(50., 170., d));
  // It drains in long streaks, straight down the beach
  float streak = smoothstep(.60, .74, noise(vec2(q.x * .07 + noise(vec2(q.x * .02, q.y * .012)) * 3., q.y * .011 + time * .55))) * thin;
  float foam = clamp(rim + lace * .85 + second * .75, 0., 1.);

  // Ripples from the visitor's hand
  float ring = 0., bloom = 0.;
  for (int i = 0; i < 10; i++) {
    vec4 p = drops[i];
    if (p.w <= 0.) continue;
    float squash = mix(4.5, 2.4, t), r = length((q - p.xy) * vec2(1., squash)) + slope * 5.;
    ring += (1. - smoothstep(1.5, 4., abs(r - 6. - p.z * 52.))) * exp(-p.z * 1.5) * p.w;
    bloom += exp(-r * r / (260. + p.z * 2600.)) * exp(-p.z * 1.25) * p.w;
  }

  float white = clamp(lip + trail * .8 + foam, 0., 1.);
  vec3 bright = mix(col, vec3(.74, .96, .93), light * .45);
  bright = mix(bright, vec3(.70, .88, .92), smoothstep(.0, 1.6, d - 4. - wob * 9. - fine * 5.) * exp(-abs(d - 8. - wob * 9.) / 5.) * .35);
  bright = mix(bright, mix(vec3(.80, .93, .96), vec3(1.), smoothstep(.25, .6, ragged + rim * .4)), white);
  bright = mix(bright, vec3(.93, 1., .99), clamp(ring, 0., 1.) * .6);

  bright = mix(bright, vec3(.86, .97, .94), streak * .26);
  bright *= mix(vec3(1.), vec3(1., .90, .83), low * .8);

  // At night, anything that moves the water makes the plankton glow
  float patchy = smoothstep(.34, .70, fbm(vec2(wx * 1.3 - time * .02, z * 2.2 + 11.)));
  float dust = smoothstep(.74, .95, noise(vec2(q.x * .33, q.y * .5) + time * .25)) * patchy * near;
  float halo = exp(-abs(f - .12) * 9.) * force * .34;
  float pulse = .55 + .75 * smoothstep(.25, .75, noise(vec2(u * 3.2 - time * .05, 4. + time * .06)));
  float glow = lip * .80 + trail * .34 + rim * .72 + lace * .34 * exp(-d / 26.) + second * .16 + halo * 1.25 + exp(-d / 30.) * .36;
  glow *= pulse;
  glow += light * (.12 + patchy * .30) + dust * .45 + patchy * near * .10 + lit * patchy * near * .12;
  glow += bloom * (.55 + slope * .3 + web * .35) + ring * .75;
  glow += streak * .22;
  vec3 plankton = col + vec3(.01, .23, .56) * glow + vec3(.04, .60, .70) * glow * glow + vec3(.55, .5, .42) * pow(min(glow, 1.35), 4.) * .30;
  col = mix(bright, plankton, smoothstep(.35, 1., night));

  // Thin water at the edge lets the sand through
  float body = mix(smoothstep(0., 60., d) * .62 + .38, smoothstep(0., 260., d) * .42 + .16, thin);
  return d > 60. && thin <= 0. ? col : mix(sandAt(q, u, line, dug), col, clamp(body + foam + streak * .2, 0., 1.));
}

void main() {
  vec2 q = vec2(gl_FragCoord.x / scale, size.y - gl_FragCoord.y / scale);
  float u = q.x / size.y, v = q.y / size.y, line = waterline(u);
  vec3 col = vec3(0.);
  vec2 p = q;
  vec4 dug = vec4(.1935, .5, .5, 0.);
  bool reach = q.y > fieldTop - peak - 1.;
  if (reach) dug = look(q, p);
  // A heap of sand can stand up in front of the water behind it
  bool heaped = reach && p.y - q.y > 1.5 && p.y / size.y > line;
  if (v < horizon && !heaped) col = skyAt(q, u);
  else {
    float side = (line - v) * size.y;
    if (side > -1. && !heaped) col = seaAt(q, u, line, tide > 0. ? dug : vec4(.1935, .5, .5, 0.));
    if (side < 1. || heaped) {
      vec3 sand = sandAt(p, u, line, dug);
      // Shadow thrown to the left by taller sand
      float tall = size.y - fieldTop, here = dug.x * 124. - 24., shade = 0.;
      for (int i = 1; i < 6; i++) {
        float far = float(i) * 6.;
        vec2 at = vec2((p.x + far) / size.x, (p.y - far * .22 - fieldTop) / tall);
        if (at.y > 0.) shade = max(shade, smoothstep(1.5, 3.5, texture2D(field, at).x * 124. - 24. - here - far * .62));
      }
      sand *= mix(vec3(1.), mix(vec3(.87, .80, .78), vec3(.62, .62, .70), night), shade);
      col = heaped ? sand : mix(sand, col, side > -1. ? smoothstep(-1., 1., side) : 0.);
    }
  }
  col += (hash(gl_FragCoord.xy) - .5) / 255.;
  gl_FragColor = vec4(col, 1.);
}`;

export interface Drop { x: number; y: number; born: number; strength: number }
export interface View {
  width: number; height: number; scale: number; time: number; night: number;
  horizon: number; shore: number; tide: number; high: number; soak: number; ebb: number; left: number; sun: [number, number]; drops: Drop[]; sand: Sand;
}

/** Returns a function that paints one frame, or null where WebGL is not available. */
export function createScene(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'at');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const names = ['size', 'scale', 'time', 'night', 'horizon', 'shore', 'tide', 'high', 'soak', 'ebb', 'left', 'sun', 'drops', 'fieldTop', 'peak'] as const;
  const to = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<(typeof names)[number], WebGLUniformLocation>;
  const drops = new Float32Array(40);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  for (const size of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, size, gl.LINEAR);

  return (view: View) => {
    const w = Math.round(view.width * view.scale), h = Math.round(view.height * view.scale);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(to.size, view.width, view.height);
    for (const n of ['scale', 'time', 'night', 'horizon', 'shore', 'tide', 'high', 'soak', 'ebb', 'left'] as const) gl.uniform1f(to[n], view[n]);
    gl.uniform2f(to.sun, ...view.sun);
    gl.uniform1f(to.fieldTop, view.sand.top);
    gl.uniform1f(to.peak, view.sand.peak);
    const pixels = view.sand.pixels();
    if (pixels) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, view.sand.cols, view.sand.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    drops.fill(0);
    view.drops.slice(-10).forEach((d, i) => drops.set([d.x, d.y, view.time - d.born, d.strength], i * 4));
    gl.uniform4fv(to.drops, drops);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
