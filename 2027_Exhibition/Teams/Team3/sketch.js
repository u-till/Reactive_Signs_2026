// Reactive Signs 2026 — Team 3 — ribbed glass
// Bars behind ribbed glass, stipple print, tracked visitor adds depth. Greys only.

// --- background
const BACKGROUND = {
  paper: 8, // background grey
  ink: 228, // bar grey
  image: '', // optional picture path, '' = none
};

// --- bars
const BARS = {
  count: 7, // bars across the poster
  thin: 0.1, // thinnest width, 1 = touches neighbours
  thick: 0.5, // swollen width
  swellLength: 0.4, // swelling length, poster widths
  swellSpread: 2.2, // neighbouring bars swelling together
  // next four: only while the visitor walks
  relief: 0.45, // swellings come forward, 0 = flat
  shade: 0.8, // light and shadow on swellings, 0 = one grey
  fullAt: 0.15, // walking speed for full waves, room widths/s
  calm: 0.9, // seconds to go flat when standing still
  seed: 7, // swelling pattern
};

// --- current: carries the swellings, down some bars, up others
const CURRENT = {
  idle: 0.065, // drift with nobody moving, poster heights/s
  directions: 'duuddudu', // per bar, left to right, repeating: d = down, u = up
  across: 1, // poster widths sideways per room width walked
  along: 1, // poster heights along the bars per room depth walked
  inertia: 0.4, // seconds to pick up and calm down
  variation: 0.6, // speed difference between bars, 0 = all equal
};

// --- sides: bars squeezed toward the left and right edges
const SIDES = {
  squeeze: 5, // times thinner and closer at the edge, 1 = off
  from: 0.62, // start: 0 = middle, 1 = edge
  dissolve: 1, // squeezed bars melt into grain, 0 = off
};

// --- warp: lines where bars swell into lenses, follow the visitor
// amount, bundle, lines, spacing: with the visitor in the middle
const WARP = {
  amount: 0.25, // 0 = off, 1 = pulled into a point
  widen: 'bars', // 'bars' = bars swell into lenses, 'gaps' = gaps open, bars pinch
  bundle: 1, // bars per lens
  lines: 3, // lines above each other, 0 = off
  spacing: 0.35, // line to line, poster heights
  reach: 0.1, // how far up and down a line pulls, poster heights
  far: 0.2, // middle line height, visitor far: 0 = top, 1 = bottom
  near: 0.8, // middle line height, visitor close
  tilt: 6, // degrees, tips down toward the visitor's side, 0 = level
};

// --- corners: the warp turns into these toward each corner of the room
const CORNERS = {
  pull: 1, // 0 = off, same warp everywhere
  farLeft: { lines: 8, spacing: 0.15, amount: 0.7 }, // rows of beads
  farRight: { lines: 6, spacing: 0.2, bundle: 3, amount: 1 }, // net
  nearLeft: { bundle: 6, spacing: 0.45, amount: 1 }, // giant lenses
  nearRight: { lines: 5, spacing: 0.25, amount: 1 }, // honeycomb, every bar a lens
};

// --- print: greys become dots
const PRINT = {
  grain: 0.6, // greys turned into dots, 0 = off, 1 = dots only
  dot: 1, // dot size, px
  soft: 0.25, // soft rim on the middle bars, in bar spacings, 0 = sharp
  seed: 4, // dot scatter
};

// --- glass
const GLASS = {
  ribs: 1, // ribs across the poster
  pattern: 'vertical', // 'cross', 'vertical' or 'horizontal'
  squeeze: 1.2, // background ribs shown per rib, 1 = flat, negative = mirrored
  depth: 0.069, // glass behind the screen, poster widths, 0 = fixed
  seam: 0.14, // groove roundness, 0 = sharp
  relief: 0, // light and shade on the ribs
  shine: 0, // reflection on the ribs
  tone: 242, // glass grey, 255 = clear
};

