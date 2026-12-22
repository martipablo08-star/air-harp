import { startAudio } from './audio.js';
import { clearStrings, updateHands } from './hands.js';
import { bindPointer } from './pointer.js';
import { render } from './renderer.js';
import { fitStage, fromCamera, stage } from './stage.js';
import { addString, advance, pluck, sparks, strings } from './strings.js';
import { createTracker, runTracker } from './tracker.js';

const byId = (id) => document.getElementById(id);
const video = byId('cam');
const canvas = byId('art');
const context = canvas.getContext('2d');
const view = { camera: false, skeletons: true };

/* Opening picture: a few strings that play themselves. */
const DEMO_STRINGS = [
  [0.2, 0.21, 0.86, 0.09], [0.34, 0.3, 0.6, 0.23], [0.12, 0.54, 0.92, 0.32],
  [0.46, 0.18, 0.9, 0.54], [0.55, 0.61, 0.74, 0.43],
];

let demoTimer = null;
function startDemo() {
  for (const [ax, ay, bx, by] of DEMO_STRINGS) {
    addString({ x: ax, y: ay * stage.aspect }, { x: bx, y: by * stage.aspect });
  }
  demoTimer = setInterval(() => {
    const string = strings[Math.floor(Math.random() * strings.length)];
    if (!string || string.drawing || string.held) return;
    pluck(string, 0.2 + Math.random() * 0.6, Math.random() < 0.5 ? -0.03 : 0.03, 1);
  }, 900);
}

/* Messages */
const say = (text) => { byId('msg').textContent = text; };
let tipTimer = null;
function showTip(text, duration = 9000) {
  const tip = byId('tip');
  tip.textContent = text;
  tip.hidden = false;
  tip.style.opacity = 1;
  clearTimeout(tipTimer);
  if (duration) tipTimer = setTimeout(() => { tip.style.opacity = 0; }, duration);
}

function enterPlaying(tip) {
  clearInterval(demoTimer);
  clearStrings();
  sparks.length = 0;
  byId('start').hidden = true;
  byId('bar').hidden = false;
  showTip(tip);
}

const CAMERA_ERRORS = {
  NotFoundError: 'No camera found. You can still play with the mouse.',
  NotReadableError: 'Another app is using the camera. Close it and try again.',
};
const CAMERA_BLOCKED = 'The camera is blocked. Allow it in the browser and press the button again.';

async function playWithCamera() {
  const button = byId('on');
  let stream = null;
  startAudio();
  button.disabled = true;
  say('Waiting for the camera…');
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 30 }, facingMode: 'user' },
    });
  } catch (error) {
    button.disabled = false;
    say(CAMERA_ERRORS[error.name] ?? CAMERA_BLOCKED);
    return;
  }

  let tracker = null;
  try {
    video.srcObject = stream;
    await video.play();
    say('Loading hand tracking…');
    tracker = await createTracker(video, (found) => {
      const points = found.map((landmarks) => landmarks.map((landmark) => fromCamera(landmark, video)));
      updateHands(points, performance.now() / 1000);
    });
  } catch (error) {
    console.error(error);
    stream.getTracks().forEach((track) => track.stop());
    say('Hand tracking could not start. Reload the page to try again.');
    return;
  }

  video.style.visibility = 'visible';
  view.camera = true;
  enterPlaying('Pinch thumb and index on both hands, then pull apart');
  runTracker(tracker, video).catch((error) => {
    console.error(error);
    showTip('Hand tracking stopped. Reload the page to restart it.', 0);
  });
}

/* Controls */
byId('on').addEventListener('click', playWithCamera);
byId('mouse').addEventListener('click', () => {
  startAudio();
  enterPlaying('Drag to draw a string, then sweep across it to play');
});
byId('undo').addEventListener('click', () => clearStrings(strings.slice(-1)));
byId('clear').addEventListener('click', () => clearStrings());
byId('bones').addEventListener('click', ({ currentTarget }) => {
  view.skeletons = !view.skeletons;
  currentTarget.textContent = view.skeletons ? 'Hide hands' : 'Show hands';
});
byId('full').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => showTip('Full screen is not available here', 3000));
});

const SHORTCUTS = { z: 'undo', c: 'clear', h: 'bones', f: 'full' };
addEventListener('keydown', (event) => {
  const id = SHORTCUTS[event.key.toLowerCase()];
  if (id && !byId('bar').hidden && !event.ctrlKey && !event.metaKey) byId(id).click();
});

/* Go */
fitStage(canvas);
addEventListener('resize', () => fitStage(canvas));
bindPointer(canvas);
startDemo();

let lastFrame = 0;
requestAnimationFrame(function frame() {
  const time = performance.now() / 1000;
  advance(Math.min(time - lastFrame, 0.05));
  lastFrame = time;
  render(context, time, view);
  requestAnimationFrame(frame);
});
