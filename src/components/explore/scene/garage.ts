/**
 * Stop 5, Garage: seven doors, one for each tool. The finished ones have their lights on. The two I
 * am still building let a little work light out from under the shutter. The ribbon is the extension
 * lead: it runs along the front and into the door you open.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3
} from 'three';
import { merge, pipe, randomFrom, type Point } from '../../f1-data/scene/shapes.ts';
import { lit } from '../../f1-data/scene/world.ts';
import { box, glide, INK, paint, painted, picture, plinth, SANS, type Piece } from './kit.ts';

/** From one door to the next, in metres. */
export const BAY = 6.6;
const DOOR = 5.4, TALL = 4.7, DEEP = 7.4, FLOOR = 0.46, WIDE = BAY * 7;
const bayX = (i: number) => (i - 3) * BAY;
type Parts = [BufferGeometry, string][];

/* ------------------------------------------------------------------ what stands in each bay */

const lens = (x: number, y: number, z: number, size: number): Parts => [
  [new TorusGeometry(0.82 * size, 0.10 * size, 10, 40).translate(x, y, z), '#ffcf31'], [new CylinderGeometry(0.78 * size, 0.78 * size, 0.03, 32).rotateX(Math.PI / 2).translate(x, y, z), '#8fc2ff'],
  [pipe([[x + 0.62 * size, y - 0.62 * size, z], [x + 1.45 * size, y - 1.45 * size, z + 0.1]], 0.13 * size, 6, 10), '#e8eefb']
];
const table = (w: number, y: number, d: number): Parts => [[box(w, 0.12, d, 0, y, 0), '#7f9ad0'], ...[-1, 1].flatMap(sx => [-1, 1].map((sz): Parts[number] => [box(0.12, y, 0.12, sx * (w / 2 - 0.2), y / 2, sz * (d / 2 - 0.2)), '#4a659f']))];
const field = (x: number, y: number, z: number, r: number, men: [number, number][], tilt: number, pegs: number): Parts => {
  const lay = (shape: BufferGeometry) => shape.rotateX(tilt).translate(x, y, z);
  return [
    [lay(new CylinderGeometry(r, r, 0.10, 44)), '#1f9468'], [lay(new TorusGeometry(r, 0.05, 8, 44).rotateX(Math.PI / 2).translate(0, 0.06, 0)), '#f4f8ff'], [lay(box(r * 0.17, 0.04, r * 0.62, 0, 0.07, 0)), '#ecd9a6'],
    ...men.map(([a, d], i): Parts[number] => [lay(new SphereGeometry(pegs, 12, 9).translate(Math.sin(a) * d * r, 0.07 + pegs * 0.7, -Math.cos(a) * d * r)), i ? '#f4f8ff' : '#ffcf31'])
  ];
};
const ELEVEN: [number, number][] = [[2.95, 0.50], [0, 0.40], [0.42, 0.80], [1.25, 0.62], [1.72, 0.86], [2.35, 0.84], [3.7, 0.80], [4.25, 0.56], [4.85, 0.84], [5.35, 0.52], [5.9, 0.82]];