// --- viewer: tracked position to depth, lengths in poster widths
const VIEWER = {
  roomWidth: 2.6, // tracked sideways range
  distance: 0.345, // viewer to screen, smaller = stronger parallax
  eyeHeight: 0.42, // 0 = top, 1 = bottom
  depthNear: 0.1, // bars behind the screen, visitor close
  depthFar: 0.6, // bars behind the screen, visitor far
  smoothing: 0.2, // seconds to follow the visitor
};

let backdrop; // 2D layer behind the glass
let glassLayer; // WebGL layer, the glass
let glassShader;
let picture; // loaded BACKGROUND.image
let visitor; // smoothed position, speed, stir
const current = { x: 0, y: 0 }; // flow speed, poster widths/s
const flow = { x: 0, y: 0 }; // flow travelled, poster widths

async function setup() {
  createPosterCanvas();
  noiseSeed(BARS.seed);
  noiseDetail(2, 0.5);

  if (BACKGROUND.image) {
    try {
      picture = await loadImage(BACKGROUND.image);
    } catch (error) {
      console.error(`Could not load the image ${BACKGROUND.image}.`, error);
    }
  }

  buildLayers();
}

function draw() {
  const margin = bleed();
  if (glassLayer.width !== width || glassLayer.height !== height || backdrop.width !== width + 2 * margin) {
    buildLayers();
  }
  followVisitor();
  steerCurrent();

  // bars layer, as seen from the visitor
  const layer = barsLayer();
  backdrop.push();
  backdrop.translate(margin + layer.x, margin + layer.y);
  backdrop.scale(layer.scale);
  drawBackdrop(backdrop, visibleArea(layer, margin), vanishingPoint(layer));
  backdrop.pop();

  // glass on top
  glassLayer.shader(glassShader);
  glassShader.setUniform('uBackdrop', backdrop);
  glassShader.setUniform('uPoster', [width, height]);
  glassShader.setUniform('uBleed', margin);
  glassShader.setUniform('uPixel', 1 / pixelDensity());
  glassShader.setUniform('uRibs', ribCounts());
  glassShader.setUniform('uSqueeze', GLASS.squeeze);
  glassShader.setUniform('uSlide', glassSlide());
  glassShader.setUniform('uSeam', GLASS.seam);
  glassShader.setUniform('uRelief', GLASS.relief);
  glassShader.setUniform('uShine', GLASS.shine);
  glassShader.setUniform('uTone', GLASS.tone / 255);
  const from = constrain(SIDES.from, 0, 1);
  // print and side squeeze
  glassShader.setUniform('uInks', [
    Math.min(BACKGROUND.paper, BACKGROUND.ink) / 255,
    Math.max(BACKGROUND.paper, BACKGROUND.ink) / 255,
  ]);
  glassShader.setUniform('uGrain', constrain(PRINT.grain, 0, 1));
  glassShader.setUniform('uDot', Math.max(PRINT.dot, 0.25));
  glassShader.setUniform('uScatter', PRINT.seed);
  glassShader.setUniform('uSoft', Math.max(PRINT.soft, 0));
  glassShader.setUniform('uSides', [from, Math.max(SIDES.squeeze, 0.05), from < 1 ? Math.max(SIDES.dissolve, 0) : 0]);
  // bar spacing on screen, px
  glassShader.setUniform('uSpacing', (width / Math.max(Math.round(BARS.count), 1)) * layer.scale);
  glassLayer.plane(width, height);

  image(glassLayer, 0, 0, width, height);
}

// --- viewer

