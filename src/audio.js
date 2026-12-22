import { RING_SECONDS } from './config.js';
import { clamp } from './geometry.js';
import { noteToHz } from './music.js';

let context = null;
let output = null;
const tones = new Map();

/** Creates the audio graph on first use. Must be called from a user gesture. */
export function startAudio() {
  if (context) {
    context.resume();
    return;
  }
  context = new AudioContext({ latencyHint: 'interactive' });

  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.ratio.value = 5;
  compressor.connect(context.destination);

  output = context.createGain();
  output.gain.value = 0.75;
  output.connect(compressor);

  const reverb = context.createConvolver();
  const wet = context.createGain();
  reverb.buffer = createRoom(1.8);
  wet.gain.value = 0.3;
  output.connect(reverb).connect(wet).connect(compressor);
}

/** Impulse response of a small soft room: smoothed noise that fades out. */
function createRoom(seconds) {
  const size = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(2, size, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < size; i++) {
      smooth += 0.35 * (Math.random() * 2 - 1 - smooth);
      data[i] = smooth * Math.exp((-4.5 * i) / size);
    }
  }
  return buffer;
}

/**
 * Samples of a plucked string (Karplus-Strong). The loop is a whole number of
 * samples, so the true frequency is returned for the caller to correct with
 * the playback rate.
 */
export function renderPluck(note, sampleRate) {
  const target = noteToHz(note);
  const damping = clamp(0.42 - (note - 48) * 0.0098, 0.008, 0.42);
  const period = Math.max(2, Math.round(sampleRate / target - damping));
  const loss = 10 ** (-3 / (target * RING_SECONDS));
  const brightness = clamp(0.35 + (note - 40) * 0.011, 0.35, 0.9);
  const pluckPoint = Math.max(1, Math.round(period * 0.28));

  const noise = new Float32Array(period);
  let smooth = 0;
  for (let i = 0; i < period; i++) {
    smooth += brightness * (Math.random() * 2 - 1 - smooth);
    noise[i] = smooth;
  }

  const samples = new Float32Array(Math.floor(sampleRate * (RING_SECONDS + 0.4)));
  let mean = 0;
  for (let i = 0; i < period; i++) {
    samples[i] = noise[i] - noise[(i - pluckPoint + period) % period];
    mean += samples[i] / period;
  }
  for (let i = 0; i < period; i++) samples[i] -= mean;
  for (let i = period; i < samples.length; i++) {
    const older = i > period ? samples[i - period - 1] : 0;
    samples[i] = loss * ((1 - damping) * samples[i - period] + damping * older);
  }

  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  for (let i = 0; i < samples.length; i++) {
    samples[i] *= (0.8 / peak) * Math.min(1, (samples.length - i) / 2000);
  }
  return { samples, frequency: sampleRate / (period + damping) };
}

function toneFor(note) {
  if (!tones.has(note)) {
    const { samples, frequency } = renderPluck(note, context.sampleRate);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.copyToChannel(samples, 0);
    tones.set(note, { buffer, frequency });
  }
  return tones.get(note);
}

/** Sounds a string, cutting off the note it was already playing. */
export function playString(string, strength) {
  if (context?.state !== 'running') return;
  const now = context.currentTime;
  const tone = toneFor(string.note);

  if (string.voice) {
    string.voice.gain.gain.setTargetAtTime(0, now, 0.02);
    string.voice.source.stop(now + 0.15);
  }

  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  const pan = context.createStereoPanner();
  source.buffer = tone.buffer;
  source.playbackRate.value = noteToHz(string.note) / tone.frequency;
  filter.type = 'lowpass';
  filter.frequency.value = 900 + strength * 9000;
  gain.gain.value = 0.22 + 0.6 * strength;
  pan.pan.value = clamp(string.a.x + string.b.x - 1, -0.7, 0.7);
  source.connect(filter).connect(gain).connect(pan).connect(output);
  source.start();

  const voice = { source, gain, frequency: tone.frequency };
  string.voice = voice;
  source.onended = () => {
    if (string.voice === voice) string.voice = null;
  };
}

/** Slides a sounding string to its new note while its end is being dragged. */
export function retuneVoice({ voice, note }) {
  voice?.source.playbackRate.setTargetAtTime(
    noteToHz(note) / voice.frequency, context.currentTime, 0.012);
}

export function fadeVoice({ voice }) {
  voice?.gain.gain.setTargetAtTime(0, context.currentTime, 0.08);
}
