/**
 * The road between home and the ground, and everything beside it: neighbours, a pasture, a pond with
 * sandhill cranes, and a lot of pines. It is Florida from memory, not a real road.
 *
 * x runs east, from home at 0 to the ground at about 260. The road is parallel to it.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Points, Quaternion, RepeatWrapping, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { surface } from '../../f1-data/scene/shapes.ts';
import { picture, SANS } from '../../explore/scene/kit.ts';
import { ball, block, gable, matte, merge, pill, pipe, plain, randomFrom, rod, shaded, solid, toy, turned, type Part, type Point } from './toy.ts';

export const ROAD = { z: 15, half: 3.7, east: 1.85, west: -1.85, from: -90, to: 380 };
export const GROUND_AT = { x: 262, z: -52 };

/* ------------------------------------------------------------------ trees */

const puff = (r: number, x: number, y: number, z: number, flat = 0.72, detail = 14) => new SphereGeometry(r, detail, Math.round(detail * 0.7)).scale(1, flat, 1).translate(x, y, z);
/** `round` is how round the leaves are: fewer corners for trees that are always far away. */
function pine(seed: number, round = 11) {
  const random = randomFrom(seed), parts: BufferGeometry[] = [], lean = 0.5 * (random() - 0.5);
  for (let i = 0; i < 8; i++) { const h = 6.6 + i * 0.52, a = i * 2.4 + random(), out = (1.35 - i * 0.12) * (0.6 + random() * 0.6); parts.push(puff(1.35 - i * 0.09 + random() * 0.25, Math.cos(a) * out + lean * h / 10, h, Math.sin(a) * out, 0.5, round)); }
  return merge([toy([[pipe([[0, 0, 0], [lean * 0.3, 4, 0.05], [lean, 9.6, 0]], 0.15, 8, 7), '#7b5d49']]), shaded(merge(parts), '#26503f', '#6d9a55')]);
}
function oak(seed: number, round = 13) {
  const random = randomFrom(seed), parts: BufferGeometry[] = [], moss: Part[] = [];
  for (let i = 0; i < 11; i++) { const a = i * 2.4, out = i < 2 ? 0.6 : 2.3 + random() * 1.5; parts.push(puff(1.75 + random() * 0.55, Math.cos(a) * out, 4.7 + random() * 1.1 - out * 0.24, Math.sin(a) * out * 0.8, 0.74, round)); }
  // Spanish moss, hanging from the lower branches.
  for (let i = 0; i < 16; i++) { const a = i * 2.1, out = 2.0 + random() * 2.2, long = 0.7 + random() * 0.9; moss.push([turned([[0.02, -long], [0.09, -long * 0.6], [0.05, 0]], 5).translate(Math.cos(a) * out, 3.35 + random() * 0.5, Math.sin(a) * out * 0.8), '#93a286']); }
  return merge([toy([[pipe([[0, 0, 0], [0.12, 1.4, 0], [0, 3.4, 0]], 0.36, 6, 9), '#6d5847'], [pipe([[0.05, 1.7, 0], [1.2, 3.0, 0.3], [2.5, 4.0, 0.5]], 0.17, 8, 7), '#6d5847'], [pipe([[0.05, 1.9, 0], [-1.3, 3.1, -0.3], [-2.4, 4.1, -0.5]], 0.17, 8, 7), '#6d5847'], ...moss]), shaded(merge(parts), '#2c5638', '#7ba657')]);
}
function palm(seed: number) {
  const random = randomFrom(seed), fronds: BufferGeometry[] = [], h = 5.4;
  for (let i = 0; i < 17; i++) {
    const a = i * 2.39996, rise = 0.95 - (i / 17) * 1.35, long = 1.9 + random() * 0.5;
    fronds.push(surface((u, v) => { const along = u * long, wide = 0.42 * Math.sin(Math.min(1, u * 1.25 + 0.08) * Math.PI) ** 0.6 * (v - 0.5) * 2, y = rise * along - 0.36 * along * along, dip = -Math.abs(v - 0.5) * 0.5 * wide * Math.sign(v - 0.5); return [Math.cos(a) * along * 0.82 - Math.sin(a) * wide, h + y + dip, Math.sin(a) * along * 0.82 + Math.cos(a) * wide]; }, 7, 4, { facing: [0, 1, 0] }));
  }
  return merge([toy([[pipe([[0, 0, 0], [0.12, 2.6, 0], [0.02, h, 0]], 0.17, 8, 9), '#8f7f68'], [ball(0.3, 0, h - 0.05, 0, 10), '#7a6a4c']]), shaded(merge(fronds), '#3c6b3a', '#93b85c', h - 1.8, h + 0.9)]);
}

