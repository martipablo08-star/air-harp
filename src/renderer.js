import { TAU, clamp, frameOf } from './geometry.js';
import { hands } from './hands.js';
import { stage } from './stage.js';
import { MODES, hueOf, sparks, strings } from './strings.js';

const SEGMENTS = 44;
const ECHOES = 4;
const ECHO_DELAY = 0.032;
const CAMERA_DIM = 'rgba(20, 14, 6, 0.36)';
const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

const path = new Float32Array((SEGMENTS + 1) * 2);
const echoPath = new Float32Array(path.length);

/** Draws one frame. `camera` is true when the video shows behind the canvas. */
export function render(g, time, { camera, skeletons }) {
  const { width, height } = g.canvas;
  const px = stage.scale / 1280;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, width, height);
  g.fillStyle = camera ? CAMERA_DIM : backdrop(g);
  g.fillRect(0, 0, width, height);
  for (const hand of hands) if (hand.visible) drawHand(g, hand, px, skeletons);

  g.globalCompositeOperation = 'lighter';
  g.lineJoin = 'round';
  g.lineCap = 'butt';
  for (const string of strings) drawString(g, string, time, px);
  g.lineCap = 'round';
  for (const spark of sparks) drawSpark(g, spark, px);
  g.globalAlpha = 1;
}

function backdrop(g) {
  const { scale, aspect } = stage;
  const x = scale * 0.6;
  const y = scale * aspect * 0.3;
  const gradient = g.createRadialGradient(x, y, 0, x, y, scale * 0.75);
  gradient.addColorStop(0, '#5a4326');
  gradient.addColorStop(1, '#17120d');
  return gradient;
}

