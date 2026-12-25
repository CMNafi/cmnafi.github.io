/**
 * The car, and the inside of its boot. It is nobody's car in particular: white, with dark glass and
 * no badge. The nose points along +x.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial, TorusGeometry } from 'three';
import { profile, rounded, surface } from '../../f1-data/scene/shapes.ts';
import { block, matte, merge, pipe, plain, solid, toy, type Part, type Point } from './toy.ts';

const AXLE = 1.44, WHEEL = 0.345, ARCH = 0.405;
/** Along the car, from the tail to the nose: half its width, its lower edge and its shoulder. */
const body = profile([[-2.32, 0.60, 0.46, 0.84], [-2.27, 0.78, 0.36, 0.97], [-2.05, 0.885, 0.28, 1.06], [-1.3, 0.925, 0.22, 1.08], [0, 0.93, 0.21, 1.03], [1.0, 0.925, 0.21, 0.98], [1.7, 0.90, 0.24, 0.89], [2.1, 0.83, 0.29, 0.79], [2.27, 0.70, 0.35, 0.70], [2.34, 0.50, 0.43, 0.60]]);
/** The glass: height of the roof and half its width at the top. */
const roof = profile([[-2.16, 1.03, 0.62], [-1.95, 1.20, 0.60], [-1.5, 1.42, 0.60], [-0.8, 1.56, 0.61], [-0.1, 1.59, 0.61], [0.5, 1.50, 0.60], [1.0, 1.24, 0.60], [1.36, 0.94, 0.60]]);

/** One ring of the body: `round` goes once around, `share` is 1 on the outside and 0 in the middle. */
const ring = (x: number, round: number, share = 1): Point => {
  const [w, low, high] = body(x), [c, s] = rounded(round * Math.PI * 2, 4.2);
  // The sides lean in a little towards the top and the bottom.
  const lean = 1 - 0.055 * Math.max(0, s) ** 2 - 0.05 * Math.max(0, -s) ** 3;
  return [x, (low + high) / 2 + (high - low) / 2 * s * share, w * c * lean * share];
};
/** The painted body, closed at both ends. */
const shell = (fine = 1) => merge([
  surface((u, v) => ring(-2.32 + 4.66 * u, v), Math.round(72 * fine), Math.round(48 * fine)),
  surface((u, v) => { const [x, y, z] = ring(-2.32, v, u); return [x - 0.035 * (1 - u * u), y, z]; }, 6, Math.round(48 * fine), { facing: [-1, 0, 0] }),
  surface((u, v) => { const [x, y, z] = ring(2.34, v, u); return [x + 0.05 * (1 - u * u), y, z]; }, 6, Math.round(48 * fine), { facing: [1, 0, 0] })
]);
const cabin = (fine = 1) => surface((u, v) => {
  const x = -2.16 + 3.52 * u, [top, wide] = roof(x), [bodyWide, , shoulder] = body(x), a = v * Math.PI, base = shoulder - 0.035, [c, s] = rounded(a, 3.4), foot = Math.min(bodyWide * 0.90, 0.83);
  return [x, base + Math.max(0, top - base) * s, c * (foot + (wide - foot) * s ** 1.4)];
}, Math.round(60 * fine), Math.round(32 * fine));
/** How far out the side of the car is, at a place along it and a height. */
const flank = (x: number, y: number) => { const [w, low, high] = body(x), s = Math.max(-0.97, Math.min(0.97, (y - (low + high) / 2) / ((high - low) / 2))); return w * (1 - Math.abs(s) ** 4.2) ** (1 / 4.2) * (1 - 0.055 * Math.max(0, s) ** 2 - 0.05 * Math.max(0, -s) ** 3); };

/** A parked car in one piece, for the side of the ground. */
export const parked = (colour: string) => toy([
  [shell(0.5), colour], [cabin(0.5), '#10161f'], [block(4.0, 0.10, 1.62, 0, 0.24, 0, 0.04), '#14171d'],
  ...[-AXLE, AXLE].flatMap(x => [-1, 1].flatMap((side): Part[] => [[new CylinderGeometry(WHEEL + 0.045, WHEEL + 0.045, 0.02, 28).rotateX(Math.PI / 2).translate(x, WHEEL + 0.012, side * 0.918), '#14171d'], [new CylinderGeometry(WHEEL, WHEEL, 0.16, 28).rotateX(Math.PI / 2).translate(x, WHEEL, side * 0.86), '#1b1e25'], [new CylinderGeometry(0.215, 0.215, 0.17, 24).rotateX(Math.PI / 2).translate(x, WHEEL, side * 0.862), '#aeb6c4']]))
]);

