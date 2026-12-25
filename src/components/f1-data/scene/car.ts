/**
 * The car. It is modelled in code from published 2026 dimensions (wheelbase up to 3.4 m, width up
 * to 1.9 m) and simplified. It is not a copy of any team's car.
 *
 * Axes: x is forward, y is up, z is to the right. The origin is on the ground between the axles.
 */
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry,
  DoubleSide, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, Points, RingGeometry, ShaderMaterial, SphereGeometry, Vector2, Vector3
} from 'three';
import { COLOURS, paintLivery, paintSign, sideOn } from './livery.ts';
import { both, merge, pipe, plate, profile, randomFrom, rounded, scatter, strut, surface, wing, type Point } from './shapes.ts';

export const FRONT_AXLE = 1.7, REAR_AXLE = -1.7, WHEEL_RADIUS = 0.355;
export const MAX_SENSORS = 800;
export type WheelName = 'FL' | 'FR' | 'RL' | 'RR';
export type Part = 'tyres' | 'brakes' | 'power' | 'air' | 'position' | 'driver' | 'wings' | 'flap' | 'battery' | 'antenna';

const smoothstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------------ body */

// Each row: position, half width, top, bottom, squareness of the top, squareness of the bottom.
const hull = profile([
  [2.68, 0.070, 0.220, 0.160, 2.4, 2.4],
  [2.58, 0.108, 0.258, 0.148, 2.7, 2.6],
  [2.34, 0.132, 0.322, 0.158, 2.9, 2.8],
  [2.02, 0.156, 0.412, 0.196, 3.0, 2.8],
  [1.70, 0.190, 0.506, 0.226, 3.1, 2.8],
  [1.38, 0.228, 0.578, 0.236, 3.1, 2.8],
  [1.05, 0.262, 0.622, 0.224, 3.0, 2.8],
  [0.72, 0.294, 0.648, 0.196, 3.0, 2.9],
  [0.38, 0.322, 0.662, 0.160, 3.0, 3.0],
  [0.05, 0.344, 0.672, 0.130, 3.0, 3.0],
  [-0.30, 0.352, 0.680, 0.110, 2.9, 3.0],
  [-0.70, 0.330, 0.640, 0.100, 2.6, 3.0],
  [-1.10, 0.272, 0.575, 0.100, 2.4, 2.8],
  [-1.50, 0.196, 0.505, 0.118, 2.3, 2.6],
  [-1.90, 0.126, 0.440, 0.170, 2.2, 2.4],
  [-2.25, 0.080, 0.388, 0.236, 2.2, 2.2],
  [-2.50, 0.050, 0.352, 0.272, 2.2, 2.2]
]);
const HULL_FRONT = 2.68, HULL_BACK = -2.5;

/** The cockpit opening, as an angle either side of straight up. */
const opening = (x: number) => { const t = (x - 0.17) / 0.50; return Math.abs(t) >= 1 ? 0 : 0.98 * (1 - t * t) ** 0.42; };

function hullPoint(x: number, angle: number, inset = 0): Point {
  const [w, top, bottom, squareTop, squareBottom] = hull(x);
  const middle = bottom + (top - bottom) * 0.55, up = Math.sin(angle) > 0;
  const [cz, cy] = rounded(angle, up ? squareTop : squareBottom);
  return [x, middle + (up ? top - middle : middle - bottom) * cy * (1 - inset), w * cz * (1 - inset)];
}

const hullX = (u: number) => HULL_FRONT + (HULL_BACK - HULL_FRONT) * u;
const hullAngle = (x: number, v: number) => { const gap = opening(x); return Math.PI / 2 + gap + v * (Math.PI * 2 - gap * 2); };
const leftHalf = (_: Point, __: number, v: number) => v < 0.5;

const bodyShell = () => surface((u, v) => { const x = hullX(u); return hullPoint(x, hullAngle(x, v)); }, 150, 48, { uv: sideOn(leftHalf) });

/** The dark inside of the cockpit. */
function cockpitLining() {
  return surface((u, v) => {
    const x = 0.66 - u * 0.98, gap = Math.max(0.02, opening(x));
    const rim = hullPoint(x, Math.PI / 2 + gap), depth = Math.sin(Math.PI * v) ** 0.55;
    return [x, rim[1] - depth * 0.34 * Math.min(1, gap * 1.6), rim[2] * Math.cos(Math.PI * v)];
  }, 30, 16, { facing: [0, 1, 0] });
}

/** The raised engine cover behind the driver, with the air intake at the front. */
const spine = profile([
  [-0.34, 0.118, 0.948, 0.62],
  [-0.46, 0.140, 0.972, 0.52],
  [-0.70, 0.150, 0.950, 0.45],
  [-1.05, 0.146, 0.870, 0.40],
  [-1.45, 0.122, 0.740, 0.34],
  [-1.85, 0.090, 0.596, 0.30],
  [-2.20, 0.052, 0.478, 0.30]
]);
const spinePoint = (x: number, angle: number, size = 1): Point => {
  const [w, top, bottom] = spine(x), middle = bottom + (top - bottom) * 0.62, [cz, cy] = rounded(angle, Math.sin(angle) > 0 ? 2.5 : 3);
  return [x, middle + (Math.sin(angle) > 0 ? top - middle : middle - bottom) * cy * size, w * cz * size * (1 - 0.22 * Math.max(0, Math.sin(angle)))];
};
/** The first few rows of an intake curl inwards, like the rolled edge of a trumpet. */
const curl = (u: number, lip = 0.07) => u < lip ? { size: 0.82 + 0.18 * Math.sin(u / lip * Math.PI / 2), along: 0, ahead: 0.028 * Math.sin(u / lip * Math.PI) } : { size: 1, along: (u - lip) / (1 - lip), ahead: 0 };
const engineCover = () => surface((u, v) => {
  const { size, along, ahead } = curl(u), p = spinePoint(-0.34 - along * 1.86, Math.PI / 2 + v * Math.PI * 2, size);
  return [p[0] + ahead, p[1], p[2]];
}, 72, 36, { uv: sideOn(leftHalf) });

