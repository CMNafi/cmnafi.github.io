/**
 * The seven things that go in the bag. Each one is built hanging on the wall: its middle at the
 * origin, its front towards the room. The board's outlines are drawn from these same shapes, so a
 * thing always fits its place.
 */
import { BufferGeometry, SphereGeometry, TorusGeometry } from 'three';
import { plate, rounded, surface } from '../../f1-data/scene/shapes.ts';
import type { Day } from '../story.ts';
import { ball, block, merge, pill, pipe, rod, toy, type Part, type Point } from './toy.ts';

const WHITE = '#f3f1ea', STEEL = '#aab4c4', NAVY = '#16285a', MARK = ['#f42c49', '#ffcb21', '#3186ff'];

/** The bat: a flat face, a ridge behind it, and the three colours of this site as its sticker. */
export function bat(grip = '#ffcf31'): Part[] {
  const wide = (y: number) => y < -0.40 ? 0.043 + 0.011 * Math.sqrt(Math.max(0, 1 - ((-0.40 - y) / 0.03) ** 2)) : y < 0.10 ? 0.054 : 0.054 - 0.037 * Math.min(1, (y - 0.10) / 0.055) ** 0.8;
  const deep = (y: number) => 0.012 + 0.034 * Math.max(0, Math.sin(Math.min(1, Math.max(0, (y + 0.43) / 0.53)) * Math.PI)) ** 0.7;
  const blade = surface((u, v) => { const y = -0.43 + 0.585 * u, [c, s] = rounded(v * Math.PI * 2, 4.5), w = wide(y); return [w * c, y, s > 0 ? 0.013 * s : s * (0.012 + deep(y) * (1 - Math.abs(c) ** 1.6))]; }, 30, 28, { facing: 'out' });
  const toe = surface((u, v) => { const [c, s] = rounded(v * Math.PI * 2, 4.5); return [0.043 * c * (1 - u), -0.43, (s > 0 ? 0.013 * s : s * 0.014) * (1 - u)]; }, 1, 28, { facing: [0, -1, 0] });
  const rings = Array.from({ length: 9 }, (_, i): Part => [new TorusGeometry(0.0182, 0.0022, 5, 14).rotateX(Math.PI / 2).translate(0, 0.19 + i * 0.025, 0), '#d9a512']);
  return [
    [merge([blade, toe]), '#ead3a0'], [rod(0.0165, 0.29, 0, 0.29, 0), '#d8bc86'], [rod(0.0185, 0.235, 0, 0.30, 0, 0.0195), grip], [ball(0.0215, 0, 0.42, 0, 12), grip], ...rings,
    ...MARK.map((colour, i): Part => [block(0.082, 0.026, 0.004, 0, -0.03 - i * 0.034, 0.0125, 0.001), colour])
  ];
}

/** One leg pad, standing up. */
export function pad(trim: string): Part[] {
  const parts: Part[] = [];
  for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.031; parts.push([pill(0.0195, 0.30, x, -0.09, 0.035 - x * x * 3.2), WHITE]); }
  for (let i = 0; i < 3; i++) parts.push([pill(0.031, 0.155, 0, 0, 0).rotateZ(Math.PI / 2).translate(0, 0.125 + i * 0.054, 0.042), WHITE]);
  parts.push([block(0.195, 0.15, 0.05, 0, 0.315, 0.018, 0.03), WHITE], [block(0.21, 0.62, 0.022, 0, 0.02, -0.004, 0.011), '#d9d6cb']);
  parts.push([block(0.15, 0.075, 0.09, 0, -0.285, 0.05, 0.03), WHITE], [block(0.19, 0.016, 0.052, 0, 0.245, 0.02, 0.006), trim]);
  parts.push([block(0.045, 0.045, 0.052, 0, 0.33, 0.022, 0.012), trim]);
  for (const y of [-0.16, 0.02, 0.2]) parts.push([block(0.235, 0.03, 0.03, 0, y, -0.012, 0.01), trim]);
  return parts;
}

/** One batting glove, fingers down. `side` is 1 for the right hand. */
export function glove(side: number, trim: string): Part[] {
  const parts: Part[] = [[block(0.105, 0.11, 0.055, 0, 0.02, 0, 0.026), WHITE], [block(0.112, 0.07, 0.066, 0, 0.105, 0, 0.022), trim], [block(0.118, 0.02, 0.072, 0, 0.145, 0, 0.01), WHITE]];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.0265, long = [0.052, 0.064, 0.062, 0.048][i];
    parts.push([pill(0.0135, 0.022, x, -0.055, 0.012), WHITE], [pill(0.0125, long * 0.45, x, -0.055 - long * 0.75, 0.012), i % 2 ? trim : WHITE], [block(0.022, 0.03, 0.014, x, 0.0, 0.028, 0.006), trim]);
  }
  parts.push([pill(0.0135, 0.045, 0, 0, 0).rotateZ(side * 0.75).translate(-side * 0.068, -0.012, 0.01), WHITE]);
  return parts;
}