/**
 * Many copies of one tree, each a little different in size, turn and colour. They stand in patches of
 * about 40 metres, so that only the patches in view have to be drawn. `simple` is the shape for trees
 * that the camera never comes near.
 */
function grove(shape: BufferGeometry, material: MeshStandardMaterial, places: [x: number, z: number, size?: number][], seed: number, simple = shape, shadows = true) {
  const random = randomFrom(seed), turn = new Quaternion(), up = new Vector3(0, 1, 0), group = new Group(), patches = new Map<string, { far: boolean; trees: { matrix: Matrix4; colour: Color }[] }>();
  for (const [x, z, size = 1] of places) {
    const s = size * (0.86 + random() * 0.32), matrix = new Matrix4().compose(new Vector3(x, 0, z), turn.setFromAxisAngle(up, random() * 6.28), new Vector3(s, s * (0.92 + random() * 0.18), s)), colour = new Color().setHSL(0.24 + random() * 0.05, 0.12, 0.80 + random() * 0.18);
    const far = z < -37 || x > 245 || x < -45, key = [Math.floor(x / 40), Math.floor(z / 40), far].join();
    if (!patches.has(key)) patches.set(key, { far, trees: [] });
    patches.get(key)!.trees.push({ matrix, colour });
  }
  for (const { far, trees } of patches.values()) {
    const mesh = new InstancedMesh(far ? simple : shape, material, trees.length);
    trees.forEach(({ matrix, colour }, i) => { mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, colour); });
    mesh.castShadow = shadows; mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/* ------------------------------------------------------------------ animals */

/** A cow, grazing or lying down. Its nose points along +x. */
function cow(lying: boolean): Part[] {
  const y = lying ? 0.42 : 0.98, parts: Part[] = [[block(1.55, 0.72, 0.62, 0, y, 0, 0.26), '#f2ede2'], [ball(0.3, 0.42, y + 0.12, 0.13, 12).scale(1, 1, 1), '#2b2625'], [ball(0.34, -0.42, y + 0.1, -0.1, 12), '#2b2625'], [ball(0.26, -0.1, y + 0.17, 0.17, 12), '#2b2625'], [pipe([[-0.77, y + 0.24, 0], [-0.86, y, 0.03], [-0.84, y - 0.4, 0.02]], 0.022, 8, 5), '#2b2625']];
  const head: Point = lying ? [1.02, 0.86, 0] : [1.08, 0.32, 0];
  parts.push([pipe([[0.62, y + 0.12, 0], [0.88, (y + head[1]) / 2 + 0.12, 0], [head[0] - 0.05, head[1] + 0.05, 0]], 0.17, 10, 9), '#f2ede2'], [block(0.42, 0.25, 0.25, head[0] + 0.1, head[1], 0, 0.1), '#2b2625'], [block(0.14, 0.19, 0.22, head[0] + 0.3, head[1] - 0.02, 0, 0.07), '#d9a79a']);
  for (const side of [-1, 1]) parts.push([block(0.07, 0.07, 0.19, head[0] - 0.06, head[1] + 0.11, side * 0.18, 0.03), '#2b2625']);
  if (lying) for (const [x, z] of [[0.42, 0.34], [-0.4, 0.36], [0.4, -0.34]]) parts.push([block(0.52, 0.14, 0.15, x, 0.09, z, 0.06), '#f2ede2']);
  else for (const [x, z] of [[0.56, 0.2], [0.52, -0.2], [-0.56, 0.2], [-0.52, -0.2]]) parts.push([pill(0.07, 0.56, x, 0.37, z), '#f2ede2'], [rod(0.078, 0.09, x, 0.05, z), '#2b2625']);
  return parts;
}
/** A sandhill crane: grey, with a red cap. They walk through every neighbourhood around here. */
function crane(feeding: boolean): Part[] {
  const head: Point = feeding ? [0.62, 0.34, 0.02] : [0.34, 1.32, 0];
  return [
    [ball(0.19, 0, 0, 0, 14).scale(1.75, 0.92, 0.9).translate(0, 0.78, 0), '#aeb0b1'], [ball(0.14, 0, 0, 0, 12).scale(1.3, 0.8, 0.8).translate(-0.3, 0.71, 0), '#8f8f90'],
    [pipe(feeding ? [[0.24, 0.86, 0], [0.42, 0.90, 0], [0.54, 0.66, 0.01], head] : [[0.24, 0.86, 0], [0.34, 1.02, 0], [0.28, 1.18, 0], head], 0.037, 14, 7), '#b7b9ba'],
    [ball(0.055, ...head, 10), '#c3c5c6'], [ball(0.043, head[0] + 0.012, head[1] + 0.028, head[2], 8), '#c8233a'], [turned([[0.016, 0], [0.002, 0.17]], 6).rotateZ(feeding ? -2.5 : -1.6).translate(head[0] + 0.045, head[1] - 0.005, head[2]), '#4c4f55'],
    ...[-0.055, 0.055].map((z): Part => [pipe([[0, 0.68, z], [-0.03, 0.36, z], [0.0, 0.02, z]], 0.014, 8, 5), '#3c3f45'])
  ];
}

/* ------------------------------------------------------------------ the road itself */

export function buildRoad(detail: number) {
  const group = new Group(), paint = matte(), leaves = matte({ roughness: 0.9 }), morning = new Group(), evening = new Group();
  group.add(morning, evening);
  const random = randomFrom(21), flat = (x0: number, x1: number, z0: number, z1: number, y: number) => new PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const { z, half } = ROAD;

  const tar = picture(512, 512);
  tar.paint((pen, w) => { pen.fillStyle = '#686460'; pen.fillRect(0, 0, w, w); for (let i = 0; i < 5200; i++) { pen.fillStyle = random() > 0.5 ? 'rgba(255,255,255,.055)' : 'rgba(0,0,0,.075)'; pen.fillRect(random() * w, random() * w, 1 + random() * 3, 1 + random() * 2); } });
  tar.texture.wrapS = tar.texture.wrapT = RepeatWrapping; tar.texture.repeat.set((ROAD.to - ROAD.from) / 7.4, 1);
  group.add(solid(flat(ROAD.from, ROAD.to, z - half - 0.9, z + half + 0.9, 0.012), plain('#a89d7f', { roughness: 1 }), false), solid(flat(ROAD.from, ROAD.to, z - half, z + half, 0.024), new MeshStandardMaterial({ map: tar.texture, roughness: 0.92 }), false));
  const dashes: BufferGeometry[] = [flat(ROAD.from, ROAD.to, z - half + 0.2, z - half + 0.32, 0.034), flat(ROAD.from, ROAD.to, z + half - 0.32, z + half - 0.2, 0.034)], middle: BufferGeometry[] = [flat(ROAD.from, ROAD.to, z + 0.09, z + 0.2, 0.034)];
  for (let x = ROAD.from; x < ROAD.to; x += 9) middle.push(flat(x, x + 3.6, z - 0.2, z - 0.09, 0.034));
  group.add(solid(merge(dashes), plain('#e9e6da'), false), solid(merge(middle), plain('#e8b526'), false));

  /* Our own drive, and the mailbox. */
  const slab = plain('#cbc7bd', { roughness: 0.95 }), joints: Part[] = [];
  group.add(solid(merge([flat(-3.0, 6.9, 0.0, z - half - 0.2, 0.03), flat(-8.6, -7.4, 0.6, z - half - 0.4, 0.03)]), slab, false));
  for (const at of [2.7, 5.5, 8.3]) joints.push([flat(-3.0, 6.9, at - 0.02, at + 0.02, 0.036), '#9d988c']);
  joints.push([flat(1.92, 1.96, 0, z - half - 0.2, 0.036), '#9d988c']);
  group.add(solid(toy(joints), paint, false));
  const mailbox = (x: number, colour: string): Part[] => [[block(0.1, 1.1, 0.1, x, 0.55, 10.4, 0.02), '#e9e3d6'], [block(0.22, 0.2, 0.5, x, 1.16, 10.5, 0.08), colour], [block(0.02, 0.16, 0.05, x + 0.13, 1.3, 10.4, 0.006), '#e8152f']];

  /* The neighbours. */
  const lit: BufferGeometry[] = [], unlit: BufferGeometry[] = [], roofs: BufferGeometry[] = [], walls: Part[] = [];
  const bungalow = (x: number, front: number, wide: number, deep: number, wall: string, door: string, turn = 1) => {
    const at = gable(x - wide / 2, x + wide / 2, front - deep, front, 2.7, 2.7 + deep * 0.24, 'x', 0.5), porch = gable(x + turn * wide * 0.22 - 1.9, x + turn * wide * 0.22 + 1.9, front - 1, front + 1.5, 2.6, 3.5, 'z', 0.3);
    roofs.push(at.roof, porch.roof);
    walls.push([at.ends, wall], [porch.ends, '#fbf7ee'], [block(wide, 2.75, deep, x, 1.37, front - deep / 2, 0.02), wall], [block(wide + 0.04, 0.3, deep + 0.04, x, 0.15, front - deep / 2, 0.02), '#b7a98f'], [block(1.0, 2.1, 0.08, x + turn * wide * 0.22, 1.05, front + 0.02, 0.02), door], [block(3.6, 0.14, 1.6, x + turn * wide * 0.22, 0.07, front + 0.8, 0.02), '#c9c3b4'], ...[-1.6, 1.6].map((side): Part => [block(0.14, 2.6, 0.14, x + turn * wide * 0.22 + side, 1.3, front + 1.35, 0.02), '#fbf7ee']));
    [-0.34, -0.08, 0.42].forEach((share, i) => { const wx = x - turn * wide * share, w = i === 1 ? 1.1 : 1.6; walls.push([block(w + 0.2, 1.4, 0.06, wx, 1.6, front + 0.01, 0.02), '#fbf7ee']); (i === 1 ? unlit : lit).push(block(w, 1.2, 0.05, wx, 1.6, front + 0.03, 0.01)); });
    walls.push(...[-0.42, -0.2, 0.36].map((share): Part => { const r = 0.4 + random() * 0.2; return [ball(r, 0, 0, 0, 10).scale(1.3, 0.9, 0.9).translate(x - turn * wide * share, r * 0.65, front + 0.55), '#557f4b']; }));
  };
  bungalow(30, 0.5, 13, 8, '#cfdde0', '#e0a126'); bungalow(53, -1.5, 14, 8.5, '#e9d2bd', '#2f6f73', -1); bungalow(77, 0, 12.5, 8, '#d8dcc4', '#a8323e');
  bungalow(-31, 0.5, 13, 8, '#e4d9ea', '#3f6cb0', -1);
  for (const [x, colour] of [[-4.2, '#f4f5f7'], [21.5, '#3f6cb0'], [60.5, '#f4f5f7'], [68.5, '#a8323e']] as [number, string][]) walls.push(...mailbox(x, colour));
  for (const [x0, x1] of [[33.5, 37.5], [43.5, 47.5], [80.5, 84.5]]) group.add(solid(flat(x0, x1, 0, z - half - 0.2, 0.028), slab, false));
  group.add(solid(toy(walls), paint), solid(merge(roofs), plain('#7d6a5c', { side: 2, roughness: 0.95 })));
  const glassOff = new Color('#2b3c58'), glassOn = new Color('#ffcf83'), windows = [new MeshBasicMaterial(), new MeshBasicMaterial()];
  group.add(new Mesh(merge(lit), windows[0]), new Mesh(merge(unlit), windows[1]));

  /* The pasture: a white fence, hay, and cows that lie down in the evening. */
  const farm: Part[] = [];
  for (let x = 92; x <= 152; x += 3) farm.push([block(0.13, 1.35, 0.13, x, 0.67, 7.6, 0.02), '#f4f1ea']);
  for (const y of [0.42, 0.8, 1.18]) farm.push([block(60, 0.12, 0.05, 122, y, 7.66, 0.015), '#f4f1ea']);
  for (const [x, at, turn] of [[104, -9, 0.4], [110, -13, 1.2], [141, -11, 0.2]]) farm.push([rod(0.85, 1.35, 0, 0, 0, 0.85, 22).rotateX(Math.PI / 2).rotateY(turn).translate(x, 0.85, at), '#d8b668'], [rod(0.6, 1.37, 0, 0, 0, 0.6, 18).rotateX(Math.PI / 2).rotateY(turn).translate(x, 0.85, at), '#c9a457']);
  group.add(solid(toy(farm), paint));
  const herd: [number, number, number][] = [[98.5, 3.4, 0.3], [107, 0.5, 2.7], [116.5, 3.0, -0.4], [121.5, -3.5, 3.4], [130, 2.4, 0.9], [137, -2.5, 2.4], [146, 3.0, 3.0]], stand = (parts: Part[], x: number, at: number, turn: number, size = 1): Part[] => parts.map(([shape, colour]) => [shape.scale(size, size, size).rotateY(turn).translate(x, 0, at), colour]);
  morning.add(solid(toy(herd.flatMap(([x, at, turn]) => stand(cow(false), x, at, turn))), paint)); evening.add(solid(toy(herd.flatMap(([x, at, turn], i) => stand(cow(i % 3 !== 1), x + 1.4, at - 0.8, turn + 0.7))), paint));

  /* The pond, its reeds, and the cranes on the bank. */
  const shore = (grow: number) => { const outline = new CircleGeometry(1, 64).rotateX(-Math.PI / 2), p = outline.getAttribute('position'); for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), r = 1 + 0.11 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5); p.setXYZ(i, Math.cos(a) * (19 * r + grow), 0, Math.sin(a) * (9.5 * r + grow)); } outline.computeVertexNormals(); return outline.translate(179, 0, -6.5); };
  group.add(solid(shore(1.1).translate(0, 0.03, 0), plain('#b3a57c', { roughness: 1 }), false), solid(shore(0).translate(0, 0.05, 0), new MeshStandardMaterial({ color: '#3f6d86', roughness: 0.07, metalness: 0.55 }), false));
  const reeds: Part[] = [];
  for (let i = 0; i < 70; i++) { const a = random() * Math.PI * 2, x = 179 + Math.cos(a) * 19.4, at = -6.5 + Math.sin(a) * 9.9; if (at > 1.2 && x > 170 && x < 188) continue; const h = 0.9 + random() * 0.8; reeds.push([rod(0.022, h, x, h / 2, at, 0.008, 5), '#6f8f4c'], [pill(0.045, 0.16, x, h, at), '#7a5537']); }
  group.add(solid(toy(reeds), paint));
  morning.add(solid(toy([...stand(crane(false), 172.5, 4.3, -0.5, 1.12), ...stand(crane(true), 174.4, 5.2, 0.5, 1.1), ...stand(crane(false), 176.0, 4.5, 2.6, 0.72)]), paint)); evening.add(solid(toy([...stand(crane(false), 183.5, 0.6, 2.8, 1.12), ...stand(crane(false), 185.6, 0.2, 2.2, 1.1), ...stand(crane(false), 184.6, 1.4, 2.9, 0.72)]), paint));

  /* A sign for the turn to the ground. */
  const board = picture(640, 320);
  board.paint((pen, w, h) => { pen.fillStyle = '#f5ecda'; pen.fillRect(0, 0, w, h); pen.fillStyle = '#17315f'; pen.textBaseline = 'middle'; pen.font = `800 104px ${SANS}`; pen.fillText('CRICKET', 46, 112); pen.font = `650 56px ${SANS}`; pen.fillText('Today', 50, 226); pen.strokeStyle = '#e8152f'; pen.lineWidth = 24; pen.lineCap = pen.lineJoin = 'round'; pen.beginPath(); pen.moveTo(330, 226); pen.lineTo(568, 226); pen.moveTo(512, 176); pen.lineTo(568, 226); pen.lineTo(512, 276); pen.stroke(); });
  const face = new Mesh(new PlaneGeometry(1.9, 0.95), new MeshStandardMaterial({ map: board.texture, roughness: 0.9 })); face.position.set(207, 1.32, 9.98); face.rotation.y = -0.35;
  group.add(face, solid(toy([[block(1.98, 1.02, 0.06, 0, 1.32, -0.04, 0.02).rotateY(-0.35).translate(207, 0, 9.98), '#c79a5b'], ...[-0.7, 0.7].map((x): Part => [block(0.08, 1.4, 0.06, x, 0.6, -0.08, 0.01).rotateY(-0.35).translate(207, 0, 9.98), '#a87f48'])]), paint));

  /* Trees. The camera is south of the road, so the thick of them is on the north side. */
  const pines: [number, number, number?][] = [], oaks: [number, number, number?][] = [], palms: [number, number, number?][] = [[-17.6, 4.5, 0.9], [9.6, 2.2, 1], [21, -3.5], [42, 4.8, 0.9], [44.8, 3.0], [64.8, 3.2], [88, 5.5, 0.95], [158, 6.4], [201, 5.6, 1.05], [215, 8.4, 0.9]];
  const inside = (x: number, at: number) => Math.hypot(x - GROUND_AT.x, at - GROUND_AT.z) < 66 || (x > 212 && x < 312 && at > -60 && at < 12) || (x > 90 && x < 154 && at > -20 && at < 9) || (x > 154 && x < 204 && at > -20 && at < 8);
  for (let x = -80; x < 370; x += 5.4) for (let row = 0; row < 4; row++) { const px = x + (random() - 0.5) * 5, pz = -19 - row * 9 - random() * 8; if (!inside(px, pz)) (random() > 0.30 ? pines : oaks).push([px, pz, 0.95 + row * 0.09]); }
  for (const [x, at, size] of [[17.6, -7, 1.0], [41.6, -8.5, 1.05], [65.6, -9, 1.1], [89, -6, 1.1], [156, -6, 1.05], [-19.5, -8, 1.1], [206, -8, 1.0], [318, 4, 1.1], [326, -26, 1.2], [207, -30, 1.1]] as [number, number, number][]) oaks.push([x, at, size]);
  // A ring of trees around the ground, open to the south.
  for (let i = 0; i < 64; i++) { const a = -2.62 + i / 63 * 5.24, r = 74 + random() * 20; pines.push([GROUND_AT.x + Math.sin(a) * r, GROUND_AT.z - Math.cos(a) * r, 1.08 + random() * 0.3]); if (i % 3 === 0) oaks.push([GROUND_AT.x + Math.sin(a) * (r - 6), GROUND_AT.z - Math.cos(a) * (r - 6), 1.25]); }
  for (let x = -80; x < 380; x += 13) if (random() > 0.3) (random() > 0.5 ? pines : oaks).push([x + random() * 7, 46 + random() * 26, 1]);
  const keepOut = (list: [number, number, number?][]) => list.filter(([x, at]) => Math.abs(at - z) > 7);
  const farPine = pine(3, 8), farOak = oak(8, 9), full = detail >= 1;
  group.add(grove(full ? pine(3) : farPine, leaves, keepOut(pines), 4, farPine), grove(full ? oak(8) : farOak, leaves, keepOut(oaks), 5, farOak), grove(palm(12), leaves, palms, 6));
  // Tufts of grass along the verge, close to the camera, so that speed can be felt.
  const tuft = merge([0, 1, 2, 3, 4].map(i => turned([[0.05, 0], [0.004, 0.42 + (i % 3) * 0.1]], 5).rotateZ((i - 2) * 0.24).rotateY(i * 1.3).translate((i - 2) * 0.05, 0, 0))), tufts: [number, number, number?][] = [];
  for (let i = 0; i < (detail >= 1 ? 620 : 300); i++) tufts.push([-40 + random() * 270, random() > 0.42 ? z + half + 1.1 + random() ** 1.6 * 9 : z - half - 1.1 - random() * 2.4, 0.7 + random() * 0.7]);
  const blade = shaded(tuft, '#4d6f3b', '#a5bd69'); group.add(grove(blade, leaves, tufts.filter(([x, at]) => !(at < z && ((x > -4 && x < 8) || (x > 32 && x < 48) || (x > 79 && x < 86)))), 9, blade, false));

  /* Street lamps, their pools of light, and a soft halo for each. */
  const lamps = [16.5, 40, 62, 86, 154, 198], posts: Part[] = [], halos = new Float32Array(lamps.length * 3), pools: BufferGeometry[] = [];
  lamps.forEach((x, i) => { posts.push([rod(0.07, 6, x, 3, 9.9, 0.05), '#4d5566'], [pipe([[x, 5.9, 9.9], [x, 6.35, 10.3], [x, 6.4, 11.4]], 0.045, 10, 6), '#4d5566'], [block(0.26, 0.1, 0.5, x, 6.36, 11.55, 0.04), '#4d5566']); halos.set([x, 6.26, 11.55], i * 3); pools.push(new CircleGeometry(6.5, 40).rotateX(-Math.PI / 2).translate(x, 0.05, 12.6)); });
  group.add(solid(toy(posts), paint));
  const halo = new BufferGeometry(); halo.setAttribute('position', new BufferAttribute(halos, 3));
  const shine = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, uniforms: { uOn: { value: 0 }, uScale: { value: 800 } }, vertexShader: 'uniform float uScale; void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * seen; gl_PointSize = 1.9 * uScale * projectionMatrix[1][1] * 0.5 / max(0.1, -seen.z); }', fragmentShader: 'uniform float uOn; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = max(0.0, 1.0 - d); gl_FragColor = vec4(vec3(1.0, 0.80, 0.50) * uOn * (a * a * a * 0.9 + smoothstep(0.16, 0.10, d) * 2.0), 1.0); }' });
  const pool = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, uniforms: { uOn: shine.uniforms.uOn }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vUv; uniform float uOn; void main() { float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.78, 0.48) * uOn * 0.20 * pow(max(0.0, 1.0 - d), 1.6), 1.0); }' });
  const points = new Points(halo, shine); points.frustumCulled = false;
  group.add(points, new Mesh(merge(pools), pool));

  return {
    group,
    /** `night` is how dark it is, `late` whether this is the way home, `pixels` the height of the picture. */
    set(night: number, late: boolean, pixels: number) {
      morning.visible = !late; evening.visible = late;
      shine.uniforms.uOn.value = night; shine.uniforms.uScale.value = pixels;
      windows[0].color.lerpColors(glassOff, glassOn, late ? night : night * 0.15).multiplyScalar(1 + night * 0.6); windows[1].color.lerpColors(glassOff, glassOn, late ? Math.max(0, night * 1.6 - 0.9) : 0).multiplyScalar(1 + night * 0.3);
    }
  };
}
export type Road = ReturnType<typeof buildRoad>;
