/**
 * Small shapes that the whole little world is made of. Nothing is downloaded: every model on the
 * page is built from these when it opens. Metres, y up, fronts face +z.
 */
import { BufferAttribute, BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, IcosahedronGeometry, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { merge, pipe, randomFrom, type Point } from '../../f1-data/scene/shapes.ts';
import { tinted } from '../../f1-data/scene/world.ts';

export type Part = [shape: BufferGeometry, colour: string];
export { merge, pipe, randomFrom, type Point };

/** A box with soft edges, so that it catches the light. */
export const block = (w: number, h: number, d: number, x = 0, y = 0, z = 0, soft = 0.03) => new RoundedBoxGeometry(w, h, d, 2, Math.min(soft, w / 2.01, h / 2.01, d / 2.01)).translate(x, y, z);
export const ball = (r: number, x = 0, y = 0, z = 0, detail = 14) => new SphereGeometry(r, detail, Math.round(detail * 0.7)).translate(x, y, z);
export const rod = (r: number, h: number, x = 0, y = 0, z = 0, top = r, sides = 14) => new CylinderGeometry(top, r, h, sides).translate(x, y, z);
/** A rod with round ends, lying along y. */
export const pill = (r: number, h: number, x = 0, y = 0, z = 0) => new CapsuleGeometry(r, h, 5, 12).translate(x, y, z);
export const lump = (r: number, detail = 1) => new IcosahedronGeometry(r, detail);

/** Merge parts that each have one colour. */
export const toy = (parts: Part[]) => merge(parts.map(([shape, colour]) => tinted(shape, colour)));
export const matte = (extra = {}) => new MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, ...extra });
export const plain = (color: string, extra = {}) => new MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...extra });

/** Colour a shape from the bottom up, which reads as shade under leaves and eaves. */
export function shaded(shape: BufferGeometry, low: string, high: string, from?: number, to?: number) {
  const p = shape.getAttribute('position'), a = new Color(low), b = new Color(high), c = new Color(), colours = new Float32Array(p.count * 3);
  shape.computeBoundingBox();
  const bottom = from ?? shape.boundingBox.min.y, top = to ?? shape.boundingBox.max.y;
  for (let i = 0; i < p.count; i++) { c.lerpColors(a, b, Math.min(1, Math.max(0, (p.getY(i) - bottom) / (top - bottom)))); colours.set([c.r, c.g, c.b], i * 3); }
  const out = new BufferGeometry(), index = shape.getIndex();
  out.setAttribute('position', p); out.setAttribute('normal', shape.getAttribute('normal')); out.setAttribute('color', new BufferAttribute(colours, 3));
  out.setIndex(index ? Array.from(index.array as ArrayLike<number>) : Array.from({ length: p.count }, (_, i) => i));
  return out;
}

/** A mesh that throws and catches shadows. */
export function solid(shape: BufferGeometry, material: MeshStandardMaterial, casts = true, catches = true) {
  const mesh = new Mesh(shape, material);
  mesh.castShadow = casts; mesh.receiveShadow = catches;
  return mesh;
}

/** A shape turned on a lathe, from pairs of [radius, height]. */
export function turned(line: [number, number][], sides = 28) {
  const p: number[] = [], index: number[] = [], shape = new BufferGeometry();
  line.forEach(([r, y]) => { for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2; p.push(Math.cos(a) * r, y, Math.sin(a) * r); } });
  for (let j = 0; j < line.length - 1; j++) for (let i = 0; i < sides; i++) { const a = j * (sides + 1) + i, b = a + sides + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  shape.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); shape.setIndex(index); shape.computeVertexNormals();
  return shape;
}

/** A pitched roof with a little thickness, and the two triangles under its ends. The ridge runs along `along`. */
export function gable(x0: number, x1: number, z0: number, z1: number, eave: number, ridge: number, along: 'x' | 'z', over = 0.42) {
  const [a0, a1, b0, b1] = along === 'z' ? [x0, x1, z0, z1] : [z0, z1, x0, x1], middle = (a0 + a1) / 2, slope = (ridge - eave) / (middle - a0), at = (a: number, y: number, b: number) => along === 'z' ? [a, y, b] : [b, y, a], faces: number[][][] = [];
  for (const side of [-1, 1]) {
    const edge = side < 0 ? a0 - over : a1 + over, low = eave - over * slope, top = ridge + 0.1;
    const upper = [at(edge, low + 0.1, b0 - over), at(edge, low + 0.1, b1 + over), at(middle, top, b1 + over), at(middle, top, b0 - over)], under = [at(edge, low, b0 - over), at(edge, low, b1 + over), at(middle, ridge, b1 + over), at(middle, ridge, b0 - over)];
    faces.push(upper, under, [under[0], under[1], upper[1], upper[0]], [under[1], under[2], upper[2], upper[1]], [under[3], under[0], upper[0], upper[3]]);
  }
  const build = (list: number[][][]) => { const p = list.flatMap(f => f.length === 4 ? [f[0], f[1], f[2], f[0], f[2], f[3]] : f).flat(), g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.computeVertexNormals(); return g; };
  return { roof: build(faces), ends: build([b0, b1].map(b => [at(a0, eave, b), at(a1, eave, b), at(middle, ridge, b)])) };
}
