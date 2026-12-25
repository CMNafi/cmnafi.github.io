/**
 * Stop 3, Play: the big screen beside the longest straight. The ribbon goes in at one edge and
 * comes out at the other, and on the way it is the red line in whatever the screen is showing.
 */
import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';
import { OUTLINE } from '../../f1-data/sim/track.ts';
import { read, type Lap } from '../../f1-data/sim/lap.ts';
import { lit } from '../../f1-data/scene/world.ts';
import { merge } from '../../f1-data/scene/shapes.ts';
import { box, INK, MONO, paint, painted, picture, plinth, SANS, type Pen, type Piece } from './kit.ts';

const WIDE = 42, TALL = 23.6, LIFT = 8.5, W = 1280, H = 720;
/** Where the red line meets both edges of the screen, from the top. */
const EDGE = 0.60;

type Point = [number, number];
function line(pen: Pen, points: Point[], colour = INK.red, width = 13, round = 26) {
  pen.strokeStyle = colour; pen.lineWidth = width; pen.lineJoin = pen.lineCap = 'round';
  pen.beginPath(); pen.moveTo(...points[0]);
  for (let i = 1; i < points.length - 1; i++) pen.arcTo(...points[i], ...points[i + 1], round);
  pen.lineTo(...points[points.length - 1]);
  pen.stroke();
}
const spot = (pen: Pen, [x, y]: Point, r: number, colour: string, ring = INK.night) => { pen.beginPath(); pen.arc(x, y, r + 6, 0, Math.PI * 2); pen.fillStyle = ring; pen.fill(); pen.beginPath(); pen.arc(x, y, r, 0, Math.PI * 2); pen.fillStyle = colour; pen.fill(); };
const word = (pen: Pen, text: string, x: number, y: number, size: number, colour: string = INK.white, align: CanvasTextAlign = 'left', font = SANS, weight = 700) => { pen.font = `${weight} ${size}px ${font}`; pen.textAlign = align; pen.textBaseline = 'middle'; pen.fillStyle = colour; pen.fillText(text, x, y); };
const Y = H * EDGE;

function backdrop(pen: Pen, title: string) {
  const light = pen.createLinearGradient(0, 0, 0, H); light.addColorStop(0, '#10265a'); light.addColorStop(1, '#081330');
  pen.fillStyle = light; pen.fillRect(0, 0, W, H);
  word(pen, title, 56, 74, 50);
}

/** The locked wheel from the F1 page: the front left against the front right, around one lock-up. */
function wheels(pen: Pen, lap: Lap) {
  backdrop(pen, 'Wheel speed');
  word(pen, 'km/h, simulated', W - 24, 76, 27, INK.soft, 'right', MONO, 500);
  const from = lap.lock.time - 0.55, long = 1.5, up = (value: number) => 630 - (value - 20) / 175 * 460;
  pen.strokeStyle = 'rgba(190,212,255,.16)'; pen.lineWidth = 2;
  for (const value of [50, 100, 150]) { pen.beginPath(); pen.moveTo(0, up(value)); pen.lineTo(W, up(value)); pen.stroke(); word(pen, String(value), W - 24, up(value) - 22, 26, INK.soft, 'right', MONO, 500); }
  const trace = (channel: 'speed' | 'wheelFL'): Point[] => Array.from({ length: 121 }, (_, i) => {
    const x = i / 120, ends = Math.min(1, x / 0.07, (1 - x) / 0.07), value = up(read(lap, channel, from + x * long));
    return [x * W, channel === 'wheelFL' ? Y + (value - Y) * ends * ends * (3 - 2 * ends) : value];
  });
  line(pen, trace('speed'), '#dfe9ff', 6, 0.1);
  line(pen, trace('wheelFL'), INK.red, 14, 0.1);
  const x = (0.55 + lap.lock.length * 0.5) / long * W, low = up(read(lap, 'wheelFL', lap.lock.time + lap.lock.length * 0.5));
  spot(pen, [x, low], 13, INK.yellow);
  word(pen, 'Front left', x + 34, low + 10, 38, INK.white); word(pen, 'Front right', x + 34, up(read(lap, 'speed', lap.lock.time)) - 46, 38, INK.white);
}

function season(pen: Pen) {
  backdrop(pen, 'Race Center');
  const scale = 0.80, path = new Path2D(), x = 180, y = 150;
  path.addPath(new Path2D(OUTLINE), new DOMMatrix([scale, 0, 0, scale, x, y]));
  pen.lineJoin = pen.lineCap = 'round';
  pen.strokeStyle = '#2b4678'; pen.lineWidth = 46; pen.stroke(path);
  line(pen, [[0, Y], [140, Y], [200, 487], [x + 180 * scale, y + 421 * scale]]); line(pen, [[x + 1024 * scale, y + 420 * scale], [1090, 470], [1150, Y], [W, Y]]);
  pen.strokeStyle = INK.red; pen.lineWidth = 13; pen.stroke(path);
  [[620, 96], [430, 274], [1010, 200], [800, 400], [330, 421]].forEach(([px, py], i) => spot(pen, [x + px * scale, y + py * scale], i ? 13 : 20, i ? '#dfe9ff' : INK.yellow));
  ['Next race', 'Calendar', 'Standings'].forEach((text, i) => word(pen, text, 56 + [0, 210, 400][i], 652, 34, INK.soft, 'left', SANS, 600));
}

