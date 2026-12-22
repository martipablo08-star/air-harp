import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HIGHEST_NOTE, LOWEST_NOTE, SCALE } from '../src/config.js';
import { lengthToNote, lengthToPitch, noteToHz } from '../src/music.js';

test('A4 is 440 Hz', () => assert.equal(noteToHz(69), 440));

test('halving a string raises it by an octave', () => {
  assert.ok(Math.abs(lengthToPitch(0.2) - lengthToPitch(0.4) - 12) < 1e-9);
});

test('every length lands on a note of the scale, and longer is never higher', () => {
  let previous = Infinity;
  for (let length = 0.02; length < 1.4; length += 0.005) {
    const note = lengthToNote(length);
    assert.ok(SCALE.includes(note % 12));
    assert.ok(note >= LOWEST_NOTE && note <= HIGHEST_NOTE);
    assert.ok(note <= previous);
    previous = note;
  }
});

test('a string keeps its note near a boundary', () => {
  let length = 0.27;
  const note = lengthToNote(length);
  while (lengthToNote(length) === note) length += 0.0001;
  assert.equal(lengthToNote(length, note), note);
  assert.notEqual(lengthToNote(length * 1.2, note), note);
});
