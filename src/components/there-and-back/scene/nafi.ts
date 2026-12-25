/**
 * A small toy version of me: curly hair, short beard, and whichever shirt the day needs. It is not
 * a likeness, just enough to know who packed the bag. A pose is a set of points for the hips, the
 * chest, the hands and the feet, and the elbows and knees work themselves out.
 */
import { Group, Matrix4, Mesh, type Object3D, Quaternion, Vector3 } from 'three';
import { rounded, surface } from '../../f1-data/scene/shapes.ts';
import type { Day } from '../story.ts';
import { bat, glove, helmet, pad } from './things.ts';
import { ball, block, matte, pill, pipe, randomFrom, rod, solid, toy, type Part, type Point } from './toy.ts';

const SKIN = '#a8744f', SHADE = '#94623f', HAIR = '#1d1512', BEARD = '#2a1c16';
/** Lengths of the bones, in metres. The head is a little large, as on any good toy. */
const UPPER = 0.27, LOWER = 0.25, THIGH = 0.43, SHIN = 0.41, SHOULDER = 0.185;

export interface Pose {
  hip: Point; chest: Point;
  /** Which way the chest and the face are turned, in radians. */
  twist: number; face: [turn: number, nod: number];
  left: Point; right: Point; footLeft: Point; footRight: Point;
  /** Which way the toes point. */
  toes: [left: number, right: number];
}
export const STAND: Pose = { hip: [0, 0.90, 0], chest: [0, 1.36, 0.01], twist: 0, face: [0, 0], left: [0.27, 0.86, 0.06], right: [-0.27, 0.86, 0.06], footLeft: [0.11, 0.07, 0], footRight: [-0.11, 0.07, 0], toes: [0.12, -0.12] };
export const pose = (change: Partial<Pose>): Pose => ({ ...STAND, ...change });

const mix = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export function between2(a: Pose, b: Pose, k: number): Pose {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const n = (x: number, y: number) => x + (y - x) * k;
  return { hip: mix(a.hip, b.hip, k), chest: mix(a.chest, b.chest, k), twist: n(a.twist, b.twist), face: [n(a.face[0], b.face[0]), n(a.face[1], b.face[1])], left: mix(a.left, b.left, k), right: mix(a.right, b.right, k), footLeft: mix(a.footLeft, b.footLeft, k), footRight: mix(a.footRight, b.footRight, k), toes: [n(a.toes[0], b.toes[0]), n(a.toes[1], b.toes[1])] };
}

/** Walking on the spot. `phase` goes up by one for every two steps. */
export function walk(phase: number, long = 0.24, base: Partial<Pose> = {}): Pose {
  const step = (shift: number): Point => { const a = (phase + shift) * Math.PI * 2; return [0, 0.07 + Math.max(0, Math.sin(a)) * 0.11, -Math.cos(a) * long]; };
  const l = step(0), r = step(0.5), sway = Math.cos(phase * Math.PI * 2);
  return pose({ hip: [0, 0.885 + 0.018 * Math.abs(Math.sin(phase * Math.PI * 2)), 0], chest: [0, 1.345, 0.045], footLeft: [0.09, l[1], l[2]], footRight: [-0.09, r[1], r[2]], left: [0.27, 0.90, 0.05 + 0.20 * sway], right: [-0.27, 0.90, 0.05 - 0.20 * sway], twist: -0.12 * sway, ...base });
}

/** An egg: a ball stretched along each axis, then moved into place. */
const egg = (r: number, [sx, sy, sz]: Point, x: number, y: number, z: number, detail = 12) => ball(r, 0, 0, 0, detail).scale(sx, sy, sz).translate(x, y, z);

const curls = () => {
  const random = randomFrom(7), parts: Part[] = [], add = (r: number, x: number, y: number, z: number) => parts.push([ball(r, x, y, z, 7), parts.length % 4 ? HAIR : '#2b1e18']);
  for (let i = 0; i < 150; i++) {
    const up = 1 - (i + 0.5) / 150 * 1.62, round = i * 2.39996, flat = Math.sqrt(Math.max(0, 1 - up * up)), x = Math.cos(round) * flat, z = Math.sin(round) * flat;
    if (z > 0.22 + Math.abs(x) * 0.35 && up < 0.60) continue;   // keep the face clear
    add(0.0255 + random() * 0.010, x * 0.121, 0.020 + up * 0.127, z * 0.123 - 0.010);
  }
  // The longer ones, from ear to ear around the back, down to the shoulders.
  for (let row = 0; row < 5; row++) for (let i = 0; i < 15; i++) {
    const a = Math.PI + (i + (row % 2) * 0.5) / 14.5 * Math.PI, wide = 1 + row * 0.035;
    add(0.0265 + random() * 0.009, Math.cos(a) * 0.119 * wide + (random() - 0.5) * 0.012, -0.045 - row * 0.031 + (random() - 0.5) * 0.012, Math.sin(a) * 0.110 * wide + 0.012);
  }
  return parts;
};

