/**
 * The circuit.
 *
 * It is the same lap that is drawn on cmnafi.com/explore/, measured in metres, with each of
 * the nine corners named after a chapter of my story. It is not a real race track.
 *
 * Axes: x runs east, z runs south (the same way SVG's y does), and s is the distance driven
 * from the start line. Turning right gives a positive curvature.
 */

/** The outline, in the units of the site's circuit drawing (viewBox 0 0 1160 522). */
export const OUTLINE =
  'M308 421 H153 Q80 421 112 360 L163 262 L234 129 Q250 96 292 96 H368 H462 Q498 96 498 132 V157 ' +
  'Q498 202 543 202 H589 Q622 202 637 173 L674 105 Q689 78 727 78 H777 H987 Q1051 78 1020 142 L981 221 ' +
  'L946 290 Q930 324 969 339 L1017 359 Q1060 378 1024 420 L997 449 Q975 476 926 455 L866 429 ' +
  'L739 374 Q717 365 701 343 L674 305 Q652 274 616 274 H539 Q481 274 515 329 L541 370 Q575 421 504 421 H481 H308';

/** How many metres one unit of the drawing covers. Raise it for a longer lap. */
export const METRES_PER_UNIT = 1.2;
/** Half the width of the road, in metres. */
export const HALF_WIDTH = 6.5;

const CENTRE = { x: 572, y: 270 };

export interface Corner {
  number: number;
  name: string;
  /** Chapter on /story/ that the corner is named after. */
  slug: string;
  /** Where the corner sits in the drawing. Corners with two parts list both apexes. */
  apexes: [number, number][];
}

export const corners: Corner[] = [
  { number: 1, name: 'Dinajpur', slug: 'dinajpur-foundation', apexes: [[106, 406]] },
  { number: 2, name: 'Rangpur', slug: 'rangpur-discipline', apexes: [[257, 104]] },
  { number: 3, name: 'Changshu', slug: 'changshu-uwc', apexes: [[489, 105], [509, 191]] },
  { number: 4, name: 'Decorah', slug: 'decorah-luther', apexes: [[618, 195], [695, 85]] },
  { number: 5, name: 'Rochester', slug: 'rochester-mayo', apexes: [[1027, 94]] },
  { number: 6, name: 'SkyBridge', slug: 'skybridge', apexes: [[944, 319]] },
  { number: 7, name: 'BlackRock', slug: 'blackrock', apexes: [[1040, 384], [968, 464]] },
  { number: 8, name: 'Dasseti', slug: 'dasseti', apexes: [[718, 362], [648, 282]] },
  { number: 9, name: 'Land O’ Lakes', slug: 'new-york-now', apexes: [[504, 288], [549, 408]] }
];

/** Sector lines, as places in the drawing. The third sector ends at the start line. */
const SECTOR_ENDS: [number, number][] = [[566, 202], [990, 348]];

export interface Track {
  /** Lap length in metres. */
  length: number;
  /** Number of samples. Every array below has this many entries, evenly spaced. */
  count: number;
  step: number;
  /** Centre of the road. */
  x: Float32Array;
  z: Float32Array;
  heading: Float32Array;
  curvature: Float32Array;
  /** The line the car drives, as metres to the right of the centre. */
  line: Float32Array;
  /** Distance of the first and last apex of each corner. */
  cornerAt: { corner: Corner; from: number; to: number }[];
  /** Distances where sectors one, two and three end. */
  sectorAt: [number, number, number];
}

export const toWorld = (x: number, y: number) => ({
  x: (x - CENTRE.x) * METRES_PER_UNIT,
  z: (y - CENTRE.y) * METRES_PER_UNIT
});

export const toDrawing = (x: number, z: number) => ({
  x: x / METRES_PER_UNIT + CENTRE.x,
  y: z / METRES_PER_UNIT + CENTRE.y
});

/** Keep a distance inside one lap. */
export const wrap = (value: number, length: number) => ((value % length) + length) % length;
/** How far to turn to get from one heading to another, the short way round, in radians. */
export const turnBetween = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Turn a drawing into a dense list of points. It only needs the M, H, V, L and Q commands. */
export function flatten(path: string) {
  const tokens = path.match(/[A-Z]|-?\d+(?:\.\d+)?/g) ?? [];
  const points: { x: number; z: number }[] = [];
  let i = 0, x = 0, y = 0;
  const next = () => Number(tokens[i++]);
  const push = (px: number, py: number) => points.push(toWorld(px, py));
  const straight = (nx: number, ny: number) => {
    const steps = Math.max(1, Math.round(Math.hypot(nx - x, ny - y)));
    for (let k = 0; k < steps; k++) push(x + (nx - x) * k / steps, y + (ny - y) * k / steps);
    x = nx; y = ny;
  };
  while (i < tokens.length) {
    const command = tokens[i++];
    if (command === 'M') { x = next(); y = next(); }
    else if (command === 'H') straight(next(), y);
    else if (command === 'V') straight(x, next());
    else if (command === 'L') straight(next(), next());
    else if (command === 'Q') {
      const cx = next(), cy = next(), nx = next(), ny = next();
      for (let k = 0; k < 48; k++) {
        const t = k / 48, u = 1 - t;
        push(u * u * x + 2 * u * t * cx + t * t * nx, u * u * y + 2 * u * t * cy + t * t * ny);
      }
      x = nx; y = ny;
    }
  }
  return points;
}

