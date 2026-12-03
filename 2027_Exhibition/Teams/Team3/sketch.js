// Reactive Signs 2026 — Team 3 — ribbed glass
//
// A sheet of cross-ribbed glass covers the whole poster. Behind it stand
// vertical bars that swell and thin along their length, as if something
// flowed through them. Every rib of the glass is a small lens that shows a
// squeezed copy of what lies behind it, so the bars break into repeated,
// scalloped shapes. The glass itself never changes. The tracked visitor
// steers the current in the bars: walking sideways sends the swellings across
// the bars, walking toward the screen pulls them down, walking away pushes
// them up. With nobody moving they drift slowly downward.
//
// The poster is black, white and greys only: every tone below is a grey from
// 0 (black) to 255 (white), and an image is shown in greyscale.
//
// Change the look in the five blocks below. To put something else behind the
// glass, edit drawBackdrop().

// ---------------------------------------------------------------- background
const BACKGROUND = {
  paper: 228, // grey of the background
  ink: 8, // grey of the bars
  image: '', // optional picture behind the bars, e.g. "assets/photo.jpg". "" = none.
};

// ---------------------------------------------------------------------- bars
const BARS = {
  count: 8, // bars across the poster. The glass shows each one about four times
  thin: 0.3, // width of a bar where it is thinnest, 1 = it touches its neighbours
  thick: 0.5, // width where it is fully swollen
  swellLength: 0.7, // how long a swelling is along a bar, in poster widths
  swellSpread: 2.2, // how many neighbouring bars swell together
  seed: 7, // another number gives another pattern of swellings
};

// ------------------------------------------------------------------- current
// What flows through the bars and carries the swellings along.
const CURRENT = {
  idle: 0.065, // slow downward drift when nobody moves, in poster heights per second
  across: 1, // a visitor walking the whole width of the room sends the swellings
  //            this many poster widths sideways, in the same direction
  along: 1, // a visitor walking the whole depth of the room sends them this many
  //           poster heights down (toward the screen) or up (away from it)
  inertia: 0.6, // seconds the current takes to pick up, and to calm down again
};

// --------------------------------------------------------------------- glass
const GLASS = {
  ribs: 24, // ribs across the poster; down the poster they keep the same size
  pattern: 'vertical', // "cross", "vertical" or "horizontal" ribs
  squeeze: 3.2, // every rib shows a slice of the background this many ribs wide,
  //               squeezed to fit. 1 = flat glass, negative = the slice is mirrored
  seam: 0.14, // how round the groove between two ribs is (0 = knife sharp)
  relief: 0.1, // light and shade on the ribs
  shine: 0.1, // reflection of the light on the ribs
  tone: 242, // grey of the glass itself (255 = perfectly clear)
};

// -------------------------------------------------------------------- viewer
// How the tracked position becomes a viewpoint in front of the glass.
const VIEWER = {
  roomWidth: 2.6, // sideways range the tracking covers, in poster widths
  near: 1.8, // closest viewing distance, in poster widths
  far: 4, // farthest viewing distance, in poster widths
  eyeHeight: 0.42, // eye level: 0 = top of the poster, 1 = bottom
  depth: 0.35, // how far the background lies behind the glass, in poster widths.
  //              More depth = it shifts further when the visitor moves, 0 = no shift
  smoothing: 0.2, // seconds the view takes to follow the visitor
};

const BLEED = 0.3; // extra background around the poster, in poster widths, so the view can slide