const THINGS: (() => Parts)[] = [
  // Regulatory Lens: a pile of filings and something to read them with.
  () => [...table(3.4, 1.05, 1.7), ...Array.from({ length: 11 }, (_, i): Parts[number] => [box(1.35, 0.075, 0.98).rotateY(Math.sin(i * 2.3) * 0.16).translate(-0.62 + Math.sin(i * 1.7) * 0.05, 1.16 + i * 0.085, 0), i % 3 ? '#f4f0e4' : '#cfdcf5']), ...lens(0.72, 2.35, 0.35, 1)],
  // Captains View: a small ground with eleven pegs.
  () => [...field(0, 2.25, 0, 1.95, ELEVEN, 0.98, 0.13), [box(0.22, 1.5, 0.22, 0, 0.75, -0.5), '#4a659f'], [box(1.7, 0.14, 1.1, 0, 0.07, -0.4), '#4a659f']],
  // Fielding Style Playbook: the same ground on two pages, set differently.
  () => [
    ...[-1, 1].flatMap((side): Parts => [[box(1.95, 2.7, 0.10, side * 0.98, 0, 0).rotateY(-side * 0.22).translate(0, 2.25, 0), '#f4ecd8'], [box(2.08, 2.84, 0.06, side * 1.03, 0, -0.09).rotateY(-side * 0.22).translate(0, 2.25, 0), '#b02a45']]),
    ...field(-0.98, 2.35, 0.36, 0.74, ELEVEN.map(([a, d]) => [a, d * 0.62]), 1.42, 0.065), ...field(0.98, 2.35, 0.36, 0.74, ELEVEN.map(([a, d]) => [a + 0.2, Math.min(0.9, d * 1.12)]), 1.42, 0.065),
    [box(2.6, 0.12, 0.9, 0, 0.82, 0.1), '#7f9ad0'], [box(0.2, 0.8, 0.2, 0, 0.4, 0), '#4a659f'], [box(1.6, 0.1, 1.0, 0, 0.05, 0), '#4a659f']
  ],
  // Worldview: the globe itself turns, so only its stand is here.
  () => [[new CylinderGeometry(0.75, 0.9, 0.16, 28).translate(0, 0.08, 0), '#c9a24a'], [new CylinderGeometry(0.09, 0.12, 0.7, 12).translate(0, 0.45, 0), '#c9a24a'], [new TorusGeometry(1.62, 0.07, 8, 44, Math.PI * 1.1).rotateZ(-Math.PI * 0.62).translate(0, 2.35, 0), '#e2bd62']],
  // CAIA Knowledge Hub: the books you study from.
  () => [
    ...([[2.7, 0.42, '#2c6fd6'], [2.4, 0.36, '#e9b93a'], [2.55, 0.46, '#a8324e'], [2.1, 0.34, '#2a9a78']] as const).reduce<{ y: number; parts: Parts }>((pile, [w, h, colour], i) => { const turn = [0.05, -0.12, 0.08, -0.04][i]; pile.parts.push([box(w, h, 1.7).rotateY(turn).translate(0, pile.y + h / 2, 0), colour], [box(w - 0.12, h - 0.12, 1.62).rotateY(turn).translate(0.10, pile.y + h / 2, 0.06), '#f4ecd8']); pile.y += h; return pile; }, { y: 0.05, parts: [] }).parts,
    [box(0.42, 1.7, 1.25).rotateZ(0.02).translate(-0.62, 2.48, 0), '#5b46b8'], [box(0.36, 1.5, 1.2).translate(-0.18, 2.38, 0), '#e2e9fa'], [box(0.40, 1.62, 1.25).rotateZ(-0.16).translate(0.36, 2.42, 0), '#2c6fd6']
  ],
  // ADV Screener: three bars to compare, one of them still on the way up, and a ladder.
  () => [
    [box(0.72, 1.2, 0.72, -1.55, 0.6, 0), '#6fa4ff'], [box(0.72, 2.1, 0.72, -0.55, 1.05, 0), '#6fa4ff'], ...[0, 1, 2, 3].map((i): Parts[number] => [box(0.72, 0.52, 0.72, 0.45, 0.28 + i * 0.66, 0), i < 2 ? '#6fa4ff' : '#ffcf31']),
    ...[-1, 1].flatMap((side): Parts => [[pipe([[1.7 + side * 0.36, 0, 0.75], [1.7 + side * 0.26, 3.1, 0]], 0.05, 6, 7), '#e8eefb'], [pipe([[1.7 + side * 0.36, 0, -0.85], [1.7 + side * 0.26, 3.1, 0]], 0.04, 6, 7), '#9fb2d8']]), ...Array.from({ length: 6 }, (_, i): Parts[number] => [box(0.66 - i * 0.02, 0.06, 0.16, 1.7, 0.45 + i * 0.48, 0.64 - i * 0.116), '#e8eefb'])
  ],
  // Manager Search: name cards on a trestle, and one that has been found.
  () => [
    [box(4.0, 0.12, 1.0, 0, 1.25, 0), '#b98a4b'], ...[-1.4, 1.4].flatMap((x): Parts => [-1, 1].flatMap((side): Parts => [[pipe([[x + side * 0.38, 0, 0.42], [x, 1.2, 0.1]], 0.05, 5, 6), '#ffcf31'], [pipe([[x + side * 0.38, 0, -0.42], [x, 1.2, -0.1]], 0.05, 5, 6), '#ffcf31']])),
    ...Array.from({ length: 6 }, (_, i): Parts[number] => [box(0.52, 0.72, 0.05).rotateX(-0.2).translate(-1.6 + i * 0.64, i === 3 ? 2.05 : 1.72, 0), i === 3 ? '#ffcf31' : '#dfe8fb']), ...lens(0.32, 2.12, 0.42, 0.66)
  ]
];

