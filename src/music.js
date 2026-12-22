import { HIGHEST_NOTE, LOWEST_NOTE, PITCH_CONSTANT, SCALE } from './config.js';

const HYSTERESIS = 0.35;

/** Frequency in Hz of a MIDI note number. */
export const noteToHz = (note) => 440 * 2 ** ((note - 69) / 12);

/** Unquantised MIDI pitch of a string with the given length. */
export const lengthToPitch = (length) =>
  69 + 12 * Math.log2(PITCH_CONSTANT / Math.max(length, 0.02) / 440);

/**
 * Nearest scale note for a string length.
 * Pass the string's current note to stop it flickering between two neighbours.
 */
export function lengthToNote(length, current = null) {
  const pitch = lengthToPitch(length);
  let best = LOWEST_NOTE;
  let error = Infinity;
  for (let note = LOWEST_NOTE; note <= HIGHEST_NOTE; note++) {
    const distance = Math.abs(note - pitch);
    if (SCALE.includes(note % 12) && distance < error) {
      best = note;
      error = distance;
    }
  }
  if (current !== null && Math.abs(current - pitch) - error < HYSTERESIS) return current;
  return best;
}
