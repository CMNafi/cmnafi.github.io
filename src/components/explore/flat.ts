/**
 * The flat map: the drawing that is in the page before the 3D scene has loaded, and instead of it
 * for simple view. There are two, a wide one and one for phones, whose road has a shape of its own.
 */
import { stops } from '../../data/circuit.ts';
import { flatten, toDrawing, track, wrap } from '../f1-data/sim/track.ts';

/** A drawn road, measured. Shares are parts of its length, from 0 to 1. */
export function measureRoad(d: string) {
  const points = flatten(d).map(p => toDrawing(p.x, p.z)), n = points.length, along = [0];
  points.forEach((p, i) => { const q = points[(i + 1) % n]; along.push(along[i] + Math.hypot(q.x - p.x, q.y - p.y)); });
  const long = along[n];
  return {
    long,
    /** The point at a share of the road, as many units to the right of its middle as you like, and which way the road runs there. */
    at(share: number, right = 0) {
      const s = wrap(share, 1) * long;
      let low = 0, high = n;
      while (high - low > 1) { const middle = (low + high) >> 1; if (along[middle] <= s) low = middle; else high = middle; }
      const p = points[low], q = points[(low + 1) % n], t = (s - along[low]) / (along[low + 1] - along[low] || 1);
      const before = points[(low - 4 + n) % n], after = points[(low + 5) % n], turn = Math.atan2(after.y - before.y, after.x - before.x);
      return { x: p.x + (q.x - p.x) * t - Math.sin(turn) * right, y: p.y + (q.y - p.y) * t + Math.cos(turn) * right, turn };
    },
    /** The share of the road that is closest to a point. */
    closest(x: number, y: number) {
      let best = 0, close = Infinity;
      points.forEach((p, i) => { const far = Math.hypot(p.x - x, p.y - y); if (far < close) { close = far; best = i; } });
      return along[best] / long;
    }
  };
}

/**
 * How far along the drawn road a distance is, from 0 to 1. `marks` says the same for each stop, so
 * the car stands at the right stop even where the drawing takes a shortcut.
 */
export function shareAt(marks: number[], s: number) {
  const first = stops[0].s, at = wrap(s - first, track.length), last = stops.length - 1;
  let i = last;
  while (i > 0 && stops[i].s - first > at) i--;
  const from = stops[i].s - first, to = i < last ? stops[i + 1].s - first : track.length, end = i < last ? marks[i + 1] : marks[0] + 1;
  return wrap(marks[i] + (end - marks[i]) * (at - from) / (to - from), 1);
}

export function createFlat(svg: SVGSVGElement) {
  const car = svg.querySelector<SVGGElement>('[data-car]')!, guide = svg.querySelector<SVGElement>('[data-guide]')!;
  const { long, at } = measureRoad(svg.querySelector('[data-lap]')!.getAttribute('d')!), marks = svg.dataset.marks!.split(',').map(Number), near = Number(svg.dataset.near);
  svg.classList.add('ready');
  return {
    /** Draw the car at a distance around the lap. */
    place(s: number, { speed = 0, braking = false, slipping = false, guided = false } = {}) {
      const share = shareAt(marks, s), { x, y, turn } = at(share);
      car.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(turn * 180 / Math.PI).toFixed(2)})`);
      car.classList.toggle('braking', braking);
      car.classList.toggle('slipping', slipping);
      if (!guided) return;
      const reach = near * (1.35 + speed / 48);
      guide.setAttribute('stroke-dasharray', `${reach} ${long - reach}`);
      guide.setAttribute('stroke-dashoffset', String(-share * long - near));
    }
  };
}
export type Flat = ReturnType<typeof createFlat>;
