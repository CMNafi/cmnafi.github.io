/**
 * Small geometry helpers. Every shape on the page is built from these, so there are no
 * downloaded models. Car axes: x is forward, y is up, z is to the right.
 */
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Matrix4, TubeGeometry, Vector3
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Point = [number, number, number];

interface SurfaceOptions {
  /** Texture position for a point on the surface. */
  uv?: (point: Point, u: number, v: number) => [number, number];
  /** Which way the surface should face: away from the middle of each ring, or in a direction. */
  facing?: 'out' | 'in' | Point;
}

/** A mesh from a function of two numbers between 0 and 1, with smooth normals. */
export function surface(shape: (u: number, v: number) => Point, columns: number, rows: number, { uv, facing = 'out' }: SurfaceOptions = {}) {
  const total = (columns + 1) * (rows + 1);
  const positions = new Float32Array(total * 3), normals = new Float32Array(total * 3), uvs = new Float32Array(total * 2);
  const indices: number[] = [], e = 1e-3, along = new Vector3(), across = new Vector3();
  let n = 0;
  for (let i = 0; i <= columns; i++) for (let j = 0; j <= rows; j++, n++) {
    const u = i / columns, v = j / rows, point = shape(u, v);
    // Measure the slope on both sides so that edges and tips keep a sensible normal.
    const u0 = shape(Math.max(0, u - e), v), u1 = shape(Math.min(1, u + e), v);
    const v0 = shape(u, Math.max(0, v - e)), v1 = shape(u, Math.min(1, v + e));
    along.set(u1[0] - u0[0], u1[1] - u0[1], u1[2] - u0[2]);
    across.set(v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]);
    const normal = along.cross(across);
    if (normal.lengthSq() < 1e-16) normal.set(0, 1, 0);
    normal.normalize();
    positions.set(point, n * 3);
    normals.set([normal.x, normal.y, normal.z], n * 3);
    uvs.set(uv ? uv(point, u, v) : [u, v], n * 2);
    if (i < columns && j < rows) {
      const a = n, b = n + 1, c = n + rows + 1, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  // Turn the surface around if it came out facing the wrong way.
  let agreement = 0;
  for (let i = 0; i <= columns; i++) {
    const start = i * (rows + 1), centre = [0, 0, 0];
    for (let j = 0; j <= rows; j++) for (let k = 0; k < 3; k++) centre[k] += positions[(start + j) * 3 + k] / (rows + 1);
    for (let j = 0; j <= rows; j++) for (let k = 0; k < 3; k++) {
      const at = (start + j) * 3 + k;
      agreement += normals[at] * (typeof facing === 'string' ? (positions[at] - centre[k]) * (facing === 'in' ? -1 : 1) : facing[k]);
    }
  }
  if (agreement < 0) {
    for (let i = 0; i < normals.length; i++) normals[i] *= -1;
    for (let i = 0; i < indices.length; i += 3) [indices[i], indices[i + 1]] = [indices[i + 1], indices[i]];
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

/** Smoothly blend a table of numbers. `rows` are [position, ...values] in order of position. */
export function profile(rows: number[][]) {
  const n = rows.length;
  return (position: number): number[] => {
    let i = 0;
    const rising = rows[n - 1][0] > rows[0][0];
    while (i < n - 2 && (rising ? position > rows[i + 1][0] : position < rows[i + 1][0])) i++;
    const a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(n - 1, i + 2)];
    const t = Math.min(1, Math.max(0, (position - b[0]) / (c[0] - b[0])));
    return b.slice(1).map((from, k) => {
      const to = c[k + 1], width = c[0] - b[0];
      const slopeA = b === a ? (to - from) / width : (to - a[k + 1]) / (c[0] - a[0]);
      const slopeB = c === d ? (to - from) / width : (d[k + 1] - from) / (d[0] - b[0]);
      const t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * from + (t3 - 2 * t2 + t) * slopeA * width + (3 * t2 - 2 * t3) * to + (t3 - t2) * slopeB * width;
    });
  };
}

/** A point on a rounded box: `power` 2 is an ellipse, higher is squarer. */
export function rounded(angle: number, power: number): [number, number] {
  const c = Math.cos(angle), s = Math.sin(angle), k = 2 / power;
  return [Math.sign(c) * Math.abs(c) ** k, Math.sign(s) * Math.abs(s) ** k];
}

interface Section {
  /** Where the leading edge is, and how the section sits, at a position across the span. */
  x: number; y: number; chord: number;
  /** Tilt in radians. Positive lifts the trailing edge. */
  tilt: number;
  thickness?: number;
  camber?: number;
}

/** A wing: an aerofoil section drawn from one side to the other. */
export function wing(from: number, to: number, section: (z: number) => Section, columns = 24, rows = 22) {
  return surface((u, v) => {
    const z = from + (to - from) * u, s = section(z), turn = v * Math.PI * 2;
    // Go along the top from the back to the front, then return underneath.
    const along = (1 + Math.cos(turn)) / 2, thick = (s.thickness ?? 0.1) * 2.6 * (0.2969 * Math.sqrt(along) - 0.126 * along - 0.3516 * along ** 2 + 0.2843 * along ** 3 - 0.1036 * along ** 4);
    const bow = -(s.camber ?? 0.06) * 4 * along * (1 - along), height = (bow + (turn < Math.PI ? thick : -thick)) * s.chord;
    const back = along * s.chord, c = Math.cos(s.tilt), k = Math.sin(s.tilt);
    return [s.x - back * c + height * k, s.y + back * k + height * c, z];
  }, columns, rows);
}

/** A flattened rod between two points, thin side facing the wind. */
export function strut(a: Point, b: Point, chord: number, thickness: number, taper = 1) {
  const start = new Vector3(...a), end = new Vector3(...b), axis = end.clone().sub(start).normalize();
  const forward = new Vector3(1, 0, 0).addScaledVector(axis, -axis.x).normalize(), side = axis.clone().cross(forward);
  return surface((u, v) => {
    const turn = v * Math.PI * 2, size = 1 + (taper - 1) * u, p = start.clone().lerp(end, u)
      .addScaledVector(forward, Math.cos(turn) * chord / 2 * size).addScaledVector(side, Math.sin(turn) * thickness / 2 * size);
    return [p.x, p.y, p.z];
  }, 1, 10);
}

/** A tube through some points. */
export function pipe(points: Point[], radius: number, segments = 40, sides = 10, closed = false) {
  return new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p)), closed, 'centripetal'), segments, radius, sides, closed);
}