function line(g, x1, y1, x2, y2) {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

function circle(g, x, y, radius) {
  g.beginPath();
  g.arc(x, y, radius, 0, TAU);
  g.stroke();
}

/** Writes the string's bent or vibrating shape at a moment in time into `target`. */
function shapeAt(string, time, frame, target) {
  const { length, ux, uy, nx, ny } = frame;
  const { held, modes, glow } = string;
  const age = Math.max(0, time - string.pluckedAt);
  const speed = TAU * clamp(2.6 / Math.sqrt(length + 0.08), 3, 7.5);
  for (let i = 0; i <= SEGMENTS; i++) {
    const along = i / SEGMENTS;
    let offset = 0;
    if (held) {
      offset = held.offset * (along < held.along ? along / held.along : (1 - along) / (1 - held.along));
    } else if (glow > 0.004) {
      for (let n = 1; n <= MODES; n++) {
        offset += modes[n - 1] * Math.sin(n * Math.PI * along) *
          Math.cos(n * speed * age) * Math.exp(-age * (0.85 + 0.32 * n));
      }
    }
    target[i * 2] = (string.a.x + ux * length * along + nx * offset) * stage.scale;
    target[i * 2 + 1] = (string.a.y + uy * length * along + ny * offset) * stage.scale;
  }
}

function trace(g, points) {
  g.beginPath();
  g.moveTo(points[0], points[1]);
  for (let i = 1; i <= SEGMENTS; i++) g.lineTo(points[i * 2], points[i * 2 + 1]);
}

function drawString(g, string, time, px) {
  const frame = frameOf(string);
  const hue = hueOf(string);
  const energy = string.held ? Math.max(0.45, string.glow) : string.glow;
  const ends = [string.a, string.b].map(({ x, y }) => [x * stage.scale, y * stage.scale]);

  shapeAt(string, time, frame, path);
  if (string.drawing) {
    g.setLineDash([5 * px, 4 * px]);
    g.strokeStyle = '#fff';
    g.lineWidth = 1.6 * px;
    line(g, ...ends[0], ...ends[1]);
    g.setLineDash([]);
  } else {
    if (energy > 0.02) drawEchoes(g, string, time, frame, hue, energy, ends, px);
    drawThread(g, hue, energy, px);
  }
  drawTicks(g, string, time, frame, hue, energy, px);
  drawPosts(g, frame, hue, ends, px);
}

function drawEchoes(g, string, time, frame, hue, energy, ends, px) {
  g.strokeStyle = `hsla(${hue}, 70%, 80%, ${0.28 * energy})`;
  g.lineWidth = px;
  line(g, ...ends[0], ...ends[1]);
  if (string.held) return;
  g.lineWidth = 1.3 * px;
  for (let k = ECHOES; k > 0; k--) {
    shapeAt(string, time - k * ECHO_DELAY, frame, echoPath);
    trace(g, echoPath);
    g.strokeStyle = `hsla(${hue}, 85%, 68%, ${(0.62 - k * 0.11) * energy})`;
    g.stroke();
  }
}

function drawThread(g, hue, energy, px) {
  // Stacked translucent strokes make the glow; canvas shadows are far slower.
  const layers = energy > 0.02
    ? [[17, `hsla(${hue}, 95%, 55%, ${0.16 * energy})`], [7, `hsla(${hue}, 95%, 62%, ${0.42 * energy})`]]
    : [[5, `hsla(${hue}, 60%, 75%, 0.2)`]];
  layers.push([1.5 + 1.5 * energy, `hsl(${hue}, ${40 + 50 * energy}%, ${91 - 4 * energy}%)`]);
  trace(g, path);
  for (const [width, colour] of layers) {
    g.lineWidth = width * px;
    g.strokeStyle = colour;
    g.stroke();
  }
}

function drawTicks(g, string, time, frame, hue, energy, px) {
  const { length, nx, ny } = frame;
  const tick = (along, size, alpha) => {
    const position = clamp(along, 0, 1) * SEGMENTS;
    const i = Math.min(Math.floor(position), SEGMENTS - 1);
    const rest = position - i;
    const x = path[i * 2] + (path[i * 2 + 2] - path[i * 2]) * rest;
    const y = path[i * 2 + 1] + (path[i * 2 + 3] - path[i * 2 + 1]) * rest;
    g.globalAlpha = alpha;
    line(g, x - nx * size, y - ny * size, x + nx * size, y + ny * size);
  };

  const count = clamp(Math.round(length / 0.022), 2, 60);
  g.strokeStyle = `hsl(${hue}, 70%, 88%)`;
  g.lineWidth = 1.3 * px;
  for (let i = 1; i < count; i++) {
    tick(i / count, (i % 5 ? 2.6 : 5) * px * (1 + energy * 0.8), 0.45 + 0.4 * energy);
  }

  // A bright cluster runs outwards from where the string was struck.
  const age = time - string.pluckedAt;
  if (age < 1.1 && !string.drawing) {
    const alpha = clamp(1 - age / 1.1, 0, 1);
    const spread = 0.03 + age * 0.45;
    g.lineWidth = 2 * px;
    for (let i = 0; i < 22; i++) {
      const along = string.pluckedAlong + Math.sin(i * 91.7 + string.pluckedAt * 7) * spread;
      if (along <= 0 || along >= 1) continue;
      tick(along, (4 + 9 * Math.abs(Math.sin(i * 37 + time * 30))) * px * alpha, alpha);
    }
  }
  g.globalAlpha = 1;
}

function drawPosts(g, { nx, ny }, hue, ends, px) {
  for (const [x, y] of ends) {
    g.strokeStyle = '#fff';
    g.lineWidth = 2 * px;
    line(g, x - nx * 13 * px, y - ny * 13 * px, x + nx * 13 * px, y + ny * 13 * px);
    g.strokeStyle = `hsl(${hue}, 80%, 80%)`;
    g.lineWidth = 1.4 * px;
    circle(g, x, y, 4.5 * px);
  }
}

function drawSpark(g, spark, px) {
  const speed = Math.hypot(spark.vx, spark.vy) || 1;
  const size = (2 + 6 * spark.life) * px;
  const x = spark.x * stage.scale;
  const y = spark.y * stage.scale;
  g.globalAlpha = Math.min(1, spark.life * 1.6);
  g.strokeStyle = spark.white ? '#fffdf2' : `hsl(${spark.hue}, 95%, 75%)`;
  g.lineWidth = 2 * px;
  line(g, x, y, x - (spark.vx / speed) * size, y - (spark.vy / speed) * size);
}

function drawHand(g, hand, px, skeletons) {
  const points = hand.points.map(({ x, y }) => [x * stage.scale, y * stage.scale]);
  if (skeletons) {
    g.lineCap = 'round';
    g.strokeStyle = '#0bb80b';
    g.lineWidth = 3.4 * px;
    for (const [from, to] of BONES) line(g, ...points[from], ...points[to]);
    g.fillStyle = '#d00808';
    for (const [x, y] of points) {
      g.beginPath();
      g.arc(x, y, 5 * px, 0, TAU);
      g.fill();
    }
  }
  g.strokeStyle = hand.pinching ? '#ffb13d' : '#fff';
  g.lineWidth = 2.4 * px;
  for (const tip of [4, 8]) circle(g, ...points[tip], 8 * px);
}