/** A globe with a few pieces of land, not an exact one. */
function globe() {
  const r = 1.34, land = (from: number, wide: number, top: number, tall: number): Parts[number] => [new SphereGeometry(r + 0.035, 14, 10, from, wide, top, tall), '#45c08f'];
  return painted([
    [new SphereGeometry(r, 40, 28), '#2b66d4'], land(0.2, 0.9, 0.62, 0.55), land(0.55, 0.45, 1.17, 0.35), land(0.85, 0.55, 1.55, 0.75), land(2.5, 1.0, 0.95, 0.85), land(2.75, 0.5, 1.8, 0.45), land(2.4, 2.1, 0.45, 0.55), land(3.7, 0.9, 0.98, 0.4), land(4.7, 0.6, 1.85, 0.4),
    ...[0, 1, 2].map((i): Parts[number] => [new TorusGeometry(r + 0.02, 0.012, 5, 60).rotateY(i * Math.PI / 3), '#a9cbff']), ...[-0.55, 0, 0.55].map((y): Parts[number] => [new TorusGeometry(Math.sqrt(r * r - y * y * r * r) + 0.02, 0.012, 5, 60).rotateX(Math.PI / 2).translate(0, y * r, 0), '#a9cbff'])
  ]);
}

/* ------------------------------------------------------------------ flat faces whose light changes */

/** A set of flat faces, each belonging to a bay, that can be made brighter or darker together. */
function panes() {
  const at: number[] = [], uv: number[] = [], tone: number[] = [], bay: number[] = [], index: number[] = [];
  let shape: BufferGeometry;
  return {
    /** Corners in the order bottom left, bottom right, top right, top left, with a tone for each. */
    add(which: number, corners: Point[], [u0, v0, u1, v1]: number[], tones: number[]) {
      const n = at.length / 3;
      corners.forEach(p => at.push(...p));
      uv.push(u0, v0, u1, v0, u1, v1, u0, v1); tone.push(...tones); bay.push(which, which, which, which);
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    },
    build() {
      shape = new BufferGeometry();
      shape.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
      shape.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
      shape.setAttribute('color', new BufferAttribute(new Float32Array(at.length), 3));
      shape.setIndex(index);
      shape.computeVertexNormals();
      return shape;
    },
    light(colours: Color[]) {
      const colour = shape.getAttribute('color');
      tone.forEach((t, i) => { const c = colours[bay[i]]; colour.setXYZ(i, c.r * t, c.g * t, c.b * t); });
      colour.needsUpdate = true;
    },
    /** Slide the picture on the faces of one bay up or down. */
    slide(which: number, from: number, to: number) { const place = shape.getAttribute('uv'); bay.forEach((b, i) => { if (b === which) place.setY(i, i % 4 < 2 ? from : to); }); place.needsUpdate = true; }
  };
}

/* ------------------------------------------------------------------ the row of garages */

