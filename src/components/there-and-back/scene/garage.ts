/**
 * Home. The door opens on a wall with seven things on it, and at the end of the day it closes on the
 * same wall. Both garage scenes run on the same clock, one of them backwards.
 *
 * The room is 6.2 m wide and deep. The door is at z = 0 and opens to the south, towards the camera.
 */
import { Color, Euler, Group, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, Quaternion, SpotLight, Vector3 } from 'three';
import { picture, SANS } from '../../explore/scene/kit.ts';
import { AWAY, between, blend, clamp, gently, HOME, leaves, returns, type Timeline } from '../clock.ts';
import { days, THINGS } from '../story.ts';
import { between2, pose, walk, type Nafi, type Pose } from './nafi.ts';
import { buildThings } from './things.ts';
import { ball, block, gable, matte, merge, pill, pipe, plain, rod, solid, toy, turned, type Part, type Point } from './toy.ts';

/** The board on the back wall: its middle, and its size. */
const BOARD = { x: 0.72, y: 1.60, z: -6.10, width: 3.26, height: 1.36, shift: -0.21 }, BAG = { x: -0.28, y: 0.44, z: -3.72 }, STANDS: Point = [-0.92, 0, -4.16];
/** Where the car waits, tail towards the garage, and which way it is turned. */
export const DRIVEWAY = { x: 4.35, z: 5.0, turn: 0.36 };
/** The opening of the boot. In its own directions, the garage is at -z and the camera at +z. */
export const BOOT = { x: DRIVEWAY.x - Math.sin(DRIVEWAY.turn) * 2.25, y: 0.62, z: DRIVEWAY.z - Math.cos(DRIVEWAY.turn) * 2.25 };
export const fromBoot = (x: number, z: number): [x: number, z: number] => { const c = Math.cos(DRIVEWAY.turn), s = Math.sin(DRIVEWAY.turn); return [BOOT.x + x * c + z * s, BOOT.z - x * s + z * c]; };
const BENCH = { x: 2.55, y: 0.92, z: -3.3 }, BOOK = { x: 2.42, y: 0.945, z: -3.05, turn: -Math.PI / 2 };

/* ------------------------------------------------------------------ writing by hand */

const SIGNS: Record<string, number[][][]> = {
  1: [[[0.3, 0.32], [0.55, 0.04], [0.53, 1.36]]], 2: [[[0.14, 0.32], [0.40, 0.03], [0.80, 0.24], [0.62, 0.72], [0.10, 1.34], [0.92, 1.30]]],
  3: [[[0.15, 0.2], [0.46, 0.02], [0.80, 0.24], [0.66, 0.54], [0.40, 0.63], [0.80, 0.80], [0.84, 1.14], [0.48, 1.38], [0.08, 1.20]]], 4: [[[0.60, 0.02], [0.08, 0.92], [0.95, 0.88]], [[0.70, 0.46], [0.64, 1.38]]],
  5: [[[0.24, 0.07], [0.18, 0.60], [0.50, 0.50], [0.86, 0.80], [0.74, 1.22], [0.40, 1.38], [0.08, 1.22]], [[0.24, 0.07], [0.82, 0.02]]], 6: [[[0.74, 0.06], [0.30, 0.50], [0.12, 1.02], [0.42, 1.38], [0.82, 1.10], [0.58, 0.74], [0.18, 0.94]]],
  8: [[[0.76, 0.24], [0.46, 0.02], [0.18, 0.28], [0.50, 0.62], [0.86, 1.04], [0.50, 1.38], [0.12, 1.06], [0.52, 0.62], [0.78, 0.26]]], 0: [[[0.52, 0.02], [0.12, 0.50], [0.16, 1.10], [0.50, 1.38], [0.86, 1.02], [0.82, 0.38], [0.50, 0.02]]],
  '*': [[[0.3, 0.05], [0.7, 0.50]], [[0.72, 0.06], [0.28, 0.48]], [[0.5, 0.0], [0.5, 0.56]]]
};
/** The strokes of some handwritten figures, smoothed, as points on the page. */
function strokes(text: string, x: number, y: number, size: number) {
  const out: [number, number][][] = [];
  [...text].forEach((sign, i) => (SIGNS[sign] ?? []).forEach(line => {
    const p = line.map(([a, b]): [number, number] => [x + (i * 0.86 + a * 0.72 - b * 0.10) * size, y + b * size * 0.72]), smooth: [number, number][] = [];
    for (let k = 0; k < p.length - 1; k++) for (let s = 0; s < 12; s++) {
      const [p0, p1, p2, p3] = [p[Math.max(0, k - 1)], p[k], p[k + 1], p[Math.min(p.length - 1, k + 2)]], t = s / 12, u = p.length > 3 ? 1 : 0;
      smooth.push([0, 1].map(d => u ? 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t ** 3) : p1[d] + (p2[d] - p1[d]) * t) as [number, number]);
    }
    smooth.push(p[p.length - 1]);
    out.push(smooth);
  }));
  return out;
}

/* ------------------------------------------------------------------ the room */