export function buildCar() {
  const group = new Group();
  const paint = new MeshStandardMaterial({ color: '#f4f5f7', roughness: 0.26, metalness: 0.08 }), glass = new MeshStandardMaterial({ color: '#10161f', roughness: 0.08, metalness: 0.35 }), dark = plain('#14171d', { roughness: 0.85, side: DoubleSide });
  // The wheel arches are cut out of the paint while it is drawn, so their edges are perfectly round.
  paint.onBeforeCompile = (shader: { vertexShader: string; fragmentShader: string }) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (abs(vAt.z) > 0.55 && length(vec2(abs(vAt.x) - ${AXLE.toFixed(2)}, vAt.y - ${WHEEL.toFixed(3)})) < ${ARCH.toFixed(3)}) discard;`);
  };
  group.add(solid(shell(), paint), solid(cabin(), glass));
  // Slim pillars, so that the glass reads as windows.
  const pillar = (x: number, lean: number, side: number) => surface((u, v) => { const at = x + lean * u + (v - 0.5) * 0.075, [top, w] = roof(at), [, , shoulder] = body(at), base = shoulder - 0.035, s = 0.05 + 0.9 * u, foot = 0.83, [c, h] = rounded(Math.asin(Math.min(1, s ** 1.7)), 3.4); return [at, base + (top - base) * h, side * (c * (foot + (w - foot) * h ** 1.4) + 0.006)]; }, 8, 2, { facing: [0, 0.2, side] });
  for (const side of [-1, 1]) group.add(solid(pillar(-0.12, -0.03, side), paint, false), solid(pillar(-1.22, 0.10, side), paint, false));

  /* Wheels, each in a dark well with a slim lip around it. */
  const arches: BufferGeometry[] = [], wheels: Group[] = [], tyre = toy([
    [new TorusGeometry(WHEEL - 0.075, 0.078, 12, 32), '#1b1e25'], [new CylinderGeometry(WHEEL - 0.06, WHEEL - 0.06, 0.15, 32).rotateX(Math.PI / 2), '#1b1e25'],
    [new CylinderGeometry(0.235, 0.235, 0.165, 32).rotateX(Math.PI / 2), '#8f98a6'], [new CylinderGeometry(0.06, 0.06, 0.185, 16).rotateX(Math.PI / 2), '#444c59'],
    ...Array.from({ length: 5 }, (_, i): Part => [block(0.05, 0.215, 0.18, 0, 0.115, 0, 0.012).rotateZ(i * Math.PI * 2 / 5), '#c7cdd8'])
  ]), rubber = matte({ roughness: 0.6 });
  for (const x of [-AXLE, AXLE]) for (const side of [-1, 1]) {
    arches.push(new CylinderGeometry(ARCH, ARCH, 0.30, 40, 1, true).rotateX(Math.PI / 2).translate(x, WHEEL, side * 0.70));
    arches.push(pipe(Array.from({ length: 25 }, (_, i): Point => { const a = (-14 + i / 24 * 208) * Math.PI / 180, at = x + Math.cos(a) * ARCH, y = WHEEL + Math.sin(a) * ARCH; return [at, y, side * (flank(at, y) + 0.001)]; }), 0.013, 60, 6));
    const wheel = new Group();
    wheel.add(solid(tyre, rubber)); wheel.position.set(x, WHEEL, side * 0.842);
    wheels.push(wheel); group.add(wheel);
  }
  group.add(solid(merge(arches), dark, false), solid(block(3.9, 0.50, 1.12, 0, 0.52, 0, 0.04), dark, false));
  group.add(solid(toy([
    [block(4.0, 0.10, 1.62, 0, 0.24, 0, 0.04), '#14171d'], [block(0.05, 0.10, 0.9, 2.30, 0.41, 0, 0.02), '#14171d'], [block(0.06, 0.13, 0.96, -2.345, 0.53, 0, 0.03), '#14171d'], [block(0.02, 0.10, 0.34, -2.365, 0.70, 0, 0.012), '#dfe3ea'],
    ...[-1, 1].flatMap((side): Part[] => [[block(0.17, 0.10, 0.17, 0.86, 1.03, side * 0.98, 0.04), '#f4f5f7'], [block(0.2, 0.022, 0.02, -0.42, 0.93, side * 0.905, 0.008), '#aeb6c4'], [block(0.2, 0.022, 0.02, 0.55, 0.91, side * 0.902, 0.008), '#aeb6c4']])
  ]), matte({ roughness: 0.5 })));

  /* Lamps: two at the front, a strip across the back. */
  const front = new MeshBasicMaterial({ color: '#ffffff' }), rear = new MeshBasicMaterial({ color: '#ffffff' });
  group.add(new Mesh(merge([-1, 1].map(side => block(0.16, 0.055, 0.34, 2.135, 0.70, side * 0.60, 0.02).rotateY(0))), front));
  group.add(new Mesh(merge([block(0.05, 0.045, 1.24, -2.315, 0.875, 0, 0.02), ...[-1, 1].map(side => block(0.16, 0.06, 0.05, -2.185, 0.905, side * 0.79, 0.02))]), rear));

  // The light the headlamps throw: two soft cones in the air and a pool on the road.
  const glow = (fragment: string) => new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false, uniforms: { uOn: { value: 0 }, uTint: { value: new Color('#ffe9c2') } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 vUv; uniform float uOn; uniform vec3 uTint; void main() { ${fragment} gl_FragColor = vec4(uTint * uOn * a, 1.0); }` });
  const air = glow('float a = pow(vUv.y, 5.0) * 0.10;'), road = glow('vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y); float a = pow(1.0 - vUv.y, 1.5) * smoothstep(0.0, 0.10, vUv.y) * exp(-p.x * p.x * 5.0 / (0.12 + vUv.y)) * 0.75;');
  const cones = new Mesh(merge([-1, 1].map(side => new ConeGeometry(1.35, 9, 28, 1, true).translate(0, -4.5, 0).rotateZ(Math.PI / 2).rotateZ(-0.055).translate(2.15, 0.70, side * 0.6))), air);
  const pool = new BufferGeometry();
  pool.setAttribute('position', new BufferAttribute(new Float32Array([2.3, 0.05, -3.2, 2.3, 0.05, 3.2, 17, 0.05, -3.2, 17, 0.05, 3.2]), 3));
  pool.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2)); pool.setIndex([0, 1, 2, 1, 3, 2]);
  group.add(cones, new Mesh(pool, road));

  return {
    group,
    /** `rolled` is how many metres the car has driven, `lights` how bright its lamps are, `night` how dark it is outside. */
    set(rolled: number, lights: number, night: number) {
      wheels.forEach(wheel => { wheel.rotation.z = -rolled / WHEEL; });
      front.color.setRGB(0.62 + lights * 5, 0.66 + lights * 4.6, 0.72 + lights * 3.8); rear.color.setRGB(0.42 + lights * 3.6, 0.015 + lights * 0.10, 0.03 + lights * 0.12);
      air.uniforms.uOn.value = lights * night; road.uniforms.uOn.value = lights * (0.12 + 0.88 * night);
    }
  };
}

