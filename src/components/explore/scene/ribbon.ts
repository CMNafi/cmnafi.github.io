/**
 * The red ribbon that joins the stops.
 *
 * Beside the road it flutters; at every stop it leaves the roadside, does its job there, and comes
 * back. Its path is a list of knots, and the strip is a smooth curve through all of them. The waving
 * is done on the graphics card, so it costs almost nothing.
 */
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Group, Mesh, ShaderMaterial, UniformsLib,
  UniformsUtils, Vector3
} from 'three';
import { merge } from '../../f1-data/scene/shapes.ts';
import { place, track } from '../../f1-data/sim/track.ts';
import { CROSSINGS, LEAVES, ribbonSide } from '../thread.ts';
import type { Piece } from './kit.ts';

type Triple = [number, number, number];
export interface Knot {
  at: Triple;
  /** The direction its flat side looks. */
  face: Triple;
  /** Metres around the lap. Goes up all the way round, so the ribbon can be drawn from the start line on. */
  s: number;
  /** Half its width in metres. */
  half?: number;
  /** 0 is tied down, 1 flutters freely. */
  loose?: number;
  /** Metres between cross-sections. Small where it bends sharply. */
  every?: number;
}

const HALF = 0.62;
/** How far from the middle of the road it runs. The road itself is 6.5 m either side. */
const BESIDE = 9.1;

/** Along the side of the road: `side` is 1 for right and -1 for left. */
export function beside(from: number, to: number, side: number, every = 24): Knot[] {
  const steps = Math.max(1, Math.round((to - from) / every));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const s = from + (to - from) * i / steps, p = place(s, side * (BESIDE + 0.7 * Math.sin(s / 31))), lean = 0.5 * Math.sin(s / 43 + 1);
    return { at: [p.x, 2.35 + 0.85 * Math.sin(s / 38) + 0.4 * Math.sin(s / 15 + 2), p.z], face: [Math.sin(p.heading) * side, lean, -Math.cos(p.heading) * side], s, loose: 1, every: 2, half: s > 3300 && s < 3410 ? HALF * 0.72 : HALF };
  });
}

/** Over the road, from one side to the other. The car drives through underneath. */
export function over(from: number, to: number, side: number, height = 8.6): Knot[] {
  return [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1].map(t => {
    const s = from + (to - from) * t, across = Math.cos(Math.PI * t) * side, p = place(s, across * BESIDE);
    return { at: [p.x, 2.4 + (height - 2.4) * Math.sin(Math.PI * t) ** 0.85, p.z], face: [-Math.cos(p.heading), 0.15, -Math.sin(p.heading)], s, half: HALF + 0.25 * Math.sin(Math.PI * t), loose: 0.6, every: 1.1 };
  });
}

/** Knots given in a piece's own directions, moved to where the piece stands. */
export function inPlace(knots: Knot[], group: Group): Knot[] {
  const at = new Vector3(), face = new Vector3(), size = group.scale.x;
  return knots.map(knot => {
    group.localToWorld(at.fromArray(knot.at));
    face.fromArray(knot.face).transformDirection(group.matrixWorld);
    return { ...knot, at: at.toArray() as Triple, face: face.toArray() as Triple, half: (knot.half ?? HALF) * size, every: Math.max(0.25, (knot.every ?? 1) * size) };
  });
}

/**
 * The strip: a row of cross-sections, each with the same few numbers for the shader to work with.
 * The first and last knots only shape the curve, so that neighbouring strips meet smoothly.
 */
