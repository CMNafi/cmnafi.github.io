/**
 * Flat drawings of the circuit and the lap, on a plain canvas.
 *
 * They are used in three places: the panels, the screens inside the 3D pit wall, and the simple
 * view for devices without 3D.
 */
import { read, type Channel, type Lap } from './sim/lap.ts';
import { OUTLINE, place, toDrawing, track } from './sim/track.ts';

/** Colours for lines on navy. Checked for contrast and for colour blindness, so keep the order. */
export const TRACE = { speed: '#4a90ff', throttle: '#1c9e7c', brake: '#f04a63', gear: '#c98f0c' };
export const INK = { paper: '#0a172e', text: '#f4f8ff', quiet: '#a4b4cd', hair: 'rgba(190,212,255,.16)', yellow: '#ffcf31', red: '#ff4a62', blue: '#5b9bff', road: '#2b4678' };
/** One colour for each made-up car, in the order of the entry list in sim/race.ts. Ours is the first. */
export const TEAMS = ['#ffcf31', '#ff8a3c', '#35c6b0', '#e8eefb', '#8fd0ff', '#7d8aa8', '#4cc36b', '#d7263d', '#c7a7ff', '#ff6fa3', '#f1d46b', '#9fb2d4'];
const MONO = 'ui-monospace, "Cascadia Mono", Consolas, Menlo, monospace';

/* ------------------------------------------------------------------ the circuit */

/** The edges of the outline, in drawing units. */
const EDGE = { left: 90, top: 78, right: 1050, bottom: 466 };

/** Fit the circuit into a box, and find where any point of the lap lands in it. */
export function fitCircuit(width: number, height: number, padding = 20) {
  const scale = Math.min((width - padding * 2) / (EDGE.right - EDGE.left), (height - padding * 2) / (EDGE.bottom - EDGE.top));
  const x = (width - (EDGE.right - EDGE.left) * scale) / 2 - EDGE.left * scale, y = (height - (EDGE.bottom - EDGE.top) * scale) / 2 - EDGE.top * scale;
  return {
    scale, x, y,
    /** Drawing units to box. */
    from: (dx: number, dy: number) => ({ x: x + dx * scale, y: y + dy * scale }),
    /** Metres around the lap, and metres to the right, to box. */
    at(s: number, right = 0) { const p = place(s, right), d = toDrawing(p.x, p.z); return { x: x + d.x * scale, y: y + d.y * scale }; }
  };
}
export type Fit = ReturnType<typeof fitCircuit>;

let outline: Path2D | null = null;
export function drawCircuit(pen: CanvasRenderingContext2D, fit: Fit, { road = INK.road, width = 8, line = '' } = {}) {
  outline ??= new Path2D(OUTLINE);
  pen.save();
  pen.translate(fit.x, fit.y);
  pen.scale(fit.scale, fit.scale);
  pen.lineJoin = pen.lineCap = 'round';
  pen.strokeStyle = road; pen.lineWidth = width / fit.scale; pen.stroke(outline);
  if (line) { pen.strokeStyle = line; pen.lineWidth = 1.5 / fit.scale; pen.stroke(outline); }
  pen.restore();
  const a = fit.at(0, -9 / fit.scale / 1.2), b = fit.at(0, 9 / fit.scale / 1.2);
  pen.strokeStyle = INK.text; pen.lineWidth = 2;
  pen.beginPath(); pen.moveTo(a.x, a.y); pen.lineTo(b.x, b.y); pen.stroke();
}

export function drawDot(pen: CanvasRenderingContext2D, at: { x: number; y: number }, radius: number, colour: string, ring = INK.paper) {
  pen.beginPath(); pen.arc(at.x, at.y, radius + 2, 0, Math.PI * 2); pen.fillStyle = ring; pen.fill();
  pen.beginPath(); pen.arc(at.x, at.y, radius, 0, Math.PI * 2); pen.fillStyle = colour; pen.fill();
}

/* ------------------------------------------------------------------ the lap as lines */

export interface TraceRow { channel: Channel; name: string; unit: string; colour: string; top: number; bottom?: number; steps?: boolean }
export const ROWS: TraceRow[] = [
  { channel: 'speed', name: 'Speed', unit: 'km/h', colour: TRACE.speed, top: 300, bottom: 50 },
  { channel: 'throttle', name: 'Throttle', unit: '%', colour: TRACE.throttle, top: 1 },
  { channel: 'brake', name: 'Brake', unit: '%', colour: TRACE.brake, top: 1 },
  { channel: 'gear', name: 'Gear', unit: '', colour: TRACE.gear, top: 8, bottom: 0, steps: true }
];