function pitch(pen: Pen) {
  backdrop(pen, 'My FPL season');
  const [l, t, w, h] = [120, 136, 1040, 520];
  for (let i = 0; i < 8; i++) { pen.fillStyle = i % 2 ? '#15574b' : '#124c44'; pen.fillRect(l + w * i / 8, t, w / 8, h); }
  pen.strokeStyle = 'rgba(244,248,255,.55)'; pen.lineWidth = 4;
  pen.strokeRect(l, t, w, h); pen.beginPath(); pen.moveTo(l + w / 2, t); pen.lineTo(l + w / 2, t + h); pen.arc(l + w / 2, t + h / 2, 70, -Math.PI / 2, Math.PI * 1.5); pen.stroke();
  for (const side of [0, 1]) pen.strokeRect(side ? l + w - 130 : l, t + 110, 130, h - 220);
  // Three at the back, four across the middle, three up front.
  const men: Point[] = [[l + 50, 396], [l + 236, 230], [l + 210, 400], [l + 236, 566], [l + 470, 196], [l + 440, 336], [l + 440, 474], [l + 470, 606], [l + 770, 226], [l + 820, 396], [l + 770, 566]];
  line(pen, [[0, Y], [90, Y], men[0], men[2], men[5], men[4], men[9], [1190, 420], [1230, Y], [W, Y]], INK.red, 12, 14);
  men.forEach((man, i) => spot(pen, man, 23, i === 9 ? INK.yellow : '#f4f8ff', '#0d3a34'));
  word(pen, 'C', men[9][0], men[9][1] + 1, 31, INK.text, 'center', SANS, 800);
}

function bracket(pen: Pen) {
  backdrop(pen, 'World Cup 2026');
  const at = (side: number, round: number, i: number): Point => { const n = 8 >> round; return [W / 2 + side * (520 - round * 142), 170 + (i + 0.5) * 480 / n]; };
  pen.strokeStyle = 'rgba(160,190,240,.55)'; pen.lineWidth = 5; pen.lineJoin = 'round';
  for (const side of [-1, 1]) for (let round = 0; round < 3; round++) for (let i = 0; i < 8 >> round; i++) {
    const [x, y] = at(side, round, i), [nx, ny] = at(side, round + 1, i >> 1), bend = (x + nx) / 2;
    pen.beginPath(); pen.moveTo(x - side * -46, y); pen.lineTo(bend, y); pen.lineTo(bend, ny); pen.lineTo(nx, ny); pen.stroke();
  }
  // One team's way to the final, and the way out again.
  const way = (side: number): Point[] => { const out: Point[] = [[side < 0 ? 0 : W, Y], [side < 0 ? 40 : W - 40, Y]]; for (let round = 0; round < 3; round++) { const [x, y] = at(side, round, 5 >> round), [nx, ny] = at(side, round + 1, 5 >> (round + 1)), bend = (x + nx) / 2; if (!round) out.push([x + side * 24, y]); out.push([bend, y], [bend, ny]); } out.push([W / 2 + side * 60, 410]); return out; };
  line(pen, way(-1), INK.red, 12, 10); line(pen, way(1), INK.red, 12, 10);
  spot(pen, [W / 2, 410], 56, '#f4f8ff');
  pen.fillStyle = INK.text; pen.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 0.4; pen.lineTo(W / 2 + Math.cos(a) * 21, 410 + Math.sin(a) * 21); } pen.fill();
  pen.strokeStyle = INK.text; pen.lineWidth = 5; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 0.4; pen.beginPath(); pen.moveTo(W / 2 + Math.cos(a) * 21, 410 + Math.sin(a) * 21); pen.lineTo(W / 2 + Math.cos(a) * 55, 410 + Math.sin(a) * 55); pen.stroke(); }
}

function podium(pen: Pen) {
  backdrop(pen, 'Predictions');
  const steps: [number, number, string][] = [[290, 432, '2'], [530, 318, '1'], [770, 496, '3']];
  for (const [x, y, place] of steps) { pen.fillStyle = place === '1' ? '#2a59c4' : '#1d3f8d'; pen.fillRect(x, y, 226, 720 - y); word(pen, place, x + 113, y + 92, 96, INK.white, 'center', SANS, 800); }
  for (const [x, y, place] of steps) { spot(pen, [x + 113, y - 84], 42, place === '1' ? INK.yellow : '#dfe9ff', '#0b1838'); word(pen, '?', x + 113, y - 82, 58, INK.text, 'center', SANS, 800); }
  line(pen, [[0, Y], [180, Y], [262, 424], [290, 424], [522, 424], [522, 310], [764, 310], [764, 488], [1010, 488], [1060, Y], [W, Y]], INK.red, 14, 16);
}