// Smoothed tracked position and walking speed.
function followVisitor() {
  const x = constrain(poster.posNormal.x, 0, 1);
  const y = constrain(poster.posNormal.y, 0, 1);
  if (!visitor) visitor = { x, y, speedX: 0, speedY: 0, walkX: 0, walkY: 0, stir: 0 };

  const seconds = frameSeconds();
  const follow = VIEWER.smoothing > 0 ? 1 - Math.exp(-seconds / VIEWER.smoothing) : 1;
  const before = { x: visitor.x, y: visitor.y };
  visitor.x = lerp(visitor.x, x, follow);
  visitor.y = lerp(visitor.y, y, follow);
  visitor.speedX = seconds > 0 ? (visitor.x - before.x) / seconds : 0; // room widths/s
  visitor.speedY = seconds > 0 ? (visitor.y - before.y) / seconds : 0; // room depths/s

  // stir: 0 = flat, 1 = wavy; jitter below STILL is ignored
  const STILL = 0.03;
  const average = 1 - Math.exp(-seconds / 0.25);
  visitor.walkX = lerp(visitor.walkX, visitor.speedX, average);
  visitor.walkY = lerp(visitor.walkY, visitor.speedY, average);
  const speed = Math.hypot(visitor.walkX, visitor.walkY);
  const wanted = constrain((speed - STILL) / Math.max(BARS.fullAt - STILL, 0.001), 0, 1);
  const time = wanted > visitor.stir ? 0.2 : BARS.calm;
  visitor.stir = lerp(visitor.stir, wanted, time > 0 ? 1 - Math.exp(-seconds / time) : 1);
  if (wanted === 0 && visitor.stir < 0.002) visitor.stir = 0; // flat at rest
}

// Walking steers the flow; slow drift otherwise.
function steerCurrent() {
  const seconds = frameSeconds();
  const tall = height / width;
  const targetX = CURRENT.across * visitor.speedX;
  const targetY = (CURRENT.idle + CURRENT.along * visitor.speedY) * tall;

  const pickUp = CURRENT.inertia > 0 ? 1 - Math.exp(-seconds / CURRENT.inertia) : 1;
  current.x = lerp(current.x, targetX, pickUp);
  current.y = lerp(current.y, targetY, pickUp);
  flow.x += current.x * seconds;
  flow.y += current.y * seconds;
}

// Seconds since the last frame, capped.
function frameSeconds() {
  return Math.min(deltaTime, 100) / 1000;
}

// Eye: x and y on the poster plane, distance, px.
function eye(nx) {
  return [
    width * (0.5 + (nx - 0.5) * VIEWER.roomWidth),
    height * VIEWER.eyeHeight,
    width * Math.max(VIEWER.distance, 0.05), // never on the screen
  ];
}

// Sideways slide of the glass, px.
function glassSlide() {
  const [eyeX, , distance] = eye(visitor.x);
  const depth = GLASS.depth * width;
  return ((eyeX - width / 2) * depth) / Math.max(distance + depth, 1);
}

// Bars layer on screen: point * scale + (x, y).
function barsLayer() {
  const [eyeX, eyeY, distance] = eye(visitor.x);
  const depth = lerp(VIEWER.depthFar, VIEWER.depthNear, visitor.y) * width; // behind the screen, px
  const middle = 0.5 * (VIEWER.depthFar + VIEWER.depthNear) * width; // same, in mid-room
  const reach = Math.max(distance + depth, 1); // eye to bars
  return {
    scale: (distance + middle) / reach,
    x: (eyeX * depth - (width / 2) * middle) / reach,
    y: (eyeY * (depth - middle)) / reach,
    eyeX,
    eyeY,
  };
}

// Layer point straight in front of the eye.
function vanishingPoint(layer) {
  return { x: (layer.eyeX - layer.x) / layer.scale, y: (layer.eyeY - layer.y) / layer.scale };
}

// Visible part of the layer, layer coordinates.
function visibleArea(layer, margin) {
  return {
    left: (-margin - layer.x) / layer.scale,
    right: (width + margin - layer.x) / layer.scale,
    top: (-margin - layer.y) / layer.scale,
    bottom: (height + margin - layer.y) / layer.scale,
  };
}

// Largest visible part, any visitor position.
function largestArea(margin) {
  const whole = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  const here = { x: visitor.x, y: visitor.y };
  for (const [x, y] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ]) {
    visitor.x = x;
    visitor.y = y;
    const area = visibleArea(barsLayer(), margin);
    whole.left = Math.min(whole.left, area.left);
    whole.right = Math.max(whole.right, area.right);
    whole.top = Math.min(whole.top, area.top);
    whole.bottom = Math.max(whole.bottom, area.bottom);
  }
  visitor.x = here.x;
  visitor.y = here.y;
  return whole;
}

