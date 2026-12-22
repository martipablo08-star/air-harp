import { HAND_GRACE, PINCH_OFF, PINCH_ON } from './config.js';
import { clamp, distance } from './geometry.js';
import { addString, findEnd, isTooShort, letGo, moveEnd, removeString, strings, sweep } from './strings.js';

const WRIST = 0;
const THUMB_TIP = 4;
const INDEX_BASE = 5;
const INDEX_TIP = 8;
const MIDDLE_BASE = 9;
const PINKY_BASE = 17;
const SAME_HAND_DISTANCE = 0.3;

const createHand = (id) => ({
  id, visible: false, seenAt: -9, points: null, pinching: false, grab: null, pinchPoint: null, lastTip: null,
});

export const hands = [createHand('hand-0'), createHand('hand-1')];
let pulled = null; // the string both hands are currently drawing out
let lastUpdate = 0;

/** Feeds one tracker result: up to two arrays of 21 stage points, at a time in seconds. */
export function updateHands(detected, time) {
  const elapsed = clamp(time - lastUpdate, 0.008, 0.2);
  lastUpdate = time;

  matchHands(detected, time);
  for (const hand of hands) {
    if (hand.visible && hand.seenAt === time) readGesture(hand, elapsed);
    else if (hand.visible && time - hand.seenAt > HAND_GRACE) loseHand(hand);
  }

  const [first, second] = hands;
  const bothFree = hands.every((hand) => hand.visible && hand.pinching && !hand.grab);
  if (bothFree && !pulled) {
    pulled = addString(first.pinchPoint, second.pinchPoint, true);
    first.grab = { string: pulled, end: 'a' };
    second.grab = { string: pulled, end: 'b' };
  }
}

/** Keeps each hand in its own slot between frames by comparing wrist positions. */
function matchHands(detected, time) {
  const pairs = [];
  detected.forEach((points, index) => hands.forEach((hand, slot) => {
    const gap = hand.visible ? distance(hand.points[WRIST], points[WRIST]) : 0.5 + slot * 0.01;
    pairs.push({ gap, index, hand });
  }));
  pairs.sort((a, b) => a.gap - b.gap);

  const usedPoints = new Set();
  const usedHands = new Set();
  for (const { gap, index, hand } of pairs) {
    if (usedPoints.has(index) || usedHands.has(hand)) continue;
    usedPoints.add(index);
    usedHands.add(hand);
    if (hand.visible && gap < SAME_HAND_DISTANCE) smooth(detected[index], hand.points);
    else hand.lastTip = null;
    hand.points = detected[index];
    hand.visible = true;
    hand.seenAt = time;
  }
}

/** Steadies small jitters while letting fast movement through untouched. */
function smooth(points, previous) {
  points.forEach((point, i) => {
    const amount = clamp(0.35 + distance(point, previous[i]) * 45, 0.35, 1);
    point.x = previous[i].x + (point.x - previous[i].x) * amount;
    point.y = previous[i].y + (point.y - previous[i].y) * amount;
  });
}

function readGesture(hand, elapsed) {
  const { points } = hand;
  const thumb = points[THUMB_TIP];
  const index = points[INDEX_TIP];
  const palm = Math.max(
    distance(points[WRIST], points[MIDDLE_BASE]),
    distance(points[INDEX_BASE], points[PINKY_BASE]) * 1.5);
  const gap = distance(thumb, index) / palm;
  hand.pinchPoint = { x: (thumb.x + index.x) / 2, y: (thumb.y + index.y) / 2 };

  if (!hand.pinching && gap < PINCH_ON) startPinch(hand);
  else if (hand.pinching && gap > PINCH_OFF) endPinch(hand);

  if (hand.grab) moveEnd(hand.grab.string, hand.grab.end, hand.pinchPoint);

  const tip = { x: index.x, y: index.y };
  if (!hand.pinching && hand.lastTip) sweep(hand.id, hand.lastTip, tip, elapsed);
  hand.lastTip = hand.pinching ? null : tip;
}

function startPinch(hand) {
  hand.pinching = true;
  letGo(hand.id);
  const target = findEnd(hand.pinchPoint);
  const taken = target && hands.some(({ grab }) => grab?.string === target.string && grab.end === target.end);
  if (target && !taken) hand.grab = target;
}

function endPinch(hand) {
  const { grab } = hand;
  hand.pinching = false;
  hand.grab = null;
  if (!grab) return;
  if (grab.string === pulled) {
    pulled = null;
    grab.string.drawing = false;
  }
  const stillHeld = hands.some((other) => other.grab?.string === grab.string);
  if (isTooShort(grab.string) && !stillHeld) removeString(grab.string);
}

function loseHand(hand) {
  endPinch(hand);
  letGo(hand.id);
  Object.assign(hand, { visible: false, points: null, lastTip: null });
}

/** Removes the given strings (all by default), releasing any hand that holds one. */
export function clearStrings(targets = strings) {
  for (const string of [...targets]) {
    if (string === pulled) pulled = null;
    for (const hand of hands) if (hand.grab?.string === string) hand.grab = null;
    removeString(string);
  }
}
