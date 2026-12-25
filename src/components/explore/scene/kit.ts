/**
 * What the eight set pieces have in common: colours, drawing on things, and a few small shapes.
 * Everything is made here in code, so there are no models or pictures to download.
 *
 * Each piece is built with its front towards +z, standing on the ground, in metres.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, ConeGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial,
  SphereGeometry, SRGBColorSpace, Vector3
} from 'three';
import { merge, pipe } from '../../f1-data/scene/shapes.ts';
import { lit, tinted } from '../../f1-data/scene/world.ts';
import type { Knot } from './ribbon.ts';

export const INK = {
  navy: '#14285a', deep: '#0b1733', night: '#081127', edge: '#8fbcff', soft: '#cfdaee', paper: '#f5ecda', text: '#17203a',
  red: '#e8152f', yellow: '#ffcf31', blue: '#3384ff', warm: '#ffd9a0', white: '#f4f8ff'
};
export const SANS = '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif';
export const SERIF = 'Georgia, "Times New Roman", serif';
export const MONO = 'ui-monospace, "Cascadia Mono", Consolas, Menlo, monospace';

/** What a piece is told on every frame. */
export interface Frame {
  /** Seconds of movement since the page opened. Stands still while motion is paused. */
  time: number;
  dt: number;
  /** Height of the drawing in real pixels, for things that are drawn as points. */
  pixels: number;
  /** The visitor asked for less motion: show the result, not the movement. */
  still: boolean;
  /** This is the stop we are at, or are arriving at. */
  here: boolean;
  /** 0 beside the road, 1 on the map. */
  map: number;
}

export interface Piece {
  group: Group;
  /**
   * How many times bigger it stands on the map, how far it moves so it does not sit on the road, whether
   * it turns to face you, and whether the ribbon then has to go through it the other way.
   */
  onMap: { size: number; move?: [x: number, z: number]; turn?: boolean; mirror?: boolean };
  /** Top of the piece, where its label goes on the map. */
  top: Vector3;
  /**
   * Where the ribbon goes between leaving the roadside and coming back, in the piece's own directions.
   * Every choice needs the same number of knots, and the same first and last knot.
   */
  ribbon(choice: number): Knot[];
  /** Show one of the choices of this stop. -1 is none yet. */
  choose(index: number, still: boolean): void;
  update(frame: Frame): void;
  /** Names to print on the picture. */
  tags?(): { text: string; at: Vector3; kind?: string }[];
  /** What the subtitles say, if that changes by itself. */
  says?(): { raw: string; plain: string } | null;
}

/* ------------------------------------------------------------------ drawing */

export type Pen = CanvasRenderingContext2D;

/** Something to draw on that can be put in the scene, and drawn again later. */
/** `often`: it is painted again many times a second, which is quicker when the canvas stays out of the graphics card. */
export function picture(width: number, height: number, often = false) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const pen = canvas.getContext('2d', { willReadFrequently: often })!, texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return {
    canvas, texture, width, height,
    paint(draw: (pen: Pen, width: number, height: number) => void) {
      pen.save();
      draw(pen, width, height);
      pen.restore();
      texture.needsUpdate = true;
    }
  };
}
export type Picture = ReturnType<typeof picture>;

/** Break a text into lines that fit. */
export function wrapped(pen: Pen, text: string, width: number) {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (line && pen.measureText(longer).width > width) { out.push(line); line = word; } else line = longer;
  }
  return line ? [...out, line] : out;
}

/** Choose the largest size, up to `size`, at which a text fits on one line. */
export function fitText(pen: Pen, text: string, width: number, size: number, font: (px: number) => string) {
  pen.font = font(size);
  const wide = pen.measureText(text).width, px = wide > width ? size * width / wide : size;
  pen.font = font(px);
  return px;
}

/* ------------------------------------------------------------------ shapes */

export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new BoxGeometry(w, h, d).translate(x, y, z);

/** Merge shapes that each have one flat colour. */
export const painted = (parts: [BufferGeometry, string][]) => merge(parts.map(([shape, colour]) => tinted(shape, colour)));
export const paint = (extra = {}) => new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05, ...extra });

