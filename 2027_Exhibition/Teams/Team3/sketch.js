// Reactive Signs 2026 — Team 3 — ribbed glass
//
// A sheet of ribbed glass covers the whole poster. Behind it stand vertical
// bars that swell and thin along their length, as if something flowed through
// them. Where a bar swells it also comes toward the viewer, so the bars bend
// and catch the light like ribbons in space. Every rib of the glass is a
// small lens that shows a squeezed copy of what lies behind it.
//
// The tracked visitor gives the picture its depth. Screen, glass and bars are
// three layers, one behind the other. When the visitor walks sideways the
// glass and the bars slide along with them, and the further back a layer
// lies, the further it slides. Walking toward the screen brings the bars up
// close behind the glass, where they look large; walking away lets them sink
// back, where they look smaller and slide more.
//
// The current that carries the swellings runs down some bars and up others,
// interlaced, so the swellings of neighbouring bars pass each other. Walking
// steers it: sideways sends the swellings across the bars, toward the screen
// drives them onward, down in some bars and up in others, away from the
// screen sends them back the way they came. With nobody moving they drift
// slowly onward.
//
// The picture is treated like a stipple print. A print has no greys of its
// own: it makes every grey out of dots, many where the grey is light and few
// where it is dark, and leaves flat black and flat white clean. So the grain
// shows wherever an edge is soft. Along the middle of the poster the bars are
// bold and a little out of focus, further out they are sharp, and toward the
// left and right edges the poster squeezes them sideways: they get thinner
// and stand closer together, until they dissolve into grain. All of this
// belongs to the poster and stays where it is. The bars slide through it when
// the visitor walks sideways.
//
// The poster is black, white and greys only: every tone below is a grey from
// 0 (black) to 255 (white), and an image is shown in greyscale.
//
// Change the look in the seven blocks below. To put something else behind the
// glass, edit drawBackdrop().

// ---------------------------------------------------------------- background
const BACKGROUND = {
  paper: 8, // grey of the background
  ink: 228, // grey of the bars
  image: '', // optional picture behind the bars, e.g. "assets/photo.jpg". "" = none.
  //            It is enlarged to cover everything a visitor can ever see behind
  //            the glass, so only its middle part is in view at any one time
};

// ---------------------------------------------------------------------- bars
const BARS = {
  count: 7, // bars across the poster. The glass shows each one about four times
  thin: 0.1, // width of a bar where it is thinnest, 1 = it touches its neighbours
  thick: 0.5, // width where it is fully swollen
  swellLength: 0.4, // how long a swelling is along a bar, in poster widths
  swellSpread: 2.2, // how many neighbouring bars swell together
  // The next four make the bars wavy while the visitor is walking. With
  // nobody moving the bars rest flat: straight and in one grey.
  relief: 0.45, // how far a swelling comes toward the viewer: 0 = flat bars,
  //               1 = all the way to the eye. This bends the bars into ribbons
  shade: 0.8, // how much a swelling is lit and a hollow falls into shadow
  //             (0 = every bar one flat grey)
  fullAt: 0.15, // walking speed that brings the waves to full strength, in room
  //               widths per second (0.15 = crossing the room in about 7 seconds)
  calm: 0.9, // seconds the bars take to go flat once the visitor stands still
  seed: 7, // another number gives another pattern of swellings
};

// ------------------------------------------------------------------- current
// What flows through the bars and carries the swellings along. It runs down
// some bars and up others.
const CURRENT = {
  idle: 0.065, // slow drift when nobody moves, in poster heights per second
  directions: 'duuddudu', // which way each bar flows, from left to right: d = down,
  //                         u = up. The pattern repeats across the bars. As many d
  //                         as u keeps the poster in balance. "du" = strictly
  //                         alternating, "d" = everything flows down
  across: 1, // a visitor walking the whole width of the room sends the swellings
  //            this many poster widths sideways, in the same direction
  along: 1, // a visitor walking the whole depth of the room sends them this many
  //           poster heights along the bars. Walking toward the screen sends them
  //           on the way their bar flows, walking away sends them back
  inertia: 0.4, // seconds the current takes to pick up, and to calm down again
  variation: 0.6, // how much the bars differ in speed. 0 = all equally fast,
  //                 0.6 = the slowest at 0.4 and the fastest at 1.6 times the speed above
};

