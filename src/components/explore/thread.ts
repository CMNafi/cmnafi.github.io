/**
 * Which side of the road the red ribbon is on, all the way round. The 3D scene and the flat map
 * both read this, so they agree. Distances are metres from the start line.
 */
import { track, wrap } from '../f1-data/sim/track.ts';

/** Where it leaves the roadside for each stop, and where it is back. */
export const LEAVES: [from: number, to: number][] = [[318, 424], [1064, 1212], [1590, 1810], [2090, 2290], [2776, 2890], [2944, 3018], [3112, 3226], [3402, 3460]];

/** Where it goes over the road, and the side it comes from: 1 is right, -1 is left. The last one is the postcard. */
export const CROSSINGS: [from: number, to: number, was: number][] = [[780, 850, 1], [1470, 1540, -1], [1880, 1950, 1], [2890, 2944, -1], [3054, 3112, 1], [3402, 3460, -1]];

/** 1 where it is on the right, -1 on the left, and in between where it goes over. */
export function ribbonSide(s: number) {
  const at = 100 + wrap(s - 100, track.length);
  let side = 1;
  for (const [from, to, was] of CROSSINGS) if (at >= from) side = at >= to ? -was : was * Math.cos(Math.PI * (at - from) / (to - from));
  return side;
}