// --- background

// Extra backdrop beyond the poster edges, px.
function bleed() {
  const [across, down] = ribCounts();
  const ribSize = Math.max(across ? width / across : 0, down ? height / down : 0);
  return Math.ceil(0.5 * Math.abs(GLASS.squeeze - 1) * ribSize) + 2;
}

function buildLayers() {
  const margin = bleed();
  if (!backdrop) {
    backdrop = createGraphics(width + 2 * margin, height + 2 * margin);
    glassLayer = createGraphics(width, height, WEBGL);
    glassLayer.noStroke();
    glassShader = glassLayer.createShader(GLASS_VERT, glassFrag());
  } else {
    backdrop.resizeCanvas(width + 2 * margin, height + 2 * margin);
    glassLayer.resizeCanvas(width, height);
  }
}

// Everything behind the glass, in layer coordinates.
function drawBackdrop(g, area, vanish) {
  g.background(BACKGROUND.paper);

  if (picture) {
    // cover everything ever visible
    const whole = largestArea(bleed());
    const w = whole.right - whole.left;
    const h = whole.bottom - whole.top;
    const scale = Math.max(w / picture.width, h / picture.height);
    g.image(
      picture,
      (whole.left + whole.right) / 2 - (picture.width * scale) / 2,
      (whole.top + whole.bottom) / 2 - (picture.height * scale) / 2,
      picture.width * scale,
      picture.height * scale,
    );
  }

  drawBars(g, area, vanish);
}

