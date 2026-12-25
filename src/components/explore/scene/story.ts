/**
 * Stop 1, My Story: a giant open book with a village at its feet. Pick a chapter and a page turns.
 * On the left page is the corner of the circuit that carries the chapter's name.
 */
import { BackSide, BufferAttribute, BufferGeometry, FrontSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three';
import type { Chapter } from '../../../data/circuit.ts';
import { place, track } from '../../f1-data/sim/track.ts';
import { lit, tinted } from '../../f1-data/scene/world.ts';
import { merge } from '../../f1-data/scene/shapes.ts';
import { box, fitText, house, houseWindow, INK, paint, painted, picture, plinth, SANS, SERIF, tree, wrapped, type Pen, type Picture, type Piece } from './kit.ts';

const WIDTH = 15, HEIGHT = 21, LIFT = 2.1, OPEN = 0.24, THICK = 1.4, STEPS = 28;

/** The curve of an open page, from the gutter (0) to its outer edge (1), seen from above. */
function resting(u: number): [x: number, z: number] {
  const along = u * WIDTH, up = THICK * (1 - Math.exp(-u * 9)) * (1 - 0.12 * u) + 0.02;
  return [along * Math.cos(OPEN) - up * Math.sin(OPEN), along * Math.sin(OPEN) + up * Math.cos(OPEN)];
}
const slope = (u: number) => { const e = 1e-3, a = resting(Math.max(0, u - e)), b = resting(Math.min(1, u + e)); return { angle: Math.atan2(b[1] - a[1], b[0] - a[0]), pace: Math.hypot(b[0] - a[0], b[1] - a[1]) / (Math.min(1, u + e) - Math.max(0, u - e)) }; };

/* ------------------------------------------------------------------ what is printed */

function paper(pen: Pen, w: number, h: number, left: boolean) {
  pen.fillStyle = INK.paper; pen.fillRect(0, 0, w, h);
  const gutter = pen.createLinearGradient(left ? w : 0, 0, left ? w * 0.72 : w * 0.28, 0);
  gutter.addColorStop(0, 'rgba(92,66,34,.50)'); gutter.addColorStop(0.3, 'rgba(92,66,34,.16)'); gutter.addColorStop(1, 'rgba(92,66,34,0)');
  pen.fillStyle = gutter; pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(23,32,58,.55)'; pen.font = `400 27px ${SERIF}`; pen.textAlign = 'center';
  pen.fillText('My Story', w / 2, 84);
}

function printLeft(pen: Pen, w: number, h: number, chapter: Chapter) {
  paper(pen, w, h, true);
  const x = 92;
  pen.textAlign = 'left';
  pen.fillStyle = INK.red; pen.font = `700 40px ${SANS}`; pen.fillText(`Corner ${chapter.number}`, x, 214);
  pen.fillStyle = INK.text; fitText(pen, chapter.name, w - x - 130, 124, px => `700 ${px}px ${SERIF}`); pen.fillText(chapter.name, x - 4, 334);
  pen.fillStyle = 'rgba(23,32,58,.72)'; pen.font = `400 44px ${SERIF}`; pen.fillText(chapter.when, x, 404);

  // The corner itself, with the ribbon beside it.
  const corner = track.cornerAt[chapter.number - 1], from = corner.from - 105, to = corner.to + 105, steps = 60;
  const road = Array.from({ length: steps + 1 }, (_, i) => place(from + (to - from) * i / steps)), beside = Array.from({ length: steps + 1 }, (_, i) => place(from + (to - from) * i / steps, 15));
  const [left, right, top, bottom] = [Math.min(...road.map(p => p.x)), Math.max(...road.map(p => p.x)), Math.min(...road.map(p => p.z)), Math.max(...road.map(p => p.z))];
  const area = { x: x + 40, y: 500, w: w - 270, h: h - 710 }, scale = Math.min(area.w / (right - left), area.h / (bottom - top));
  const X = (value: number) => area.x + (area.w - (right - left) * scale) / 2 + (value - left) * scale, Y = (value: number) => area.y + (area.h - (bottom - top) * scale) / 2 + (value - top) * scale;
  const trace = (points: typeof road, colour: string, width: number) => { pen.beginPath(); points.forEach((p, i) => i ? pen.lineTo(X(p.x), Y(p.z)) : pen.moveTo(X(p.x), Y(p.z))); pen.strokeStyle = colour; pen.lineWidth = width; pen.stroke(); };
  pen.lineJoin = pen.lineCap = 'round';
  trace(road, INK.text, 58); trace(road, '#33405f', 48);
  pen.setLineDash([18, 26]); trace(road, 'rgba(245,236,218,.75)', 4); pen.setLineDash([]);
  trace(beside, INK.red, 10);
  // Which way the car goes.
  const tip = road[steps], before = road[steps - 5], turn = Math.atan2(tip.z - before.z, tip.x - before.x);
  pen.save(); pen.translate(X(tip.x), Y(tip.z)); pen.rotate(turn); pen.fillStyle = INK.paper; pen.beginPath(); pen.moveTo(14, 0); pen.lineTo(-10, -13); pen.lineTo(-10, 13); pen.fill(); pen.restore();
}

function printRight(pen: Pen, w: number, h: number, chapter: Chapter) {
  paper(pen, w, h, false);
  const x = 116;
  pen.textAlign = 'left'; pen.fillStyle = INK.text;
  let size = 74, rows: string[] = [];
  do { pen.font = `400 ${size}px ${SERIF}`; rows = wrapped(pen, chapter.text, w - x - 96); size -= 2; } while (rows.length * size * 1.42 > h - 420 && size > 40);
  rows.forEach((row, i) => pen.fillText(row, x, 262 + i * size * 1.42));
  pen.fillStyle = 'rgba(23,32,58,.55)'; pen.font = `400 30px ${SERIF}`; pen.textAlign = 'center'; pen.fillText(String(chapter.number), w / 2, h - 74);
}

/* ------------------------------------------------------------------ the book */

export function buildBook(chapters: Chapter[]): Piece {
  const group = new Group(), base = plinth(40, 15);
  group.add(base);

  /** A page as a strip that stands upright: only its outline on the ground changes when it turns. */
  const shape = () => { const geometry = new BufferGeometry(); geometry.setAttribute('position', new BufferAttribute(new Float32Array((STEPS + 1) * 6), 3)); geometry.setAttribute('normal', new BufferAttribute(new Float32Array((STEPS + 1) * 6), 3)); return geometry; };
  const outline = (geometry: BufferGeometry, points: [number, number][]) => {
    const at = geometry.getAttribute('position'), normal = geometry.getAttribute('normal');
    points.forEach(([x, z], i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(STEPS, i + 1)], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      for (const top of [0, 1]) { at.setXYZ(i * 2 + top, x, LIFT + top * HEIGHT, z); normal.setXYZ(i * 2 + top, -(b[1] - a[1]) / long, 0, (b[0] - a[0]) / long); }
    });
    at.needsUpdate = normal.needsUpdate = true;
    geometry.computeBoundingSphere();
  };
  const dress = (geometry: BufferGeometry, mirrored: boolean, flipped: boolean) => {
    const uv = new Float32Array((STEPS + 1) * 4), index: number[] = [];
    for (let i = 0; i <= STEPS; i++) { const u = mirrored ? 1 - i / STEPS : i / STEPS; uv.set([u, 0, u, 1], i * 4); if (i < STEPS) { const n = i * 2; index.push(...(flipped ? [n, n + 1, n + 2, n + 1, n + 3, n + 2] : [n, n + 2, n + 1, n + 1, n + 2, n + 3])); } }
    geometry.setAttribute('uv', new BufferAttribute(uv, 2)); geometry.setIndex(index);
    return geometry;
  };
  const sheet = (print: Picture, side: typeof FrontSide | typeof BackSide = FrontSide) => new MeshStandardMaterial({ map: print.texture, emissiveMap: print.texture, emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.95, side });
  const prints = { left: picture(900, 1260), right: picture(900, 1260), front: picture(900, 1260), back: picture(900, 1260) };

  const open = Array.from({ length: STEPS + 1 }, (_, i) => resting(i / STEPS)), other = open.map(([x, z]) => [-x, z] as [number, number]);
  const right = dress(shape(), false, false), left = dress(shape(), true, true);
  outline(right, open); outline(left, other);
  // The left page's outline runs the other way, so its normals have to be turned round.
  const facing = left.getAttribute('normal'); for (let i = 0; i < facing.count; i++) facing.setXYZ(i, -facing.getX(i), 0, -facing.getZ(i));
  group.add(new Mesh(left, sheet(prints.left)), new Mesh(right, sheet(prints.right)));

  // The page that turns has two sides, and both use the same outline.
  const front = dress(shape(), false, false), back = dress(new BufferGeometry(), true, false);
  back.setAttribute('position', front.getAttribute('position')); back.setAttribute('normal', front.getAttribute('normal'));
  const turning = new Group(), slopes = Array.from({ length: STEPS + 1 }, (_, i) => slope(i / STEPS));
  turning.add(new Mesh(front, sheet(prints.front)), new Mesh(back, sheet(prints.back, BackSide)));
  for (const mesh of turning.children) mesh.frustumCulled = false;
  turning.visible = false;
  group.add(turning);
  /** 0 lies on the right, 1 lies on the left. The outer edge follows a little later than the gutter. */
  function bendTo(amount: number) {
    const points: [number, number][] = [resting(0)];
    for (let i = 0; i < STEPS; i++) {
      const u = (i + 0.5) / STEPS, late = Math.min(1, Math.max(0, amount * 1.55 - 0.55 * u)), k = late * late * (3 - 2 * late);
      const from = (slopes[i].angle + slopes[i + 1].angle) / 2, angle = from + (Math.PI - 2 * from) * k, pace = (slopes[i].pace + slopes[i + 1].pace) / 2 / STEPS, [x, z] = points[i];
      points.push([x + Math.cos(angle) * pace, z + Math.sin(angle) * pace]);
    }
    outline(front, points);
  }

  // Covers, the spine, and the edges of the paper.
  const covers = new Group();
  for (const side of [1, -1]) {
    const cover = new Mesh(painted([[box(WIDTH + 1.1, HEIGHT + 1.3, 0.34, side * (WIDTH + 1.1) / 2, LIFT + HEIGHT / 2, -0.24), '#1f49b4'], [box(WIDTH + 0.5, HEIGHT + 0.7, 0.1, side * (WIDTH + 0.5) / 2, LIFT + HEIGHT / 2, -0.03), '#0e2050']]), paint({ roughness: 0.55 }));
    cover.rotation.y = -side * OPEN;
    covers.add(cover);
  }
  covers.add(new Mesh(painted([[box(1.5, HEIGHT + 1.3, 0.5, 0, LIFT + HEIGHT / 2, -0.42), '#173a92']]), paint({ roughness: 0.55 })));
  group.add(covers);
  const block: BufferGeometry[] = [];
  for (const [curve, side] of [[open, 1], [other, -1]] as const) for (const y of [LIFT, LIFT + HEIGHT]) {
    // Top and bottom of the paper: between the open page and the cover behind it.
    const at: number[] = [], index: number[] = [];
    curve.forEach(([x, z], i) => { const u = i / STEPS * WIDTH; at.push(x, y, z, side * u * Math.cos(OPEN), y, u * Math.sin(OPEN)); if (i < STEPS) { const n = i * 2; index.push(...((side > 0) === (y > LIFT) ? [n, n + 2, n + 1, n + 1, n + 2, n + 3] : [n, n + 1, n + 2, n + 1, n + 3, n + 2])); } });
    const cap = new BufferGeometry(); cap.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); cap.setIndex(index); cap.computeVertexNormals();
    block.push(tinted(cap, '#cbbd9f'));
  }
  group.add(new Mesh(merge(block), paint({ roughness: 1 })));

  /* A village around it, small enough to show how big the book is */
  const walls = ['#d8cdb8', '#b9c6de', '#cfa88c', '#a9bad6'], roofs = ['#7d2437', '#27457f', '#5a2c46', '#1f3868'];
  const homes: [number, number, number, number][] = [[-25, 7, 1.15, 0.5], [-31, 3, 1.3, 0.25], [-26, -3, 1.2, 0.1], [-36, 9, 1.05, 0.7], [-38, -1, 1.2, 0.4], [25, 8, 1.2, -0.5], [31.5, 5, 1.3, -0.3], [27, -2, 1.15, -0.1], [38, 9, 1.1, -0.6], [38.5, 0, 1.25, -0.4]];
  group.add(new Mesh(painted([
    ...homes.flatMap(([x, z, size, turn], i) => house(x, z, size, turn, walls[i % 4], roofs[(i * 3) % 4])),
    ...([[-21, 10, 0.95], [-29, 11.5, 1.2], [-33, -6, 1.5], [-42, 5, 1.3], [21.5, 10.5, 1.0], [28.5, 12, 1.15], [34, -5, 1.5], [43, 6, 1.25], [-22.5, -5, 1.3], [23, -6, 1.35]] as const).flatMap(([x, z, size]) => tree(x, z, size))
  ]), paint()));
  group.add(new Mesh(merge(homes.map(([x, z, size, turn]) => houseWindow(x, z, size, turn))), lit(INK.warm, 1.5)));

  /* The first trip: 66 kilometres */
  const board = picture(640, 300), sign = new Group();
  board.paint((pen, w, h) => {
    pen.fillStyle = '#f4f8ff'; pen.beginPath(); pen.roundRect(0, 0, w, h, 26); pen.fill();
    pen.fillStyle = '#0b6b45'; pen.beginPath(); pen.roundRect(12, 12, w - 24, h - 24, 18); pen.fill();
    pen.fillStyle = '#ffffff'; pen.textBaseline = 'middle'; pen.font = `700 104px ${SANS}`; pen.textAlign = 'left'; pen.fillText('Rangpur', 48, h / 2 + 4);
    pen.font = `700 92px ${SANS}`; pen.textAlign = 'right'; pen.fillText('66', w - 46, h / 2 - 18); pen.font = `600 44px ${SANS}`; pen.fillText('km', w - 50, h / 2 + 52);
  });
  sign.add(new Mesh(new PlaneGeometry(7.4, 3.47).translate(0, 4.5, 0.14), new MeshStandardMaterial({ map: board.texture, emissiveMap: board.texture, emissive: '#ffffff', emissiveIntensity: 0.75, roughness: 0.6 })));
  sign.add(new Mesh(painted([[box(7.4, 3.47, 0.2, 0, 4.5, 0), '#3b4a70'], [box(0.22, 6.2, 0.22, -2.6, 3.1, -0.2), '#6b7ea8'], [box(0.22, 6.2, 0.22, 2.6, 3.1, -0.2), '#6b7ea8']]), paint()));
  sign.position.set(15.6, 0, 11);
  sign.rotation.y = 0.05;
  group.add(sign);

  /* ---------------------------------------------------------------- turning pages */
  let now = -1, turn = { t: 1, forward: true };
  const draw = (print: Picture, index: number, side: 'left' | 'right') => print.paint((pen, w, h) => (side === 'left' ? printLeft : printRight)(pen, w, h, chapters[index]));
  const settle = () => { draw(prints.left, now, 'left'); draw(prints.right, now, 'right'); turning.visible = false; turn.t = 1; };

  return {
    group, onMap: { size: 3.1, turn: true }, top: new Vector3(0, LIFT + HEIGHT + 2, 0),
    ribbon() {
      // Around the right side of the book, up its back, and over the top into the fold.
      const top = LIFT + HEIGHT + 0.65, out: [number, number, number] = [0, 0.05, 1];
      return [
        { at: [25, 4.4, 14], face: [0.7, 0.3, 0.6], s: 0, half: 0.8, loose: 0.5, every: 1 }, { at: [20.5, 11, -2], face: [0.9, 0.2, 0.2], s: 0, half: 0.95, loose: 0.3, every: 0.9 },
        { at: [8.5, top - 2.2, -6.4], face: [0.3, 0.3, -1], s: 0, half: 1, loose: 0.15, every: 0.6 }, { at: [0.9, top + 2.1, -2.6], face: [0, 0.8, -0.7], s: 0, half: 1, every: 0.35 }, { at: [0.05, top + 1.0, 0.2], face: [0, 1, 0.35], s: 0, half: 1, every: 0.25 },
        { at: [0, top - 1.6, 1.0], face: out, s: 0, half: 1, every: 0.6 }, { at: [0.12, LIFT + HEIGHT * 0.5, 0.95], face: out, s: 0, half: 1, every: 0.8 }, { at: [0, LIFT + 1.2, 1.0], face: out, s: 0, half: 1, every: 0.6 },
        { at: [-0.5, LIFT - 0.9, 2.5], face: [0, 0.6, 0.9], s: 0, half: 1, every: 0.4 }, { at: [-4, 0.95, 7.2], face: [0.1, 1, 0.4], s: 0, half: 0.95, loose: 0.1, every: 0.6 }, { at: [-16, 1.7, 9.5], face: [0, 0.7, 0.9], s: 0, half: 0.85, loose: 0.4, every: 1 }
      ];
    },
    choose(index, still) {
      const next = index < 0 ? 0 : index;
      if (next === now) return;
      if (now < 0 || still) { now = next; settle(); return; }
      if (turn.t < 1) settle();
      const from = now;
      now = next;
      turn = { t: 0, forward: next > from };
      if (turn.forward) { draw(prints.front, from, 'right'); draw(prints.back, next, 'left'); draw(prints.right, next, 'right'); }
      else { draw(prints.front, next, 'right'); draw(prints.back, from, 'left'); draw(prints.left, next, 'left'); }
      bendTo(turn.forward ? 0 : 1);
      turning.visible = true;
    },
    update({ dt }) {
      if (turn.t >= 1) return;
      turn.t = Math.min(1, turn.t + dt / 1.05);
      const eased = turn.t * turn.t * (3 - 2 * turn.t);
      if (turn.t >= 1) settle(); else bendTo(turn.forward ? eased : 1 - eased);
    }
  };
}