export function buildGarage(names: string[], live: boolean[]): Piece {
  const group = new Group(), random = randomFrom(31), count = names.length;
  group.add(plinth(WIDE + 5, DEEP + 8, 0, -1.4));

  const gable = (x: number) => {
    const w = BAY / 2, h = 1.75, z0 = 0.32, z1 = -DEEP - 0.2, y = FLOOR + TALL + 1.9, p: Point[] = [[x - w, y, z0], [x + w, y, z0], [x, y + h, z0], [x - w, y, z1], [x + w, y, z1], [x, y + h, z1]];
    const shape = new BufferGeometry();
    shape.setAttribute('position', new BufferAttribute(new Float32Array([[0, 1, 2], [4, 3, 5], [1, 4, 5], [1, 5, 2], [3, 0, 2], [3, 2, 5]].flatMap(face => face.flatMap(i => p[i]))), 3));
    shape.computeVertexNormals();
    return shape;
  };
  group.add(new Mesh(painted([
    ...Array.from({ length: 8 }, (_, i): Parts => [[box(BAY - DOOR, TALL, 0.8, (i - 3.5) * BAY, FLOOR + TALL / 2, -0.2), '#28478f'], [box(0.24, TALL, DEEP, (i - 3.5) * BAY, FLOOR + TALL / 2, -DEEP / 2), '#1a3270']]).flat(),
    [box(WIDE + 1.2, 1.9, DEEP + 0.5, 0, FLOOR + TALL + 0.95, -DEEP / 2 + 0.05), '#1c3672'], [box(WIDE + 1.2, TALL, 0.3, 0, FLOOR + TALL / 2, -DEEP - 0.1), '#142a5c'],
    ...Array.from({ length: count }, (_, i): Parts[number] => [gable(bayX(i)), i % 2 ? '#2a4c9c' : '#234186'])
  ]), paint({ roughness: 0.75 })));
  group.add(new Mesh(box(WIDE + 1.4, 0.10, 0.10, 0, FLOOR + TALL + 1.92, 0.34), lit(INK.edge, 1.5)));

  // The inside of each bay: a back wall with shelves, side walls and a floor, all lit by one lamp.
  const walls = picture(256 * count, 320);
  walls.paint((pen, w, h) => {
    pen.fillStyle = '#ffffff'; pen.fillRect(0, 0, w, h);
    for (let i = 0; i < count; i++) {
      pen.save(); pen.translate(i * 256, 0);
      const light = pen.createRadialGradient(128, 14, 10, 128, 40, 330); light.addColorStop(0, '#ffffff'); light.addColorStop(0.35, '#b9cdf3'); light.addColorStop(1, '#33508f');
      pen.fillStyle = light; pen.fillRect(0, 0, 256, 296);
      pen.fillStyle = 'rgba(16,32,74,.38)'; for (let x = 14; x < 246; x += 14) for (let y = 26; y < 128; y += 14) { pen.beginPath(); pen.arc(x, y, 1.6, 0, 7); pen.fill(); }
      pen.fillStyle = 'rgba(20,38,86,.85)'; pen.fillRect(8, 150, 74, 7); pen.fillRect(176, 150, 72, 7); pen.fillRect(8, 214, 60, 7); pen.fillRect(190, 214, 58, 7);
      for (const [x, y, room] of [[12, 150, 62], [180, 150, 60], [12, 214, 48], [194, 214, 46]]) for (let at = 0; at < room - 10;) { const bw = 7 + random() * 13, bh = 12 + random() * 26; pen.fillStyle = ['#e2b04a', '#c8405a', '#4f86e6', '#e8eefb', '#3aa583', '#23407e'][Math.floor(random() * 6)]; pen.globalAlpha = 0.85; pen.fillRect(x + at, y - bh, bw, bh); pen.globalAlpha = 1; at += bw + 2; }
      pen.restore();
    }
  });
  const rooms = panes(), pools = panes(), doors = panes(), lamps = panes(), plain = [0.01, 0.01, 0.012, 0.012];
  for (let i = 0; i < count; i++) {
    const x = bayX(i), l = x - BAY / 2 + 0.13, r = x + BAY / 2 - 0.13, back = -DEEP + 0.1, top = FLOOR + TALL, edge = 0.4 / 320;
    rooms.add(i, [[l, FLOOR, back], [r, FLOOR, back], [r, top, back], [l, top, back]], [i / count + 0.002, 24 / 320 + edge, (i + 1) / count - 0.002, 1], [1, 1, 1, 1]);
    rooms.add(i, [[l, FLOOR, -0.2], [l, FLOOR, back], [l, top, back], [l, top, -0.2]], plain, [0.16, 0.30, 0.55, 0.40]);
    rooms.add(i, [[r, FLOOR, back], [r, FLOOR, -0.2], [r, top, -0.2], [r, top, back]], plain, [0.30, 0.16, 0.40, 0.55]);
    rooms.add(i, [[l, FLOOR + 0.02, 0.1], [r, FLOOR + 0.02, 0.1], [r, FLOOR + 0.02, back], [l, FLOOR + 0.02, back]], plain, [0.42, 0.42, 0.26, 0.26]);
    lamps.add(i, [[x - 1.9, top - 0.14, -1.6], [x + 1.9, top - 0.14, -1.6], [x + 1.9, top - 0.03, -1.5], [x - 1.9, top - 0.03, -1.5]], plain, [2, 2, 2, 2]);
    pools.add(i, [[x - DOOR * 0.72, FLOOR + 0.03, 2.55], [x + DOOR * 0.72, FLOOR + 0.03, 2.55], [x + DOOR * 0.5, FLOOR + 0.03, 0.25], [x - DOOR * 0.5, FLOOR + 0.03, 0.25]], plain, [0.03, 0.03, 0.5, 0.5]);
    pools.add(i, [[x - DOOR * 1.15, 0.05, 11.5], [x + DOOR * 1.15, 0.05, 11.5], [x + DOOR * 0.76, 0.05, 3.5], [x - DOOR * 0.76, 0.05, 3.5]], plain, [0, 0, 0.13, 0.13]);
    doors.add(i, [[x - DOOR / 2, FLOOR, -0.12], [x + DOOR / 2, FLOOR, -0.12], [x + DOOR / 2, top, -0.12], [x - DOOR / 2, top, -0.12]], [0, 0.5, 1, 1], [1, 1, 1, 1]);
  }
  const room = new MeshBasicMaterial({ map: walls.texture, vertexColors: true, side: DoubleSide, toneMapped: false }), bright = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }), glow = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false });
  group.add(new Mesh(rooms.build(), room), new Mesh(lamps.build(), bright), new Mesh(pools.build(), glow));

  // A shutter is one picture, half slats and half nothing, that slides up over the door.
  const slats = picture(256, 512);
  slats.paint(pen => {
    pen.clearRect(0, 0, 256, 512);
    for (let y = 0; y < 256; y += 16) { const slat = pen.createLinearGradient(0, y, 0, y + 16); slat.addColorStop(0, '#a9bfe8'); slat.addColorStop(0.5, '#7b97cf'); slat.addColorStop(1, '#3d5894'); pen.fillStyle = slat; pen.fillRect(0, y, 256, 16); }
    pen.fillStyle = '#ffcf31'; pen.fillRect(0, 244, 256, 12); pen.fillStyle = '#16244a'; for (let x = -8; x < 256; x += 26) { pen.beginPath(); pen.moveTo(x, 256); pen.lineTo(x + 12, 244); pen.lineTo(x + 24, 244); pen.lineTo(x + 12, 256); pen.fill(); }
  });
  const shutters = new Mesh(doors.build(), new MeshStandardMaterial({ map: slats.texture, alphaTest: 0.5, vertexColors: true, roughness: 0.6, metalness: 0.15, side: DoubleSide }));
  doors.light(names.map(() => new Color(1, 1, 1)));
  group.add(shutters);

  const boards = picture(2048, 120);
  boards.paint((pen, w, h) => {
    names.forEach((name, i) => {
      const cell = w / count, x = i * cell;
      pen.fillStyle = '#0a1738'; pen.beginPath(); pen.roundRect(x + 14, 12, cell - 28, h - 24, 16); pen.fill();
      pen.strokeStyle = live[i] ? 'rgba(143,188,255,.75)' : 'rgba(255,207,49,.75)'; pen.lineWidth = 3; pen.stroke();
      pen.textAlign = 'left'; pen.textBaseline = 'middle';
      let size = 43; const font = () => { pen.font = `700 ${size}px ${SANS}`; }; font();
      while (pen.measureText(name).width > cell - 82) { size--; font(); }
      const long = pen.measureText(name).width, from = x + (cell - long - 26) / 2;
      pen.fillStyle = live[i] ? '#46e39a' : INK.yellow; pen.beginPath(); pen.arc(from + 6, h / 2, 8.5, 0, 7); pen.fill();
      pen.fillStyle = '#f4f8ff'; pen.fillText(name, from + 26, h / 2 + 2);
    });
  });
  group.add(new Mesh(new PlaneGeometry(WIDE, WIDE * 120 / 2048).translate(0, FLOOR + TALL + 0.98, 0.34), new MeshBasicMaterial({ map: boards.texture, transparent: true, toneMapped: false })));

  const stand = (shape: BufferGeometry, i: number) => shape.translate(bayX(i), FLOOR, -3.7);
  group.add(new Mesh(merge(THINGS.slice(0, count).map((make, i) => stand(painted(make()), i))), paint({ roughness: 0.6 })));
  const world = new Mesh(globe(), paint({ roughness: 0.55 }));
  world.position.set(bayX(3), FLOOR + 2.35, -3.7);
  world.rotation.z = 0.35;
  group.add(world);

  let chosen = 0;
  const open = live.map(() => 0), warm = new Color('#fff0d2'), amber = new Color('#ffb863'), light = names.map(() => new Color()), spill = names.map(() => new Color());
  let settled = false;
  return {
    group, onMap: { size: 2.7, turn: true }, top: new Vector3(0, FLOOR + TALL + 4.4, 0),
    ribbon(choice) {
      const x = bayX(Math.max(0, choice)), out: Point = [0, 0, 1], low = Math.max(-28, x - 8), high = Math.min(28, x + 8), left = x - DOOR / 2 + 0.42, right = x + DOOR / 2 - 0.42, y = FLOOR + 0.34;
      return [
        { at: [-41, 2.9, 19], face: [0.2, 0.5, 0.8], s: 0, half: 0.6, loose: 0.8, every: 1.6 }, { at: [-32, 1.3, 7.5], face: [0, 0.8, 0.6], s: 0, half: 0.55, loose: 0.2, every: 1.2 }, { at: [low, y, 4.0], face: [0, 0.9, 0.4], s: 0, half: 0.42, every: 1 },
        { at: [left - 1.5, y, 2.6], face: [0, 0.7, 0.7], s: 0, half: 0.34, every: 0.4 }, { at: [left - 0.1, y + 0.35, 0.55], face: [0.2, 0.2, 1], s: 0, half: 0.30, every: 0.25 }, { at: [left, FLOOR + TALL * 0.5, 0.25], face: out, s: 0, half: 0.28, every: 0.5 },
        { at: [left + 0.3, FLOOR + TALL - 0.55, 0.25], face: out, s: 0, half: 0.28, every: 0.2 }, { at: [x, FLOOR + TALL - 0.28, 0.25], face: out, s: 0, half: 0.28, every: 0.5 }, { at: [right - 0.3, FLOOR + TALL - 0.55, 0.25], face: out, s: 0, half: 0.28, every: 0.2 },
        { at: [right, FLOOR + TALL * 0.5, 0.25], face: out, s: 0, half: 0.28, every: 0.5 }, { at: [right + 0.1, y + 0.35, 0.55], face: [-0.2, 0.2, 1], s: 0, half: 0.30, every: 0.25 }, { at: [right + 1.5, y, 2.6], face: [0, 0.7, 0.7], s: 0, half: 0.34, every: 0.4 },
        { at: [high, y, 4.0], face: [0, 0.9, 0.4], s: 0, half: 0.42, every: 1 }, { at: [32, 1.3, 7.5], face: [0, 0.8, 0.6], s: 0, half: 0.55, loose: 0.2, every: 1.2 }, { at: [41, 2.9, 19], face: [-0.2, 0.5, 0.8], s: 0, half: 0.6, loose: 0.8, every: 1.6 }
      ];
    },
    choose(index) { chosen = Math.max(0, index); settled = false; },
    update({ time, dt, still, here }) {
      if (here && !still) world.rotation.y = time * 0.35;
      let moving = !settled;
      open.forEach((value, i) => {
        const goal = here ? i === chosen ? live[i] ? 1 : 0.62 : live[i] ? 0.34 : 0.10 : live[i] ? 0.8 : 0.3, next = glide(value, goal, 3.4, dt, still);
        if (Math.abs(next - value) > 5e-4) { open[i] = next; moving = true; }
        doors.slide(i, 0.5 - open[i] * 0.5, 1 - open[i] * 0.5);
      });
      if (!moving) return;
      settled = open.every((value, i) => Math.abs(value - (here ? i === chosen ? live[i] ? 1 : 0.62 : live[i] ? 0.34 : 0.10 : live[i] ? 0.8 : 0.3)) < 2e-3);
      open.forEach((value, i) => { light[i].copy(live[i] ? warm : amber).multiplyScalar(0.34 + value * 0.72); spill[i].copy(live[i] ? warm : amber).multiplyScalar(0.12 + value * 0.95); });
      rooms.light(light); lamps.light(light); pools.light(spill);
    }
  };
}
