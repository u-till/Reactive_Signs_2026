// Reactive Signs 2026 — Team 3 — glass brick
//
// One big cross-ribbed glass brick fills the poster. Behind it floats an
// abstract blob. Every rib of the glass is a small lens that shows a squeezed
// copy of what lies behind it, so the blob breaks into repeated, scalloped
// outlines. The tracked visitor is both the viewer and the sculptor: walking
// changes the angle through the glass, and it morphs the blob.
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
// Lengths are in bricks: 1 = the width of one brick (here: of the poster).
const GLASS = {
  cols: 1, // bricks across. 1 × 1 = one big brick,
  rows: 1, // bricks down.   2 × 5 = a wall of square bricks
  ribs: 14, // ribs across one brick; down the brick they keep the same size
  pattern: "cross", // "cross", "vertical" or "horizontal" ribs
  squeeze: 4.2, // every rib shows a slice of the background this many ribs wide,
  //               squeezed to fit. 1 = flat glass, negative = the slice is mirrored
  seam: 0.14, // how round the groove between two ribs is (0 = knife sharp)
  rim: 0.05, // clear border around the ribbed field
  joint: 0.02, // mortar gap around a brick
  corner: 0.04, // corner radius
  thickness: 0.1, // how deep a brick is
  depth: 0.35, // distance from the front of the glass to the background
  relief: 0.1, // light and shade on the ribs
  shine: 0.1, // reflections of the light on the ribs
  tone: 242, // grey of the glass itself (255 = perfectly clear)
  mortar: 240, // grey of the joints
  line: 24, // grey of the brick edges
};

// -------------------------------------------------------------------- viewer
// How the tracked position becomes a viewpoint in front of the glass.
const VIEWER = {
  roomWidth: 2.6, // sideways range the tracking covers, in poster widths
  near: 1.8, // closest viewing distance, in poster widths
  far: 4, // farthest viewing distance, in poster widths
  eyeHeight: 0.42, // eye level: 0 = top of the poster, 1 = bottom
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
  const brick = width / GLASS.cols;
  glassLayer.shader(glassShader);
  glassShader.setUniform("uBackdrop", backdrop);
  glassShader.setUniform("uPoster", [width, height]);
  glassShader.setUniform("uBleed", margin);
  glassShader.setUniform("uPixel", 1 / pixelDensity());
  glassShader.setUniform("uGrid", [GLASS.cols, GLASS.rows]);
  glassShader.setUniform("uRibs", ribCounts());
  glassShader.setUniform("uSqueeze", GLASS.squeeze);
  glassShader.setUniform("uSeam", GLASS.seam);
  glassShader.setUniform("uRim", GLASS.rim * brick);
  glassShader.setUniform("uJoint", GLASS.joint * brick);
  glassShader.setUniform("uCorner", GLASS.corner * brick);
  glassShader.setUniform("uThickness", GLASS.thickness * brick);
  glassShader.setUniform("uDepth", GLASS.depth * brick);
  glassShader.setUniform("uRelief", GLASS.relief);
  glassShader.setUniform("uShine", GLASS.shine);
  glassShader.setUniform("uTone", GLASS.tone / 255);
  glassShader.setUniform("uMortar", GLASS.mortar / 255);
  glassShader.setUniform("uLine", GLASS.line / 255);
  glassShader.setUniform("uEye", viewpoint(visitor.x, visitor.y));
  glassShader.setUniform("uEyeRef", viewpoint(0.5, 0.5));
  glassLayer.plane(width, height);

  image(glassLayer, 0, 0, width, height);
}

// ------------------------------------------------------------------ viewer

// Follow the tracked position (x: left ↔ right across the room, y: 0 = far
// from the screen, 1 = close to it), eased so tracking jitter does not make
// the glass flicker.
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

// Ribs across and down one brick. Down the brick they get the same size as
// across, so the cross pattern is made of squares.
function ribCounts() {
  const brickW = width / GLASS.cols;
  const brickH = height / GLASS.rows;
  const border = brickW * (GLASS.joint + 2 * GLASS.rim);
  const across = Math.max(1, Math.round(GLASS.ribs));
  const down = Math.max(1, Math.round((across * (brickH - border)) / (brickW - border)));
  return [GLASS.pattern === "horizontal" ? 0 : across, GLASS.pattern === "vertical" ? 0 : down];
}

// The glass is computed per pixel. For each pixel the shader follows the line
// of sight from the viewer through the brick: past the front ribs (vertical,
// they bend the view sideways), past the back ribs (horizontal, they bend it
// up and down) and on to the background, and shows the grey found there.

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
uniform vec2 uGrid;        // bricks across, down
uniform vec2 uRibs;        // ribs per brick: across (vertical ribs), down (horizontal ribs)
uniform float uSqueeze;
uniform float uSeam;
uniform float uRim;        // px
uniform float uJoint;      // px
uniform float uCorner;     // px
uniform float uThickness;  // px
uniform float uDepth;      // px
uniform float uRelief;
uniform float uShine;
uniform float uTone;       // greys, 0..1
uniform float uMortar;
uniform float uLine;
uniform vec3 uEye;         // viewer: x, y on the poster plane, z = distance, px
uniform vec3 uEyeRef;      // the viewpoint from which the backdrop lines up with the glass

const int SAMPLES = ${samples};
const vec3 LIGHT = vec3(-0.45, -0.72, 0.53); // toward the light: upper left, in front of the glass
const float MAX_SLOPE = 1.2;                 // steepest line of sight that is still followed