/** Sidepods. `side` is 1 for the right and -1 for the left. */
const pod = profile([
  [0.36, 0.300, 0.655, 0.590, 0.372],
  [0.22, 0.280, 0.700, 0.606, 0.318],
  [0.00, 0.250, 0.730, 0.606, 0.250],
  [-0.35, 0.220, 0.738, 0.588, 0.170],
  [-0.75, 0.190, 0.700, 0.540, 0.126],
  [-1.10, 0.160, 0.604, 0.474, 0.108],
  [-1.45, 0.120, 0.456, 0.398, 0.100],
  [-1.80, 0.080, 0.290, 0.320, 0.100]
]);
const podPoint = (x: number, angle: number, side: number, size = 1): Point => {
  const [inner, outer, top, bottom] = pod(x), centre = (inner + outer) / 2, half = (outer - inner) / 2, middle = bottom + (top - bottom) * 0.66;
  const up = Math.sin(angle) > 0, [cz, cy] = rounded(angle, up ? 3 : 2.3);
  // Pull the lower half inwards, so air can run underneath.
  const under = up ? 0 : -cy * (0.05 + 0.10 * smoothstep(-0.9, 0.2, x));
  return [x, middle + (up ? top - middle : middle - bottom) * cy * size, side * (centre + half * cz * size - (cz > 0 ? under : 0))];
};
const sidepod = (side: number) => surface((u, v) => {
  const { size, along, ahead } = curl(u), p = podPoint(0.36 - along * 2.16, v * Math.PI * 2, side, size);
  return [p[0] + ahead, p[1], p[2]];
}, 72, 32, { uv: sideOn(() => side < 0) });

/** Fill the end of a tube-shaped part. */
function lid(ring: (angle: number) => Point, facing: Point) {
  return surface((u, v) => {
    const p = ring(v * Math.PI * 2), centre: Point = [0, 0, 0];
    for (let k = 0; k < 8; k++) { const q = ring(k / 8 * Math.PI * 2); centre[0] += q[0] / 8; centre[1] += q[1] / 8; centre[2] += q[2] / 8; }
    return [centre[0] + (p[0] - centre[0]) * u, centre[1] + (p[1] - centre[1]) * u, centre[2] + (p[2] - centre[2]) * u];
  }, 3, 28, { facing });
}

function underbody() {
  const width = profile([[1.02, 0.28], [0.86, 0.47], [0.6, 0.635], [0.2, 0.715], [-0.4, 0.742], [-1.0, 0.735], [-1.24, 0.65], [-1.4, 0.53]]);
  const deck = surface((u, v) => {
    const x = 1.02 - u * 2.42, across = v * 2 - 1, [w] = width(x), edge = smoothstep(0.86, 1, Math.abs(across));
    return [x, 0.064 + edge * 0.034 + 0.05 * smoothstep(0.7, 1.02, x), across * w];
  }, 48, 24, { facing: [0, 1, 0] });
  const lower = surface((u, v) => { const x = 1.02 - u * 2.42, [w] = width(x); return [x, 0.045 + 0.05 * smoothstep(0.7, 1.02, x), (v * 2 - 1) * w]; }, 24, 8, { facing: [0, -1, 0] });
  const diffuser = (facing: Point, lift: number) => surface((u, v) => {
    const x = -1.38 - u * 0.76, across = v * 2 - 1;
    return [x, 0.05 + lift + 0.215 * u ** 1.35 - 0.02 * across * across, across * (0.53 - 0.03 * u)];
  }, 14, 12, { facing });
  const fins = [-0.5, -0.27, 0.27, 0.5].map(z => plate([[-1.42, 0.05], [-2.14, 0.055], [-2.14, 0.25], [-1.8, 0.13]], z, 0.008));
  return [deck, lower, diffuser([0, 1, 0], 0.012), diffuser([0, -1, 0], 0), ...fins];
}

/* ------------------------------------------------------------------ wings */

const FRONT_SPAN = 0.905;
const sweep = (z: number) => (Math.abs(z) / FRONT_SPAN) ** 2;

function frontWing() {
  const centre = (z: number) => 1 - smoothstep(0.04, 0.42, Math.abs(z));
  const main = wing(-FRONT_SPAN, FRONT_SPAN, z => ({
    x: 2.70 - 0.13 * sweep(z), y: 0.088 + 0.032 * centre(z), chord: 0.25 - 0.03 * sweep(z), tilt: 0.05 + 0.04 * sweep(z), thickness: 0.10, camber: 0.05
  }), 44);
  const flap = (which: 0 | 1) => (from: number, to: number) => wing(from, to, z => which === 0
    ? { x: 2.485 - 0.14 * sweep(z), y: 0.128 + 0.036 * centre(z), chord: 0.195 - 0.025 * sweep(z), tilt: 0.30, thickness: 0.09, camber: 0.07 }
    : { x: 2.318 - 0.14 * sweep(z), y: 0.198 + 0.040 * centre(z), chord: 0.150 - 0.020 * sweep(z), tilt: 0.56, thickness: 0.09, camber: 0.08 }, 24);
  const ends = both(plate(
    [[2.585, 0.045], [2.615, 0.075], [2.555, 0.135], [2.40, 0.205], [2.22, 0.262], [2.08, 0.282], [2.02, 0.262], [2.00, 0.16], [2.03, 0.05]],
    FRONT_SPAN + 0.004, 0.012, x => 0.025 * smoothstep(2.35, 2.0, x)));
  const feet = both(surface((u, v) => [2.52 - u * 0.48, 0.05 + 0.012 * Math.sin(u * Math.PI), FRONT_SPAN - 0.10 + v * 0.145], 8, 4, { facing: [0, 1, 0] }));
  const posts = both(plate([[2.62, 0.125], [2.60, 0.20], [2.40, 0.21], [2.44, 0.115]], 0.062, 0.012));
  return { main, first: [flap(0)(0.125, FRONT_SPAN), flap(0)(-FRONT_SPAN, -0.125)], second: [flap(1)(0.135, FRONT_SPAN), flap(1)(-FRONT_SPAN, -0.135)], ends, feet, posts };
}

