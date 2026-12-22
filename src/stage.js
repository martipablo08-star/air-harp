/**
 * The stage uses one unit for both axes: x runs from 0 to 1 across the window
 * and y uses the same scale, so distances mean the same in every direction.
 */
const MAX_CANVAS_WIDTH = 1440;

export const stage = { width: 1, height: 1, scale: 1, aspect: 0.6 };

export function fitStage(canvas) {
  stage.width = innerWidth;
  stage.height = innerHeight;
  const density = Math.min(devicePixelRatio || 1, MAX_CANVAS_WIDTH / stage.width, 2);
  canvas.width = stage.width * density;
  canvas.height = stage.height * density;
  stage.scale = canvas.width;
  stage.aspect = stage.height / stage.width;
}

/** Maps a normalised camera landmark to the stage, mirrored, as object-fit: cover. */
export function fromCamera(landmark, video) {
  const { width, height } = stage;
  const videoWidth = video.videoWidth || 16;
  const videoHeight = video.videoHeight || 9;
  const zoom = Math.max(width / videoWidth, height / videoHeight);
  return {
    x: ((width - videoWidth * zoom) / 2 + (1 - landmark.x) * videoWidth * zoom) / width,
    y: ((height - videoHeight * zoom) / 2 + landmark.y * videoHeight * zoom) / width,
  };
}
