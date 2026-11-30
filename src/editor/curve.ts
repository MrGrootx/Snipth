import type { Point } from "@/shared/geometry";

const lerp = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

export function distanceToSegment(point: Point, a: Point, b: Point) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) {
    return Math.hypot(point.x - a.x, point.y - a.y);
  }
  const t = Math.min(
    Math.max(((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared, 0),
    1
  );
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}

export function furthestFromChord(
  path: readonly Point[],
  from: Point,
  to: Point
): Point | null {
  let best: Point | null = null;
  let bestDistance = 0;
  for (const point of path) {
    const distance = distanceToSegment(point, from, to);
    if (distance > bestDistance) {
      best = point;
      bestDistance = distance;
    }
  }
  return best;
}

export function controlPointThrough(from: Point, to: Point, via: Point): Point {
  return {
    x: 2 * via.x - (from.x + to.x) / 2,
    y: 2 * via.y - (from.y + to.y) / 2,
  };
}

export function quadraticAt(from: Point, control: Point, to: Point, t: number) {
  return lerp(lerp(from, control, t), lerp(control, to, t), t);
}

export function quadraticUntil(
  from: Point,
  control: Point,
  to: Point,
  t: number
) {
  return {
    control: lerp(from, control, t),
    end: quadraticAt(from, control, to, t),
  };
}

export function tBeforeEnd(
  from: Point,
  control: Point,
  to: Point,
  distance: number
) {
  const steps = 64;
  for (let step = steps; step >= 0; step -= 1) {
    const t = step / steps;
    const point = quadraticAt(from, control, to, t);
    if (Math.hypot(to.x - point.x, to.y - point.y) >= distance) {
      return t;
    }
  }
  return 0;
}