// --------------------------------------------------------------------- sides
// Toward the left and right edges of the poster the bars are squeezed
// sideways: thinner and closer together the further out they stand, and at
// the very edge they dissolve into grain. This belongs to the poster, not to
// the bars. When the visitor walks sideways the bars slide through it: on one
// side they thin out and dissolve, on the other they come out of the grain
// and fill out. The middle stays bold.
const SIDES = {
  squeeze: 5, // how many times thinner and closer together the bars are at the
  //             very edge than in the middle. 1 = off: the same everywhere
  from: 0.62, // where the squeezing begins: 0 = right in the middle of the poster,
  //             1 = only at the very edge. From there it grows steadily outward
  dissolve: 1, // how far the squeezed bars run into each other on their way to the
  //              edge. 0 = off: they keep their edges. 1 = at the very edge
  //              nothing but grain is left of them
};

// --------------------------------------------------------------------- print
// The stipple print. It has two inks, the two greys of BACKGROUND, and makes
// every grey in between out of dots. Flat black and flat white stay clean, so
// the grain only shows where there are greys: on soft edges (soft below, and
// SIDES.dissolve) and on the light and shade of the ribbons while the visitor
// walks. The dots sit still on the poster, like dots on paper, and the
// picture moves through them.
const PRINT = {
  grain: 0.6, // how much of every grey is turned into dots. 0 = off: smooth greys.
  //             1 = nothing but dots in the two inks, as in a real stipple print
  dot: 1, // size of a dot, in poster pixels
  soft: 0.25, // how far out of focus the bars are along the middle of the poster:
  //             the width of the soft rim on their edges, 1 = as wide as the
  //             distance between two bars. Further out the bars get sharper,
  //             half-way to the sides they are almost sharp. 0 = off: sharp
  //             edges everywhere
  seed: 4, // another number scatters the dots differently
};

// --------------------------------------------------------------------- glass
const GLASS = {
  ribs: 1, // ribs across the poster; down the poster they keep the same size
  pattern: 'vertical', // "cross", "vertical" or "horizontal" ribs
  squeeze: 1.2, // every rib shows a slice of the background this many ribs wide,
  //               squeezed to fit. 1 = flat glass, negative = the slice is mirrored
  depth: 0.069, // how far the glass lies behind the screen, in poster widths. It
  //              slides sideways when the visitor walks sideways. 0 = it stays put
  seam: 0.14, // how round the groove between two ribs is (0 = knife sharp)
  relief: 0.1, // light and shade on the ribs
  shine: 0.1, // reflection of the light on the ribs
  tone: 242, // grey of the glass itself (255 = perfectly clear)
};

// -------------------------------------------------------------------- viewer
// How the tracked position becomes depth. Lengths are in poster widths.
const VIEWER = {
  roomWidth: 2.6, // sideways range the tracking covers
  distance: 0.345, // how far the viewer stands from the screen. Smaller = the layers
  //                slide further and the bars change size more
  eyeHeight: 0.42, // eye level: 0 = top of the poster, 1 = bottom
  depthNear: 0.1, // how far the bars lie behind the screen when the visitor is
  //                 right in front of it
  depthFar: 0.6, // and when the visitor is at the back of the room. In the middle
  //                of the room the bars appear at exactly the size they are drawn
  smoothing: 0.2, // seconds the view takes to follow the visitor
};