let backdrop; // what is behind the glass (2D), redrawn every frame
let glassLayer; // the glass, rendered by a shader (WebGL)
let glassShader;
let picture; // BACKGROUND.image, once loaded
let visitor; // smoothed tracked position (x and y from 0 to 1) and how fast it moves
const current = { x: 0, y: 0 }; // speed of the flow: across and down, in poster widths per second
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
  if (glassLayer.width !== width || glassLayer.height !== height) buildLayers();
  followVisitor();
  steerCurrent();

  // Behind the glass. Drawn with the poster's top-left corner at (0, 0); the
  // backdrop itself is larger by `margin` on every side.
  const margin = bleed();
  backdrop.push();
  backdrop.translate(margin, margin);
  drawBackdrop(backdrop, margin);
  backdrop.pop();

  // The glass in front of it.
  glassLayer.shader(glassShader);
  glassShader.setUniform('uBackdrop', backdrop);
  glassShader.setUniform('uPoster', [width, height]);
  glassShader.setUniform('uBleed', margin);
  glassShader.setUniform('uPixel', 1 / pixelDensity());
  glassShader.setUniform('uRibs', ribCounts());
  glassShader.setUniform('uSqueeze', GLASS.squeeze);
  glassShader.setUniform('uSeam', GLASS.seam);
  glassShader.setUniform('uRelief', GLASS.relief);
  glassShader.setUniform('uShine', GLASS.shine);
  glassShader.setUniform('uTone', GLASS.tone / 255);
  glassShader.setUniform('uDepth', VIEWER.depth * width);
  glassShader.setUniform('uEye', viewpoint(visitor.x, visitor.y));
  glassShader.setUniform('uEyeRef', viewpoint(0.5, 0.5));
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
  if (!visitor) visitor = { x, y, speedX: 0, speedY: 0 };

  const seconds = frameSeconds();
  const follow = VIEWER.smoothing > 0 ? 1 - Math.exp(-seconds / VIEWER.smoothing) : 1;
  const before = { x: visitor.x, y: visitor.y };
  visitor.x = lerp(visitor.x, x, follow);
  visitor.y = lerp(visitor.y, y, follow);
  visitor.speedX = seconds > 0 ? (visitor.x - before.x) / seconds : 0; // room widths per second
  visitor.speedY = seconds > 0 ? (visitor.y - before.y) / seconds : 0; // room depths per second
}

// The current that carries the swellings. Walking sideways sends it across
// the bars, walking toward the screen pulls it down them, walking away pushes
// it up. It has inertia, and without movement it settles into a slow downward
// drift.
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

// The viewpoint for a tracked position: x, y on the poster plane and the
// distance from it, in pixels.
function viewpoint(nx, ny) {
  return [
    width * (0.5 + (nx - 0.5) * VIEWER.roomWidth),
    height * VIEWER.eyeHeight,
    width * lerp(VIEWER.far, VIEWER.near, ny),
  ];
}

// -------------------------------------------------------------- background