export function buildScreen(lap: Lap): Piece {
  const group = new Group(), screen = picture(W, H), pages = [(pen: Pen) => wheels(pen, lap), season, pitch, bracket, podium];
  const next = document.createElement('canvas'); next.width = W; next.height = H;
  let shown = -1, wipe = 1;
  group.add(plinth(46, 9));
  const truss = (x: number) => { const parts: [ReturnType<typeof box>, string][] = []; for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push([box(0.34, LIFT + TALL + 1, 0.34, x + dx * 0.85, (LIFT + TALL + 1) / 2, -1.6 + dz * 0.85), '#3c558f']); for (let y = 1; y < LIFT + TALL; y += 2.1) parts.push([box(2, 0.2, 0.2, x, y, -0.75), '#33497c'], [box(0.2, 0.2, 2, x + (x > 0 ? 0.85 : -0.85), y + 1, -1.6), '#33497c']); return parts; };
  group.add(new Mesh(painted([
    ...truss(-WIDE / 2 - 1.7), ...truss(WIDE / 2 + 1.7), [box(WIDE + 1.6, TALL + 1.6, 0.9, 0, LIFT + TALL / 2, -0.62), '#0a1430'], [box(WIDE + 5.4, 0.7, 1.4, 0, LIFT + TALL + 1.4, -1), '#1d3568']
  ]), paint({ roughness: 0.6 })));
  group.add(new Mesh(merge([box(WIDE + 0.9, 0.14, 0.12, 0, LIFT + TALL + 0.32, -0.12), box(WIDE + 0.9, 0.14, 0.12, 0, LIFT - 0.32, -0.12)]), lit(INK.edge, 1.4)));
  const lamps = Array.from({ length: 7 }, (_, i) => box(1.7, 0.5, 0.25, -18 + i * 6, LIFT + TALL + 1.95, -0.3));
  group.add(new Mesh(merge(lamps), lit('#e9f2ff', 1.9)));
  group.add(new Mesh(new PlaneGeometry(WIDE, TALL).translate(0, LIFT + TALL / 2, 0), new MeshBasicMaterial({ map: screen.texture, toneMapped: false })));
  const level = LIFT + TALL * (1 - EDGE);

  return {
    group, onMap: { size: 2.1, turn: true, mirror: true, move: [8, 34] }, top: new Vector3(0, LIFT + TALL + 3, 0),
    ribbon: () => [
      { at: [50, 4.5, 8], face: [0.5, 0.3, 0.8], s: 0, half: 0.8, loose: 0.6, every: 1.4 }, { at: [36, level - 2.5, 9], face: [0.6, 0.1, 0.8], s: 0, half: 0.8, loose: 0.3, every: 1 },
      { at: [WIDE / 2 + 5, level, -0.55], face: [0.1, 0.05, 1], s: 0, half: 0.42, every: 0.8 }, { at: [WIDE / 2 - 2, level, -0.62], face: [0, 0, 1], s: 0, half: 0.3, every: 4 }, { at: [-WIDE / 2 + 2, level, -0.62], face: [0, 0, 1], s: 0, half: 0.3, every: 4 }, { at: [-WIDE / 2 - 5, level, -0.55], face: [-0.1, 0.05, 1], s: 0, half: 0.42, every: 0.8 },
      { at: [-36, level - 2.5, 9], face: [-0.6, 0.1, 0.8], s: 0, half: 0.8, loose: 0.3, every: 1 }, { at: [-43, 5, 30], face: [-0.5, 0.3, 0.8], s: 0, half: 0.8, loose: 0.6, every: 1.4 }
    ],
    choose(index, still) {
      const page = Math.max(0, index);
      if (page === shown) return;
      const pen = next.getContext('2d')!;
      pen.save(); pages[page](pen); pen.restore();
      if (shown < 0 || still) { screen.paint(to => to.drawImage(next, 0, 0)); wipe = 1; } else wipe = 0;
      shown = page;
    },
    update({ dt }) {
      if (wipe >= 1) return;
      // The new picture is uncovered from left to right, like a line being drawn.
      const from = wipe;
      wipe = Math.min(1, wipe + dt / 0.55);
      const x = Math.floor(from * W), wide = Math.max(1, Math.ceil(wipe * W) - x);
      screen.paint(pen => { pen.drawImage(next, x, 0, wide, H, x, 0, wide, H); if (wipe < 1) { pen.fillStyle = '#ffffff'; pen.fillRect(x + wide, 0, 5, H); } });
    }
  };
}
