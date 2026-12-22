import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { clearStrings, updateHands } from '../src/hands.js';
import { lengthOf, strings } from '../src/strings.js';

const OPEN = 0.16;
const PINCH = 0.02;
let time = 100;
const step = (...found) => updateHands(found, (time += 0.033));
const times = (count, action) => { for (let i = 0; i < count; i++) action(i); };

/** A plausible 21-point hand whose thumb and index tips are `gap` apart around (x, y). */
function hand(x, y, gap, side = 1) {
  const offsets = [
    [-0.14, 0.22], [-0.1, 0.17], [-0.06, 0.12], [-0.03, 0.07], [0, gap / 2],
    [-0.09, 0.02], [-0.06, -0.02], [-0.03, -0.03], [0, -gap / 2],
    ...[0, 1, 2].flatMap((k) => [
      [-0.11 - k * 0.02, 0.03 + k * 0.01], [-0.1 - k * 0.02, -0.04],
      [-0.09 - k * 0.02, -0.08], [-0.08 - k * 0.02, -0.1],
    ]),
  ];
  return offsets.map(([dx, dy]) => ({ x: x + dx * side, y: y + dy }));
}

function pullApart() {
  times(4, () => step(hand(0.45, 0.3, OPEN), hand(0.55, 0.3, OPEN, -1)));
  times(26, (i) => step(hand(0.45 - i * 0.008, 0.3, PINCH), hand(0.55 + i * 0.008, 0.3, PINCH, -1)));
}

function openAndLeave() {
  times(8, (i) => step(hand(0.25, 0.3, PINCH + i * 0.02), hand(0.75, 0.3, PINCH + i * 0.02, -1)));
}

function handsLeave() {
  time += 1;
  step();
}

beforeEach(() => {
  handsLeave();
  clearStrings();
});

test('pinching both hands and pulling apart draws a string', () => {
  pullApart();
  assert.equal(strings.length, 1);
  assert.equal(strings[0].drawing, true);
  openAndLeave();
  assert.equal(strings.length, 1);
  assert.equal(strings[0].drawing, false);
  assert.ok(Math.abs(lengthOf(strings[0]) - 0.5) < 0.03);
});

test('an index finger crossing a string plucks it', () => {
  pullApart();
  openAndLeave();
  handsLeave();
  assert.equal(strings[0].glow, 0);
  times(10, (i) => step(hand(0.5, 0.6 - i * 0.04, OPEN)));
  assert.equal(strings[0].glow, 1);
});

test('dragging an end retunes a string, and shrinking it removes it', () => {
  pullApart();
  openAndLeave();
  handsLeave();
  const { note, a, b } = strings[0];
  const [fixed, start] = [{ ...a }, { ...b }];
  times(3, () => step(hand(start.x, start.y, OPEN, -1)));
  times(3, () => step(hand(start.x, start.y, PINCH, -1)));
  times(20, (i) => {
    const part = (i + 1) / 20;
    step(hand(start.x + (fixed.x - start.x) * part, start.y + (fixed.y - start.y) * part, PINCH, -1));
  });
  assert.ok(strings[0].note > note);
  times(8, () => step(hand(fixed.x, fixed.y, OPEN, -1)));
  assert.equal(strings.length, 0);
});
