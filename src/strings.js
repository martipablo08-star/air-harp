import { fadeVoice, playString, retuneVoice } from './audio.js';
import { CATCH_DISTANCE, GRAB_RADIUS, MIN_LENGTH, NOTE_HUES } from './config.js';
import { TAU, clamp, distance, frameOf, toLocal } from './geometry.js';
import { lengthToNote } from './music.js';

export const MODES = 9;
const MAX_SPARKS = 420;
const FAST_CROSSING = 0.9;

export const strings = [];
export const sparks = [];

export const lengthOf = (string) => distance(string.a, string.b);
export const isTooShort = (string) => lengthOf(string) < MIN_LENGTH;
export const hueOf = (string) => NOTE_HUES[string.note % 12];

const seconds = () => performance.now() / 1000;
const bendLimit = (string) => Math.min(CATCH_DISTANCE, 0.16 * lengthOf(string));

/** `drawing` is true while the string is still being pulled out (dashed, silent). */
export function addString(a, b, drawing = false) {
  const string = {
    a: { ...a },
    b: { ...b },
    note: null,
    drawing,
    modes: new Float32Array(MODES), // starting amplitude of each harmonic of the wobble
    glow: 0,
    pluckedAt: -9,
    pluckedAlong: 0.5,
    held: null, // { by, along, offset } while a finger is bending it
    voice: null,
  };
  tune(string);
  strings.push(string);
  return string;
}

export function removeString(string) {
  const index = strings.indexOf(string);
  if (index >= 0) strings.splice(index, 1);
  fadeVoice(string);
}

function tune(string) {
  const note = lengthToNote(lengthOf(string), string.note);
  if (note === string.note) return;
  string.note = note;
  retuneVoice(string);
}

export function moveEnd(string, end, point) {
  string[end].x = point.x;
  string[end].y = point.y;
  tune(string);
}

/** Closest string end within reach of a point, or null. */
export function findEnd(point) {
  let found = null;
  let nearest = GRAB_RADIUS;
  for (const string of strings) {
    if (string.drawing) continue;
    for (const end of ['a', 'b']) {
      const gap = distance(point, string[end]);
      if (gap < nearest) {
        nearest = gap;
        found = { string, end };
      }
    }
  }
  return found;
}

export function pluck(string, along, offset, speed) {
  const length = lengthOf(string);
  const point = clamp(along, 0.06, 0.94);
  const height = clamp(offset, -0.16 * length, 0.16 * length) || 0.02;
  const strength = clamp(Math.abs(speed) * 0.35 + Math.abs(offset) * 4, 0.12, 1);

  // Fourier series of a string pulled into a triangle at the pluck point.
  for (let n = 1; n <= MODES; n++) {
    string.modes[n - 1] =
      ((2 * height) / (n * n * Math.PI ** 2 * point * (1 - point))) * Math.sin(n * Math.PI * point);
  }
  string.glow = 1;
  string.pluckedAt = seconds();
  string.pluckedAlong = point;
  string.held = null;
  playString(string, strength);
  throwSparks(string, point, Math.sign(offset), strength);
}

function throwSparks(string, along, side, strength) {
  const { length, ux, uy, nx, ny } = frameOf(string);
  const count = Math.min(18 + Math.floor(strength * 46), MAX_SPARKS - sparks.length);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * TAU;
    const speed = (0.05 + Math.random() ** 2 * 0.42) * (0.4 + strength);
    const position = length * (along + (Math.random() - 0.5) * 0.14);
    sparks.push({
      x: string.a.x + ux * position,
      y: string.a.y + uy * position,
      vx: Math.cos(angle) * speed + nx * side * 0.08,
      vy: Math.sin(angle) * speed + ny * side * 0.08 - 0.05,
      life: 1,
      fade: 0.7 + Math.random() * 1.3,
      hue: hueOf(string),
      white: Math.random() < 0.5,
    });
  }
}

/**
 * Moves a finger or the mouse from one point to the next. Crossing a string
 * quickly plucks it; crossing slowly bends it until it slips off.
 */
export function sweep(id, from, to, elapsed) {
  for (const string of strings) {
    if (string.drawing) continue;
    const before = toLocal(string, from);
    const after = toLocal(string, to);
    const speed = (after.offset - before.offset) / Math.max(elapsed, 0.008);
    const limit = bendLimit(string);

    if (string.held?.by === id) {
      const slipped = after.along < 0.02 || after.along > 0.98 || Math.abs(after.offset) > limit;
      if (slipped) {
        pluck(string, string.held.along, clamp(after.offset, -limit * 1.3, limit * 1.3), speed);
      } else {
        string.held = { by: id, along: clamp(after.along, 0.03, 0.97), offset: after.offset };
      }
      continue;
    }

    const crossed = before.offset * after.offset <= 0 && before.offset !== after.offset;
    if (string.held || !crossed) continue;
    const portion = before.offset / (before.offset - after.offset);
    const along = before.along + (after.along - before.along) * portion;
    if (along <= 0.02 || along >= 0.98) continue;

    if (Math.abs(after.offset) > limit || Math.abs(speed) > FAST_CROSSING) {
      const bend = Math.min(Math.abs(after.offset) + 0.012, limit * 1.3);
      pluck(string, along, Math.sign(after.offset || 1) * bend, speed);
    } else {
      string.held = { by: id, along: clamp(along, 0.03, 0.97), offset: after.offset };
    }
  }
}

/** Lets go of any string this finger is bending. */
export function letGo(id) {
  for (const string of strings) {
    if (string.held?.by === id) pluck(string, string.held.along, string.held.offset, 0.2);
  }
}

/** Advances glow and sparks by dt seconds. */
export function advance(dt) {
  for (const string of strings) {
    if (!string.held) string.glow = Math.max(0, string.glow * Math.exp(-dt * 1.05) - dt * 0.012);
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const spark = sparks[i];
    spark.life -= dt * spark.fade;
    if (spark.life <= 0) {
      sparks[i] = sparks[sparks.length - 1];
      sparks.pop();
      continue;
    }
    const drag = 1 - 1.6 * dt;
    spark.vx *= drag;
    spark.vy = spark.vy * drag + 0.22 * dt;
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
  }
}