const REAR_SPAN = 0.505;

function rearWing() {
  const arch = (z: number) => 0.022 * (1 - (z / REAR_SPAN) ** 2);
  const main = wing(-REAR_SPAN, REAR_SPAN, z => ({ x: -1.955, y: 0.795 + arch(z), chord: 0.245, tilt: 0.20, thickness: 0.11, camber: 0.09 }), 24);
  const lower = wing(-REAR_SPAN, REAR_SPAN, () => ({ x: -2.185, y: 0.868, chord: 0.175, tilt: 0.62, thickness: 0.10, camber: 0.09 }), 12);
  const upper = wing(-REAR_SPAN, REAR_SPAN, () => ({ x: -2.315, y: 0.968, chord: 0.125, tilt: 0.88, thickness: 0.10, camber: 0.09 }), 12);
  const ends = both(plate(
    [[-1.90, 0.66], [-1.89, 0.93], [-1.97, 1.02], [-2.42, 1.085], [-2.49, 1.05], [-2.50, 0.82], [-2.45, 0.60], [-2.33, 0.42], [-2.18, 0.34], [-2.05, 0.40], [-1.96, 0.52]],
    REAR_SPAN + 0.006, 0.013, (_, y) => -0.05 * smoothstep(0.72, 0.34, y)));
  const posts = both(strut([-2.02, 0.42, 0.05], [-2.05, 0.80, 0.085], 0.15, 0.016));
  return { main, lower, upper, ends, posts };
}

/* ------------------------------------------------------------------ wheels */

function wheelParts(width: number) {
  const h = width / 2, outline = [
    [0.238, 0.84], [0.250, 0.955], [0.275, 0.995], [0.305, 1.0], [0.328, 0.965], [0.344, 0.86], [0.3525, 0.68], [WHEEL_RADIUS, 0.38], [WHEEL_RADIUS, 0]
  ];
  const points = [...outline.map(([r, k]) => new Vector2(r, -k * h)), ...outline.slice(0, -1).reverse().map(([r, k]) => new Vector2(r, k * h))];
  const tyre = new LatheGeometry(points, 56);
  tyre.rotateX(Math.PI / 2);
  // Two coloured arcs on each side. They also make it easy to see whether the wheel is turning.
  const arcs = [-1, 1].flatMap(side => [0, Math.PI].map(start => {
    const arc = new RingGeometry(0.279, 0.309, 30, 1, start + 0.25, 2.1);
    if (side < 0) arc.rotateY(Math.PI);
    arc.translate(0, 0, side * (h + 0.003));
    return arc;
  }));
  const barrel = new CylinderGeometry(0.238, 0.238, width * 0.88, 40, 1, true);
  barrel.rotateX(Math.PI / 2);
  const lip = [-1, 1].map(side => { const ring = new RingGeometry(0.214, 0.243, 40); if (side < 0) ring.rotateY(Math.PI); ring.translate(0, 0, side * h * 0.86); return ring; });
  const spokes = Array.from({ length: 10 }, (_, i) => {
    const angle = i / 10 * Math.PI * 2, c = Math.cos(angle), s = Math.sin(angle);
    return strut([c * 0.045, s * 0.045, h * 0.60], [c * 0.226, s * 0.226, h * 0.84], 0.030, 0.022);
  });
  const nut = new CylinderGeometry(0.036, 0.046, 0.05, 6);
  nut.rotateX(Math.PI / 2);
  nut.translate(0, 0, h * 0.68);
  const disc = [new RingGeometry(0.082, 0.168, 48), new RingGeometry(0.082, 0.168, 48)];
  disc[0].translate(0, 0, h * 0.24);
  disc[1].rotateY(Math.PI);
  disc[1].translate(0, 0, h * 0.24 - 0.032);
  const rim = new CylinderGeometry(0.168, 0.168, 0.032, 48, 1, true);
  rim.rotateX(Math.PI / 2);
  rim.translate(0, 0, h * 0.24 - 0.016);
  const drum = new CylinderGeometry(0.205, 0.205, h * 0.9, 36, 1);
  drum.rotateX(Math.PI / 2);
  drum.translate(0, 0, -h * 0.35);
  return { tyre, arcs, metal: [barrel, ...lip, ...spokes], nut, disc: [...disc, rim], drum };
}

/** Colour of a hot brake disc. */
function glow(celsius: number, out: Color) {
  const heat = Math.min(1, Math.max(0, (celsius - 430) / 520));
  return out.setRGB(heat ** 0.9 * 2.4, heat ** 2.4 * 0.42, heat ** 5 * 0.04);
}

/* ------------------------------------------------------------------ the whole car */