// Bars as ribbons: swell, come forward, catch light, squeezed at the sides.
function drawBars(g, area, vanish) {
  const count = Math.round(BARS.count);
  if (count < 1) return;

  // size change per swelling; REST stays in the layer plane
  const REST = 0.35;
  const relief = constrain(BARS.relief, 0, 1.2) * visitor.stir;
  const zoom = (swell) => 1 / Math.max(1 - (swell - REST) * relief, 0.25);

  // squeeze and sunken stretches bring outside bars into view
  const sides = sideSqueeze(area);
  const reach = 1 / zoom(0);
  const left = vanish.x + (sides.open(area.left) - vanish.x) * reach;
  const right = vanish.x + (sides.open(area.right) - vanish.x) * reach;

  const gap = width / count; // bar to bar
  const here = warpHere();
  const warp = warpLines(area, here);
  const lens = WARP.widen !== 'gaps'; // bars widen
  // bundle between two whole sizes: knots in between
  const bundle = Math.max(here.bundle, 1);
  const small = Math.floor(bundle);
  const knotsOf = (i, size) => {
    const cell = Math.floor(i / size);
    const knot = (cell * size + size / 2 + (lens ? 0.5 : 0)) * gap;
    return [lens && i === cell * size ? knot - size * gap : knot, knot]; // lens bar: edges pulled apart
  };

  // outline step: 12 points per swelling, at most 360
  const stepY = Math.max((BARS.swellLength * width) / 12, (area.bottom - area.top) / 360);
  const top = Math.floor(area.top / stepY) * stepY;
  const steps = Math.ceil((area.bottom - top) / stepY);
  const swellSteps = (BARS.swellLength * width) / stepY; // steps per swelling

  // far from the vanishing point first
  const bars = [];
  for (let i = Math.floor(left / gap) - 1; i <= Math.ceil(right / gap); i++) bars.push(i);
  bars.sort((a, b) => Math.abs((b + 0.5) * gap - vanish.x) - Math.abs((a + 0.5) * gap - vanish.x));

  const ctx = g.drawingContext;
  for (const i of bars) {
    const x = (i + 0.5) * gap;
    const speed = barSpeed(i);
    // pull centres of the left and right edge
    const [left0, right0] = knotsOf(i, small);
    const [left1, right1] = knotsOf(i, small + 1);
    const knots = { left: lerp(left0, left1, bundle - small), right: lerp(right0, right1, bundle - small) };
    const swells = [];
    for (let step = 0; step <= steps; step++) swells.push(barSwell(x, top + step * stepY, speed));

    // outline points: place and grey
    const points = swells.map((swell, step) => {
      const z = zoom(swell);
      const before = swells[Math.max(step - 1, 0)];
      const after = swells[Math.min(step + 1, steps)];
      const slope = ((after - before) / 2) * swellSteps; // > 0: faces the light
      const lit = constrain(0.3 + 0.7 * swell + 0.18 * slope, 0.1, 1);
      return {
        x: vanish.x + (x - vanish.x) * z,
        y: top + step * stepY,
        half: 0.5 * gap * lerp(BARS.thin, BARS.thick, swell) * z,
        grey: Math.round(
          lerp(BACKGROUND.paper, BACKGROUND.ink, lerp(1, lit, constrain(BARS.shade, 0, 1) * visitor.stir)),
        ),
      };
    });

    // warp lines: extra outline points around each
    let outline = points;
    if (warp) {
      outline = points.slice();
      for (const line of warp.lines) {
        for (const part of [-1, -0.5, 0, 0.5, 1]) {
          const y = warp.y(x) + line.y + part * warp.reach;
          if (y <= top || y >= top + steps * stepY) continue;
          const swell = barSwell(x, y, speed);
          const z = zoom(swell);
          outline.push({
            x: vanish.x + (x - vanish.x) * z,
            y,
            half: 0.5 * gap * lerp(BARS.thin, BARS.thick, swell) * z,
          });
        }
      }
      outline.sort((a, b) => a.y - b.y);
    }

    // each edge pulled toward its knot, then squeezed, on its own
    const place = (px, py, knot) => {
      const scale = warp ? warp.scale(px, py) : 1;
      return sides.close(scale === 1 ? px : knot + (px - knot) * scale);
    };
    for (const o of outline) {
      o.left = place(o.x - o.half, o.y, knots.left);
      o.right = place(o.x + o.half, o.y, knots.right);
    }

    // one shape per bar, light gradient down it
    const light = ctx.createLinearGradient(0, top, 0, top + steps * stepY);
    for (let step = 0; step <= steps; step += 3) {
      const grey = points[step].grey;
      light.addColorStop(step / steps, `rgb(${grey}, ${grey}, ${grey})`);
    }
    ctx.fillStyle = light;

    // left edge down, right edge up, one smooth curve
    const last = outline.length - 1;
    const edge = (k, side) => [side < 0 ? outline[k].left : outline[k].right, outline[k].y];
    const curveTo = (k, next, side) => {
      const [x1, y1] = edge(k, side);
      const [x2, y2] = edge(next, side);
      ctx.quadraticCurveTo(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2);
    };
    ctx.beginPath();
    ctx.moveTo(...edge(0, -1));
    for (let k = 1; k < last; k++) curveTo(k, k + 1, -1);
    ctx.lineTo(...edge(last, -1));
    ctx.lineTo(...edge(last, 1));
    for (let k = last - 1; k > 0; k--) curveTo(k, k - 1, 1);
    ctx.lineTo(...edge(0, 1));
    ctx.closePath();
    ctx.fill();
  }
}

// Warp at the visitor's place: WARP in the middle, CORNERS toward each corner.
function warpHere() {
  const here = { amount: WARP.amount, bundle: WARP.bundle, lines: WARP.lines, spacing: WARP.spacing };
  const places = { farLeft: [0, 0], farRight: [1, 0], nearLeft: [0, 1], nearRight: [1, 1] };
  const START = 0.65; // distance to a corner where its pull starts, middle = 0.71
  for (const [name, [x, y]] of Object.entries(places)) {
    const away = Math.hypot(visitor.x - x, visitor.y - y);
    const pull = constrain(1 - away / START, 0, 1) * constrain(CORNERS.pull, 0, 1); // 1 = in the corner
    for (const key in CORNERS[name]) {
      if (key in here) here[key] += (CORNERS[name][key] - WARP[key]) * pull;
    }
  }
  return here;
}