let backdrop; // what is behind the glass (2D), redrawn every frame
let glassLayer; // the glass, rendered by a shader (WebGL)
let glassShader;
let picture; // BACKGROUND.image, once loaded
let visitor; // smoothed tracked position (x and y from 0 to 1), how fast it moves, and how stirred up the bars are
const current = { x: 0, y: 0 }; // speed of the flow: across and along the bars, in poster widths per second
const flow = { x: 0, y: 0 }; // how far the current has carried the swellings, in poster widths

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

  // Behind the glass: the layer of bars, drawn where and as large as it
  // appears from where the visitor stands. The backdrop is larger than the
  // poster by `margin` on every side, because the ribs look sideways.
  const layer = barsLayer();
  backdrop.push();
  backdrop.translate(margin + layer.x, margin + layer.y);
  backdrop.scale(layer.scale);
  drawBackdrop(backdrop, visibleArea(layer, margin), vanishingPoint(layer));
  backdrop.pop();

  // The glass in front of it.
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
  // The print: its two inks, its grain, and how soft the picture is where.
  const from = constrain(SIDES.from, 0, 1);
  glassShader.setUniform('uInks', [
    Math.min(BACKGROUND.paper, BACKGROUND.ink) / 255,
    Math.max(BACKGROUND.paper, BACKGROUND.ink) / 255,
  ]);
  glassShader.setUniform('uGrain', constrain(PRINT.grain, 0, 1));
  glassShader.setUniform('uDot', Math.max(PRINT.dot, 0.25));
  glassShader.setUniform('uScatter', PRINT.seed);
  glassShader.setUniform('uSoft', Math.max(PRINT.soft, 0));
  glassShader.setUniform('uSides', [
    from,
    Math.max(SIDES.squeeze, 0.05),
    from < 1 ? Math.max(SIDES.dissolve, 0) : 0,
  ]);
  // From one bar to the next, as large as it appears right now, in pixels.
  glassShader.setUniform('uSpacing', (width / Math.max(Math.round(BARS.count), 1)) * layer.scale);
  glassLayer.plane(width, height);

  image(glassLayer, 0, 0, width, height);
}

// ------------------------------------------------------------------ viewer

// Follow the tracked position (x: left ↔ right across the room, y: 0 = far
// from the screen, 1 = close to it), eased so tracking jitter does not make
// the picture flicker, and note how fast the visitor is walking.
function followVisitor() {
  const x = constrain(poster.posNormal.x, 0, 1);
  const y = constrain(poster.posNormal.y, 0, 1);
  if (!visitor) visitor = { x, y, speedX: 0, speedY: 0, walkX: 0, walkY: 0, stir: 0 };

  const seconds = frameSeconds();
  const follow = VIEWER.smoothing > 0 ? 1 - Math.exp(-seconds / VIEWER.smoothing) : 1;
  const before = { x: visitor.x, y: visitor.y };
  visitor.x = lerp(visitor.x, x, follow);
  visitor.y = lerp(visitor.y, y, follow);
  visitor.speedX = seconds > 0 ? (visitor.x - before.x) / seconds : 0; // room widths per second
  visitor.speedY = seconds > 0 ? (visitor.y - before.y) / seconds : 0; // room depths per second

  // How stirred up the bars are, from 0 (resting flat) to 1 (fully wavy). It
  // rises quickly when the visitor walks and fades when they stand still.
  // Walking is the speed averaged over about a quarter of a second: the jitter
  // of a tracked person standing still points in all directions and cancels
  // out, and whatever is left below STILL does not count.
  const STILL = 0.03;
  const average = 1 - Math.exp(-seconds / 0.25);
  visitor.walkX = lerp(visitor.walkX, visitor.speedX, average);
  visitor.walkY = lerp(visitor.walkY, visitor.speedY, average);
  const speed = Math.hypot(visitor.walkX, visitor.walkY);
  const wanted = constrain((speed - STILL) / Math.max(BARS.fullAt - STILL, 0.001), 0, 1);
  const time = wanted > visitor.stir ? 0.2 : BARS.calm;
  visitor.stir = lerp(visitor.stir, wanted, time > 0 ? 1 - Math.exp(-seconds / time) : 1);
  if (wanted === 0 && visitor.stir < 0.002) visitor.stir = 0; // truly flat at rest
}

// The current that carries the swellings. Walking sideways sends it across
// the bars. Along the bars it runs onward when the visitor walks toward the
// screen and backward when they walk away; onward is down in some bars and up
// in others (see barSpeed). It has inertia, and without movement it settles
// into a slow onward drift.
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