export function buildGarage(timeline: Timeline) {
  const { day } = timeline, june = day.id === 'june', group = new Group(), room = new Group(), house = new Group();
  group.add(room, house);
  const paint = matte(), satin = matte({ roughness: 0.55 });

  /* Walls, floor and ceiling, with the opening for the door. */
  const floor = plain('#ffffff', { roughness: 0.62 });
  room.add(solid(new PlaneGeometry(6.2, 6.4).rotateX(-Math.PI / 2).translate(0, 0.02, -3.1), floor, false));
  room.add(solid(toy([
    [block(6.5, 2.9, 0.12, 0, 1.45, -6.26, 0.01), '#33477a'], [block(0.12, 2.9, 6.3, -3.16, 1.45, -3.15, 0.01), '#d9d2c3'], [block(0.12, 2.9, 6.3, 3.16, 1.45, -3.15, 0.01), '#d9d2c3'],
    [block(6.5, 0.1, 6.4, 0, 2.86, -3.2, 0.01), '#a39d90'], [block(6.2, 0.12, 0.03, 0, 0.08, -6.185, 0.01), '#22315a'],
    [block(0.03, 0.12, 6.1, -3.085, 0.08, -3.1, 0.01), '#b9b2a2'], [block(0.03, 0.12, 6.1, 3.085, 0.08, -3.1, 0.01), '#b9b2a2']
  ]), paint));

  /* The board, with an outline for each thing. The outlines are the shadows of the things themselves. */
  const things = buildThings(day), scale = 2048 / BOARD.width, board = picture(2048, Math.round(BOARD.height * scale));
  const mask = document.createElement('canvas'), tint = document.createElement('canvas');
  for (const canvas of [mask, tint]) { canvas.width = board.width; canvas.height = board.height; }
  const onBoard = (x: number, y: number) => [(x - BOARD.shift + BOARD.width / 2) * scale, (BOARD.height / 2 - y) * scale];
  const m = mask.getContext('2d')!, t2 = tint.getContext('2d')!;
  m.beginPath();
  for (const { shape, place } of things) {
    const p = shape.getAttribute('position'), index = shape.getIndex();
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => { const n = index.getX(i + k); return onBoard(place[0] + p.getX(n), place[1] + p.getY(n)); });
      const turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(turn) < 0.4) continue;
      m.moveTo(a[0], a[1]);
      if (turn > 0) { m.lineTo(b[0], b[1]); m.lineTo(c[0], c[1]); } else { m.lineTo(c[0], c[1]); m.lineTo(b[0], b[1]); }
      m.closePath();
    }
  }
  m.fill();
  const stamp = (colour: string, grow: number) => {
    t2.globalCompositeOperation = 'source-over'; t2.clearRect(0, 0, tint.width, tint.height);
    for (let i = 0; i < (grow ? 20 : 1); i++) t2.drawImage(mask, Math.cos(i / 20 * Math.PI * 2) * grow, Math.sin(i / 20 * Math.PI * 2) * grow);
    t2.globalCompositeOperation = 'source-in'; t2.fillStyle = colour; t2.fillRect(0, 0, tint.width, tint.height);
    return tint;
  };
  board.paint((pen, w, h) => {
    pen.fillStyle = '#1d3266'; pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(6,14,34,.55)';
    for (let x = 32; x < w; x += 32) for (let y = 32; y < h; y += 32) { pen.beginPath(); pen.arc(x, y, 3.4, 0, 7); pen.fill(); }
    pen.drawImage(stamp('#ffcf31', 9), 0, 0);
    pen.drawImage(stamp('#13234c', 2.5), 0, 0);
    pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillStyle = '#cfdaee'; pen.font = `650 34px ${SANS}`;
    things.forEach(({ place }, i) => { const [x] = onBoard(place[0], 0), under = [-0.56, -0.40, -0.56, 0.03, -0.44, -0.44, 0.02][i]; pen.fillText(THINGS[i], x + (i === 5 ? 12 : 0), onBoard(0, under)[1]); });
  });
  const panel = new Mesh(new PlaneGeometry(BOARD.width, BOARD.height), new MeshStandardMaterial({ map: board.texture, roughness: 0.9 }));
  panel.receiveShadow = true; panel.position.set(BOARD.x + BOARD.shift, BOARD.y, BOARD.z + 0.003);
  const w = BOARD.width / 2, h = BOARD.height / 2, bx = BOARD.x + BOARD.shift;
  room.add(panel, solid(toy([[block(BOARD.width + 0.09, 0.05, 0.05, bx, BOARD.y + h + 0.02, BOARD.z, 0.01), '#e6d3a8'], [block(BOARD.width + 0.09, 0.05, 0.05, bx, BOARD.y - h - 0.02, BOARD.z, 0.01), '#e6d3a8'], [block(0.05, BOARD.height, 0.05, bx - w - 0.02, BOARD.y, BOARD.z, 0.01), '#e6d3a8'], [block(0.05, BOARD.height, 0.05, bx + w + 0.02, BOARD.y, BOARD.z, 0.01), '#e6d3a8']]), paint));

  /* A calendar with the Sunday ringed, and the sign for the 66 km between home and school. */
  const sheet = picture(512, 640), [year, month, date] = day.iso.split('-').map(Number), first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(), count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  sheet.paint((pen, cw, ch) => {
    pen.fillStyle = '#f7f1e3'; pen.fillRect(0, 0, cw, ch); pen.fillStyle = '#e8152f'; pen.fillRect(0, 0, cw, 128);
    pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillStyle = '#fff'; pen.font = `800 74px ${SANS}`; pen.fillText(day.name.split(' ')[0], cw / 2, 68);
    pen.font = `650 27px ${SANS}`; 'SMTWTFS'.split('').forEach((letter, i) => { pen.fillStyle = i ? '#7c8294' : '#e8152f'; pen.fillText(letter, 52 + i * 68, 168); });
    for (let d = 1; d <= count; d++) {
      const at = first + d - 1, x = 52 + (at % 7) * 68, y = 226 + Math.floor(at / 7) * 74;
      pen.fillStyle = at % 7 ? '#25304d' : '#e8152f'; pen.font = `600 36px ${SANS}`; pen.fillText(String(d), x, y);
      if (d === date) { pen.strokeStyle = '#1d4fd0'; pen.lineWidth = 7; pen.lineCap = 'round'; pen.beginPath(); pen.ellipse(x, y - 2, 35, 32, -0.3, 0.5, 6.9); pen.stroke(); }
    }
  });
  const sign = picture(640, 256);
  sign.paint((pen, cw, ch) => { pen.fillStyle = '#ffcf31'; pen.fillRect(0, 0, cw, ch); pen.strokeStyle = '#17203a'; pen.lineWidth = 12; pen.strokeRect(16, 16, cw - 32, ch - 32); pen.fillStyle = '#17203a'; pen.textBaseline = 'middle'; pen.textAlign = 'left'; pen.font = `800 82px ${SANS}`; pen.fillText('Rangpur', 48, 104); pen.font = `700 62px ${SANS}`; pen.fillText('66 km', 48, 188); pen.lineWidth = 16; pen.lineCap = pen.lineJoin = 'round'; pen.beginPath(); pen.moveTo(430, 178); pen.lineTo(574, 178); pen.moveTo(536, 142); pen.lineTo(574, 178); pen.lineTo(536, 214); pen.stroke(); });
  const hung = (texture: unknown, wide: number, high: number, x: number, y: number) => { const mesh = new Mesh(new PlaneGeometry(wide, high), new MeshStandardMaterial({ map: texture, roughness: 0.85 })); mesh.position.set(x, y, -6.17); mesh.receiveShadow = true; room.add(mesh); };
  hung(sheet.texture, 0.52, 0.65, -1.98, 1.72); hung(sign.texture, 0.80, 0.32, -1.98, 2.36);

  /* Things that make it a garage. */
  const stuff: Part[] = [
    // The trolley under the bag.
    [block(1.16, 0.05, 0.52, BAG.x, 0.40, BAG.z, 0.02), '#c79a5b'], ...[-0.5, 0.5].flatMap((x): Part[] => [[block(0.05, 0.32, 0.46, BAG.x + x, 0.22, BAG.z, 0.012), '#a87f48'], ...[-0.17, 0.17].map((z): Part => [rod(0.05, 0.03, 0, 0, 0, 0.05, 16).rotateZ(Math.PI / 2).translate(BAG.x + x, 0.05, BAG.z + z), '#20242e'])]),
    // The bench along the right wall, with a shelf above it.
    [block(0.92, 0.06, 2.7, BENCH.x + 0.08, BENCH.y - 0.03, BENCH.z, 0.015), '#d3a868'], ...[-1.25, 1.25].flatMap((z): Part[] => [[block(0.07, 0.86, 0.07, BENCH.x - 0.3, 0.45, BENCH.z + z, 0.01), '#a87f48'], [block(0.07, 0.86, 0.07, BENCH.x + 0.45, 0.45, BENCH.z + z, 0.01), '#a87f48']]), [block(0.8, 0.04, 2.5, BENCH.x + 0.1, 0.25, BENCH.z, 0.01), '#b98d52'],
    [block(0.34, 0.035, 2.2, 2.92, 1.72, BENCH.z, 0.01), '#d3a868'], [block(0.26, 0.24, 0.42, 2.92, 1.86, -4.05, 0.02), '#c96a3c'], [block(0.26, 0.2, 0.5, 2.92, 1.84, -3.35, 0.02), '#3f6cb0'], [block(0.24, 0.3, 0.3, 2.92, 1.89, -2.6, 0.02), '#5a9c7a'],
    [block(0.5, 0.36, 0.6, 2.62, 0.45, -3.9, 0.03), '#3f6cb0'], [block(0.5, 0.3, 0.5, 2.62, 0.42, -2.7, 0.03), '#c96a3c'],
    // A bowl of old balls, a mug, and the lamp that lights the book.
    [turned([[0.0, 0.0], [0.09, 0.0], [0.15, 0.07], [0.155, 0.085], [0.14, 0.08], [0.085, 0.015], [0, 0.012]]).translate(2.72, BENCH.y, -4.15), '#e9e3d6'], ...([[2.70, 0.06, -4.18], [2.77, 0.06, -4.10], [2.66, 0.065, -4.09], [2.72, 0.115, -4.13]] as Point[]).map(([x, y, z], i): Part => [ball(0.036, x, BENCH.y + y, z, 12), i === 1 ? '#f1ece0' : '#a51e2c']),
    [rod(0.045, 0.1, 2.86, BENCH.y + 0.05, -2.5, 0.048, 18), '#e8152f'], [rod(0.07, 0.025, 2.86, BENCH.y + 0.0125, -3.42, 0.07, 18), '#1b2c5a'], [pipe([[2.86, BENCH.y + 0.02, -3.42], [2.90, BENCH.y + 0.30, -3.40], [2.74, BENCH.y + 0.46, -3.28], [2.62, BENCH.y + 0.44, -3.2]], 0.011, 24, 8), '#1b2c5a'],
    // Practice stumps in the corner, two folding chairs and a broom.
    ...[-0.115, 0, 0.115].map((x): Part => [rod(0.018, 0.71, -2.62 + x, 0.42, -5.72), '#e9c98d']), [block(0.36, 0.05, 0.12, -2.62, 0.045, -5.72, 0.02), '#2c3a5c'], ...[-1.0, -0.82].flatMap((z, i): Part[] => [[block(0.05, 0.86, 0.46, -2.98 + i * 0.05, 0.9, -3.6 + z * 0.2, 0.02), i ? '#0f8f93' : '#c23b4c']]),
    [rod(0.013, 1.4, -2.98, 0.86, -2.15), '#d8bc86'], [block(0.07, 0.16, 0.3, -2.98, 0.1, -2.15, 0.02), '#b5893f'],
    // The switch by the door.
    [block(0.03, 0.13, 0.08, 3.09, 1.2, -0.55, 0.008), '#f4f1ea']
  ];
  room.add(solid(toy(stuff), satin));
  const shade = new Mesh(turned([[0.03, 0.05], [0.085, -0.045]]).rotateZ(-0.35).translate(2.60, BENCH.y + 0.425, -3.19), new MeshStandardMaterial({ color: '#ffcf31', roughness: 0.6, side: 2 })), tube = new MeshBasicMaterial({ color: '#ffffff' });
  room.add(shade, new Mesh(merge([block(1.7, 0.05, 0.12, 0.1, 2.78, -3.4, 0.02), block(1.7, 0.05, 0.12, 0.1, 2.78, -1.5, 0.02)]), tube));

  /* ---------------------------------------------------------------- light */
  const main = new SpotLight('#ffe6c0', 0, 16, 1.32, 0.8, 1.5), fill = new PointLight('#ffd9a6', 0, 13, 1.7), desk = new PointLight('#ffdf9f', 0, 2.6, 1.8);
  main.position.set(0.30, 2.66, -2.78); main.target.position.set(0.28, 0.75, -5.4); main.castShadow = true; main.shadow.mapSize.set(1024, 1024); main.shadow.bias = -0.0006; main.shadow.normalBias = 0.012; main.shadow.radius = 3; main.shadow.camera.near = 0.3;
  fill.position.set(0.1, 1.45, -1.1); desk.position.set(2.50, BENCH.y + 0.36, -3.10);
  room.add(main, main.target, fill, desk);

  /* ---------------------------------------------------------------- the door */
  const front = matte({ roughness: 0.55 }), panels: Mesh[] = [], opening = { width: 4.9, height: 2.32 }, slat = opening.height / 4;
  for (let i = 0; i < 4; i++) {
    const one = solid(toy([[block(opening.width, slat - 0.012, 0.055, 0, 0, 0, 0.012), '#eef0f2'], ...[-3, -1, 1, 3].map((n): Part => [block(1.06, slat - 0.18, 0.02, n * 0.605, 0, 0.022, 0.012), '#dfe3e8'])]), front);
    panels.push(one); house.add(one);
  }
  const door = (open: number) => panels.forEach((one, i) => {
    const along = slat * (i + 0.5) + open * (opening.height + 0.05), top = opening.height + 0.02, bend = 0.22;
    if (along < top - bend) { one.position.set(0, along, -0.05); one.rotation.x = 0; return; }
    // Around the corner of the rail, then flat under the ceiling.
    const turn = clamp((along - top + bend) / (bend * Math.PI / 2)), angle = turn * Math.PI / 2, over = Math.max(0, along - top + bend - bend * Math.PI / 2);
    one.position.set(0, top - bend + Math.sin(angle) * bend + 0.04, -0.05 - (1 - Math.cos(angle)) * bend - over); one.rotation.x = -angle;
  });

  /* ---------------------------------------------------------------- the house around it */
  const WALL = '#efe4cf', TRIM = '#fbf7ee', ROOF = ['#6b4a45', '#8d625a'];
  const over = gable(-3.35, 3.35, -6.5, -0.02, 2.92, 4.35, 'z'), long = gable(-15.6, -3.2, -7.6, -0.9, 2.92, 4.55, 'x');
  const thick = (color: string) => plain(color, { side: 2, roughness: 0.9 });
  house.add(solid(merge([over.roof, long.roof]), thick(ROOF[1])), solid(merge([over.ends, long.ends]), thick(WALL)));
  const pane = (x: number, y: number, wide: number, high: number, z = -0.86): Part[] => [[block(wide + 0.2, high + 0.2, 0.08, x, y, z, 0.02), TRIM], [block(wide + 0.34, 0.07, 0.16, x, y - high / 2 - 0.1, z + 0.04, 0.02), TRIM]];
  const bars = (x: number, y: number, wide: number, high: number, z = -0.80): Part[] => [[block(0.035, high, 0.03, x, y, z, 0.006), TRIM], [block(wide, 0.035, 0.03, x, y, z, 0.006), TRIM]];
  house.add(solid(toy([
    // Around the opening, the front of the garage. Then the long wall.
    [block(0.92, 2.95, 0.22, -2.90, 1.475, -0.11, 0.01), WALL], [block(0.92, 2.95, 0.22, 2.90, 1.475, -0.11, 0.01), WALL], [block(5.0, 0.62, 0.22, 0, 2.645, -0.11, 0.01), WALL],
    [block(0.14, 2.42, 0.1, -2.51, 1.21, 0.03, 0.02), TRIM], [block(0.14, 2.42, 0.1, 2.51, 1.21, 0.03, 0.02), TRIM], [block(5.16, 0.16, 0.1, 0, 2.42, 0.03, 0.02), TRIM],
    [block(12.3, 2.95, 0.2, -9.4, 1.475, -0.98, 0.01), WALL], [block(12.3, 0.34, 0.26, -9.4, 0.17, -0.96, 0.02), '#cbb99a'], [block(0.2, 2.95, 6.6, -15.5, 1.475, -4.2, 0.01), WALL],
    ...pane(-5.4, 1.62, 1.5, 1.2), ...pane(-10.6, 1.62, 1.5, 1.2), ...pane(-13.4, 1.62, 1.1, 1.2),
    [block(1.16, 2.26, 0.1, -8.0, 1.13, -0.86, 0.02), TRIM], [block(0.94, 2.08, 0.1, -8.0, 1.06, -0.83, 0.02), '#c23b4c'], [ball(0.035, -7.66, 1.02, -0.75, 10), '#d9b45a'],
    [block(2.0, 0.14, 1.3, -8.0, 0.07, -0.2, 0.03), '#c9c3b4'], [block(0.13, 0.22, 0.12, -7.1, 2.0, -0.82, 0.03), '#22283a'], [turned([[0, 0.02], [0.2, 0], [0.2, -0.03], [0, -0.03]]).rotateX(Math.PI / 2).translate(0, 3.62, 0.02), TRIM],
    ...[[-4.4, 0.42], [-6.4, 0.5], [-9.4, 0.46], [-11.7, 0.52], [-14.2, 0.44]].map(([x, r]): Part => [ball(r, 0, 0, 0, 12).scale(1.25, 0.95, 0.9).translate(x, r * 0.72, -0.35), '#4c7a45'])
  ]), paint));
  const glassOn = new Color('#ffcf83'), glassOff = new Color('#22324d'), windows = [new MeshBasicMaterial({ color: '#22324d' }), new MeshBasicMaterial({ color: '#22324d' })];
  house.add(new Mesh(block(1.5, 1.2, 0.05, -5.4, 1.62, -0.83, 0.01), windows[0]), new Mesh(merge([block(1.5, 1.2, 0.05, -10.6, 1.62, -0.83, 0.01), block(1.1, 1.2, 0.05, -13.4, 1.62, -0.83, 0.01)]), windows[1]));
  house.add(solid(toy([...bars(-5.4, 1.62, 1.5, 1.2), ...bars(-10.6, 1.62, 1.5, 1.2), ...bars(-13.4, 1.62, 1.1, 1.2)]), paint, false));

  /* ---------------------------------------------------------------- the things, and the bag */
  const kit = matte({ roughness: 0.68 }), meshes = things.map(({ shape }) => { const mesh = solid(shape, kit); room.add(mesh); return mesh; });
  const bag = new Group(), flaps = [1, -1].map(side => { const flap = new Group(); flap.add(solid(toy([[block(1.02, 0.018, 0.195, 0, 0.0, -side * 0.0985, 0.009), '#1d3570'], [block(1.0, 0.012, 0.018, 0, 0.006, -side * 0.188, 0.005), '#ffcf31']]), kit)); flap.position.set(0, 0.362, side * 0.197); bag.add(flap); return { flap, side }; });
  bag.add(solid(toy([
    [block(1.08, 0.05, 0.42, 0, 0.025, 0, 0.02), '#0f1d42'], [block(1.08, 0.35, 0.035, 0, 0.19, 0.2, 0.016), '#1d3570'], [block(1.08, 0.35, 0.035, 0, 0.19, -0.2, 0.016), '#1d3570'], [block(0.045, 0.35, 0.42, 0.52, 0.19, 0, 0.018), '#16285a'], [block(0.045, 0.35, 0.42, -0.52, 0.19, 0, 0.018), '#16285a'],
    [block(1.09, 0.022, 0.012, 0, 0.352, 0.216, 0.005), '#ffcf31'], [block(1.09, 0.022, 0.012, 0, 0.352, -0.216, 0.005), '#ffcf31'], [block(0.62, 0.2, 0.04, 0, 0.17, 0.222, 0.018), '#16285a'], [block(0.6, 0.012, 0.012, 0, 0.255, 0.242, 0.004), '#ffcf31'],
    ...['#f42c49', '#ffcb21', '#3186ff'].map((colour, i): Part => [block(0.035, 0.09, 0.006, -0.06 + i * 0.05, 0.16, 0.2445, 0.002), colour]),
    ...[0.21, -0.21].map((z): Part => [pipe([[-0.17, 0.27, z * 1.06], [-0.13, 0.42, z * 1.16], [0, 0.47, z * 1.18], [0.13, 0.42, z * 1.16], [0.17, 0.27, z * 1.06]], 0.013, 26, 8), '#0b1430'])
  ]), kit));
  const slider = solid(toy([[block(0.05, 0.016, 0.03, 0, 0, 0, 0.006), '#ffcf31'], [block(0.018, 0.012, 0.06, 0.03, 0, 0, 0.004), '#ffcf31']]), kit);
  slider.position.set(0, 0.377, 0); bag.add(slider);
  group.add(bag);

  /* ---------------------------------------------------------------- the scorebook */
  const page = picture(1280, 880, true), rows: { date: string; match: string; runs: string; balls: string }[] = [{ date: '2025', match: 'Best of the year', runs: '86', balls: '' }, ...Object.values(days).map(d => ({ date: d.name.replace('June', 'Jun').replace('August', 'Aug'), match: d.match, runs: `${d.runs}${d.notOut ? '*' : ''}`, balls: String(d.balls) }))];
  // It is painted again many times while the pen moves, so leave out the smaller copies that a texture usually gets.
  page.texture.generateMipmaps = false; page.texture.minFilter = LinearFilter;
  const line = june ? 1 : 2, COLUMNS = [70, 292, 742, 1052], ROW = (i: number) => 262 + i * 136;
  const ink = (row: number) => [...strokes(rows[row].runs, COLUMNS[2] - 6, ROW(row) - 44, 72), ...strokes(rows[row].balls, COLUMNS[3] - 6, ROW(row) - 44, 72)];
  const fresh = ink(line), long2 = fresh.map(points => points.reduce((sum, p, i) => sum + (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0), 0)), whole = long2.reduce((a, b) => a + b, 0);
  let written2 = -1;
  /** Draw the page with part of the new line written, and say where the pen is. */
  const nib = { x: 0, y: 0, down: false };
  const write = (progress: number) => {
    const step = Math.round(progress * 60);
    let left = progress * whole;
    nib.down = false; [nib.x, nib.y] = fresh[0][0];
    for (let s = 0; s < fresh.length && left > 0; s++) { const points = fresh[s]; for (let i = 1; i < points.length && left > 0; i++) { const d = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]), k = Math.min(1, left / d); nib.x = blend(points[i - 1][0], points[i][0], k); nib.y = blend(points[i - 1][1], points[i][1], k); left -= d; nib.down = true; } }
    if (step === written2) return;
    written2 = step;
    page.paint((pen, cw, ch) => {
      pen.fillStyle = '#f6efdd'; pen.fillRect(0, 0, cw, ch);
      const fold = pen.createLinearGradient(0, 0, 90, 0); fold.addColorStop(0, 'rgba(90,70,40,.34)'); fold.addColorStop(1, 'rgba(90,70,40,0)'); pen.fillStyle = fold; pen.fillRect(0, 0, 90, ch);
      pen.fillStyle = '#25304d'; pen.textBaseline = 'middle'; pen.textAlign = 'left'; pen.font = `800 50px ${SANS}`; pen.fillText('Batting', COLUMNS[0], 76);
      pen.font = `650 27px ${SANS}`; pen.fillStyle = '#8a5a34'; ['Date', 'Match', 'Runs', 'Balls'].forEach((name, i) => pen.fillText(name, COLUMNS[i], 156));
      pen.strokeStyle = 'rgba(70,100,160,.42)'; pen.lineWidth = 2.5;
      for (let i = 0; i <= 5; i++) { pen.beginPath(); pen.moveTo(50, 188 + i * 136); pen.lineTo(cw - 40, 188 + i * 136); pen.stroke(); }
      pen.strokeStyle = 'rgba(214,60,70,.45)'; for (const x of [706, 1014]) { pen.beginPath(); pen.moveTo(x, 130); pen.lineTo(x, 868); pen.stroke(); }
      const draw = (points: [number, number][], share = Infinity) => { pen.beginPath(); pen.moveTo(...points[0]); let rest = share; for (let i = 1; i < points.length && rest > 0; i++) { const d = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]), k = Math.min(1, rest / d); pen.lineTo(blend(points[i - 1][0], points[i][0], k), blend(points[i - 1][1], points[i][1], k)); rest -= d; } pen.stroke(); };
      pen.lineCap = pen.lineJoin = 'round';
      for (let row = 0; row <= line; row++) {
        pen.fillStyle = '#25304d'; pen.font = `600 42px ${SANS}`; pen.fillText(rows[row].date, COLUMNS[0], ROW(row)); pen.font = `500 40px ${SANS}`; pen.fillText(rows[row].match, COLUMNS[1], ROW(row));
        pen.strokeStyle = '#1b3fa8'; pen.lineWidth = 9;
        if (row < line) ink(row).forEach(points => draw(points)); else { let rest = progress * whole; fresh.forEach((points, i) => { if (rest > 0) draw(points, rest); rest -= long2[i]; }); }
      }
    });
  };
  write(0);
  const PAGE = { wide: 0.60, high: 0.4125 }, book = new Group();
  const leaf = new Mesh(new PlaneGeometry(PAGE.wide, PAGE.high).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: page.texture, roughness: 0.95 }));
  leaf.receiveShadow = true; leaf.position.set(PAGE.wide / 2, 0.0215, 0);
  book.add(leaf, solid(toy([[block(PAGE.wide * 2 + 0.05, 0.01, PAGE.high + 0.04, 0, 0.003, 0, 0.004), '#8d1f2f'], [block(PAGE.wide, 0.016, PAGE.high, PAGE.wide / 2, 0.012, 0, 0.004), '#efe6cf'], [block(PAGE.wide, 0.016, PAGE.high, -PAGE.wide / 2, 0.012, 0, 0.004), '#f3ecda']]), paint));
  book.position.set(BOOK.x + 0.03, BOOK.y - 0.02, BOOK.z); book.rotation.y = BOOK.turn;
  const pen = solid(toy([[pill(0.0055, 0.125, 0, 0.072, 0), '#1b3fa8'], [rod(0.0055, 0.02, 0, 0.012, 0, 0.0055, 10), '#d9dee8'], [turned([[0.0006, 0], [0.005, 0.014]]), '#d9dee8']]), paint);
  book.add(pen);
  room.add(book);

  /* ================================================================ moving things */
  const wall = things.map(({ place }): Point => [BOARD.x + place[0], BOARD.y + place[1], BOARD.z + 0.045]), rest = things.map(({ lies }) => new Quaternion().setFromEuler(new Euler(...lies))), none = new Quaternion();
  const point = new Vector3(), near = new Vector3();
  /** A hop from the wall into the bag. `k` is 0 on the wall and 1 in the bag. */
  function hop(i: number, k: number) {
    const [x, y, z] = wall[i], { along } = things[i], e = k * k * (3 - 2 * k), u = 1 - e, end: Point = [BAG.x + along, BAG.y + 0.17, BAG.z];
    const b: Point[] = [[x, y, z], [x, y + 0.16, z + 1.05], [end[0], 1.98, end[2] - 0.30], end];
    point.set(...[0, 1, 2].map(d => u ** 3 * b[0][d] + 3 * u * u * e * b[1][d] + 3 * u * e * e * b[2][d] + e ** 3 * b[3][d]) as Point);
    const mesh = meshes[i];
    mesh.position.copy(point);
    mesh.quaternion.slerpQuaternions(none, rest[i], gently(k, 0.18, 0.86));
    mesh.scale.setScalar(1 - 0.16 * gently(k, 0.72, 1));
    mesh.visible = k < 0.995;
    return point;
  }
  /** Hands over the bag, and following whatever comes in or goes out. */
  function handle(nafi: Nafi, progress: (thing: number) => number, looking = true): Pose {
    const base = pose({ hip: [0, 0.88, 0], chest: [0.05, 1.32, 0.13], twist: 0.16, left: [0.36, 1.00, 0.46], right: [-0.10, 0.99, 0.50], footLeft: [0.14, 0.07, 0.06], footRight: [-0.14, 0.07, -0.06], face: [0.10, 0.24] });
    let strongest = 0, target = -1;
    things.forEach((_, i) => { const k = progress(i), held = gently(k, 0.42, 0.66) * (1 - gently(k, 0.90, 1.0)); if (held > strongest) { strongest = held; target = i; } });
    // Watch the next thing on its way.
    const flying = things.findIndex((_, i) => { const k = progress(i); return k > 0.02 && k < 0.98; });
    nafi.group.position.set(...STANDS); nafi.group.rotation.y = 0.42;
    nafi.group.updateMatrixWorld(true);
    let face = base.face;
    if (flying >= 0 && looking) { near.copy(meshes[flying].position); nafi.group.worldToLocal(near); face = [clamp(Math.atan2(near.x, near.z + 0.001), -1.0, 1.15), clamp((1.5 - near.y) * 0.5, -0.35, 0.42)]; }
    if (target < 0) return { ...base, face };
    near.copy(meshes[target].position); nafi.group.worldToLocal(near);
    const grab = (side: number, from: Point): Point => [blend(from[0], near.x + side * 0.13, strongest), blend(from[1], near.y - 0.03, strongest), blend(from[2], near.z - 0.02, strongest)];
    return { ...base, left: grab(1, base.left), right: grab(-1, base.right), face, chest: [0.05 + 0.03 * strongest, 1.33, 0.10 + 0.05 * strongest] };
  }

  const flap = (shut: number) => flaps.forEach(({ flap, side }) => { flap.rotation.x = side * (1 - shut) * 2.25; });
  const carried = (x: number, y: number, z: number, turn = 0) => { bag.position.set(x, y, z); bag.rotation.set(0, turn, 0); };
  /** Behind the car: me and the bag, both measured from the opening of the boot. */
  const atBoot = (nafi: Nafi, z: number, bagY: number, bagZ: number) => {
    const [x, away] = fromBoot(0.02, z), [bx2, bz2] = fromBoot(0, bagZ);
    nafi.group.position.set(x, 0, away); nafi.group.rotation.y = DRIVEWAY.turn;
    carried(bx2, bagY, bz2, DRIVEWAY.turn);
  };

  /** What daylight there is comes in through the door, so the room is dim until the lamp is on. */
  const inside = matte(); room.children.forEach((child: Mesh) => { if (child.material === paint) child.material = inside; });
  const FLOOR = new Color('#a9adb6');

  return {
    group, room, house, bag, things: meshes, wall,
    /** The middle of the bag and of the page, for the camera. */
    places: { bag: new Vector3(BAG.x, BAG.y + 0.3, BAG.z), board: new Vector3(BOARD.x + BOARD.shift, BOARD.y, BOARD.z), book: new Vector3(BOOK.x, BOOK.y, BOOK.z + 0.3) },
    lights(on: number, spill = 1) {
      const dim = 0.22 + 0.78 * on;
      for (const material of [inside, satin, kit, panel.material]) material.color.setScalar(dim);
      floor.color.copy(FLOOR).multiplyScalar(dim);
      main.intensity = 46 * on; fill.intensity = 6.5 * on * spill; desk.intensity = 0.9 * on; tube.color.setRGB(0.32 + 2.7 * on, 0.34 + 2.3 * on, 0.38 + 1.75 * on);
      shade.material.emissive?.set('#ffb52e'); shade.material.emissiveIntensity = on * 0.8;
    },
    /** How bright the windows of the house are: the one by the garage, and the others. */
    windows(first: number, others: number) { windows[0].color.lerpColors(glassOff, glassOn, first).multiplyScalar(1 + first * 0.7); windows[1].color.lerpColors(glassOff, glassOn, others).multiplyScalar(1 + others * 0.7); },
    door,

    /** The morning. Returns how I stand. */
    pack(time: number, nafi: Nafi) {
      const progress = (i: number) => between(time, leaves(i), leaves(i) + HOME.flight);
      things.forEach((_, i) => { hop(i, progress(i)); });
      door(gently(time, ...HOME.door));
      const zip = gently(time, ...HOME.zip), lift = gently(time, ...HOME.lift);
      flap(gently(time, HOME.zip[0] - 0.35, HOME.zip[0] + 0.15));
      slider.visible = time > HOME.zip[0] - 0.1; slider.position.x = blend(-0.46, 0.46, zip);
      write(0); pen.position.set(0.12, 0.03, 0.235); pen.rotation.set(0, 0.4, Math.PI / 2);
      if (time < HOME.cut) {
        nafi.dress({});
        const packing = handle(nafi, progress);
        near.set(BAG.x + slider.position.x, BAG.y + 0.42, BAG.z); nafi.group.worldToLocal(near);
        const zipping = pose({ hip: [0, 0.87, 0], chest: [0.07 + 0.06 * zip, 1.27, 0.20], twist: 0.2 + 0.25 * zip, left: [near.x, near.y, near.z], right: [-0.04, 0.96, 0.50], face: [0.25, 0.45], footLeft: [0.14, 0.07, 0.06], footRight: [-0.14, 0.07, -0.06] });
        const hold = pose({ hip: [0, 0.88, 0], chest: [0, 1.33, -0.02], twist: 0.0, left: [0.22, 0.98, 0.36], right: [-0.22, 0.98, 0.36], face: [0.12, 0.0] });
        nafi.set(between2(between2(packing, zipping, gently(time, HOME.zip[0] - 0.3, HOME.zip[0]) ), hold, lift));
        // Up from the trolley and into both arms.
        const up = new Vector3(BAG.x, BAG.y, BAG.z).lerp(new Vector3(STANDS[0] + 0.20, 0.86, STANDS[2] + 0.44), lift);
        carried(up.x, up.y, up.z, 0.42 * lift);
      } else {
        // Seen from inside the boot: two steps, then the bag goes in.
        const come = gently(time, HOME.cut - 0.3, HOME.bagIn[0] + 0.1), put = gently(time, ...HOME.bagIn), away = gently(time, HOME.bagIn[1] - 0.05, HOME.lid[0] + 0.12), z = blend(blend(-1.75, -0.60, come), -1.22, away);
        const step = walk(come * 1.5, 0.2 * (1 - come)), arms = (forward: number, low: number): Partial<Pose> => ({ left: [0.30, 0.98 - low, 0.36 + forward], right: [-0.30, 0.98 - low, 0.36 + forward] });
        const holding = { ...step, ...arms(0, 0), twist: 0, face: [0, 0.12] as [number, number] }, pushing = pose({ hip: [0, 0.86, -0.05], chest: [0, 1.24, 0.24], ...arms(0.30, 0.10), face: [0, 0.22], footLeft: [0.14, 0.07, 0.05], footRight: [-0.14, 0.07, -0.12] });
        const closing = pose({ left: [0.20, 1.60, 0.42], right: [-0.31, 0.90, 0.10], chest: [0, 1.36, 0.05], face: [0, 0.05], footLeft: [0.12, 0.07, 0.08], footRight: [-0.12, 0.07, -0.08] });
        nafi.dress({});
        atBoot(nafi, z, blend(0.84, BOOT.y, put), blend(z + 0.52, 0.30, put));
        nafi.set(between2(between2(holding as Pose, pushing, put), closing, away));
        flap(1); slider.position.x = 0.46;
      }
    },

    /** The evening: the same steps the other way round, and then the book. */
    unpack(time: number, nafi: Nafi) {
      const progress = (i: number) => 1 - between(time, returns(i), returns(i) + AWAY.flight);
      things.forEach((_, i) => { hop(i, progress(i)); });
      flap(1 - gently(time, AWAY.cut - 0.1, AWAY.cut + 0.35)); slider.visible = time < AWAY.cut + 0.05; slider.position.x = 0.46;
      door(1 - gently(time, ...AWAY.door));
      const writing = between(time, ...AWAY.pen);
      write(writing);
      if (time > AWAY.book[0] && time < AWAY.book[1] + 0.4) {
        const lifted = nib.down && writing < 1 ? 0.0235 : 0.045;
        pen.position.set(nib.x / 1280 * PAGE.wide, lifted, (nib.y / 880 - 0.5) * PAGE.high); pen.rotation.set(0.55, 0.3, -0.62);
      } else { pen.position.set(0.12, 0.03, 0.235); pen.rotation.set(0, 0.4, Math.PI / 2); }
      nafi.dress({});
      if (time < AWAY.cut) {
        const take = gently(time, ...AWAY.bagOut), back = gently(time, AWAY.bagOut[1] - 0.15, AWAY.cut + 0.3), z = blend(blend(-1.22, -0.60, gently(time, AWAY.lid[1] - 0.12, AWAY.bagOut[0] + 0.22)), -1.7, back);
        const reach = pose({ hip: [0, 0.86, -0.05], chest: [0, 1.24, 0.24], left: [0.30, 0.88, 0.66], right: [-0.30, 0.88, 0.66], face: [0, 0.25], footLeft: [0.14, 0.07, 0.05], footRight: [-0.14, 0.07, -0.12] }), hold = { ...walk(back * 1.4, 0.2 * back), left: [0.30, 0.98, 0.36] as Point, right: [-0.30, 0.98, 0.36] as Point, twist: 0, face: [0, 0.1] as [number, number] };
        const opening = pose({ left: [0.20, 1.60, 0.42], right: [-0.31, 0.90, 0.10], chest: [0, 1.36, 0.05], face: [0, 0.05], footLeft: [0.12, 0.07, 0.08], footRight: [-0.12, 0.07, -0.08] });
        atBoot(nafi, z, blend(BOOT.y, 0.84, take), blend(0.30, z + 0.52, take));
        nafi.set(between2(between2(opening, reach, gently(time, AWAY.lid[1] - 0.15, AWAY.bagOut[0] + 0.1)), hold, take));
      } else {
        carried(BAG.x, BAG.y, BAG.z);
        const work = handle(nafi, progress), last = AWAY.first + AWAY.every * (THINGS.length - 1) + AWAY.flight;
        if (time < last + 0.1) nafi.set(work);
        else if (time < AWAY.book[1]) {
          // At the bench, writing.
          nafi.group.position.set(1.30, 0, -2.55); nafi.group.rotation.y = 1.75;
          nafi.set(pose({ chest: [0, 1.35, 0.05], face: [0, 0.4] }));
        } else {
          // To the switch, and out through the house.
          const go = gently(time, AWAY.book[1], AWAY.light - 0.05), press2 = gently(time, AWAY.light - 0.22, AWAY.light), leave = gently(time, AWAY.light + 0.12, AWAY.door[1]);
          nafi.group.position.set(blend(2.3, 2.52, go) - leave * 4.0, 0, blend(-1.7, -0.78, go) - leave * 2.6); nafi.group.rotation.y = blend(0.5, Math.PI / 2, go) + leave * 2.6;
          nafi.set(between2(walk(go * 1.2 + leave * 2.6, 0.2 * (go < 1 ? 1 - go * 0.6 : leave > 0 ? 1 : 0)), pose({ left: [0.02, 1.20, 0.52], right: [-0.27, 0.88, 0.02], face: [0, 0.05] }), press2 * (1 - leave)));
        }
      }
    }
  };
}

export type Garage = ReturnType<typeof buildGarage>;