function weave(knots: Knot[]) {
  const lead = 1, tail = 1;
  const curve = new CatmullRomCurve3(knots.map(knot => new Vector3(...knot.at)), false, 'centripetal');
  const places: Vector3[] = [], faces: Vector3[] = [], traits: [half: number, loose: number, s: number][] = [];
  const last = knots.length - 1, face = new Vector3(), other = new Vector3();
  for (let i = lead; i < last - tail; i++) {
    const a = knots[i], b = knots[i + 1], long = Math.hypot(b.at[0] - a.at[0], b.at[1] - a.at[1], b.at[2] - a.at[2]);
    const steps = Math.max(1, Math.ceil(long / Math.min(a.every ?? 1, b.every ?? 1)));
    for (let k = 0; k < steps + (i === last - tail - 1 ? 1 : 0); k++) {
      const t = k / steps, mix = (from: number, to: number) => from + (to - from) * t;
      places.push(curve.getPoint((i + t) / last));
      faces.push(face.fromArray(a.face).normalize().lerp(other.fromArray(b.face).normalize(), t * t * (3 - 2 * t)).clone());
      traits.push([mix(a.half ?? HALF, b.half ?? HALF), mix(a.loose ?? 0, b.loose ?? 0), mix(a.s, b.s)]);
    }
  }
  const n = places.length, across = 3, position = new Float32Array(n * across * 3), along = new Float32Array(n * across * 3), wide = new Float32Array(n * across * 3), trait = new Float32Array(n * across * 4), lap = new Float32Array(n * across * 2), index: number[] = [];
  const tangent = new Vector3(), side = new Vector3(), before = new Vector3();
  // The waves have to be in step where two strips meet, so near each end they count from that end.
  const runs = [0];
  for (let i = 1; i < n; i++) runs.push(runs[i - 1] + places[i].distanceTo(places[i - 1]));
  const long = runs[n - 1], first = traits[0][2], final = traits[n - 1][2];
  for (let i = 0; i < n; i++) {
    const run = runs[i], t = Math.min(1, Math.max(0, (run / long - 0.35) / 0.3)), wave = first + run + (final - long - first) * t * t * (3 - 2 * t);
    tangent.copy(places[Math.min(n - 1, i + 1)]).sub(places[Math.max(0, i - 1)]).normalize();
    side.crossVectors(faces[i], tangent);
    if (side.lengthSq() < 0.02) side.copy(before);
    side.normalize();
    // Never let it flip over between two cross-sections.
    if (i && side.dot(before) < 0) side.negate();
    before.copy(side);
    for (let j = 0; j < across; j++) {
      const v = i * across + j;
      position.set([places[i].x, places[i].y, places[i].z], v * 3);
      along.set([tangent.x, tangent.y, tangent.z], v * 3);
      wide.set([side.x, side.y, side.z], v * 3);
      trait.set([j - 1, traits[i][0], traits[i][1], run], v * 4);
      lap.set([traits[i][2], wave], v * 2);
      if (i < n - 1 && j < across - 1) index.push(v, v + across, v + 1, v + 1, v + across, v + across + 1);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(position, 3));
  shape.setAttribute('along', new BufferAttribute(along, 3));
  shape.setAttribute('wide', new BufferAttribute(wide, 3));
  shape.setAttribute('trait', new BufferAttribute(trait, 4));
  shape.setAttribute('lap', new BufferAttribute(lap, 2));
  shape.setIndex(index);
  return shape;
}

const WAVES = `
  attribute vec3 along, wide; attribute vec4 trait; attribute vec2 lap; uniform float uTime;
  varying vec3 vPlace, vFace, vAlong; varying float vEdge, vRun, vLap, vShow;
  vec3 middle(out vec3 side, out vec3 face, out float slope) {
    float run = lap.y, turn = trait.z * 0.42 * sin(run * 0.075 - uTime * 0.6);
    side = wide; face = normalize(cross(wide, along));
    side = side * cos(turn) + face * sin(turn); face = normalize(cross(side, along));
    float a = run * 0.40 - uTime * 2.1, b = run * 0.16 - uTime * 1.2 + 1.3;
    slope = trait.z * (0.060 * cos(a) + 0.056 * cos(b));
    return position + face * trait.z * (0.15 * sin(a) + 0.35 * sin(b));
  }`;

/** The ribbon itself, and a thin line that takes over when it is too far away to see. */
function ribbonLooks() {
  const shared = () => UniformsUtils.merge([UniformsLib.fog, { uTime: { value: 0 }, uFrom: { value: -1e5 }, uTo: { value: 1e5 }, uFilm: { value: [0, 0] }, uLeast: { value: 0.001 }, uGlow: { value: 1 }, uRed: { value: new Color('#ec1230') } }]);
  const cloth = new ShaderMaterial({
    uniforms: shared(), fog: true, side: DoubleSide, toneMapped: false,
    vertexShader: `${WAVES}
      #include <fog_pars_vertex>
      void main() {
        vec3 side, face; float slope; vec3 centre = middle(side, face, slope);
        vec3 at = centre + side * trait.x * trait.y;
        vPlace = at; vFace = normalize(face - along * slope); vAlong = along; vEdge = trait.x; vRun = trait.w; vLap = lap.x; vShow = 1.0;
        vec4 mvPosition = viewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 uRed; uniform float uFrom, uTo, uGlow; uniform vec2 uFilm;
      varying vec3 vPlace, vFace, vAlong; varying float vEdge, vRun, vLap, vShow;
      #include <fog_pars_fragment>
      void main() {
        if (vLap < uFrom || vLap > uTo) discard;
        float film = step(uFilm.x, vLap) * step(vLap, uFilm.y), rim = abs(vEdge);
        // Beside the cinema it has the holes of a strip of film.
        if (film > 0.5 && rim > 0.66 && rim < 0.86 && abs(fract(vRun * 1.35) - 0.5) < 0.27) discard;
        vec3 n = normalize(vFace), v = normalize(cameraPosition - vPlace);
        if (dot(n, v) < 0.0) n = -n;
        vec3 key = normalize(vec3(-0.38, 0.77, 0.51)), half_ = normalize(key + v);
        float light = 0.42 + 0.26 * (0.5 + 0.5 * n.y) + 0.62 * max(0.0, dot(n, key)) + 0.24 * max(0.0, -dot(n, key));
        float silk = pow(1.0 - abs(dot(normalize(vAlong), half_)), 9.0) * (0.35 + 0.65 * abs(dot(n, half_)));
        vec3 colour = uRed * light * (1.0 - 0.22 * smoothstep(0.82, 0.90, rim)) + vec3(1.0, 0.62, 0.58) * silk * 0.20;
        if (film > 0.5) colour *= 0.82 + 0.18 * step(0.06, abs(fract(vRun * 0.27) - 0.5));
        gl_FragColor = vec4(colour * uGlow, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  const line = new ShaderMaterial({
    uniforms: shared(), side: DoubleSide, toneMapped: false, transparent: true, depthWrite: false, premultipliedAlpha: true,
    vertexShader: `${WAVES} uniform float uLeast;
      void main() {
        vec3 side, face; float slope; vec3 centre = middle(side, face, slope);
        float depth = -(viewMatrix * vec4(centre, 1.0)).z, least = uLeast * depth;
        vShow = smoothstep(0.7, 2.6, least / trait.y); vEdge = trait.x; vRun = trait.w; vLap = lap.x; vPlace = centre; vFace = face; vAlong = along;
        vec3 flat_ = normalize(cross(along, cameraPosition - centre));
        gl_Position = projectionMatrix * viewMatrix * vec4(centre + flat_ * trait.x * least * 3.2, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uRed; uniform float uFrom, uTo, uGlow;
      varying vec3 vPlace, vFace, vAlong; varying float vEdge, vRun, vLap, vShow;
      void main() {
        if (vShow < 0.01 || vLap < uFrom || vLap > uTo) discard;
        float rim = abs(vEdge), core = 1.0 - smoothstep(0.24, 0.42, rim), halo = pow(1.0 - rim, 2.0);
        // The line covers what is under it, and its glow is added on top.
        gl_FragColor = vec4((uRed * 1.12 + vec3(0.10, 0.03, 0.03)) * uGlow, 1.0);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * (core + halo * 0.34) * vShow, core * vShow);
      }`
  });
  return { cloth, line };
}

/** Somewhere between two paths with the same number of knots. */
function between(a: Knot[], b: Knot[], t: number): Knot[] {
  const mix = (from: Triple, to: Triple) => from.map((value, i) => value + (to[i] - value) * t) as Triple;
  return a.map((knot, i) => ({ ...knot, at: mix(knot.at, b[i].at), face: mix(knot.face, b[i].face), half: (knot.half ?? HALF) + ((b[i].half ?? HALF) - (knot.half ?? HALF)) * t, loose: (knot.loose ?? 0) + ((b[i].loose ?? 0) - (knot.loose ?? 0)) * t }));
}

/* ------------------------------------------------------------------ the whole lap */

const LAP = track.length;

/** The roadside parts, each from where one stop gives the ribbon back to where the next one takes it. */
function roadside(): Knot[][] {
  return LEAVES.map(([, from], i) => {
    const to = i < LEAVES.length - 1 ? LEAVES[i + 1][0] : LAP + LEAVES[0][0], parts: Knot[][] = [];
    let at = from;
    for (const [a, b, side] of CROSSINGS) if (a >= from && b <= to) { if (a > at) parts.push(beside(at, a, side)); parts.push(over(a, b, side)); at = b; }
    if (to > at) parts.push(beside(at, to, ribbonSide(to - 1)));
    // Where two parts meet they share a knot. Keep one of them.
    return parts.flatMap((part, k) => k ? part.slice(1) : part);
  });
}

/** All of it, from the bookmark right round to the bookmark again. */
export function buildRibbon(pieces: Piece[]) {
  const group = new Group(), { cloth, line } = ribbonLooks(), both = [cloth, line];
  cloth.uniforms.uFilm.value = [3070, 3290];
  const roads = roadside();
  const last = pieces.length - 1, before = (i: number) => roads[i ? i - 1 : last].map(knot => i ? knot : { ...knot, s: knot.s - LAP });

  /**
   * The part of one stop, from the roadside, through the piece, and back. On the map (`map` is 1) the
   * pieces are much larger. There it leaves along the road, curves to the piece, and comes back the same way.
   */
  const detour = (i: number, choice: number, map = 0) => {
    const { group: stand, onMap: { mirror } } = pieces[i], own = pieces[i].ribbon(choice), flip = mirror ? 1 - 2 * map : 1;
    const [from, to] = LEAVES[i], piece = inPlace(flip < 1 ? own.map(knot => ({ ...knot, at: [knot.at[0] * flip, knot.at[1], knot.at[2]], face: [knot.face[0] * flip, knot.face[1], knot.face[2]] })) : own, stand), end = piece.length - 1;
    if (map > 0) for (const [k, target, s, t] of [[0, 2, from, 0.3], [1, 2, from, 0.66], [end, end - 2, to, 0.3], [end - 1, end - 2, to, 0.66]]) {
      const p = place(s, ribbonSide(s) * BESIDE), goal = piece[target].at, long = Math.hypot(goal[0] - p.x, goal[2] - p.z) * (s === from ? 0.55 : -0.55);
      const road: Triple = [p.x, 2.4, p.z], bend: Triple = [p.x + Math.cos(p.heading) * long, 2.4 + goal[1] * 0.2, p.z + Math.sin(p.heading) * long];
      piece[k] = { ...piece[k], at: piece[k].at.map((value, axis) => value + ((1 - t) ** 2 * road[axis] + 2 * t * (1 - t) * bend[axis] + t * t * goal[axis] - value) * map) as Triple };
    }
    return [...before(i).slice(-2), ...piece.map((knot, k) => ({ ...knot, s: from + (to - from) * (k + 1) / (piece.length + 1) })), ...roads[i].slice(0, 2)];
  };
  const add = (shape: BufferGeometry) => {
    const strip = new Mesh(shape, cloth), far = new Mesh(shape, line);
    strip.frustumCulled = far.frustumCulled = false;
    far.renderOrder = 4;
    group.add(strip, far);
    return { strip, far };
  };
  const paths = pieces.map((_, i) => detour(i, 0)), parts = paths.map(path => add(weave(path)));
  add(merge(roads.map((road, i) => weave([paths[i][paths[i].length - 3], ...road, paths[i === last ? 0 : i + 1][2]]))));

  return {
    group,
    /** Work out the path at one stop again, for when the piece has moved or something else was chosen. */
    lay(i: number, map: number, choice: number, previous = choice, mix = 1) {
      const path = mix < 1 ? between(detour(i, previous, map), detour(i, choice, map), mix) : detour(i, choice, map), { strip, far } = parts[i], old = strip.geometry;
      strip.geometry = far.geometry = weave(path);
      old.dispose();
    },
    /** Draw only this share of the lap, starting at the book. */
    setPart(share: number) { for (const look of both) look.uniforms.uTo.value = share >= 1 ? 1e5 : 318 + share * LAP; },
    /** How bright the thin line is that stands in for the ribbon when it is far away. */
    setGlow(amount: number) { line.uniforms.uGlow.value = amount; },
    update(time: number, pixels: number, fov: number, least: number) {
      for (const look of both) look.uniforms.uTime.value = time;
      line.uniforms.uLeast.value = least * 2 * Math.tan(fov * Math.PI / 360) / pixels;
    }
  };
}
export type Ribbon = ReturnType<typeof buildRibbon>;