// Time since the last frame. Capped, so a tab that was in the background does
// not come back with one huge step.
function frameSeconds() {
  return Math.min(deltaTime, 100) / 1000;
}

// Where the viewer's eye is for a sideways position in the room (0 … 1): x and
// y on the poster plane and the distance from it, in pixels.
function eye(nx) {
  return [
    width * (0.5 + (nx - 0.5) * VIEWER.roomWidth),
    height * VIEWER.eyeHeight,
    width * Math.max(VIEWER.distance, 0.05), // never right on the screen
  ];
}

// How far the glass has slid sideways, in pixels. It lies a little behind the
// screen, so like anything seen through a window it moves with the visitor:
// to the right when they walk to the right.
function glassSlide() {
  const [eyeX, , distance] = eye(visitor.x);
  const depth = GLASS.depth * width;
  return ((eyeX - width / 2) * depth) / Math.max(distance + depth, 1);
}

// Where the layer of bars appears on the screen. It lies further back than
// the glass, at a depth the visitor sets by walking toward or away from the
// screen. The further back it lies, the smaller it looks and the further it
// slides sideways with the visitor. Returns what takes a point of the layer
// to its place on the poster: multiply by `scale`, then add `x` and `y`.
function barsLayer() {
  const [eyeX, eyeY, distance] = eye(visitor.x);
  const depth = lerp(VIEWER.depthFar, VIEWER.depthNear, visitor.y) * width; // behind the screen, px
  const middle = 0.5 * (VIEWER.depthFar + VIEWER.depthNear) * width; // the same in mid-room
  const reach = Math.max(distance + depth, 1); // from the eye to the bars
  return {
    scale: (distance + middle) / reach,
    x: (eyeX * depth - (width / 2) * middle) / reach,
    y: (eyeY * (depth - middle)) / reach,
    eyeX,
    eyeY,
  };
}

// The point of the layer that lies straight in front of the viewer's eye, in
// the layer's own coordinates. Anything that comes toward the viewer appears
// to move away from this point.
function vanishingPoint(layer) {
  return { x: (layer.eyeX - layer.x) / layer.scale, y: (layer.eyeY - layer.y) / layer.scale };
}

// The part of the layer that can be seen, in the layer's own coordinates.
function visibleArea(layer, margin) {
  return {
    left: (-margin - layer.x) / layer.scale,
    right: (width + margin - layer.x) / layer.scale,
    top: (-margin - layer.y) / layer.scale,
    bottom: (height + margin - layer.y) / layer.scale,
  };
}

// The largest part of the layer that is ever seen, wherever the visitor stands.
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

// -------------------------------------------------------------- background

// How far beyond the poster's edges the ribs can look, in pixels.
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