export function buildCar({ detail = 1 }: { detail?: number } = {}) {
  const group = new Group(), body = new Group();
  group.add(body);
  const random = randomFrom(66);

  /* Materials. Everything painted can turn into an X-ray by changing one number, and the wings have a number of their own. */
  const ghosts = { body: { value: 0 }, wings: { value: 0 } }, ghostColour = { value: new Color('#4f9dff') };
  const outside: Record<keyof typeof ghosts, MeshStandardMaterial[]> = { body: [], wings: [] };
  const skin = (options: ConstructorParameters<typeof MeshStandardMaterial>[0], strength = 1, part: keyof typeof ghosts = 'body') => {
    const material = new MeshStandardMaterial(options);
    material.onBeforeCompile = (shader: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }) => {
      shader.uniforms.uGhost = ghosts[part];
      shader.uniforms.uGhostColour = ghostColour;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uGhost;\nuniform vec3 uGhostColour;')
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
          float ghostEdge = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uGhostColour * (0.25 + ghostEdge * 1.6), uGhost);
          gl_FragColor.a = mix(gl_FragColor.a, clamp(0.03 + ghostEdge * 0.5, 0.0, 1.0) * ${strength.toFixed(2)}, uGhost);`);
    };
    material.customProgramCacheKey = () => `skin${strength}`;
    outside[part].push(material);
    return material;
  };
  const looks = {
    carbon: { color: '#10151f', roughness: 0.52, metalness: 0.35 }, red: { color: COLOURS.red, roughness: 0.42, metalness: 0.15 },
    yellow: { color: COLOURS.yellow, roughness: 0.42, metalness: 0.15 }, navy: { color: COLOURS.navy, roughness: 0.42, metalness: 0.25 }
  };
  const paint = skin({ map: paintLivery(detail > 0.5 ? 2048 : 1024), roughness: 0.42, metalness: 0.25 });
  const carbon = skin(looks.carbon, 0.7), red = skin(looks.red), yellow = skin(looks.yellow), navy = skin(looks.navy);
  const wingSkin = { carbon: skin(looks.carbon, 0.7, 'wings'), red: skin(looks.red, 1, 'wings'), yellow: skin(looks.yellow, 1, 'wings'), navy: skin(looks.navy, 1, 'wings') };
  const rubber = skin({ color: '#12151b', roughness: 0.82, metalness: 0 }, 0.8);
  const metal = skin({ color: '#5b6880', roughness: 0.32, metalness: 0.85 }, 0.7);
  const black = skin({ color: '#05070c', roughness: 0.9, metalness: 0 }, 0.35);
  const stripe = skin({ color: '#ff2743', roughness: 0.6, metalness: 0, emissive: '#ff1f3d', emissiveIntensity: 0.35 });
  const add = (geometry: BufferGeometry, material: MeshStandardMaterial | MeshBasicMaterial, parent: Group = body) => {
    const mesh = new Mesh(geometry, material);
    parent.add(mesh);
    return mesh;
  };

  /* Body */
  const shell = bodyShell(), cover = engineCover(), pods = [sidepod(1), sidepod(-1)];
  const nose = lid(angle => hullPoint(HULL_FRONT, angle), [1, 0, 0]);
  nose.getAttribute('uv').array.fill(0.96);
  add(merge([shell, cover, ...pods]), paint);
  add(nose, red);
  add(merge([
    lid(angle => spinePoint(-0.341, angle, 0.83), [1, 0, 0]),
    ...[1, -1].map(side => lid(angle => podPoint(0.359, angle, side, 0.83), [1, 0, 0])),
    cockpitLining()
  ]), black);
  // A yellow line around the air intake, so the front of the engine cover reads clearly.
  add(pipe(Array.from({ length: 20 }, (_, i): Point => { const p = spinePoint(-0.34, i / 20 * Math.PI * 2, 0.93); return [p[0] + 0.030, p[1], p[2]]; }), 0.008, 60, 6, true), yellow);
  add(plate([[-0.92, 0.80], [-1.02, 0.905], [-1.25, 0.955], [-1.70, 0.945], [-1.90, 0.90], [-1.92, 0.66], [-1.7, 0.58], [-1.3, 0.68]], 0, 0.012), navy);
  const fin = new PlaneGeometry(0.52, 0.27);
  const numberSign = new MeshBasicMaterial({ map: paintSign('66', 0.52, 0.27, COLOURS.white, null, 0.95), transparent: true, depthWrite: false, side: DoubleSide });
  for (const side of [1, -1]) {
    const sign = new Mesh(fin, numberSign);
    sign.position.set(-1.50, 0.80, side * 0.0085);
    if (side < 0) sign.rotation.y = Math.PI;
    body.add(sign);
  }

  /* Underneath, vanes and suspension */
  const vanes = [0.50, 0.56, 0.62].flatMap((z, i) => both(plate(
    [[1.00 - i * 0.05, 0.08], [0.97 - i * 0.05, 0.36 - i * 0.03], [0.80 - i * 0.05, 0.40 - i * 0.03], [0.60 - i * 0.05, 0.30], [0.56 - i * 0.05, 0.07]],
    z, 0.008, x => 0.10 * smoothstep(1.0, 0.5, x))));
  const arms: BufferGeometry[] = [];
  const pair = (a: Point, b: Point, chord = 0.055, thick = 0.016) => arms.push(...both(strut(a, b, chord, thick)));
  pair([1.98, 0.44, 0.15], [1.72, 0.475, 0.66]); pair([1.42, 0.50, 0.21], [1.68, 0.475, 0.66]);
  pair([1.94, 0.225, 0.15], [1.73, 0.235, 0.66]); pair([1.40, 0.235, 0.21], [1.68, 0.235, 0.66]);
  pair([1.60, 0.50, 0.19], [1.70, 0.27, 0.62], 0.045, 0.02); pair([1.86, 0.34, 0.16], [1.83, 0.36, 0.66], 0.04, 0.014);
  pair([-1.30, 0.44, 0.20], [-1.66, 0.45, 0.60]); pair([-1.95, 0.40, 0.11], [-1.74, 0.45, 0.60]);
  pair([-1.28, 0.20, 0.20], [-1.66, 0.22, 0.60]); pair([-1.92, 0.22, 0.12], [-1.74, 0.22, 0.60]);
  pair([-1.45, 0.24, 0.17], [-1.68, 0.42, 0.56], 0.045, 0.02);
  const driveShaft = both(strut([-1.70, 0.33, 0.10], [-1.70, 0.35, 0.6], 0.04, 0.04));
  const mirrors = both(strut([0.62, 0.61, 0.27], [0.56, 0.70, 0.50], 0.035, 0.010));
  const wingFront = frontWing(), wingRear = rearWing();
  const structure = [...underbody(), ...vanes, ...arms, ...driveShaft, ...mirrors];
  add(merge(structure.map(plain)), carbon);
  add(merge([wingFront.main, ...wingFront.feet, ...wingFront.posts, wingRear.main, ...wingRear.posts].map(plain)), wingSkin.carbon);
  add(merge(wingFront.ends.map(plain)), wingSkin.red);
  add(merge(wingRear.ends.map(plain)), wingSkin.navy);
  add(merge(both(new SphereGeometry(1, 16, 10).applyMatrix4(new Matrix4().makeScale(0.032, 0.034, 0.068)).translate(0.555, 0.725, 0.54)).map(plain)), navy);

  /* Moving wing flaps, each group turning about its leading edge */
  const hinge = (parts: BufferGeometry[], x: number, y: number, material: MeshStandardMaterial) => {
    const pivot = new Group();
    pivot.position.set(x, y, 0);
    const mesh = add(merge(parts.map(plain)), material, pivot);
    mesh.position.set(-x, -y, 0);
    body.add(pivot);
    return pivot;
  };
  const flaps = {
    frontFirst: hinge(wingFront.first, 2.42, 0.15, wingSkin.carbon), frontSecond: hinge(wingFront.second, 2.24, 0.22, wingSkin.yellow),
    rearLower: hinge([wingRear.lower], -2.185, 0.868, wingSkin.carbon), rearUpper: hinge([wingRear.upper], -2.315, 0.968, wingSkin.yellow)
  };
  const banner = new Mesh(new PlaneGeometry(0.78, 0.098), new MeshStandardMaterial({ map: paintSign('CMNAFI.COM', 0.78, 0.098, COLOURS.navyDark, null, 0.86), transparent: true, roughness: 0.6 }));
  banner.position.set(-0.052, 0.036, 0);
  banner.rotation.set(0, -Math.PI / 2, 0);
  banner.rotateX(0.70);
  flaps.rearUpper.add(banner);

  /* Halo, headrest, driver */
  const halo: Point[] = [[-0.50, 0.70, 0.30], [-0.32, 0.775, 0.312], [-0.05, 0.835, 0.290], [0.22, 0.868, 0.232], [0.43, 0.874, 0.142], [0.535, 0.872, 0]];
  const loop = [...halo, ...halo.slice(0, -1).reverse().map(([x, y, z]): Point => [x, y, -z])];
  const haloParts = merge([pipe(loop, 0.027, 80, 10), strut([0.535, 0.868, 0], [0.80, 0.625, 0], 0.085, 0.026, 1.15)].map(plain));
  add(haloParts, navy);
  const rest: Point[] = [[0.20, 0.690, 0.262], [-0.05, 0.712, 0.245], [-0.21, 0.722, 0.165], [-0.255, 0.724, 0]];
  add(pipe([...rest, ...rest.slice(0, -1).reverse().map(([x, y, z]): Point => [x, y, -z])], 0.044, 50, 10), black);
  const driver = new Group();
  driver.position.set(0.015, 0.735, 0);
  body.add(driver);
  add(helmet(), skin({ vertexColors: true, roughness: 0.28, metalness: 0.1 }, 0.9), driver);
  add(surface((u, v) => {
    const side = (u - 0.5) * 2.5, up = 0.02 + (v - 0.5) * 0.62, r = 1.03;
    return [Math.cos(up) * Math.cos(side) * 0.142 * r, Math.sin(up) * 0.142 * r, Math.cos(up) * Math.sin(side) * 0.118 * r];
  }, 20, 8, { facing: [1, 0, 0] }), skin({ color: '#0a1020', roughness: 0.08, metalness: 0.9 }, 0.6), driver);
  add(merge([
    new SphereGeometry(1, 20, 12).applyMatrix4(new Matrix4().makeScale(0.17, 0.12, 0.225)).translate(-0.03, 0.535, 0),
    ...both(strut([0.03, 0.54, 0.17], [0.33, 0.60, 0.115], 0.075, 0.075, 0.75))
  ].map(plain)), navy);
  add(merge(both(new SphereGeometry(0.036, 12, 8).translate(0.365, 0.625, 0.118)).map(plain)), black);
  const steering = new Group();
  steering.position.set(0.385, 0.625, 0);
  steering.rotation.z = 0.32;
  body.add(steering);
  add(merge([new BoxGeometry(0.018, 0.115, 0.20), ...both(new BoxGeometry(0.022, 0.13, 0.03).translate(0, 0, 0.112))].map(plain)), carbon, steering);
  const screen = new Mesh(new PlaneGeometry(0.105, 0.06), new MeshBasicMaterial({ map: dashboard() }));
  screen.position.set(-0.0105, 0.018, 0);
  screen.rotation.y = -Math.PI / 2;
  steering.add(screen);

  /* Camera pod, antennas and lights */
  add(merge([new BoxGeometry(0.05, 0.034, 0.17).translate(-0.47, 1.0, 0), new BoxGeometry(0.03, 0.05, 0.02).translate(-0.47, 0.975, 0)].map(plain)), yellow);
  add(merge([strut([1.13, 0.612, 0], [1.08, 0.715, 0], 0.055, 0.009, 0.6), pipe([[1.36, 0.58, 0], [1.38, 0.66, 0], [1.47, 0.665, 0]], 0.006, 16, 6)].map(plain)), carbon);
  const lamp = new MeshBasicMaterial({ color: '#ff1733', toneMapped: false });
  const lamps = [new BoxGeometry(0.02, 0.085, 0.065).translate(-2.515, 0.31, 0), ...both(new BoxGeometry(0.012, 0.21, 0.012).translate(-2.503, 0.93, REAR_SPAN + 0.004))];
  add(merge(lamps.map(plain)), lamp);

  /* Wheels */
  const discColour = { F: new Color(), R: new Color() };
  const discMaterial = { F: new MeshStandardMaterial({ color: '#2a2d33', roughness: 0.6, metalness: 0.3, side: DoubleSide }), R: new MeshStandardMaterial({ color: '#2a2d33', roughness: 0.6, metalness: 0.3, side: DoubleSide }) };
  const wheels = {} as Record<WheelName, { hub: Group; spin: Group; radius: number }>;
  const parts = { F: wheelParts(0.28), R: wheelParts(0.375) };
  for (const name of ['FL', 'FR', 'RL', 'RR'] as WheelName[]) {
    const front = name[0] === 'F', right = name[1] === 'R', part = front ? parts.F : parts.R;
    const hub = new Group(), spin = new Group();
    hub.position.set(front ? FRONT_AXLE : REAR_AXLE, WHEEL_RADIUS, (right ? 1 : -1) * (front ? 0.80 : 0.755));
    if (!right) hub.rotation.y = Math.PI;
    add(part.tyre, rubber, spin);
    add(merge(part.arcs.map(plain)), stripe, spin);
    add(merge(part.metal.map(plain)), metal, spin).material.side = DoubleSide;
    add(part.nut, front ? red : yellow, spin);
    add(merge(part.disc.map(plain)), discMaterial[front ? 'F' : 'R'], spin);
    add(plain(part.drum), black, hub);
    hub.add(spin);
    group.add(hub);
    wheels[name] = { hub, spin, radius: WHEEL_RADIUS };
  }

  /* Things only the X-ray shows: engine, battery, control unit and the wiring between them. */
  const inside = new Group();
  body.add(inside);
  const solid = (colour: string, strength = 1) => new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(strength), transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, toneMapped: false });
  const engineLook = solid('#ff5a3d', 0.55), batteryLook = solid('#ffcf31', 0.22), chargeLook = solid('#ffcf31', 0.9), unitLook = solid('#58b0ff', 1.1), quietLook = solid('#3d6bb0', 0.45);
  const cylinders = [0, 1, 2].flatMap(i => [-1, 1].map(side => {
    const c = new CylinderGeometry(0.052, 0.052, 0.17, 14);
    c.rotateX(side * 0.78);
    c.translate(-0.80 - i * 0.135, 0.40, side * 0.105);
    return c;
  }));
  inside.add(new Mesh(merge([new BoxGeometry(0.46, 0.17, 0.17).translate(-0.935, 0.255, 0), ...cylinders].map(plain)), engineLook));
  inside.add(new Mesh(merge([new CylinderGeometry(0.10, 0.075, 0.62, 18).rotateZ(Math.PI / 2).translate(-1.52, 0.31, 0), new CylinderGeometry(0.055, 0.055, 0.17, 16).rotateZ(Math.PI / 2).translate(-0.62, 0.22, 0.17)].map(plain)), quietLook));
  inside.add(new Mesh(plain(new BoxGeometry(0.40, 0.17, 0.46).translate(-0.34, 0.215, 0)), batteryLook));
  const charge = new Mesh(plain(new BoxGeometry(0.37, 1, 0.43).translate(0, 0.5, 0)), chargeLook);
  charge.position.set(-0.34, 0.135, 0);
  inside.add(charge);
  const UNIT: Point = [-0.20, 0.40, 0.46];
  inside.add(new Mesh(plain(new BoxGeometry(0.19, 0.055, 0.14).translate(...UNIT)), unitLook));

  const ANTENNA: Point = [1.09, 0.70, 0];
  const cable = (points: Point[]) => new CatmullRomCurve3(points.map(p => new Vector3(...p)), false, 'centripetal');
  const loom = [
    ...[1, -1].map(side => cable([[1.70, 0.36, side * 0.66], [1.68, 0.46, side * 0.42], [1.40, 0.47, side * 0.17], [0.72, 0.42, side * 0.22], [0.15, 0.36, side * 0.30], [-0.08, 0.38, 0.34 + side * 0.06], UNIT])),
    ...[1, -1].map(side => cable([[-1.70, 0.36, side * 0.60], [-1.62, 0.44, side * 0.30], [-1.25, 0.46, side * 0.17], [-0.75, 0.50, side * 0.24], [-0.40, 0.45, 0.34 + side * 0.06], UNIT])),
    cable([[2.55, 0.20, 0], [2.0, 0.33, 0.04], [1.4, 0.44, 0.08], [0.8, 0.38, 0.19], [0.2, 0.34, 0.31], UNIT]),
    cable([[0.39, 0.62, 0], [0.42, 0.50, 0.06], [0.25, 0.38, 0.22], UNIT]),
    cable([[-0.95, 0.42, 0.10], [-0.70, 0.48, 0.22], [-0.42, 0.44, 0.38], UNIT]),
    cable([[-2.45, 0.86, 0], [-2.05, 0.70, 0.08], [-1.75, 0.48, 0.10], [-1.2, 0.46, 0.18], [-0.6, 0.46, 0.34], UNIT]),
    cable([[-0.47, 0.98, 0], [-0.44, 0.78, 0.08], [-0.34, 0.55, 0.30], UNIT])
  ];
  const uplink = cable([UNIT, [0.12, 0.42, 0.34], [0.62, 0.47, 0.20], [0.98, 0.52, 0.06], [1.10, 0.60, 0], ANTENNA]);
  const wires = [...loom, uplink].map(curve => plain(pipe(curve.getPoints(30).map((p: Vector3): Point => [p.x, p.y, p.z]), 0.0065, 60, 5)));
  const wireLook = solid('#6bb6ff', 0.75);
  inside.add(new Mesh(merge(wires), wireLook));

  /* Pulses that run along the wiring, from each sensor to the control unit and on to the antenna */
  const PULSES = 72, pulsePlaces = new Float32Array(PULSES * 3), pulseShade = new Float32Array(PULSES * 3);
  const pulseGeometry = new BufferGeometry();
  pulseGeometry.setAttribute('position', new BufferAttribute(pulsePlaces, 3));
  pulseGeometry.setAttribute('color', new BufferAttribute(pulseShade, 3));
  const pulseLook = dot(0.030);
  const pulses = new Points(pulseGeometry, pulseLook);
  pulses.frustumCulled = false;
  inside.add(pulses);
  const tint = [new Color('#ffffff'), new Color('#7cc0ff'), new Color('#ffcf31')];
  const runs = Array.from({ length: PULSES }, (_, i) => {
    const up = i < 24, colour = up ? tint[2] : tint[i % 2];
    pulseShade.set([colour.r, colour.g, colour.b], i * 3);
    return { curve: up ? uplink : loom[i % loom.length], start: random(), speed: 0.34 + random() * 0.22 };
  });

  /* Sensors: up to 800 points of light. How many are lit is up to the visitor. */
  const places = scatter([shell, cover, ...pods, ...structure, wingFront.main, ...wingFront.first, ...wingFront.second, wingRear.main, wingRear.lower, wingRear.upper, ...wingRear.ends], MAX_SENSORS - 160, random);
  const hubPoints: number[] = [];
  for (let i = 0; i < 160; i++) {
    const front = i % 2 === 0, side = i % 4 < 2 ? 1 : -1, angle = random() * Math.PI * 2, r = 0.09 + random() * 0.13;
    hubPoints.push((front ? FRONT_AXLE : REAR_AXLE) + Math.cos(angle) * r, WHEEL_RADIUS + Math.sin(angle) * r, side * ((front ? 0.80 : 0.755) + (random() - 0.35) * 0.26));
  }
  const everywhere = new Float32Array([...places, ...hubPoints]), order = Array.from({ length: MAX_SENSORS }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const shuffled = new Float32Array(MAX_SENSORS * 3), shade = new Float32Array(MAX_SENSORS * 3), seed = new Float32Array(MAX_SENSORS);
  order.forEach((from, to) => {
    shuffled.set(everywhere.subarray(from * 3, from * 3 + 3), to * 3);
    const colour = tint[random() < 0.16 ? 2 : random() < 0.5 ? 1 : 0];
    shade.set([colour.r, colour.g, colour.b], to * 3);
    seed[to] = random();
  });
  const sensorGeometry = new BufferGeometry();
  sensorGeometry.setAttribute('position', new BufferAttribute(shuffled, 3));
  sensorGeometry.setAttribute('color', new BufferAttribute(shade, 3));
  sensorGeometry.setAttribute('seed', new BufferAttribute(seed, 1));
  const sensorLook = dot(0.026, true);
  const sensors = new Points(sensorGeometry, sensorLook);
  sensors.frustumCulled = false;
  body.add(sensors);

  /* Aero rakes: frames of small probes, bolted on for practice only */
  const rakes = new Group();
  const frame: BufferGeometry[] = [], probes: Point[] = [];
  for (const side of [1, -1]) {
    for (let row = 0; row < 8; row++) {
      const y = 0.13 + row * 0.072;
      frame.push(strut([1.10, y, side * 0.42], [1.10, y, side * 1.02], 0.016, 0.006));
      for (let k = 0; k < 9; k++) probes.push([1.135, y, side * (0.46 + k * 0.066)]);
    }
    for (const z of [0.44, 0.73, 1.0]) frame.push(strut([1.085, 0.10, side * z], [1.085, 0.66, side * z], 0.022, 0.010));
    frame.push(strut([1.085, 0.42, side * 0.44], [1.02, 0.45, side * 0.26], 0.03, 0.014));
  }
  const rakeLook = new MeshStandardMaterial({ color: '#c8d6ee', roughness: 0.35, metalness: 0.7, transparent: true, opacity: 0 });
  rakes.add(new Mesh(merge(frame.map(plain)), rakeLook));
  const probeShape = new CylinderGeometry(0.0055, 0.0085, 0.07, 6).rotateZ(-Math.PI / 2);
  const probeLook = new MeshBasicMaterial({ color: COLOURS.yellow, transparent: true, opacity: 0, toneMapped: false });
  const probeMesh = new InstancedMesh(probeShape, probeLook, probes.length);
  probes.forEach((p, i) => probeMesh.setMatrixAt(i, new Matrix4().makeTranslation(...p)));
  rakes.add(probeMesh);
  rakes.visible = false;
  body.add(rakes);

  /* A soft dark patch under the car, so it sits on the road */
  const shadow = new Mesh(new PlaneGeometry(6.6, 3.0), new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: 0.88 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.1, 0.012, 0);
  shadow.renderOrder = 1;
  group.add(shadow);

  const anchors: Record<Part, Vector3> = {
    tyres: new Vector3(1.70, 0.68, -0.90), brakes: new Vector3(-1.70, 0.355, -0.96), power: new Vector3(-1.05, 0.80, -0.14),
    air: new Vector3(0.62, 0.24, -0.80), position: new Vector3(-0.47, 1.05, 0), driver: new Vector3(0.30, 0.80, -0.05),
    wings: new Vector3(-2.40, 1.02, 0), flap: new Vector3(2.24, 0.26, -0.55), battery: new Vector3(-0.34, 0.26, 0), antenna: new Vector3(...ANTENNA)
  };

  let xray = 0, wingsOpen = 0, rakeAmount = 0;
  const setGhost = (value: number, wings = value) => {
    xray = value;
    ghosts.body.value = value; ghosts.wings.value = wings;
    const see = value > 0.004;
    for (const part of ['body', 'wings'] as const) {
      const clear = ghosts[part].value > 0.004;
      for (const material of outside[part]) if (material.transparent !== clear) { material.transparent = clear; material.depthWrite = !clear; material.needsUpdate = true; }
    }
    inside.visible = see;
    for (const look of [engineLook, batteryLook, chargeLook, unitLook, quietLook, wireLook]) look.opacity = value;
    pulseLook.uniforms.uOpacity.value = value;
    shadow.material.opacity = 0.88 * (1 - value * 0.7);
    numberSign.opacity = 1 - value;
  };
  setGhost(0);

  return {
    group, body, wheels, anchors, shadow, driver, steering,
    get xray() { return xray; },
    /** 0 is painted, 1 is see-through. The wings can be told to stay as they are. */
    setXray: setGhost,
    /** 0 is Corner Mode, 1 is Straight Mode. */
    setWings(open: number) {
      wingsOpen = open;
      flaps.frontFirst.rotation.z = 0.20 * open;
      flaps.frontSecond.rotation.z = 0.46 * open;
      flaps.rearLower.rotation.z = 0.50 * open;
      flaps.rearUpper.rotation.z = 0.72 * open;
    },
    get wingsOpen() { return wingsOpen; },
    setRakes(amount: number) {
      rakeAmount = amount;
      rakes.visible = amount > 0.01;
      rakeLook.opacity = amount;
      probeLook.opacity = amount;
      rakes.position.y = (1 - amount) * 0.12;
    },
    get rakes() { return rakeAmount; },
    setSensors(count: number, brightness = 1) {
      sensorGeometry.setDrawRange(0, Math.round(count));
      sensorLook.uniforms.uOpacity.value = brightness;
      sensors.visible = count > 0 && brightness > 0.01;
    },
    setDiscs(front: number, rear: number) {
      discMaterial.F.emissive.copy(glow(front, discColour.F));
      discMaterial.R.emissive.copy(glow(rear, discColour.R));
    },
    /** Battery level from 0 to 1. */
    setCharge(level: number) { charge.scale.y = Math.max(0.004, 0.15 * level); },
    setSteer(radians: number) {
      wheels.FL.hub.rotation.y = Math.PI - radians;
      wheels.FR.hub.rotation.y = -radians;
      steering.rotation.x = radians * 4;
    },
    setLamp(on: boolean) { lamp.color.set(on ? '#ff1733' : '#4a0a16'); },
    /** Turn a wheel by a distance rolled along the road. The left wheels are mounted the other way round. */
    roll(name: WheelName, metres: number) { wheels[name].spin.rotation.z += (name[1] === 'R' ? -1 : 1) * metres / WHEEL_RADIUS; },
    /** Run the lights. `pixels` is the drawing height, so points keep their size. */
    update(time: number, pixels: number, still = false) {
      sensorLook.uniforms.uTime.value = still ? 0 : time;
      sensorLook.uniforms.uScale.value = pulseLook.uniforms.uScale.value = pixels;
      if (xray > 0.004) {
        const point = new Vector3();
        runs.forEach((run, i) => {
          run.curve.getPointAt(still ? run.start : (run.start + time * run.speed) % 1, point);
          pulsePlaces.set([point.x, point.y, point.z], i * 3);
        });
        pulseGeometry.getAttribute('position').needsUpdate = true;
      }
    }
  };
}

export type Car = ReturnType<typeof buildCar>;

/* ------------------------------------------------------------------ small parts */

/** Strip a geometry down to the attributes every part has, so parts can be merged. */
function plain(geometry: BufferGeometry) {
  const out = new BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) out.setAttribute(name, geometry.getAttribute(name));
  const index = geometry.getIndex(), count = geometry.getAttribute('position').count;
  out.setIndex(index ? Array.from(index.array as ArrayLike<number>) : Array.from({ length: count }, (_, i) => i));
  return out;
}

/** A made-up helmet: white, with the logo's three colours over the top. */
function helmet() {
  const shape = new SphereGeometry(1, 40, 28), place = shape.getAttribute('position'), colours = new Float32Array(place.count * 3), colour = new Color();
  for (let i = 0; i < place.count; i++) {
    const x = place.getX(i), y = place.getY(i), z = place.getZ(i), across = z + x * 0.25;
    colour.set(y < -0.35 ? COLOURS.navy : across > -0.42 && across < -0.12 && y > 0.1 ? COLOURS.red : across >= -0.12 && across < 0.08 && y > 0.1 ? COLOURS.yellow : across >= 0.08 && across < 0.2 && y > 0.1 ? COLOURS.blue : COLOURS.white);
    colours.set([colour.r, colour.g, colour.b], i * 3);
    place.setXYZ(i, x * 0.142, y * 0.142, z * 0.118);
  }
  shape.setAttribute('color', new BufferAttribute(colours, 3));
  shape.computeVertexNormals();
  return shape;
}

/** What is on the steering wheel's screen. */
function dashboard() {
  const canvas = document.createElement('canvas');
  canvas.width = 210; canvas.height = 120;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#04101f'; pen.fillRect(0, 0, 210, 120);
  for (let i = 0; i < 12; i++) { pen.fillStyle = i < 4 ? '#30e08a' : i < 8 ? '#ff2f45' : '#4c8dff'; pen.fillRect(9 + i * 16.4, 8, 11, 9); }
  pen.fillStyle = '#ffffff'; pen.textAlign = 'center'; pen.font = '900 66px "Arial Black", system-ui, sans-serif'; pen.fillText('4', 105, 92);
  pen.font = '700 21px Consolas, monospace'; pen.fillStyle = '#ffcf31'; pen.fillText('211', 40, 60); pen.fillStyle = '#7cc0ff'; pen.fillText('2.1', 172, 60);
  return new CanvasTexture(canvas);
}

function shadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const pen = canvas.getContext('2d')!;
  // Blur by drawing smaller and smaller shapes on top of each other. Canvas filters do not work in every browser.
  const soft = (x: number, y: number, w: number, h: number, spread: number, strength: number) => {
    for (let i = 0; i < 14; i++) {
      const out = spread * (1 - i / 14);
      pen.fillStyle = `rgba(1,4,12,${strength / 9})`;
      pen.beginPath(); pen.roundRect(x - out, y - out, w + out * 2, h + out * 2, 8 + out); pen.fill();
    }
  };
  soft(42, 44, 176, 40, 22, 1);
  for (const [x, y] of [[180, 27], [180, 89], [48, 25], [48, 88]]) soft(x, y, 30, 13, 8, 1);
  return new CanvasTexture(canvas);
}

/** Round, glowing points that get smaller with distance. */
export function dot(size: number, twinkle = false, smallest = 1.6) {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, vertexColors: true,
    uniforms: { uTime: { value: 0 }, uScale: { value: 800 }, uOpacity: { value: 1 }, uSize: { value: size } },
    vertexShader: `
      uniform float uTime, uScale, uSize;
      ${twinkle ? 'attribute float seed;' : ''}
      varying vec3 vTint; varying float vLight;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * seen;
        float light = ${twinkle ? '0.62 + 0.38 * sin(uTime * (1.4 + seed * 2.6) + seed * 40.0)' : '1.0'};
        gl_PointSize = max(${smallest.toFixed(1)}, uSize * uScale * projectionMatrix[1][1] / max(0.1, -seen.z) * (0.7 + 0.3 * light));
        vTint = color; vLight = light;
      }`,
    fragmentShader: `
      uniform float uOpacity; varying vec3 vTint; varying float vLight;
      void main() {
        float far = length(gl_PointCoord - 0.5) * 2.0;
        float core = smoothstep(0.42, 0.18, far), halo = pow(max(0.0, 1.0 - far), 2.2);
        gl_FragColor = vec4(vTint * (core * 1.35 + halo * 0.75) * vLight, (core + halo) * uOpacity);
        gl_FragColor.rgb *= uOpacity;
        #include <colorspace_fragment>
      }`
  });
}
