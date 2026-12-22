import { SLOW_FRAME_MS } from './config.js';

const WARMUP_FRAMES = 10;
const SAMPLE_FRAMES = 40;

/**
 * MediaPipe loads its models by URL. The build embeds them in the page instead
 * (window.TRACKER_FILES, gzip + base64), so this unpacks them and answers those
 * requests from memory. The page then works offline and from file://.
 */
async function serveEmbeddedFiles() {
  const files = new Map();
  for (const [name, packed] of Object.entries(window.TRACKER_FILES)) {
    const bytes = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    files.set(name, await new Response(stream).arrayBuffer());
  }
  window.TRACKER_FILES = null;

  const nameOf = (url) => String(url?.url ?? url).split('/').pop();

  const realFetch = window.fetch.bind(window);
  window.fetch = (url, options) => {
    const name = nameOf(url);
    if (!files.has(name)) return realFetch(url, options);
    const type = name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream';
    return Promise.resolve(new Response(files.get(name).slice(0), { headers: { 'content-type': type } }));
  };

  const { open, send } = XMLHttpRequest.prototype;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.embedded = files.get(nameOf(url));
    if (!this.embedded) open.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (body) {
    if (!this.embedded) {
      send.call(this, body);
      return;
    }
    const answer = { status: 200, readyState: 4, response: this.embedded.slice(0) };
    for (const [key, value] of Object.entries(answer)) Object.defineProperty(this, key, { value });
    const size = this.embedded.byteLength;
    setTimeout(() => {
      this.onprogress?.({ loaded: size, total: size, target: this });
      this.onload?.({ loaded: size, total: size, target: this });
    });
  };

  return (name) => {
    if (!name.endsWith('.js') || !files.has(name)) return name;
    return URL.createObjectURL(new Blob([files.get(name)], { type: 'text/javascript' }));
  };
}

/** Loads hand tracking and resolves once the first frame has been processed. */
export async function createTracker(video, onHands) {
  const locateFile = await serveEmbeddedFiles();
  const tracker = new window.Hands({ locateFile });
  tracker.setOptions({
    maxNumHands: 2,
    modelComplexity: 1,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  tracker.onResults(({ multiHandLandmarks }) => onHands(multiHandLandmarks ?? []));
  await tracker.initialize();
  await tracker.send({ image: video });
  return tracker;
}

/** Tracks every new video frame. Rejects if tracking breaks. */
export async function runTracker(tracker, video) {
  const lastSample = WARMUP_FRAMES + SAMPLE_FRAMES;
  let lastTime = -1;
  let frames = 0;
  let total = 0;
  for (;;) {
    if (!document.hidden && video.readyState >= 2 && video.currentTime !== lastTime) {
      lastTime = video.currentTime;
      const started = performance.now();
      await tracker.send({ image: video });
      frames++;
      if (frames > WARMUP_FRAMES && frames <= lastSample) total += performance.now() - started;
      if (frames === lastSample && total / SAMPLE_FRAMES > SLOW_FRAME_MS) {
        tracker.setOptions({ modelComplexity: 0 });
      }
    }
    await new Promise(requestAnimationFrame);
  }
}