/** The helmet, looking at you. */
export function helmet(shell: string, peak = shell): Part[] {
  const parts: Part[] = [
    [new SphereGeometry(0.13, 28, 16, 0, Math.PI * 2, 0, 1.72).scale(0.94, 1.0, 1.08), shell],
    [surface((u, v) => { const a = (v - 0.5) * 2.5, r = 0.128 + 0.062 * u * Math.cos(a * 0.62); return [Math.sin(a) * r * 0.96, 0.012 - 0.016 * u, Math.cos(a) * r * 1.04]; }, 5, 22, { facing: [0, 1, 0] }), peak],
    [surface((u, v) => { const a = (v - 0.5) * 2.5, r = 0.128 + 0.062 * u * Math.cos(a * 0.62); return [Math.sin(a) * r * 0.96, 0.002 - 0.016 * u, Math.cos(a) * r * 1.04]; }, 5, 22, { facing: [0, -1, 0] }), peak],
    [block(0.022, 0.05, 0.02, 0, 0.09, 0.106, 0.005), MARK[1]]
  ];
  for (const side of [-1, 1]) parts.push([block(0.03, 0.115, 0.115, side * 0.117, -0.075, 0.01, 0.014), shell]);
  const bar = (y: number, out: number) => pipe(Array.from({ length: 9 }, (_, i): Point => { const a = (i / 8 - 0.5) * 2.7; return [Math.sin(a) * 0.128, y, Math.cos(a) * (0.128 + out)]; }), 0.0042, 24, 6);
  for (const [y, out] of [[-0.035, 0.035], [-0.068, 0.036], [-0.101, 0.03], [-0.132, 0.016]]) parts.push([bar(y, out), STEEL]);
  for (const x of [-0.045, 0.045]) parts.push([pipe([[x, -0.02, 0.152], [x, -0.075, 0.158], [x, -0.134, 0.136]], 0.0042, 12, 6), STEEL]);
  return parts;
}

/** The shirt, flat against the wall. */
export function shirt({ body, shoulders, collar, line }: Day['shirt']): Part[] {
  const bow = (x: number) => 0.022 * Math.cos(Math.min(1, Math.abs(x) / 0.24) * Math.PI / 2);
  const chest: [number, number][] = [[-0.215, -0.33], [-0.1, -0.342], [0, -0.345], [0.1, -0.342], [0.215, -0.33], [0.212, -0.1], [0.222, 0.12], [0.215, 0.2], [0.18, 0.245], [0.085, 0.272], [0.045, 0.245], [0, 0.232], [-0.045, 0.245], [-0.085, 0.272], [-0.18, 0.245], [-0.215, 0.2], [-0.222, 0.12], [-0.212, -0.1]];
  const sleeve = (side: number): [number, number][] => { const list: [number, number][] = [[0.178, 0.246], [0.24, 0.215], [0.365, 0.055], [0.352, 0.03], [0.29, -0.008], [0.262, 0.0], [0.218, 0.095]]; return side > 0 ? list : list.map(([x, y]): [number, number] => [-x, y]).reverse(); };
  const yoke = (side: number): [number, number][] => { const list: [number, number][] = [[0.05, 0.2425], [0.086, 0.274], [0.181, 0.248], [0.217, 0.2], [0.223, 0.125], [0.15, 0.17]]; return side > 0 ? list : list.map(([x, y]): [number, number] => [-x, y]).reverse(); };
  const parts: Part[] = [[plate(chest, 0, 0.03, bow), body]];
  for (const side of [-1, 1]) parts.push([plate(sleeve(side), 0, 0.028), shoulders], [plate(yoke(side), 0.0035, 0.032, bow), shoulders], [pipe([[side * 0.262, -0.002, 0.004], [side * 0.292, -0.008, 0.006], [side * 0.353, 0.03, 0.004]], 0.0085, 8, 6), collar]);
  for (let i = -4; i <= 4; i++) parts.push([block(0.0035, 0.49, 0.003, i * 0.044, -0.088, 0.0155 + bow(i * 0.044), 0.001), line]);
  parts.push([pipe([[-0.087, 0.27, 0.012], [-0.045, 0.244, 0.028], [0, 0.231, 0.034], [0.045, 0.244, 0.028], [0.087, 0.27, 0.012]], 0.0115, 20, 7), collar]);
  parts.push([pipe([[-0.085, 0.272, -0.006], [0, 0.262, -0.014], [0.085, 0.272, -0.006]], 0.0115, 14, 7), collar]);
  return parts;
}