/** What I wear at home and in the car. The shirt for the match is in the bag. */
const HOME_CLOTHES = { body: '#e9e3d6', shoulders: '#e9e3d6', collar: '#cfc6b4', line: '#ded7c7' };

export function buildNafi(day: Day, atHome = false) {
  const { body, shoulders, collar, line } = atHome ? HOME_CLOTHES : day.shirt, trousers = atHome ? '#39435a' : day.id === 'june' ? '#16285a' : '#0b5f66', [shoes, laces] = atHome ? ['#2b3346', '#8f9bb3'] : ['#f3f1ea', '#e8152f'];
  const group = new Group(), skin = matte({ roughness: 0.72 });
  const part = (parts: Part[], inside: Object3D = group) => { const mesh = solid(toy(parts), skin); inside.add(mesh); return mesh; };

  // The chest, from the belt up to the neck. Its origin is at the hips.
  const width = (k: number) => k < 0.78 ? 0.158 + 0.038 * Math.sin(Math.max(0, Math.min(1, k / 0.78)) * Math.PI / 2) : 0.196 * Math.sqrt(Math.max(0, 1 - ((k - 0.78) / 0.235) ** 2)) * 0.92 + 0.0157, depth = (k: number) => width(k) * (0.66 + 0.04 * Math.sin(k * 3));
  const torso = (low: number, high: number, grow = 1) => surface((u, v) => {
    const k = low + (high - low) * u, [c, s] = rounded(v * Math.PI * 2, 2.5);
    return [c * width(k) * grow, k * 0.54, s * depth(k) * grow];
  }, 22, 26);
  /** A stripe down the cloth, on the front or the back. */
  const stripe = (x: number, face: number) => pipe([-0.10, 0.1, 0.3, 0.5, 0.73].map((k): Point => { const at = x * width(k) / 0.196; return [at, k * 0.54, face * (depth(k) * (1 - Math.abs(at / width(k)) ** 2.5) ** 0.4 + 0.0005)]; }), 0.0024, 14, 4);
  const chest = part([
    [torso(-0.135, 1), body], [torso(0.74, 0.985, 1.022), shoulders], [pipe(Array.from({ length: 12 }, (_, i): Point => { const a = i / 12 * Math.PI * 2; return [Math.cos(a) * 0.066, 0.527 + Math.sin(a) * -0.012, Math.sin(a) * 0.058]; }), 0.014, 30, 7, true), collar],
    ...(atHome ? [] : [-4, -3, -2, -1, 0, 1, 2, 3, 4]).flatMap((i): Part[] => [1, -1].map((face): Part => [stripe(i * 0.036, face), line]))
  ]);
  const hips = part([[egg(0.138, [1.04, 0.72, 0.70], 0, -0.03, 0, 18), trousers]]);

  const head = new Group();
  part([
    [egg(0.118, [0.93, 1.12, 0.99], 0, 0, 0, 24), SKIN], [rod(0.047, 0.13, 0, -0.145, -0.012, 0.045), SHADE], [egg(0.019, [0.82, 1.15, 0.95], 0, -0.014, 0.115, 12), SHADE],
    [egg(0.026, [0.5, 1.1, 0.8], 0.11, -0.012, 0.012), SKIN], [egg(0.026, [0.5, 1.1, 0.8], -0.11, -0.012, 0.012), SKIN],
    // The beard is a slightly larger lower half of the face, with a moustache and a mouth on top.
    [surface((u, v) => { const a = (v - 0.5) * 3.3, y = -0.022 - u * 0.108, r = Math.sqrt(Math.max(0, 1 - (y / 0.1375) ** 2)), top = 0.03 * Math.exp(-((a / 0.5) ** 2)) * (1 - u); return [Math.sin(a) * r * 0.1145, y - top * 1.6, Math.cos(a) * r * 0.1215]; }, 10, 30, { facing: 'out' }), BEARD],
    [pipe([[-0.036, -0.0475, 0.1085], [-0.018, -0.0425, 0.1165], [0, -0.0455, 0.1195], [0.018, -0.0425, 0.1165], [0.036, -0.0475, 0.1085]], 0.0066, 16, 6), BEARD],
    [pipe([[-0.030, -0.0555, 0.1095], [-0.016, -0.0665, 0.1165], [0, -0.0700, 0.1185], [0.016, -0.0665, 0.1165], [0.030, -0.0555, 0.1095]], 0.0052, 16, 6), '#f3ece2'],
    ...[-1, 1].flatMap((side): Part[] => [
      [egg(0.0180, [1.05, 0.95, 0.5], side * 0.042, 0.012, 0.1040, 14), '#f6f1ea'], [egg(0.0108, [1, 1.08, 0.5], side * 0.0405, 0.0115, 0.1105, 12), '#1a110d'], [ball(0.0028, side * 0.0405 + 0.004, 0.0165, 0.1155, 6), '#ffffff'],
      [pipe([[side * 0.020, 0.0425, 0.1105], [side * 0.042, 0.0485, 0.1045], [side * 0.064, 0.0415, 0.0925]], 0.0058, 10, 6), HAIR]
    ])
  ], head);
  const hair = part(curls(), head);
  const lid = part(helmet('#16285a'), head);
  lid.scale.setScalar(1.13); lid.position.set(0, 0.03, 0);
  group.add(head);

  /* Limbs are drawn from the joint upwards, then turned to point at the next joint. */
  const taper = (a: number, b: number, long: number, colour: string, from = 0): Part[] => [[rod(a, long, 0, from + long / 2, 0, b), colour], [ball(a, 0, from, 0, 12), colour], [ball(b, 0, from + long, 0, 12), colour]];
  const arms = [1, -1].map(side => ({
    side,
    upper: part([...taper(0.062, 0.057, 0.13, shoulders), [rod(0.061, 0.02, 0, 0.135, 0, 0.061), collar], ...taper(0.043, 0.038, 0.11, SKIN, 0.15)]),
    lower: part([...taper(0.038, 0.03, LOWER - 0.03, SKIN)]),
    hand: part([[ball(0.041, 0, 0.012, 0, 12).scale(0.92, 1.12, 0.72), SKIN], [pill(0.0125, 0.03, side * -0.034, 0.012, 0.012).rotateZ(side * 0.3), SKIN]]),
    glove: part(glove(side, day.id === 'june' ? '#2f6fe0' : '#0f8f93').map(([shape, colour]) => [shape.rotateX(Math.PI).rotateY(Math.PI).translate(0, 0.045, 0), colour]))
  }));
  const legs = [1, -1].map(side => ({
    side,
    upper: part(taper(0.083, 0.064, THIGH, trousers)), lower: part(taper(0.063, 0.046, SHIN - 0.02, trousers)),
    foot: part([[surface((u, v) => { const x = -0.09 + 0.255 * u, end = Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 6)), high = 0.088 - 0.042 * u, [c, s] = rounded(v * Math.PI * 2, 2.6); return [0.05 * c * end, -0.055 + high / 2 * (1 + s * end), x]; }, 16, 16), shoes], [block(0.105, 0.024, 0.265, 0, -0.058, 0.037, 0.01), '#d5d9e1'], [block(0.107, 0.02, 0.05, 0, -0.02, 0.03, 0.006), laces]]),
    pad: part(pad(day.id === 'june' ? '#2f6fe0' : '#0f8f93').map(([shape, colour]) => [shape.scale(0.98, 0.92, 1).rotateX(Math.PI).rotateY(Math.PI).translate(0, 0.17, 0.062), colour]))
  }));
  const blade = part(bat().map(([shape, colour]) => [shape.translate(0, -0.30, 0), colour]));

  /* ---------------------------------------------------------------- putting it in a pose */
  const up = new Vector3(0, 1, 0), way = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), d = new Vector3(), spin = new Quaternion(), basis = new Matrix4(), x = new Vector3(), z = new Vector3();
  /** Put a limb between two joints, its front turned towards `front`. */
  function limb(mesh: Mesh, from: Vector3, to: Vector3, front: Vector3) {
    way.copy(to).sub(from).normalize();
    x.crossVectors(way, front).normalize(); z.crossVectors(x, way).normalize();
    mesh.position.copy(from);
    mesh.quaternion.setFromRotationMatrix(basis.makeBasis(x, way, z));
  }
  /** Where the elbow or knee goes, so that both bones keep their length. Returns the place the hand or foot can really reach. */
  function joint(from: Vector3, to: Vector3, one: number, two: number, out: Vector3, bend: Vector3) {
    way.copy(to).sub(from);
    const far = Math.min(way.length(), one + two - 0.004); way.normalize();
    to.copy(from).addScaledVector(way, far);
    const along = (one * one - two * two + far * far) / (2 * far), off = Math.sqrt(Math.max(0, one * one - along * along));
    out.copy(bend).addScaledVector(way, -bend.dot(way)).normalize().multiplyScalar(off).addScaledVector(way, along).add(from);
  }
  const hands = [new Vector3(), new Vector3()], fists = [new Quaternion(), new Quaternion()], front = new Vector3(), spine = new Vector3(), across = new Vector3(), bend = new Vector3();

  return {
    group, blade,
    /** 1 in good light, less in a dark room. */
    dim(k: number) { skin.color.setScalar(k); },
    /** Where the hands ended up, left then right, in the figure's own directions. */
    hands,
    /** What is worn. `held` is which hand has the bat: 0 left, 1 right, -1 none. */
    dress({ pads = false, gloves = false, lidOn = false }: { pads?: boolean; gloves?: boolean; lidOn?: boolean }) {
      legs.forEach(leg => { leg.pad.visible = pads; });
      arms.forEach(arm => { arm.glove.visible = gloves; arm.hand.visible = !gloves; });
      lid.visible = lidOn; hair.scale.setScalar(lidOn ? 0.93 : 1);
    },
    set(p: Pose) {
      a.set(...p.hip); b.set(...p.chest);
      hips.position.copy(a);
      spine.copy(b).sub(a).normalize();
      front.set(Math.sin(p.twist), 0, Math.cos(p.twist));
      across.crossVectors(spine, front).normalize(); z.crossVectors(across, spine).normalize();
      chest.position.copy(a);
      chest.quaternion.setFromRotationMatrix(basis.makeBasis(across.clone(), spine.clone(), z.clone()));
      hips.quaternion.setFromAxisAngle(up, p.twist * 0.55);
      const neck = c.copy(a).addScaledVector(spine, 0.535);
      head.position.copy(neck).addScaledVector(spine, 0.165).addScaledVector(z, 0.018);
      head.quaternion.setFromAxisAngle(up, p.twist + p.face[0]).multiply(spin.setFromAxisAngle(x.set(1, 0, 0), p.face[1]));
      arms.forEach((arm, i) => {
        const from = d.copy(a).addScaledVector(spine, 0.455).addScaledVector(across, arm.side * SHOULDER).clone(), to = hands[i].set(...(i ? p.right : p.left)), elbow = new Vector3();
        bend.copy(across).multiplyScalar(arm.side * 0.75).addScaledVector(up, -0.8).addScaledVector(z.set(Math.sin(p.twist), 0, Math.cos(p.twist)), -0.45);
        joint(from, to, UPPER, LOWER, elbow, bend);
        limb(arm.upper, from, elbow, front); limb(arm.lower, elbow, to, front);
        arm.hand.position.copy(to); arm.hand.quaternion.copy(arm.lower.quaternion);
        arm.glove.position.copy(to); arm.glove.quaternion.copy(arm.lower.quaternion);
        fists[i].copy(arm.lower.quaternion);
      });
      legs.forEach((leg, i) => {
        const from = d.copy(a).addScaledVector(across.crossVectors(up, front), leg.side * 0.082).clone(), to = new Vector3(...(i ? p.footRight : p.footLeft)), knee = new Vector3(), turn = p.toes[i] + p.twist * 0.4;
        bend.set(Math.sin(turn) + leg.side * 0.12, 0, Math.cos(turn));
        joint(from, to, THIGH, SHIN, knee, bend);
        limb(leg.upper, from, knee, bend); limb(leg.lower, knee, to, bend);
        leg.foot.position.copy(to); leg.foot.rotation.set(0, turn, 0);
        leg.pad.position.copy(knee); leg.pad.quaternion.copy(leg.lower.quaternion);
      });
    },
    /** Hold the bat by the handle at a point, with the blade pointing along `along`, and its face towards `facing`. */
    bat(at: Vector3 | null, along: Point = [0, -1, 0], facing: Point = [0, 0, 1]) {
      blade.visible = !!at;
      if (!at) return;
      way.set(...along).normalize().negate(); front.set(...facing);
      x.crossVectors(way, front).normalize(); z.crossVectors(x, way).normalize();
      blade.position.copy(at);
      blade.quaternion.setFromRotationMatrix(basis.makeBasis(x, way, z));
    },
    head
  };
}
export type Nafi = ReturnType<typeof buildNafi>;
