import { startAudio } from './audio.js';
import { stage } from './stage.js';
import { addString, findEnd, isTooShort, letGo, moveEnd, removeString, sweep } from './strings.js';

const ID = 'pointer';

/** Mouse and touch: drag to draw or retune, move across strings to play them. */
export function bindPointer(canvas) {
  let grab = null;
  let last = null;
  let lastTime = 0;
  const pointOf = (event) => ({ x: event.clientX / stage.width, y: event.clientY / stage.width });

  canvas.addEventListener('pointerdown', (event) => {
    startAudio();
    canvas.setPointerCapture(event.pointerId);
    letGo(ID);
    const point = pointOf(event);
    grab = findEnd(point) ?? { string: addString(point, point, true), end: 'b' };
    last = null;
  });

  canvas.addEventListener('pointermove', (event) => {
    const point = pointOf(event);
    const time = performance.now() / 1000;
    if (grab) {
      moveEnd(grab.string, grab.end, point);
    } else {
      if (last) sweep(ID, last, point, time - lastTime);
      last = point;
    }
    lastTime = time;
  });

  const release = () => {
    if (!grab) return;
    grab.string.drawing = false;
    if (isTooShort(grab.string)) removeString(grab.string);
    grab = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => {
    if (grab) return;
    letGo(ID);
    last = null;
  });
}
