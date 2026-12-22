# Air harp

[![CI](https://github.com/martipablo08-star/air-harp/actions/workflows/ci.yml/badge.svg)](https://github.com/martipablo08-star/air-harp/actions/workflows/ci.yml)

Draw glowing strings in midair with your hands, then pluck them. Air harp turns a webcam into an
instrument: the longer the string, the lower the note.

**[Play it in your browser](https://martipablo08-star.github.io/air-harp/)** (about a 15 MB download)

![Five glowing strings vibrating and throwing sparks](docs/screenshot.jpg)

It runs entirely in the browser. The built page is a single file that works offline, and the camera
picture never leaves your computer.

## Run it locally

You need [Node.js](https://nodejs.org) 20 or newer, a webcam and a current version of Chrome or Edge.

```sh
git clone https://github.com/martipablo08-star/air-harp.git
cd air-harp
npm install
npm start
```

Open <http://localhost:8080> and choose **Turn on camera**. You can also run `npm run build` and open
`dist/index.html` directly.

## Play it

| To | With your hands | With a mouse |
| --- | --- | --- |
| Draw a string | Pinch thumb and index finger on both hands, pull apart, let go | Drag across empty space |
| Play it | Flick your index finger through it | Move across it |
| Change its pitch | Pinch one end and move it | Drag one end |
| Remove it | Shrink it to almost nothing and let go | The same |

Keyboard: <kbd>Z</kbd> undo, <kbd>C</kbd> clear, <kbd>H</kbd> hide the hand skeletons, <kbd>F</kbd> full screen.

Good light and sitting about an arm's length from the camera help the tracking most.

## How it works

- **Hands.** [MediaPipe Hands](https://www.npmjs.com/package/@mediapipe/hands) finds 21 points on each
  hand. A pinch is the thumb-to-index gap measured against the size of the palm, so it works at any
  distance from the camera.
- **Pitch.** Frequency is inversely proportional to length, as on a real string, then snapped to the
  C hirajōshi scale (C, D, E♭, G, A♭).
- **Sound.** Each note is synthesised with the Karplus-Strong plucked-string algorithm. There are no
  audio samples.
- **Motion.** A plucked string is drawn as the sum of nine harmonics, starting from the shape the
  finger pulled it into.

| File | Role |
| --- | --- |
| `src/config.js` | Scale, colours and sensitivity: start here to change the feel |
| `src/tracker.js` | Loads and runs hand tracking |
| `src/hands.js` | Turns hand positions into gestures |
| `src/pointer.js` | Mouse and touch input |
| `src/strings.js` | String state, plucking and sparks |
| `src/music.js`, `src/audio.js` | Length to note, and note to sound |
| `src/renderer.js` | Draws everything on a canvas |
| `scripts/build.js` | Packs the app and its models into one page |

## Test

```sh
npm test
```

The tests cover tuning, the synthesised sound, and the drawing, plucking and retuning gestures using
simulated hands.

## Credits

The idea and look are inspired by an air harp that
[@sonicdeadhorse](https://www.instagram.com/reel/Df6dCTnMZkX/) made in TouchDesigner. This is an
independent implementation for the browser and shares no code with it.

Hand tracking is by MediaPipe, under the Apache License 2.0. Air harp itself is under the
[MIT License](LICENSE).