/** One shoe seen from the side, toe to the right. */
export function shoe(trim: string): Part[] {
  const upper = surface((u, v) => {
    // From heel to toe: how high and how wide.
    const x = -0.135 + 0.275 * u, height = u < 0.38 ? 0.098 - 0.03 * (u / 0.38) ** 2 : 0.068 - 0.036 * ((u - 0.38) / 0.62) ** 1.2, end = Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 8)), [c, s] = rounded(v * Math.PI * 2, 2.7);
    return [x, 0.028 + (height / 2) * (1 + s * end), (0.036 + 0.012 * Math.sin(u * Math.PI)) * c * end];
  }, 24, 18);
  return [
    [upper, WHITE], [block(0.285, 0.026, 0.092, 0.003, 0.014, 0, 0.012), '#c9ced8'], [block(0.09, 0.022, 0.095, -0.088, 0.05, 0, 0.01), trim],
    ...[0, 1, 2].map((i): Part => [block(0.012, 0.05, 0.096, 0.0, 0, 0, 0.004).rotateZ(-0.5).translate(-0.012 + i * 0.026, 0.055 - i * 0.004, 0), trim]),
    ...[-0.1, -0.06, 0.03, 0.07, 0.11].map((x): Part => [rod(0.006, 0.012, x, -0.004, 0, 0.004, 6), STEEL])
  ];
}

/** The water bottle. */
export const bottle = (): Part[] => [
  [rod(0.046, 0.19, 0, -0.03, 0, 0.046, 20), '#5db7ee'], [new SphereGeometry(0.046, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1).translate(0, 0.065, 0), '#5db7ee'],
  [rod(0.0465, 0.05, 0, -0.02, 0, 0.0465, 20), '#f3f1ea'], [rod(0.024, 0.036, 0, 0.105, 0, 0.022, 16), NAVY], [rod(0.011, 0.022, 0, 0.13, 0, 0.009, 10), '#f3f1ea']
];

export interface Thing { shape: BufferGeometry; /** Middle of its place on the board, in metres from the middle of the board. */ place: [number, number]; /** How it lies in the bag. */ lies: [number, number, number]; /** Where in the bag, along it. */ along: number }

const shifted = (parts: Part[], x: number, y = 0, z = 0, turn = 0): Part[] => parts.map(([shape, colour]) => [shape.rotateZ(turn).translate(x, y, z), colour]);

/** All seven, in the order they are packed. The shirt is the only thing that differs from day to day. */
export function buildThings(day: Day): Thing[] {
  const trim = day.id === 'june' ? '#2f6fe0' : '#0f8f93', flat: [number, number, number] = [-Math.PI / 2, 0, Math.PI / 2];
  return [
    { shape: toy(bat()), place: [-1.46, 0], lies: flat, along: 0 },
    { shape: toy([...shifted(pad(trim), -0.135, 0, 0, 0.03), ...shifted(pad(trim), 0.135, 0, 0, -0.03)]), place: [-1.02, 0.06], lies: flat, along: -0.16 },
    { shape: toy([...shifted(glove(1, trim), -0.09, 0, 0, -0.06), ...shifted(glove(-1, trim), 0.09, 0, 0, 0.06)]), place: [-0.42, -0.27], lies: [-1.2, 0, 0.4], along: 0.24 },
    { shape: toy(helmet(NAVY)), place: [-0.42, 0.26], lies: [-0.5, 0.4, 0], along: 0.28 },
    { shape: toy(shirt(day.shirt)), place: [0.28, 0.02], lies: [-Math.PI / 2, 0, 0.2], along: -0.05 },
    { shape: toy([...shifted(shoe('#e8152f'), 0.0, 0.0, 0.03), ...shifted(shoe('#e8152f'), 0.055, 0.0, -0.06)]), place: [0.98, -0.32], lies: [-0.6, 0.5, 0.2], along: -0.26 },
    { shape: toy(bottle()), place: [1.03, 0.2], lies: [0, 0, 1.4], along: 0.12 }
  ];
}