// Distance to the edge of a rounded rectangle centred on the origin (negative inside).
float roundRect(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

// Direction that points out of the rounded rectangle at p.
vec2 roundRectOut(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  vec2 n = (q.x > 0.0 && q.y > 0.0) ? normalize(q) : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  return n * sign(p);
}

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

// The grey seen at point P of the poster.
float look(vec2 P) {
  vec2 pitch = uPoster / uGrid;
  float px = uPoster.x / 480.0; // one pixel of the 480 px wide design

  // Which brick, and where inside it (origin at the brick's centre).
  vec2 cell = clamp(floor(P / pitch), vec2(0.0), uGrid - 1.0);
  vec2 p = P - (cell + 0.5) * pitch;
  vec2 faceHalf = 0.5 * pitch - 0.5 * uJoint;
  float dFace = roundRect(p, faceHalf, uCorner);

  if (dFace > 0.0) {
    // Mortar, a little darker right next to the glass.
    return uMortar * (1.0 - 0.12 * (1.0 - smoothstep(0.0, 2.5 * px, dFace)));
  }

  // Line of sight: how far it travels sideways per unit of depth.
  vec3 toEye = vec3(uEye.xy - P, uEye.z);
  vec2 slope = clamp(-toEye.xy / toEye.z, -MAX_SLOPE, MAX_SLOPE);
  vec2 slopeRef = (P - uEyeRef.xy) / uEyeRef.z;

  float depth = max(uDepth, uThickness * 1.05 + 1.0); // the backdrop lies behind the brick
  float t1 = 0.12 * uThickness; // front ribs, on the inside of the front face
  float t2 = 0.88 * uThickness; // back ribs, on the inside of the back face

  vec2 zoneHalf = faceHalf - uRim;
  float zoneCorner = uCorner * 0.7;

  // Front ribs run vertically and bend the view sideways.
  vec2 p1 = p + slope * t1;
  float width1 = 2.0 * zoneHalf.x / max(uRibs.x, 1.0);
  float zone1 = roundRect(p1, zoneHalf, zoneCorner);
  float in1 = (1.0 - smoothstep(-0.45 * width1, 0.0, zone1)) * step(0.5, uRibs.x);
  vec2 rib1 = rib((p1.x + zoneHalf.x) / width1) * in1;
  float push1 = 0.5 * (uSqueeze - 1.0) * width1 * rib1.x; // shift on the backdrop, px

  // Back ribs run horizontally and bend the view up and down.
  vec2 p2 = p + slope * t2 + vec2(push1 * (t2 - t1) / (depth - t1), 0.0);
  float width2 = 2.0 * zoneHalf.y / max(uRibs.y, 1.0);
  float zone2 = roundRect(p2, zoneHalf, zoneCorner);
  float in2 = (1.0 - smoothstep(-0.45 * width2, 0.0, zone2)) * step(0.5, uRibs.y);
  vec2 rib2 = rib((p2.y + zoneHalf.y) / width2) * in2;
  float push2 = 0.5 * (uSqueeze - 1.0) * width2 * rib2.x;

  // Does the line of sight leave through the back face, or hit a side wall first?
  vec2 pBack = p + slope * uThickness;
  float dBack = roundRect(pBack, faceHalf, uCorner);

  float grey;
  if (dBack > 0.0) {
    float hit = clamp(dFace / (dFace - dBack), 0.0, 1.0); // how deep inside the brick
    grey = uMortar * mix(0.95, 0.78, hit);
  } else {
    vec2 straight = P + (slope - slopeRef) * depth; // where the view lands without ribs
    grey = backdropAt(straight + vec2(push1, push2));
  }

  // The glass itself: its tone, a lit and a shaded flank on every rib, dark grooves.
  grey *= uTone;
  grey *= 1.0 + uRelief * (rib1.x * LIGHT.x + 0.7 * rib2.x * LIGHT.y);
  grey *= 1.0 - 0.75 * uRelief * (rib1.y + 0.7 * rib2.y);

  // The light reflected on the ribs. It sits where a rib faces halfway
  // between the light and the viewer, so it travels as the viewer moves.
  vec3 halfway = normalize(LIGHT + normalize(toEye));
  float tilt = 0.55;
  float shine1 = pow(max(dot(normalize(vec2(tilt * rib1.x, 1.0)), normalize(halfway.xz)), 0.0), 260.0) * in1;
  float shine2 = pow(max(dot(normalize(vec2(tilt * rib2.x, 1.0)), normalize(halfway.yz)), 0.0), 260.0) * in2;
  grey += uShine * (shine1 + 0.6 * shine2);

  // Edges of the ribbed fields, of the back face and of the front face.
  grey = mix(grey, uLine, 0.1 * (1.0 - smoothstep(0.3 * px, 1.0 * px, abs(zone1))));
  grey = mix(grey, uLine, 0.06 * (1.0 - smoothstep(0.3 * px, 1.0 * px, abs(zone2))));
  grey = mix(grey, uLine, 0.28 * (1.0 - smoothstep(0.4 * px, 1.2 * px, abs(dBack))));

  float inside = -dFace;
  float facing = dot(roundRectOut(p, faceHalf, uCorner), LIGHT.xy); // > 0 on edges turned to the light
  float bevel = smoothstep(1.2 * px, 2.0 * px, inside) * (1.0 - smoothstep(3.0 * px, 4.5 * px, inside));
  grey = mix(grey, facing > 0.0 ? 1.0 : uLine, bevel * abs(facing) * 0.3);
  grey = mix(grey, uLine, 0.9 * (1.0 - smoothstep(0.7 * px, 1.5 * px, inside)));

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
