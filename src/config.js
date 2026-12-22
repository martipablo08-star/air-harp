/** Everything worth tweaking lives here. Lengths are fractions of the stage width. */

/** Pitch follows a real string: frequency (Hz) = PITCH_CONSTANT / length. */
export const PITCH_CONSTANT = 81;

/** Pitch classes that strings snap to. C hirajoshi: C, D, E flat, G, A flat. */
export const SCALE = [0, 2, 3, 7, 8];
export const LOWEST_NOTE = 31;
export const HIGHEST_NOTE = 96;

/** Hue (degrees) of the glow for each pitch class. */
export const NOTE_HUES = { 0: 58, 2: 88, 3: 172, 7: 322, 8: 285 };

/** Seconds for a note to fade by 60 dB. */
export const RING_SECONDS = 4;

/** Strings shorter than this are removed when released. */
export const MIN_LENGTH = 0.05;
/** How close a pinch must be to a string's end to grab it. */
export const GRAB_RADIUS = 0.05;
/** How far a finger can bend a string before it slips off and sounds. */
export const CATCH_DISTANCE = 0.032;

/** Thumb-to-index gap, relative to palm size, that starts and ends a pinch. */
export const PINCH_ON = 0.3;
export const PINCH_OFF = 0.46;
/** Seconds a hand may vanish before it is treated as gone. */
export const HAND_GRACE = 0.3;

/** Average milliseconds per frame above which the lighter hand model is used. */
export const SLOW_FRAME_MS = 90;