function bleed() {
  return Math.round(width * BLEED);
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
// it like the canvas (g.fill, g.rect, g.image …). The poster is the area from
// (0, 0) to (width, height); up to `margin` pixels beyond that can show when
// the visitor looks through the glass at an angle. Colours end up as greys.
function drawBackdrop(g, margin) {
  g.background(BACKGROUND.paper);

  if (picture) {
    // Fill the whole backdrop, keeping the picture's proportions.
    const w = width + 2 * margin;
    const h = height + 2 * margin;
    const scale = Math.max(w / picture.width, h / picture.height);
    g.image(
      picture,
      width / 2 - (picture.width * scale) / 2,
      height / 2 - (picture.height * scale) / 2,
      picture.width * scale,
      picture.height * scale,
    );
  }

  drawBars(g, margin);
}

// Vertical bars that swell and thin along their length. The swellings are a
// field of noise laid over the poster. The current carries that field along,
// so a swelling runs down a bar, or fades in one bar while it grows in the
// next.
function drawBars(g, margin) {
  const count = Math.round(BARS.count);
  if (count < 1) return;

  const gap = width / count; // from the middle of one bar to the middle of the next
  const extra = Math.ceil(margin / gap); // bars beyond the poster's edges, for the margin
  const steps = 160; // outline points down each bar
  const top = -margin;
  const stepY = (height + 2 * margin) / steps;

  g.noStroke();
  g.fill(BACKGROUND.ink);
  for (let i = -extra; i < count + extra; i++) {
    const x = (i + 0.5) * gap;
    const half = [];
    for (let step = 0; step <= steps; step++) {
      half.push(0.5 * gap * barWidth(x, top + step * stepY));
    }

    // Down the left edge, back up the right edge.
    g.beginShape();
    for (let step = 0; step <= steps; step++) g.vertex(x - half[step], top + step * stepY);
    for (let step = steps; step >= 0; step--) g.vertex(x + half[step], top + step * stepY);
    g.endShape(CLOSE);
  }
}

// Width of a bar at a point of the poster, from BARS.thin to BARS.thick.
function barWidth(x, y) {
  const across = (x / width - flow.x) / Math.max(BARS.swellSpread / BARS.count, 0.001);
  const along = (y / width - flow.y) / Math.max(BARS.swellLength, 0.001);
  // With two octaves (see noiseDetail in setup) noise() returns 0 … 0.75.
  const n = noise(noiseCoord(across), noiseCoord(along)) / 0.75;
  const swell = constrain((n - 0.3) / 0.4, 0, 1);
  return lerp(BARS.thin, BARS.thick, swell * swell * (3 - 2 * swell));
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

// The glass is computed per pixel. The ribs are fixed to the poster: vertical
// ribs bend the view sideways, horizontal ribs bend it up and down, and their
// light and shade never move. Only the point of the background that a pixel
// looks at depends on where the visitor stands.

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
uniform float uSeam;
uniform float uRelief;
uniform float uShine;
uniform float uTone;       // grey of the glass, 0..1
uniform float uDepth;      // distance from the glass to the backdrop, px
uniform vec3 uEye;         // viewer: x, y on the poster plane, z = distance, px
uniform vec3 uEyeRef;      // the viewpoint from which the backdrop sits exactly behind the poster

const int SAMPLES = ${samples};
const vec3 LIGHT = vec3(-0.45, -0.72, 0.53); // toward the light: upper left, in front of the glass
const float MAX_SLOPE = 1.2;                 // steepest line of sight that is still followed

// One rib, s counted in ribs. Returns x: how hard it pushes the view sideways
// (-1..1, zero on the crest), y: 1 in the groove between two ribs.
vec2 rib(float s) {
  float u = 2.0 * fract(s) - 1.0;
  float groove = smoothstep(1.0 - max(uSeam, 0.001), 1.0, abs(u));
  return vec2(u * (1.0 - groove), groove);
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

// The grey seen at point P of the poster.
float look(vec2 P) {
  // Behind the glass: the line of sight from the viewer through P lands here
  // on the backdrop. This is the only part that follows the visitor.
  vec2 slope = clamp((P - uEye.xy) / uEye.z, -MAX_SLOPE, MAX_SLOPE);
  vec2 slopeRef = (P - uEyeRef.xy) / uEyeRef.z;
  vec2 straight = P + (slope - slopeRef) * uDepth;

  // The glass: where P sits on its vertical and on its horizontal rib.
  vec2 size = uPoster / max(uRibs, 1.0);
  vec2 on = step(0.5, uRibs);
  vec2 ribX = rib(P.x / size.x) * on.x;
  vec2 ribY = rib(P.y / size.y) * on.y;
  vec2 push = 0.5 * (uSqueeze - 1.0) * size * vec2(ribX.x, ribY.x);

  float grey = backdropAt(straight + push) * uTone;

  // A lit and a shaded flank on every rib, dark grooves, and a streak of light.
  grey *= 1.0 + uRelief * (ribX.x * LIGHT.x + 0.7 * ribY.x * LIGHT.y);
  grey *= 1.0 - 0.75 * uRelief * (ribX.y + 0.7 * ribY.y);
  vec3 halfway = normalize(LIGHT + vec3(0.0, 0.0, 1.0));
  grey += uShine * (streak(ribX.x, halfway.xz) * on.x + 0.6 * streak(ribY.x, halfway.yz) * on.y);

  return grey;
}

void main() {
  vec2 P = vPos * uPoster;
  float sum = 0.0;
  for (int i = 0; i < SAMPLES; i++) {
    for (int j = 0; j < SAMPLES; j++) {
      vec2 offset = (vec2(float(i), float(j)) + 0.5) / float(SAMPLES) - 0.5;
      sum += look(P + offset * uPixel);
    }
  }
  gl_FragColor = vec4(vec3(sum / float(SAMPLES * SAMPLES)), 1.0);
}
`;
}