// Warp lines in layer coordinates, null = off. Height from near/far, tilt from left/right.
function warpLines(area, here) {
  const amount = constrain(here.amount, 0, 1);
  const count = Math.min(here.lines, 40);
  if (!(amount > 0) || !(WARP.reach > 0) || !(count > 0)) return null;
  const margin = bleed();
  const perPixel = (area.bottom - area.top) / (height + 2 * margin); // layer px per poster px
  const at = lerp(WARP.far, WARP.near, visitor.y); // middle line, 0 = top, 1 = bottom
  const middle = { x: (area.left + area.right) / 2, y: area.top + (margin + at * height) * perPixel };
  const slope = Math.tan((WARP.tilt * Math.PI) / 180) * (2 * visitor.x - 1);
  const reach = Math.min(WARP.reach, here.spacing / 2) * height * perPixel; // lines never overlap
  const y = (px) => middle.y + slope * (px - middle.x); // middle line height at px
  // each line: y from the middle one, strength; the last one grows in
  const lines = [];
  for (let k = 0; k < count; k++) {
    lines.push({ y: (k - (count - 1) / 2) * here.spacing * height * perPixel, strength: Math.min(count - k, 1) });
  }
  // sideways scale: 1 = untouched, smallest on a line
  const scale = (px, py) => {
    const fromMiddle = py - y(px);
    let least = 1;
    for (const line of lines) {
      const off = Math.abs(fromMiddle - line.y) / reach;
      if (off < 1) least = Math.min(least, 1 - amount * line.strength * Math.cos((Math.PI / 2) * off) ** 2);
    }
    return least;
  };
  return { y, lines, reach, scale };
}

// Side squeeze. open(x): place without it, close(x): place with it.
function sideSqueeze(area) {
  const middle = (area.left + area.right) / 2; // poster centre line
  const half = (area.right - area.left) / 2; // centre to visible edge
  const from = constrain(SIDES.from, 0, 1);
  const most = Math.max(SIDES.squeeze, 0.05);
  const same = (x) => x; // no squeeze
  if (from >= 1 || most === 1 || half <= 0) return { open: same, close: same };

  // distance from the centre, 1 = edge; squeeze grows from 1 to most
  const growth = (most - 1) / (1 - from);
  const edge = 1 + ((most - 1) * (1 - from)) / 2; // edge without the squeeze
  const open = (a) => {
    if (a <= from) return a;
    if (a <= 1) return a + (growth * (a - from) ** 2) / 2;
    return edge + most * (a - 1);
  };
  const close = (q) => {
    if (q <= from) return q;
    if (q > edge) return 1 + (q - edge) / most;
    return from + (Math.sqrt(1 + 2 * growth * (q - from)) - 1) / growth;
  };
  const bothSides = (bend) => (x) => middle + Math.sign(x - middle) * bend(Math.abs(x - middle) / half) * half;
  return { open: bothSides(open), close: bothSides(close) };
}

// Flow speed of one bar: > 0 down, < 0 up.
function barSpeed(i) {
  const scrambled = Math.sin(i * 127.1 + BARS.seed * 311.7) * 43758.5453;
  const share = scrambled - Math.floor(scrambled); // 0..1 per bar
  return barDirection(i) * (1 + CURRENT.variation * (2 * share - 1));
}

// 1 = down, -1 = up, from CURRENT.directions.
function barDirection(i) {
  const letters = String(CURRENT.directions ?? '')
    .toLowerCase()
    .replace(/[^du]/g, '');
  if (!letters) return 1; // no letters: all down
  const place = ((i % letters.length) + letters.length) % letters.length;
  return letters[place] === 'u' ? -1 : 1;
}