/** Space the points of a closed loop evenly. */
function resample(points: { x: number; z: number }[], count: number) {
  const n = points.length, along = [0];
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % n];
    along.push(along[i] + Math.hypot(b.x - a.x, b.z - a.z));
  }
  const length = along[n], x = new Float32Array(count), z = new Float32Array(count);
  for (let i = 0, j = 0; i < count; i++) {
    const s = length * i / count;
    while (along[j + 1] < s) j++;
    const t = (s - along[j]) / (along[j + 1] - along[j] || 1), a = points[j], b = points[(j + 1) % n];
    x[i] = a.x + (b.x - a.x) * t;
    z[i] = a.z + (b.z - a.z) * t;
  }
  return { x, z, length };
}

/** Gaussian blur around a closed loop. `radius` is in samples. */
export function smooth(values: ArrayLike<number>, radius: number) {
  const n = values.length, reach = Math.ceil(radius * 3), out = new Float32Array(n);
  const weights: number[] = [];
  let total = 0;
  for (let k = -reach; k <= reach; k++) { const w = Math.exp(-k * k / (2 * radius * radius)); weights.push(w); total += w; }
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = -reach; k <= reach; k++) sum += values[(i + k + n * 8) % n] * weights[k + reach];
    out[i] = sum / total;
  }
  return out;
}

/** Heading and curvature of a closed line of evenly spaced points. */
export function bend(x: ArrayLike<number>, z: ArrayLike<number>) {
  const n = x.length, heading = new Float32Array(n), curvature = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n;
    heading[i] = Math.atan2(z[b] - z[a], x[b] - x[a]);
  }
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n;
    let turn = heading[b] - heading[a];
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    curvature[i] = turn / Math.hypot(x[b] - x[a], z[b] - z[a]);
  }
  return { heading, curvature };
}

function buildTrack(): Track {
  // Two passes: the first rounds off the joins in the drawing, the second evens out the spacing.
  const raw = resample(flatten(OUTLINE), 2048);
  const rounding = 11 / (raw.length / 2048);
  const rounded = Array.from(smooth(raw.x, rounding), (x, i) => ({ x, z: 0, i }));
  const rz = smooth(raw.z, rounding);
  rounded.forEach(p => { p.z = rz[p.i]; });
  const count = 2048, { x, z, length } = resample(rounded, count), step = length / count;
  const { heading, curvature: rough } = bend(x, z);
  const curvature = smooth(rough, 5 / step);

  // The driven line: wide on the way in, close at the apex, wide on the way out.
  const near = smooth(curvature, 16 / step), far = smooth(curvature, 62 / step);
  const pull = Float32Array.from(near, (value, i) => (HALF_WIDTH - 1.5) * Math.tanh((value - far[i] * 1.15) * 150));
  const line = smooth(pull, 14 / step);

  const nearest = ([dx, dy]: [number, number]) => {
    const p = toWorld(dx, dy);
    let best = 0, distance = Infinity;
    for (let i = 0; i < count; i++) {
      const d = (x[i] - p.x) ** 2 + (z[i] - p.z) ** 2;
      if (d < distance) { distance = d; best = i; }
    }
    return best * step;
  };
  return {
    length, count, step, x, z, heading, curvature, line,
    cornerAt: corners.map(corner => ({ corner, from: nearest(corner.apexes[0]), to: nearest(corner.apexes[corner.apexes.length - 1]) })),
    sectorAt: [nearest(SECTOR_ENDS[0]), nearest(SECTOR_ENDS[1]), length]
  };
}

export const track = buildTrack();

/** Read one of the track's arrays at any distance, blending between samples. */
export function sample(values: Float32Array, s: number) {
  const f = wrap(s, track.length) / track.step, i = Math.floor(f) % track.count, t = f - Math.floor(f);
  return values[i] + (values[(i + 1) % track.count] - values[i]) * t;
}

export interface Place { x: number; z: number; heading: number }

/** Where is a point `s` metres into the lap and `right` metres to the right of the centre? */
export function place(s: number, right = 0, out: Place = { x: 0, z: 0, heading: 0 }) {
  const f = wrap(s, track.length) / track.step, i = Math.floor(f) % track.count, j = (i + 1) % track.count, t = f - Math.floor(f);
  let turn = track.heading[j] - track.heading[i];
  if (turn > Math.PI) turn -= Math.PI * 2; else if (turn < -Math.PI) turn += Math.PI * 2;
  out.heading = track.heading[i] + turn * t;
  out.x = track.x[i] + (track.x[j] - track.x[i]) * t - Math.sin(out.heading) * right;
  out.z = track.z[i] + (track.z[j] - track.z[i]) * t + Math.cos(out.heading) * right;
  return out;
}

/** The corner the car is in or heading towards. */
export function cornerAhead(s: number) {
  const at = wrap(s, track.length);
  return (track.cornerAt.find(c => at < c.to + 35) ?? track.cornerAt[0]).corner;
}