/** A thin plate from an outline, given as [x, y] corners, standing at a sideways position. */
export function plate(outline: [number, number][], z: number, thickness: number, bow: (x: number, y: number) => number = () => 0) {
  const centre = outline.reduce((sum, p) => [sum[0] + p[0] / outline.length, sum[1] + p[1] / outline.length], [0, 0]);
  const faces = [thickness / 2, -thickness / 2].map((offset, side) => {
    const rings = 5, positions: number[] = [], indices: number[] = [], n = outline.length;
    for (let r = 0; r <= rings; r++) outline.forEach(p => {
      const x = centre[0] + (p[0] - centre[0]) * r / rings, y = centre[1] + (p[1] - centre[1]) * r / rings;
      positions.push(x, y, z + bow(x, y) + offset);
    });
    for (let r = 0; r < rings; r++) for (let i = 0; i < n; i++) {
      const a = r * n + i, b = r * n + (i + 1) % n, c = a + n, d = b + n;
      if (side === 0) indices.push(a, c, b, b, c, d); else indices.push(a, b, c, b, d, c);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.setIndex(indices);
    return geometry;
  });
  // The rim that joins the two faces.
  const n = outline.length, edge: number[] = [], edgeIndex: number[] = [];
  for (let i = 0; i <= n; i++) {
    const [x, y] = outline[i % n];
    edge.push(x, y, z + bow(x, y) + thickness / 2, x, y, z + bow(x, y) - thickness / 2);
    if (i < n) edgeIndex.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const rim = new BufferGeometry();
  rim.setAttribute('position', new BufferAttribute(new Float32Array(edge), 3));
  rim.setIndex(edgeIndex);
  const all = [...faces, rim];
  all.forEach(geometry => {
    geometry.computeVertexNormals();
    const p = geometry.getAttribute('position'), uvs = new Float32Array(p.count * 2);
    geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  });
  return merge(all);
}

/** Copy a shape to the other side of the car. */
export function mirror(geometry: BufferGeometry) {
  const copy = geometry.clone();
  copy.applyMatrix4(new Matrix4().makeScale(1, 1, -1));
  const index = copy.getIndex();
  for (let i = 0; i < index.count; i += 3) { const a = index.getX(i); index.setX(i, index.getX(i + 1)); index.setX(i + 1, a); }
  return copy;
}

export const both = (geometry: BufferGeometry) => [geometry, mirror(geometry)];

export function merge(list: BufferGeometry[]): BufferGeometry {
  return mergeGeometries(list, false);
}

/** Pick random points spread evenly over some meshes, for the sensor lights. */
export function scatter(geometries: BufferGeometry[], count: number, random: () => number, lift = 0.008) {
  const triangles: { p: ArrayLike<number>; n: ArrayLike<number>; a: number; b: number; c: number; area: number }[] = [];
  let total = 0;
  const ab = new Vector3(), ac = new Vector3();
  for (const geometry of geometries) {
    const p = geometry.getAttribute('position').array, n = geometry.getAttribute('normal').array, index = geometry.getIndex();
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      ab.set(p[b * 3] - p[a * 3], p[b * 3 + 1] - p[a * 3 + 1], p[b * 3 + 2] - p[a * 3 + 2]);
      ac.set(p[c * 3] - p[a * 3], p[c * 3 + 1] - p[a * 3 + 1], p[c * 3 + 2] - p[a * 3 + 2]);
      total += ab.cross(ac).length() / 2;
      triangles.push({ p, n, a, b, c, area: total });
    }
  }
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const pick = random() * total;
    let low = 0, high = triangles.length - 1;
    while (low < high) { const middle = (low + high) >> 1; if (triangles[middle].area < pick) low = middle + 1; else high = middle; }
    const t = triangles[low];
    let u = random(), v = random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    for (let k = 0; k < 3; k++) {
      out[i * 3 + k] = t.p[t.a * 3 + k] * (1 - u - v) + t.p[t.b * 3 + k] * u + t.p[t.c * 3 + k] * v + t.n[t.a * 3 + k] * lift;
    }
  }
  return out;
}

/** Repeatable random numbers, so the page looks the same every time. */
export function randomFrom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