const POINTS = 720;
const cache = new WeakMap<Lap, Record<string, Float32Array>>();
/** One value for every few metres of the lap, because engineers compare laps by place, not by time. */
export function byDistance(lap: Lap, channel: Channel) {
  let saved = cache.get(lap);
  if (!saved) cache.set(lap, saved = {});
  if (!saved[channel]) {
    const values = new Float32Array(POINTS + 1), s = lap.data.s, source = lap.data[channel];
    let f = 0;
    for (let i = 0; i <= POINTS; i++) { const target = i / POINTS * track.length; while (f < lap.frames - 1 && s[f] < target) f++; values[i] = source[f]; }
    saved[channel] = values;
  }
  return saved[channel];
}

export interface TraceBox { x: number; y: number; width: number; height: number }
/** Where each row sits. Speed gets the most room because it tells most of the story. */
export function traceRows(box: TraceBox, gap = 14) {
  const shares = [2.1, 1, 1, 1.15], total = shares.reduce((a, b) => a + b), free = box.height - gap * (ROWS.length - 1);
  let y = box.y;
  return ROWS.map((row, i) => { const height = free * shares[i] / total, out = { row, y, height }; y += height + gap; return out; });
}

/** Room around a printed lap, so thick lines are not cut off. */
const ROOM = 4;
interface Print { key: string; lap: Lap; behind: HTMLCanvasElement; ahead: HTMLCanvasElement }
const prints = new WeakMap<HTMLCanvasElement, Print>();

/** The whole lap, drawn once the way it looks behind the car and once the way it looks ahead of it. */
function printLap(pen: CanvasRenderingContext2D, lap: Lap, box: TraceBox, ratio: number, gap: number, thick: number) {
  const sheet = (done: boolean) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil((box.width + ROOM * 2) * ratio); canvas.height = Math.ceil((box.height + ROOM * 2) * ratio);
    // Kept in the same kind of memory as the canvas it is copied to. Mixing the two is slow.
    const ink = canvas.getContext('2d', { willReadFrequently: pen.getContextAttributes().willReadFrequently })!;
    ink.setTransform(ratio, 0, 0, ratio, ROOM * ratio, ROOM * ratio);
    ink.lineJoin = 'round';
    for (const { row, y, height } of traceRows({ ...box, x: 0, y: 0 }, gap)) {
      const values = byDistance(lap, row.channel), low = row.bottom ?? 0;
      const up = (value: number) => y + height - (value - low) / (row.top - low) * height;
      ink.strokeStyle = INK.hair; ink.lineWidth = 1;
      ink.beginPath(); ink.moveTo(0, Math.round(y + height) + 0.5); ink.lineTo(box.width, Math.round(y + height) + 0.5); ink.stroke();
      ink.beginPath(); ink.moveTo(0, up(values[0]));
      for (let i = 1; i <= POINTS; i++) { const x = i / POINTS * box.width; if (row.steps) ink.lineTo(x, up(values[i - 1])); ink.lineTo(x, up(values[i])); }
      ink.strokeStyle = ink.fillStyle = row.colour;
      if (done) { ink.lineWidth = thick; ink.stroke(); ink.lineTo(box.width, y + height); ink.lineTo(0, y + height); ink.closePath(); ink.globalAlpha = 0.1; ink.fill(); }
      else { ink.globalAlpha = 0.28; ink.stroke(); }
      ink.globalAlpha = 1;
    }
    return canvas;
  };
  return { behind: sheet(true), ahead: sheet(false) };
}

/**
 * Four rows on one shared distance axis. The lap so far is solid, and what is still to come is a
 * faint line, because the lap is simulated and we already know it. This runs many times a second,
 * so it only copies a strip of each print and joins them where the car is.
 */
