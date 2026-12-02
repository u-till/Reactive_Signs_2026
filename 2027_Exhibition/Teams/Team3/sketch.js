// Reactive Signs 2026 — Team 3 — ribbed glass
//
// A sheet of cross-ribbed glass covers the whole poster. Behind it floats an
// abstract blob. Every rib of the glass is a small lens that shows a squeezed
// copy of what lies behind it, so the blob breaks into repeated, scalloped
// outlines. The glass itself never changes. The tracked visitor changes what
// is behind it: walking morphs the blob and shifts it, the way things behind
// a window shift when you move.
//
// The poster is black, white and greys only: every tone below is a grey from
// 0 (black) to 255 (white), and an image is shown in greyscale.
//
// Change the look in the four blocks below. To put something else behind the
// glass, edit drawBackdrop().

// ---------------------------------------------------------------- background
const BACKGROUND = {
  paper: 228, // grey of the background
  ink: 8, // grey of the blob
  image: "", // optional picture behind the blob, e.g. "assets/photo.jpg". "" = none.
};

// ---------------------------------------------------------------------- blob
const BLOB = {
  size: 0.66, // width of the blob, 1 = as wide as the poster
  stretch: 2.25, // how much taller than wide
  wobble: 0.55, // how far the outline strays from an oval (0 = a plain oval)
  lobes: 1.6, // low = a few big bulges, high = many small ones
  bands: 3, // 1 = solid blob, more = nested rings that alternate ink and paper
  morphX: 2.4, // how much the shape changes when the visitor walks across the room
  morphY: 1.8, // … and when they walk toward or away from the screen
  seed: 7, // another number gives another family of shapes
};

// --------------------------------------------------------------------- glass
const GLASS = {
  ribs: 14, // ribs across the poster; down the poster they keep the same size
  pattern: "cross", // "cross", "vertical" or "horizontal" ribs
  squeeze: 4.2, // every rib shows a slice of the background this many ribs wide,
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
let visitor; // smoothed tracked position, x and y from 0 to 1

async function setup() {
  createPosterCanvas();
  noiseSeed(BLOB.seed);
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

  // Behind the glass. Drawn with the poster's top-left corner at (0, 0); the
  // backdrop itself is larger by `margin` on every side.
  const margin = bleed();
  backdrop.push();
  backdrop.translate(margin, margin);
  drawBackdrop(backdrop, margin);
  backdrop.pop();

  // The glass in front of it.
  glassLayer.shader(glassShader);
  glassShader.setUniform("uBackdrop", backdrop);
  glassShader.setUniform("uPoster", [width, height]);
  glassShader.setUniform("uBleed", margin);
  glassShader.setUniform("uPixel", 1 / pixelDensity());
  glassShader.setUniform("uRibs", ribCounts());
  glassShader.setUniform("uSqueeze", GLASS.squeeze);
  glassShader.setUniform("uSeam", GLASS.seam);
  glassShader.setUniform("uRelief", GLASS.relief);
  glassShader.setUniform("uShine", GLASS.shine);
  glassShader.setUniform("uTone", GLASS.tone / 255);
  glassShader.setUniform("uDepth", VIEWER.depth * width);
  glassShader.setUniform("uEye", viewpoint(visitor.x, visitor.y));
  glassShader.setUniform("uEyeRef", viewpoint(0.5, 0.5));
  glassLayer.plane(width, height);

  image(glassLayer, 0, 0, width, height);
}

// ------------------------------------------------------------------ viewer

// Follow the tracked position (x: left ↔ right across the room, y: 0 = far
// from the screen, 1 = close to it), eased so tracking jitter does not make
// the picture flicker.
function followVisitor() {
  const x = constrain(poster.posNormal.x, 0, 1);
  const y = constrain(poster.posNormal.y, 0, 1);
  if (!visitor) visitor = { x, y };

  const follow = VIEWER.smoothing > 0 ? 1 - Math.exp(-deltaTime / 1000 / VIEWER.smoothing) : 1;
  visitor.x = lerp(visitor.x, x, follow);
  visitor.y = lerp(visitor.y, y, follow);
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

  drawBlob(g);
}

// An oval whose outline is pushed in and out by noise. Where the visitor
// stands decides which part of the noise is read, so every spot in the room
// has its own shape and walking morphs one into the next.
function drawBlob(g) {
  const radiusX = (BLOB.size * width) / 2;
  const radiusY = radiusX * BLOB.stretch;
  const morphX = (visitor.x - 0.5) * BLOB.morphX;
  const morphY = (visitor.y - 0.5) * BLOB.morphY;

  const outline = [];
  const points = 240;
  for (let i = 0; i < points; i++) {
    const angle = (i / points) * TWO_PI;
    // noise() needs positive coordinates, hence the + 10. With two octaves
    // (see noiseDetail in setup) it returns 0 … 0.75.
    const n = noise(10 + morphX + BLOB.lobes * cos(angle), 10 + morphY + BLOB.lobes * sin(angle));
    const reach = 1 + BLOB.wobble * 2 * (n / 0.75 - 0.5);
    outline.push([cos(angle) * radiusX * reach, sin(angle) * radiusY * reach]);
  }

  // Nested copies of the outline, from the outside in.
  g.noStroke();
  for (let band = 0; band < BLOB.bands; band++) {
    const scale = 1 - band / BLOB.bands;
    g.fill(band % 2 === 0 ? BACKGROUND.ink : BACKGROUND.paper);
    g.beginShape();
    for (const [x, y] of outline) g.vertex(width / 2 + x * scale, height / 2 + y * scale);
    g.endShape(CLOSE);
  }
}

// ------------------------------------------------------------------- glass

// Ribs across and down the poster. Down the poster they get the same size as
// across, so the cross pattern is made of squares.
function ribCounts() {
  const across = Math.max(1, Math.round(GLASS.ribs));
  const down = Math.max(1, Math.round((across * height) / width));
  return [GLASS.pattern === "horizontal" ? 0 : across, GLASS.pattern === "vertical" ? 0 : down];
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
