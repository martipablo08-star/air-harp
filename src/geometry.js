export const TAU = Math.PI * 2;

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Length, direction (ux, uy) and normal (nx, ny) of the line from a to b. */
export function frameOf({ a, b }) {
  const length = Math.max(distance(a, b), 1e-4);
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  return { length, ux, uy, nx: -uy, ny: ux };
}

/** A point in a line's own terms: position along it (0..1) and signed offset. */
export function toLocal(line, point) {
  const { length, ux, uy, nx, ny } = frameOf(line);
  const dx = point.x - line.a.x;
  const dy = point.y - line.a.y;
  return { along: (dx * ux + dy * uy) / length, offset: dx * nx + dy * ny };
}