export function drawTraces(pen: CanvasRenderingContext2D, lap: Lap, s: number, box: TraceBox, { gap = 14, thick = 2 } = {}) {
  if (box.width < 1 || box.height < 1) return;
  const ratio = pen.getTransform().a, key = [box.width, box.height, ratio, gap, thick].join();
  let print = prints.get(pen.canvas);
  if (!print || print.lap !== lap || print.key !== key) prints.set(pen.canvas, print = { key, lap, ...printLap(pen, lap, box, ratio, gap, thick) });
  const { behind, ahead } = print, { width, height } = behind, x = Math.round((box.x - ROOM) * ratio), y = Math.round((box.y - ROOM) * ratio);
  const cut = Math.min(width, Math.round((ROOM + s / track.length * box.width) * ratio));
  pen.save(); pen.resetTransform();
  pen.drawImage(behind, 0, 0, cut, height, x, y, cut, height);
  if (cut < width) pen.drawImage(ahead, cut, 0, width - cut, height, x + cut, y, width - cut, height);
  pen.restore();
  // The lock-up. It is the reason for the whole page, so it gets the yellow line.
  const lock = Math.round(box.x + lap.lock.s / track.length * box.width) + 0.5;
  pen.strokeStyle = INK.yellow; pen.lineWidth = 1; pen.setLineDash([3, 3]);
  pen.beginPath(); pen.moveTo(lock, box.y); pen.lineTo(lock, box.y + box.height); pen.stroke(); pen.setLineDash([]);
}

/* ------------------------------------------------------------------ pictures for the 3D screens */

export function paintScreen(canvas: HTMLCanvasElement, kind: 'lap' | 'map' | 'car', view: { lap: Lap; clock: number; cars: { s: number; ours: boolean; pit: number }[]; grip: number[]; battery: number; label: string }) {
  // These pictures are sent to the 3D scene many times a second, which is quicker from ordinary memory.
  const pen = canvas.getContext('2d', { willReadFrequently: true })!, { width: w, height: h } = canvas;
  pen.fillStyle = '#050d1d'; pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#12264d'; pen.fillRect(0, 0, w, 30);
  pen.fillStyle = INK.text; pen.font = `700 17px ${MONO}`; pen.textBaseline = 'middle'; pen.textAlign = 'left';
  pen.fillText(view.label, 12, 16);
  pen.fillStyle = INK.quiet; pen.textAlign = 'right'; pen.fillText('SIMULATED', w - 12, 16);
  const s = read(view.lap, 's', view.clock);
  if (kind === 'lap') {
    drawTraces(pen, view.lap, s, { x: 14, y: 44, width: w - 28, height: h - 60 }, { gap: 12, thick: 3 });
  } else if (kind === 'map') {
    pen.save(); pen.translate(0, 26);
    const fit = fitCircuit(w, h - 26, 26);
    drawCircuit(pen, fit, { width: 9 });
    for (const car of view.cars) if (!car.ours) drawDot(pen, fit.at(car.s), 5, '#c9d9f5', '#050d1d');
    for (const car of view.cars) if (car.ours) drawDot(pen, fit.at(car.s), 9, INK.yellow, '#050d1d');
    pen.restore();
  } else {
    ['FL', 'FR', 'RL', 'RR'].forEach((name, i) => {
      const x = 34 + (i % 2) * 130, y = 52 + Math.floor(i / 2) * 112, value = view.grip[i];
      pen.fillStyle = '#12264d'; pen.beginPath(); pen.roundRect(x, y, 52, 88, 10); pen.fill();
      pen.fillStyle = value < 45 ? INK.red : value < 65 ? INK.yellow : INK.blue; pen.beginPath(); pen.roundRect(x, y + 88 * (1 - value / 100), 52, 88 * value / 100, 10); pen.fill();
      pen.fillStyle = INK.text; pen.textAlign = 'left'; pen.font = `700 19px ${MONO}`; pen.fillText(name, x + 62, y + 20);
      pen.fillStyle = INK.quiet; pen.fillText(`${Math.round(value)}`, x + 62, y + 46);
    });
    pen.fillStyle = INK.quiet; pen.fillText('BATTERY', 320, 66);
    pen.fillStyle = '#12264d'; pen.beginPath(); pen.roundRect(320, 84, 160, 34, 6); pen.fill();
    pen.fillStyle = INK.blue; pen.beginPath(); pen.roundRect(320, 84, Math.max(8, 160 * view.battery / 4), 34, 6); pen.fill();
    pen.fillStyle = INK.text; pen.font = `700 44px ${MONO}`; pen.fillText(`${view.battery.toFixed(1)}`, 320, 160);
    pen.fillStyle = INK.quiet; pen.font = `700 19px ${MONO}`; pen.fillText('MJ', 412, 166);
  }
}