// Swelling of a bar at a point, 0..1.
function barSwell(x, y, speed = 1) {
  const across = (x / width - flow.x) / Math.max(BARS.swellSpread / BARS.count, 0.001);
  const along = (y / width - flow.y * speed) / Math.max(BARS.swellLength, 0.001);
  // two octaves: noise() returns 0..0.75
  const n = noise(noiseCoord(across), noiseCoord(along)) / 0.75;
  const swell = constrain((n - 0.3) / 0.4, 0, 1);
  return swell * swell * (3 - 2 * swell);
}

// Wrap into p5's noise period.
function noiseCoord(value) {
  return ((value % 4096) + 4096) % 4096;
}

// --- glass

// Ribs across and down, same size both ways.
function ribCounts() {
  const across = Math.max(1, Math.round(GLASS.ribs));
  const down = Math.max(1, Math.round((across * height) / width));
  return [GLASS.pattern === 'horizontal' ? 0 : across, GLASS.pattern === 'vertical' ? 0 : down];
}

// Glass shader: ribs bend the view, slid by uSlide.
const GLASS_VERT = `
precision highp float;
attribute vec3 aPosition;
attribute vec2 aTexCoord;
varying vec2 vPos;

void main() {
  vPos = aTexCoord; // 0..1, origin top left
  gl_Position = vec4(aTexCoord.x * 2.0 - 1.0, 1.0 - aTexCoord.y * 2.0, 0.0, 1.0);
}
`;