// Everything behind the glass, drawn every frame. `g` is a p5.Graphics: use
// it like the canvas (g.fill, g.rect, g.image …). Coordinates are those of
// the layer: in the middle of the room (0, 0) to (width, height) is the
// poster. `area` is the part of the layer that can be seen right now, which
// is more than the poster when the layer lies far back or the visitor stands
// to one side, and `vanish` is the point of it straight in front of the
// viewer's eye. Colours end up as greys.
function drawBackdrop(g, area, vanish) {
  g.background(BACKGROUND.paper);

  if (picture) {
    // Fill everything that can ever be seen, keeping the picture's proportions.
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

// Vertical bars that swell and thin along their length, drawn as ribbons in
// space. The swellings are a field of noise laid over the layer, and the
// current carries that field along. Where a bar swells it also comes toward
// the viewer: it looks wider there, it moves sideways, away from the
// vanishing point (which is what bends the bar), and it catches more light.
// Last of all the sides of the poster squeeze the bars together (SIDES).
function drawBars(g, area, vanish) {
  const count = Math.round(BARS.count);
  if (count < 1) return;

  // How much larger (or smaller) a stretch of bar looks for a swelling from
  // 0 to 1. A swelling of REST stays in the plane of the layer.
  const REST = 0.35;
  const relief = constrain(BARS.relief, 0, 1.2) * visitor.stir;
  const zoom = (swell) => 1 / Math.max(1 - (swell - REST) * relief, 0.25);

  // The squeezed sides of the poster show more of the layer than would fit
  // there otherwise, and a sunken stretch is drawn closer to the vanishing
  // point. Both let bars from outside the visible area come into view.
  const sides = sideSqueeze(area);
  const reach = 1 / zoom(0);
  const left = vanish.x + (sides.open(area.left) - vanish.x) * reach;
  const right = vanish.x + (sides.open(area.right) - vanish.x) * reach;

  const gap = width / count; // from the middle of one bar to the middle of the next

  // Outline points down each bar: 12 to every swelling, so a bend stays round
  // however far away (and small) the layer is, but never more than 360. They
  // sit at fixed places of the layer, so they do not crawl when the view moves.
  const stepY = Math.max((BARS.swellLength * width) / 12, (area.bottom - area.top) / 360);
  const top = Math.floor(area.top / stepY) * stepY;
  const steps = Math.ceil((area.bottom - top) / stepY);
  const swellSteps = (BARS.swellLength * width) / stepY; // steps along one swelling

  // Bars far from the vanishing point first: a swelling that comes forward
  // moves outward and has to cover its neighbour.
  const bars = [];
  for (let i = Math.floor(left / gap) - 1; i <= Math.ceil(right / gap); i++) bars.push(i);
  bars.sort((a, b) => Math.abs((b + 0.5) * gap - vanish.x) - Math.abs((a + 0.5) * gap - vanish.x));

  const ctx = g.drawingContext;
  for (const i of bars) {
    const x = (i + 0.5) * gap;
    const speed = barSpeed(i);
    const swells = [];
    for (let step = 0; step <= steps; step++) swells.push(barSwell(x, top + step * stepY, speed));

    // Where each outline point appears, and how light it is there. Only the
    // sideways part of the movement is used: moving points up and down as
    // well would fold a bar over itself.
    const points = swells.map((swell, step) => {
      const z = zoom(swell);
      const before = swells[Math.max(step - 1, 0)];
      const after = swells[Math.min(step + 1, steps)];
      const slope = ((after - before) / 2) * swellSteps; // > 0: the ribbon faces up, toward the light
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

    // One shape per bar, filled with a gradient that follows the light down it.
    const light = ctx.createLinearGradient(0, top, 0, top + steps * stepY);
    for (let step = 0; step <= steps; step += 3) {
      const grey = points[step].grey;
      light.addColorStop(step / steps, `rgb(${grey}, ${grey}, ${grey})`);
    }
    ctx.fillStyle = light;

    // Down the left edge and back up the right one, as one smooth curve: each
    // outline point pulls the line toward itself instead of being a corner.
    // Each edge is squeezed on its own, so a bar gets narrower and moves inward.
    const edge = (step, side) => [sides.close(points[step].x + side * points[step].half), points[step].y];
    const curveTo = (step, next, side) => {
      const [x1, y1] = edge(step, side);
      const [x2, y2] = edge(next, side);
      ctx.quadraticCurveTo(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2);
    };
    ctx.beginPath();
    ctx.moveTo(...edge(0, -1));
    for (let step = 1; step < steps; step++) curveTo(step, step + 1, -1);
    ctx.lineTo(...edge(steps, -1));
    ctx.lineTo(...edge(steps, 1));
    for (let step = steps - 1; step > 0; step--) curveTo(step, step - 1, 1);
    ctx.lineTo(...edge(0, 1));
    ctx.closePath();
    ctx.fill();
  }
}

// The squeeze toward the left and right edges of the poster (SIDES). It is
// laid over the part of the layer that can be seen, so it stays where it is
// on the poster while the layer slides underneath. From SIDES.from outward
// everything gets steadily narrower, down to 1 / SIDES.squeeze of its width at
// the edge of what can be seen. Returns two things to do with a sideways
// position of the layer:
//   open(x)   where the point seen at x would lie without the squeeze
//   close(x)  where the point x of the layer is seen once it is squeezed
function sideSqueeze(area) {
  const middle = (area.left + area.right) / 2; // the centre line of the poster
  const half = (area.right - area.left) / 2; // from there to the edge of what can be seen
  const from = constrain(SIDES.from, 0, 1);
  const most = Math.max(SIDES.squeeze, 0.05);
  const same = (x) => x; // no squeeze: every point stays exactly where it is
  if (from >= 1 || most === 1 || half <= 0) return { open: same, close: same };

  // Distances from the centre line, 1 = the edge. Between `from` and 1 the
  // squeeze grows from 1 to `most`, beyond the edge it stays at `most`.
  const growth = (most - 1) / (1 - from);
  const edge = 1 + ((most - 1) * (1 - from)) / 2; // where the edge would lie without the squeeze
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

// How fast the current runs along one bar, compared with the others, and
// which way: above zero it runs down the bar, below zero up it. Every bar
// gets its own fixed share of the speed, so the swellings do not travel side
// by side.
function barSpeed(i) {
  const scrambled = Math.sin(i * 127.1 + BARS.seed * 311.7) * 43758.5453;
  const share = scrambled - Math.floor(scrambled); // 0 … 1, different for every bar
  return barDirection(i) * (1 + CURRENT.variation * (2 * share - 1));
}

// Which way the current runs along a bar: 1 = down, -1 = up. The letters of
// CURRENT.directions are handed out to the bars from left to right, over and
// over. Bar 0 is the leftmost bar of the poster seen from the middle of the
// room.
function barDirection(i) {
  const letters = String(CURRENT.directions ?? '').toLowerCase().replace(/[^du]/g, '');
  if (!letters) return 1; // no d or u given: every bar flows down
  const place = ((i % letters.length) + letters.length) % letters.length;
  return letters[place] === 'u' ? -1 : 1;
}

// How swollen a bar is at a point of the layer, from 0 to 1. `speed` is that
// bar's share of the flow along the bars, from barSpeed.
function barSwell(x, y, speed = 1) {
  const across = (x / width - flow.x) / Math.max(BARS.swellSpread / BARS.count, 0.001);
  const along = (y / width - flow.y * speed) / Math.max(BARS.swellLength, 0.001);
  // With two octaves (see noiseDetail in setup) noise() returns 0 … 0.75.
  const n = noise(noiseCoord(across), noiseCoord(along)) / 0.75;
  const swell = constrain((n - 0.3) / 0.4, 0, 1);
  return swell * swell * (3 - 2 * swell);
}

// p5's noise repeats every 4096 and is mirrored below zero. Keeping the
// coordinate between 0 and 4096 lets the flow run on in any direction without
// a visible seam.
function noiseCoord(value) {
  return ((value % 4096) + 4096) % 4096;
}

// ------------------------------------------------------------------- glass

// Ribs across and down the poster. Down the poster they get the same size as
// across, so the cross pattern is made of squares.
function ribCounts() {
  const across = Math.max(1, Math.round(GLASS.ribs));
  const down = Math.max(1, Math.round((across * height) / width));
  return [GLASS.pattern === 'horizontal' ? 0 : across, GLASS.pattern === 'vertical' ? 0 : down];
}

// The glass is computed per pixel. Vertical ribs bend the view sideways,
// horizontal ribs bend it up and down. The backdrop already shows the bars
// where they appear from the visitor's position, so the shader only adds the
// glass, slid sideways by `uSlide`.

const GLASS_VERT = `
precision highp float;
attribute vec3 aPosition;
attribute vec2 aTexCoord;
varying vec2 vPos;

void main() {
  vPos = aTexCoord; // 0..1 across the poster, origin at the top left
  gl_Position = vec4(aTexCoord.x * 2.0 - 1.0, 1.0 - aTexCoord.y * 2.0, 0.0, 1.0);
}
`;

function glassFrag() {
  // Each screen pixel is the average of several lines of sight (anti-aliasing).
  const samples = pixelDensity() >= 2 ? 2 : 3;

  return `
precision highp float;
varying vec2 vPos;

// Names must not collide with p5's own uniforms (uTint, uSampler, …).
uniform sampler2D uBackdrop;
uniform vec2 uPoster;      // poster size, px
uniform float uBleed;      // extra backdrop around the poster, px
uniform float uPixel;      // size of one screen pixel, in poster px
uniform vec2 uRibs;        // ribs across (vertical ribs) and down (horizontal ribs), 0 = none
uniform float uSqueeze;
uniform float uSlide;      // how far the glass has slid sideways, px
uniform float uSeam;
uniform float uRelief;
uniform float uShine;
uniform float uTone;       // grey of the glass, 0..1
uniform vec2 uInks;        // the two inks of the print: the darker and the lighter grey, 0..1
uniform float uGrain;      // how much of every grey becomes dots, 0..1
uniform float uDot;        // size of a dot, poster px
uniform float uScatter;    // another number, another scatter of dots
uniform float uSoft;       // width of a soft rim along the middle of the poster, in bar spacings
uniform vec3 uSides;       // the squeeze toward the sides: where it begins (0..1), how strong
                           // it gets, and how far the bars dissolve
uniform float uSpacing;    // from one bar to the next as it appears right now, px

const int SAMPLES = ${samples};
const vec3 LIGHT = vec3(-0.45, -0.72, 0.53); // toward the light: upper left, in front of the glass

// One rib, s counted in ribs. Returns x: how hard it pushes the view sideways
// (-1..1, zero on the crest), y: 1 in the groove between two ribs.
vec2 rib(float s) {
  float u = 2.0 * fract(s) - 1.0;
  float groove = smoothstep(1.0 - max(uSeam, 0.001), 1.0, abs(u));
  return vec2(u * (1.0 - groove), groove);
}

// A number from 0 to 1 for every dot of the print, without any order. It
// depends on nothing but the place of the dot, so the grain never moves or
// flickers: the picture changes underneath it.
float scatter(vec2 place) {
  vec3 p = fract((place + mod(uScatter, 61.0) * vec2(37.0, 91.0)).xyx * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

// How wide the soft rim of an edge is at B, a place behind the glass, in px.
// Along the middle of the poster the picture is out of focus, further out it
// sharpens. Then, where the sides squeeze the bars, every edge is spread
// wider and wider, until the bars have run into each other. Both are counted
// in bar spacings, so the squeeze narrows the rims together with the bars.
float rimAt(vec2 B) {
  float outward = abs(B.x - 0.5 * uPoster.x) / (0.5 * uPoster.x + uBleed); // 0 = middle, 1 = edge
  float rim = uSoft * mix(0.15, 1.0, 1.0 - smoothstep(0.1, 0.5, outward));

  float into = clamp((outward - uSides.x) / max(1.0 - uSides.x, 0.001), 0.0, 1.0);
  rim += 2.0 * uSides.z * into * into * into;
  return rim * uSpacing / (1.0 + (uSides.y - 1.0) * into);
}

// Grey of the backdrop at a point of the poster plane.
float backdropAt(vec2 p) {
  vec2 uv = (p + uBleed) / (uPoster + 2.0 * uBleed);
  return dot(texture2D(uBackdrop, clamp(uv, 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
}

// How bright the light is reflected on a rib: a thin streak where the rib
// faces halfway between the light and someone straight in front of the glass.
float streak(float push, vec2 halfway) {
  return pow(max(dot(normalize(vec2(0.55 * push, 1.0)), normalize(halfway)), 0.0), 260.0);
}

// The glass at point P of the poster: where P sits on its vertical and on its
// horizontal rib, and how far that pushes the view aside, in px.
vec2 pushAt(vec2 P, out vec2 ribX, out vec2 ribY) {
  vec2 size = uPoster / max(uRibs, 1.0);
  vec2 on = step(0.5, uRibs);
  ribX = rib((P.x - uSlide) / size.x) * on.x;
  ribY = rib(P.y / size.y) * on.y;
  return 0.5 * (uSqueeze - 1.0) * size * vec2(ribX.x, ribY.x);
}

// The grey seen at point P of the poster, looking a few px (aside) to the side
// of where the glass sends the view. Also hands back the grey that lies behind
// the glass there (tone) and how much of it the glass lets through (clear).
float look(vec2 P, float aside, out float tone, out float clear) {
  vec2 ribX, ribY;
  vec2 push = pushAt(P, ribX, ribY);
  vec2 on = step(0.5, uRibs);

  tone = backdropAt(P + push + vec2(aside, 0.0));
  float grey = tone * uTone;

  // A lit and a shaded flank on every rib, dark grooves, and a streak of light.
  float flank = 1.0 + uRelief * (ribX.x * LIGHT.x + 0.7 * ribY.x * LIGHT.y);
  float groove = 1.0 - 0.75 * uRelief * (ribX.y + 0.7 * ribY.y);
  grey *= flank;
  grey *= groove;
  clear = uTone * flank * groove;
  vec3 halfway = normalize(LIGHT + vec3(0.0, 0.0, 1.0));
  grey += uShine * (streak(ribX.x, halfway.xz) * on.x + 0.6 * streak(ribY.x, halfway.yz) * on.y);

  return grey;
}

void main() {
  vec2 P = vPos * uPoster;
  float count = float(SAMPLES * SAMPLES);

  // The dot of the print that P lies in, and its two numbers: how light a
  // grey has to be for this dot to be printed in the lighter ink, and which
  // of the lines of sight below decides it.
  vec2 dotAt = floor(P / uDot);
  float needs = mix(0.004, 0.996, scatter(dotAt));
  float which = scatter(dotAt + 0.5) * count;

  // How wide a soft rim is here.
  vec2 ribX, ribY;
  float rim = rimAt(P + pushAt(P, ribX, ribY));

  // A soft edge: the lines of sight fan out sideways over the rim, most of
  // them near its middle. Averaged they give a smooth soft edge. One of them
  // alone gives a sharp edge, in a slightly different place for every dot,
  // and that is the same soft edge made of grain. With grain every dot shifts
  // its fan a little, by its own amount. Without, neighbouring pixels take
  // turns in a fixed order, which looks smooth.
  vec2 pixel = mod(floor(P / uPixel), 2.0);
  float turn = (2.0 * abs(pixel.x - pixel.y) + pixel.y + 0.5) / 4.0;
  float shift = mix(turn, fract(which), min(4.0 * uGrain, 1.0));

  float range = uInks.y - uInks.x;
  float sum = 0.0;    // the smooth picture
  float shares = 0.0; // how much of it is the lighter ink
  float dots = 0.0;   // the same, printed
  float clears = 0.0; // how much the glass lets through
  float chosen = 0.0; // the print along the one line of sight that decides
  for (int i = 0; i < SAMPLES; i++) {
    for (int j = 0; j < SAMPLES; j++) {
      vec2 offset = (vec2(float(i), float(j)) + 0.5) / float(SAMPLES) - 0.5;
      float number = float(i * SAMPLES + j);
      float fan = 2.0 * (number + shift) / count - 1.0; // -1..1
      float aside = 0.5 * rim * fan * abs(fan);

      float tone, clear;
      sum += look(P + offset * uPixel, aside, tone, clear);

      // The print: the lighter ink where the grey is light enough for this
      // dot, the darker ink where it is not. (The share is squared so that
      // the dots of a grey look as light, taken together, as the grey itself:
      // a grey half-way between the inks gives off about a quarter of the
      // light.)
      float share = range < 0.004 ? 0.0 : clamp((tone - uInks.x) / range, 0.0, 1.0);
      float printed = step(needs, share * share);
      shares += share;
      dots += printed;
      clears += clear;
      if (abs(number - floor(which)) < 0.5) chosen = printed;
    }
  }

  // A sharp edge keeps its smooth outline (all lines of sight count), a soft
  // rim turns into grain (only the chosen one counts). uGrain mixes the print
  // into the smooth picture.
  float stipple = mix(dots / count, chosen, smoothstep(0.0, 1.0, rim));
  float grey = sum / count + uGrain * (stipple - shares / count) * range * (clears / count);
  gl_FragColor = vec4(vec3(grey), 1.0);
}
`;
}