/**
 * The boot, seen from inside, looking out at the garage. The opening is at z = 0 and the camera sits
 * behind it at positive z. The lid hangs from the top edge.
 */
export function buildBoot() {
  const group = new Group(), lid = new Group(), carpet = plain('#1a1d25', { roughness: 1 }), liner = plain('#0f1218', { roughness: 0.9 });
  const w = 1.12, h = 0.94;
  const walls = merge([block(w + 0.5, 0.06, 1.7, 0, -0.03, 0.85, 0.01), block(0.2, h + 1.2, 1.7, -w / 2 - 0.1, h / 2, 0.85, 0.02), block(0.2, h + 1.2, 1.7, w / 2 + 0.1, h / 2, 0.85, 0.02), block(w + 0.5, 0.2, 1.7, 0, h + 0.1, 0.85, 0.02)]);
  const rim = surface((u, v) => { const [c, s] = rounded(u * Math.PI * 2, 5.5), a = v * Math.PI * 2; const out = 0.035 * Math.cos(a); return [c * (w / 2 - 0.005 - out), h / 2 + s * (h / 2 - 0.005 - out), 0.035 * Math.sin(a)]; }, 80, 10, { facing: 'out' });
  group.add(solid(walls, carpet, false), solid(rim, liner, false), solid(toy([[block(0.86, 0.035, 0.05, 0, 0.018, 0.02, 0.012), '#aab2c0'], [block(0.09, 0.03, 0.05, 0, 0.045, -0.01, 0.01), '#6d7686']]), matte({ roughness: 0.4 }), false));
  lid.position.set(0, h + 0.02, -0.06);
  // Its inside: dark lining, a grab handle, and a strip of the small red lamp.
  lid.add(solid(toy([[block(w + 0.14, h + 0.14, 0.07, 0, -h / 2 - 0.02, -0.05, 0.04), '#171a21'], [block(w - 0.1, 0.30, 0.02, 0, -0.26, -0.008, 0.02), '#0a0d14'], [block(0.26, 0.05, 0.03, 0.22, -h + 0.16, -0.005, 0.014), '#2b303b'], [block(0.7, 0.03, 0.02, 0, -h + 0.05, -0.006, 0.008), '#5a1420']]), matte({ roughness: 0.9 }), false));
  group.add(lid);
  return { group, /** 0 shut, 1 open. */ open(k: number) { lid.rotation.x = k * 1.72; } };
}