/** The dark base that every piece stands on, with a line of light around it. */
export function plinth(width: number, depth: number, x = 0, z = 0, glow = 1) {
  const group = new Group(), t = 0.16;
  group.add(new Mesh(painted([[box(width, 0.5, depth, x, 0.2, z), '#101f45'], [box(width + 1.6, 0.2, depth + 1.6, x, 0.05, z), '#0a1531']]), paint()));
  group.add(new Mesh(merge([
    box(width, t, t, x, 0.48, z + depth / 2), box(width, t, t, x, 0.48, z - depth / 2), box(t, t, depth, x + width / 2, 0.48, z), box(t, t, depth, x - width / 2, 0.48, z)
  ]), lit('#6fa4ff', glow)));
  return group;
}

/** A small house with a lit window. */
export function house(x: number, z: number, size: number, turn: number, walls: string, roof: string): [BufferGeometry, string][] {
  const place = (shape: BufferGeometry) => shape.scale(size, size, size).rotateY(turn).translate(x, 0, z);
  const top = new BufferGeometry();
  // A gable: two slopes and two triangles.
  const [w, d, a, b] = [2.3, 1.8, 2.3, 3.7], corners = [[-w, a, d], [w, a, d], [w, a, -d], [-w, a, -d], [-w * 0.98, b, 0], [w * 0.98, b, 0]];
  const faces = [[0, 1, 5], [0, 5, 4], [2, 3, 4], [2, 4, 5], [1, 2, 5], [3, 0, 4], [0, 3, 2], [0, 2, 1]];
  top.setAttribute('position', new BufferAttribute(new Float32Array(faces.flatMap(face => face.flatMap(i => corners[i]))), 3));
  top.computeVertexNormals();
  return [[place(box(4, 2.5, 3, 0, 1.25, 0)), walls], [place(top), roof]];
}
export const houseWindow = (x: number, z: number, size: number, turn: number) =>
  merge([box(0.8, 0.8, 0.06, -1.0, 1.35, 1.52), box(0.8, 0.8, 0.06, 1.0, 1.35, 1.52)]).scale(size, size, size).rotateY(turn).translate(x, 0, z);

/** A round tree. */
export function tree(x: number, z: number, size: number): [BufferGeometry, string][] {
  return [
    [new CylinderGeometry(0.16, 0.28, 2.4, 6).translate(0, 1.2, 0).scale(size, size, size).translate(x, 0, z), '#2c3a5c'],
    [new SphereGeometry(1.5, 12, 9).scale(1, 0.92, 1).translate(0, 3.2, 0).scale(size, size, size).translate(x, 0, z), '#1d5a56'],
    [new SphereGeometry(1.0, 10, 8).translate(0.9, 2.7, 0.5).scale(size, size, size).translate(x, 0, z), '#23685f'],
    [new SphereGeometry(0.9, 10, 8).translate(-0.8, 2.6, -0.4).scale(size, size, size).translate(x, 0, z), '#194f4f']
  ];
}

