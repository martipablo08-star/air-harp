import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderPluck } from '../src/audio.js';

const RATE = 48000;

function level(samples, from) {
  let sum = 0;
  for (let i = from; i < from + 4000; i++) sum += samples[i] ** 2;
  return 10 * Math.log10(sum / 4000);
}

function energyAt(samples, hz) {
  let re = 0;
  let im = 0;
  for (let i = 4000; i < 4000 + RATE; i++) {
    re += samples[i] * Math.cos((2 * Math.PI * hz * i) / RATE);
    im += samples[i] * Math.sin((2 * Math.PI * hz * i) / RATE);
  }
  return re * re + im * im;
}

for (const note of [39, 51, 62, 75, 91]) {
  test(`note ${note} is in tune, within range and fades`, () => {
    const { samples, frequency } = renderPluck(note, RATE);
    let best = 0;
    let cents = 0;
    for (let c = -40; c <= 40; c += 2) {
      const energy = energyAt(samples, frequency * 2 ** (c / 1200));
      if (energy > best) [best, cents] = [energy, c];
    }
    assert.ok(Math.abs(cents) <= 4, `${cents} cents off`);
    assert.ok(samples.every((sample) => Math.abs(sample) <= 0.81));
    const fade = (level(samples, RATE * 2) - level(samples, RATE / 2)) / 1.5;
    assert.ok(fade < -10 && fade > -35, `${fade} dB/s`);
  });
}