function glassFrag() {
  // lines of sight per pixel (anti-aliasing)
  const samples = pixelDensity() >= 2 ? 2 : 3;

  return `
precision highp float;
varying vec2 vPos;

// avoid p5's own uniform names (uTint, uSampler, …)
uniform sampler2D uBackdrop;
uniform vec2 uPoster; // poster size, px
uniform float uBleed; // extra backdrop, px
uniform float uPixel; // screen pixel, poster px
uniform vec2 uRibs; // ribs across and down, 0 = none
uniform float uSqueeze;
uniform float uSlide; // glass slide, px
uniform float uSeam;
uniform float uRelief;
uniform float uShine;
uniform float uTone; // glass grey, 0..1
uniform vec2 uInks; // darker and lighter ink, 0..1
uniform float uGrain; // greys turned into dots, 0..1
uniform float uDot; // dot size, px
uniform float uScatter; // dot scatter seed
uniform float uSoft; // soft rim in the middle, bar spacings
uniform vec3 uSides; // squeeze: start (0..1), strength, dissolve
uniform float uSpacing; // bar spacing on screen, px

const int SAMPLES = ${samples};
const vec3 LIGHT = vec3(-0.45, -0.72, 0.53); // toward the light: upper left, in front

// One rib: x = sideways push (-1..1), y = 1 in the groove.
vec2 rib(float s) {
  float u = 2.0 * fract(s) - 1.0;
  float groove = smoothstep(1.0 - max(uSeam, 0.001), 1.0, abs(u));
  return vec2(u * (1.0 - groove), groove);
}

// Fixed random number per dot, 0..1.
float scatter(vec2 place) {
  vec3 p = fract((place + mod(uScatter, 61.0) * vec2(37.0, 91.0)).xyx * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

// Soft rim width at backdrop point B, px.
float rimAt(vec2 B) {
  float outward = abs(B.x - 0.5 * uPoster.x) / (0.5 * uPoster.x + uBleed); // 0 = middle, 1 = edge
  float rim = uSoft * mix(0.15, 1.0, 1.0 - smoothstep(0.1, 0.5, outward));

  float into = clamp((outward - uSides.x) / max(1.0 - uSides.x, 0.001), 0.0, 1.0);
  rim += 2.0 * uSides.z * into * into * into;
  return rim * uSpacing / (1.0 + (uSides.y - 1.0) * into);
}

// Backdrop grey at a poster point.
float backdropAt(vec2 p) {
  vec2 uv = (p + uBleed) / (uPoster + 2.0 * uBleed);
  return dot(texture2D(uBackdrop, clamp(uv, 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
}

// Light streak reflected on a rib.
float streak(float push, vec2 halfway) {
  return pow(max(dot(normalize(vec2(0.55 * push, 1.0)), normalize(halfway)), 0.0), 260.0);
}

// Ribs at P and their sideways push, px.
vec2 pushAt(vec2 P, out vec2 ribX, out vec2 ribY) {
  vec2 size = uPoster / max(uRibs, 1.0);
  vec2 on = step(0.5, uRibs);
  ribX = rib((P.x - uSlide) / size.x) * on.x;
  ribY = rib(P.y / size.y) * on.y;
  return 0.5 * (uSqueeze - 1.0) * size * vec2(ribX.x, ribY.x);
}

// Grey seen at P, aside px off; also backdrop tone and glass clarity.
float look(vec2 P, float aside, out float tone, out float clear) {
  vec2 ribX, ribY;
  vec2 push = pushAt(P, ribX, ribY);
  vec2 on = step(0.5, uRibs);

  tone = backdropAt(P + push + vec2(aside, 0.0));
  float grey = tone * uTone;

  // lit and shaded flanks, dark grooves, light streak
  float flank = 1.0 + uRelief * (ribX.x * LIGHT.x + 0.7 * ribY.x * LIGHT.y);
  float groove = 1.0 - 0.75 * uRelief * (ribX.y + 0.7 * ribY.y);
  grey *= flank;
  grey *= groove;
  clear = uTone * flank * groove;
  vec3 halfway = normalize(LIGHT + vec3(0.0, 0.0, 1.0));
  vec2 body = 1.0 - smoothstep(0.0, 0.25, vec2(ribX.y, ribY.y)); // no streak in the groove
  grey += uShine * (streak(ribX.x, halfway.xz) * on.x * body.x + 0.6 * streak(ribY.x, halfway.yz) * on.y * body.y);

  return grey;
}

void main() {
  vec2 P = vPos * uPoster;
  float count = float(SAMPLES * SAMPLES);

  // this dot: ink threshold and deciding line of sight
  vec2 dotAt = floor(P / uDot);
  float needs = mix(0.004, 0.996, scatter(dotAt));
  float which = scatter(dotAt + 0.5) * count;

  vec2 ribX, ribY;
  float rim = rimAt(P + pushAt(P, ribX, ribY));

  // fan the lines of sight across the soft rim; grain shifts the fan per dot
  vec2 pixel = mod(floor(P / uPixel), 2.0);
  float turn = (2.0 * abs(pixel.x - pixel.y) + pixel.y + 0.5) / 4.0;
  float shift = mix(turn, fract(which), min(4.0 * uGrain, 1.0));

  float range = uInks.y - uInks.x;
  float sum = 0.0; // smooth picture
  float shares = 0.0; // lighter-ink share
  float dots = 0.0; // printed share
  float clears = 0.0; // glass clarity
  float chosen = 0.0; // print of the deciding line of sight
  for (int i = 0; i < SAMPLES; i++) {
    for (int j = 0; j < SAMPLES; j++) {
      vec2 offset = (vec2(float(i), float(j)) + 0.5) / float(SAMPLES) - 0.5;
      float number = float(i * SAMPLES + j);
      float fan = 2.0 * (number + shift) / count - 1.0; // -1..1
      float aside = 0.5 * rim * fan * abs(fan);

      float tone, clear;
      sum += look(P + offset * uPixel, aside, tone, clear);

      // lighter ink where the grey passes the dot threshold
      float share = range < 0.004 ? 0.0 : clamp((tone - uInks.x) / range, 0.0, 1.0);
      float printed = step(needs, share * share);
      shares += share;
      dots += printed;
      clears += clear;
      if (abs(number - floor(which)) < 0.5) chosen = printed;
    }
  }

  // sharp edges stay smooth, soft rims turn into grain
  float stipple = mix(dots / count, chosen, smoothstep(0.0, 1.0, rim));
  float grey = sum / count + uGrain * (stipple - shares / count) * range * (clears / count);
  gl_FragColor = vec4(vec3(grey), 1.0);
}
`;
}