export type Pose = 'ready' | 'stand' | 'signal' | 'bat' | 'keep' | 'hands' | 'lean';
/** A cricketer or an umpire, about 1.8 m tall and facing +z. Nobody in particular. */
export function player(pose: Pose, shirt: string, trousers: string, cap: string): BufferGeometry {
  const skin = '#a87b60', low = pose === 'keep' ? 0.62 : pose === 'ready' ? 0.86 : 1, hip = 0.94 * low, bend = pose === 'keep' ? 0.30 : pose === 'ready' ? 0.24 : pose === 'bat' ? 0.16 : 0;
  const chest = hip + 0.54, tip = bend, apart = pose === 'stand' || pose === 'signal' ? 0.12 : pose === 'keep' ? 0.26 : 0.21;
  const knee = (side: number): [number, number, number] => [side * (apart + 0.05), hip * 0.5, pose === 'keep' ? 0.34 : bend * 0.7];
  const parts: [BufferGeometry, string][] = [];
  for (const side of [1, -1]) {
    parts.push([pipe([[side * 0.09, hip, 0], knee(side), [side * apart, 0.07, 0]], 0.085, 10, 7), trousers]);
    parts.push([box(0.11, 0.08, 0.27, side * apart, 0.04, 0.05), '#eef3ff']);
  }
  parts.push([pipe([[0, hip - 0.02, 0], [0, (hip + chest) / 2, tip * 0.5], [0, chest, tip]], 0.165, 10, 10), shirt]);
  parts.push([new SphereGeometry(0.175, 12, 9).scale(1.22, 0.62, 0.86).translate(0, chest, tip), shirt]);
  const shoulder = (side: number): [number, number, number] => [side * 0.19, chest + 0.01, tip];
  const arm = (side: number, elbow: [number, number, number], hand: [number, number, number]) => {
    parts.push([pipe([shoulder(side), elbow, hand], 0.052, 10, 6), shirt], [new SphereGeometry(0.062, 8, 6).translate(...hand), skin]);
  };
  if (pose === 'signal') { arm(1, [0.52, chest, tip], [0.86, chest + 0.01, tip]); arm(-1, [-0.52, chest, tip], [-0.86, chest + 0.01, tip]); }
  else if (pose === 'hands') { arm(1, [0.40, chest + 0.28, tip + 0.06], [0.24, chest + 0.66, tip + 0.1]); arm(-1, [-0.40, chest + 0.28, tip + 0.06], [-0.24, chest + 0.66, tip + 0.1]); }
  else if (pose === 'bat') { arm(1, [0.27, chest - 0.26, tip + 0.2], [0.07, hip - 0.04, tip + 0.3]); arm(-1, [-0.27, chest - 0.26, tip + 0.2], [-0.05, hip - 0.1, tip + 0.3]); }
  else if (pose === 'stand' || pose === 'lean') { arm(1, [0.29, chest - 0.27, tip - 0.03], [0.25, hip - 0.06, tip + 0.06]); arm(-1, [-0.29, chest - 0.27, tip - 0.03], [-0.25, hip - 0.06, tip + 0.06]); }
  else { arm(1, [0.30, chest - 0.24, tip + 0.14], [0.13, hip - 0.14, tip + 0.34]); arm(-1, [-0.30, chest - 0.24, tip + 0.14], [-0.13, hip - 0.14, tip + 0.34]); }
  if (pose === 'bat') parts.push([box(0.11, 0.62, 0.045, 0, 0.36, 0).rotateX(-0.42).translate(0.01, 0.05, tip + 0.02), '#e9d3a0'], [box(0.17, 0.55, 0.17, apart, 0.34, 0.03), '#eef3ff'], [box(0.17, 0.55, 0.17, -apart, 0.34, 0.03), '#eef3ff']);
  const head = chest + 0.27, forward = tip * 1.15 + 0.02;
  parts.push([new CylinderGeometry(0.05, 0.055, 0.12, 8).translate(0, chest + 0.12, forward - 0.02), skin], [new SphereGeometry(0.105, 12, 9).scale(0.9, 1.12, 1).translate(0, head, forward), skin]);
  parts.push([new SphereGeometry(0.114, 12, 8, 0, Math.PI * 2, 0, 1.45).scale(0.94, 1.02, 1.04).translate(0, head + 0.012, forward), cap], [box(0.15, 0.02, 0.12, 0, head + 0.045, forward + 0.13), cap]);
  return painted(parts);
}

/** A cone with its point up, for small flags and roofs. */
export const cone = (radius: number, height: number, x = 0, y = 0, z = 0, sides = 12) => new ConeGeometry(radius, height, sides).translate(x, y + height / 2, z);

/** Turn a group so that its front looks towards a point on the ground. */
export function face(group: Group, x: number, z: number, towardsX: number, towardsZ: number) {
  group.position.set(x, 0, z);
  group.rotation.y = Math.atan2(towardsX - x, towardsZ - z);
  group.updateMatrixWorld(true);
  return group;
}

/** Glide a number towards its goal. `rate` is roughly how many times a second it halves the gap. */
export const glide = (value: number, goal: number, rate: number, dt: number, still = false) => still ? goal : value + (goal - value) * (1 - Math.exp(-rate * dt));
