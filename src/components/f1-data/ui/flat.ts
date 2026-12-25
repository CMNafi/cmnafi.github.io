/**
 * The simple view: the same story drawn flat, for devices without 3D, slow connections, or anyone
 * who prefers it. The car appears in still pictures of the 3D scene, the rest is a map of the circuit.
 */
import { drawCircuit, drawDot, fitCircuit, INK } from '../draw.ts';
import { LOOPS, PANELS } from '../sim/race.ts';
import { PACKETS_PER_SECOND, type Show } from '../sim/show.ts';
import { corners, track, wrap } from '../sim/track.ts';
import type { Part } from '../scene/car.ts';
import { sheet } from './charts.ts';

/** A still picture: where the middle of the car is, how wide it is, and where each part sits, all from 0 to 1. */
export interface Still { src: string; size: [number, number]; middle: number; share: number; pins: Partial<Record<Part, [number, number]>> }
export type StillName = 'car' | 'inside' | 'corner' | 'straight';
interface Cover { left: number; right: number; top: number; bottom: number }

const LIGHTS: Record<string, string> = { off: '#24406f', green: '#2fd08a', yellow: INK.yellow, vsc: INK.yellow, sc: INK.yellow, red: INK.red };
const ANTENNAS = 12, GARAGE = track.length - 20;
/** The car talks to the antenna closest to a point this many metres up the road. */
const LOOK_AHEAD = 110;
/** Where each corner's name goes: pixels from the corner, and which end of the name is closest to it. Kept clear of the road. */
const NAMES: [number, number, CanvasTextAlign][] = [
  [-10, 27, 'left'], [-6, -25, 'center'], [-18, 20, 'right'], [18, 16, 'left'], [-12, -27, 'center'], [-18, 7, 'right'], [4, 28, 'center'], [16, -22, 'left'], [-19, -4, 'right']
];
/** The outline of the car on the still pictures, from 0 to 1. The sensors are scattered over it by chance, as they are in 3D. */
const BODY: [number, number][] = [
  [0.311, 0.554], [0.342, 0.518], [0.345, 0.48], [0.368, 0.458], [0.395, 0.48], [0.415, 0.486], [0.443, 0.464], [0.473, 0.424], [0.5, 0.418], [0.52, 0.398], [0.55, 0.404], [0.563, 0.388], [0.583, 0.36],
  [0.639, 0.372], [0.638, 0.424], [0.643, 0.448], [0.64, 0.49], [0.625, 0.504], [0.595, 0.502], [0.55, 0.516], [0.5, 0.524], [0.483, 0.552], [0.463, 0.578], [0.445, 0.59], [0.41, 0.602], [0.35, 0.566]
];
const MOST = 800;
function scatter() {
  let seed = 66;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, dots: { x: number; y: number; seed: number; colour: string }[] = [];
  while (dots.length < MOST) {
    const x = 0.31 + random() * 0.34, y = 0.35 + random() * 0.26;
    let inside = false;
    BODY.forEach(([ax, ay], i) => { const [bx, by] = BODY[(i + 1) % BODY.length]; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside; });
    if (inside) dots.push({ x, y, seed: random(), colour: random() < 0.16 ? INK.yellow : random() < 0.5 ? '#8ec5ff' : '#ffffff' });
  }
  return dots;
}

/** `changed` is called when a picture has arrived, so it is drawn even while motion is paused. */
export function createFlat(canvas: HTMLCanvasElement, show: Show, stills: Record<StillName, Still>, changed: () => void) {
  const pictures = new Map<StillName, HTMLImageElement>();
  /** Pictures are only fetched once somebody asks for them. */
  function picture(name: StillName) {
    let image = pictures.get(name);
    if (!image) { image = new Image(); image.decoding = 'async'; image.onload = changed; image.src = stills[name].src; pictures.set(name, image); }
    return image.complete && image.naturalWidth ? image : null;
  }
  const wanted = (): StillName => show.wings !== 'lap' ? show.wings : show.xray || show.sensors > 0 || show.spot === 'power' ? 'inside' : 'car';
  let shown: StillName = 'car', sensors: ReturnType<typeof scatter> | null = null;
  const cover: Cover = { left: 0, right: 0, top: 0, bottom: 0 };
  /** Packets: which antenna they went to, and how far along they are. */
  let packets: { mast: number; t: number; ours: boolean }[] = [], due = 0, oursDue = 0;
  let size = { width: 1, height: 1 }, frame = { x: 0, y: 0, width: 1, height: 1 };

  const box = () => ({ x: cover.left, y: cover.top, width: Math.max(140, size.width - cover.left - cover.right), height: Math.max(120, size.height - cover.top - cover.bottom) });

  function car(pen: CanvasRenderingContext2D) {
    // Keep the last picture until the next one has arrived.
    if (picture(wanted())) shown = wanted();
    const image = picture(shown), { size: [w, h], middle, share } = stills[shown], free = box(), scale = Math.max(size.width / w, size.height / h, free.width * 0.92 / (share * w));
    // Slide the picture until the car is in the middle of the free space.
    let x = free.x + free.width / 2 - middle * w * scale, y = free.y + free.height / 2 - h * scale / 2;
    x = Math.min(0, Math.max(size.width - w * scale, x)); y = Math.min(0, Math.max(size.height - h * scale, y));
    frame = { x, y, width: w * scale, height: h * scale };
    if (image) pen.drawImage(image, x, y, w * scale, h * scale);
    if (!show.sensors) return;
    sensors ??= scatter();
    for (const dot of sensors.slice(0, show.sensors)) {
      pen.globalAlpha = 0.62 + 0.38 * Math.sin(show.time * (1.4 + dot.seed * 2.6) + dot.seed * 40);
      pen.fillStyle = dot.colour;
      pen.beginPath(); pen.arc(frame.x + dot.x * frame.width, frame.y + dot.y * frame.height, 1.7, 0, Math.PI * 2); pen.fill();
    }
    pen.globalAlpha = 1;
  }

  function map(pen: CanvasRenderingContext2D, dt: number) {
    const free = box(), { stage } = show;
    pen.save();
    pen.translate(free.x, free.y);
    const fit = fitCircuit(free.width, free.height, 34), small = free.width < 480;
    drawCircuit(pen, fit, { width: small ? 9 : 14, line: '#5f8de0' });
    pen.font = '600 12px ui-monospace, Consolas, monospace'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    const stopped = stage === 'control' && show.field.ours.out;
    track.cornerAt.forEach(({ from, to }, i) => {
      // In Broadcast the TV graphics lie over part of the map, so only the corner they talk about is named.
      if (stage === 'broadcast' && i !== 4) return;
      const p = fit.at((from + to) / 2), [dx, dy, align] = NAMES[i], near = small ? 0.68 : 1, here = stopped && i === 4;
      pen.textAlign = align;
      pen.fillStyle = here ? INK.text : INK.quiet;
      pen.fillText(here ? '66 stopped' : small ? String(i + 1) : `${i + 1} ${corners[i].name}`, p.x + dx * near, p.y + dy * near);
    });
    pen.textAlign = 'center';

    if (stage === 'control') {
      for (let i = 0; i < LOOPS; i++) {
        const s = i / LOOPS * track.length, a = fit.at(s, -13), b = fit.at(s, 13), flash = show.field.loops[i];
        pen.strokeStyle = flash > 0.05 ? INK.yellow : '#5b9bff'; pen.lineWidth = 1.5 + flash * 2.5; pen.beginPath(); pen.moveTo(a.x, a.y); pen.lineTo(b.x, b.y); pen.stroke();
      }
      show.field.lights.forEach((light, i) => { const p = fit.at((i + 0.02) / PANELS * track.length, -24); pen.fillStyle = LIGHTS[light]; pen.fillRect(p.x - 4, p.y - 4, 8, 8); });
    }
    if (stage === 'link') {
      const s = show.now('s'), spacing = track.length / ANTENNAS, mast = Math.round((s + LOOK_AHEAD) / spacing) % ANTENNAS;
      const antenna = (i: number) => fit.at(i * spacing, -30), garage = fit.at(GARAGE, 32);
      for (let i = 0; i < ANTENNAS; i++) { const p = antenna(i); pen.strokeStyle = i === mast && show.link.signal ? INK.yellow : '#5b9bff'; pen.lineWidth = 2; pen.beginPath(); pen.arc(p.x, p.y, 5, 0, Math.PI * 2); pen.stroke(); }
      pen.fillStyle = INK.text; pen.fillRect(garage.x - 15, garage.y - 5, 30, 10); pen.fillStyle = INK.quiet; pen.fillText('Garage', garage.x, garage.y - 16);
      if (show.moved && show.link.signal) {
        due += dt * Math.min(PACKETS_PER_SECOND, 14); oursDue -= dt;
        while (due > 1) { due--; packets.push({ mast, t: 0, ours: false }); }
        if (oursDue < 0) { packets.push({ mast, t: 0, ours: true }); oursDue = 6.5; }
      }
      const from = fit.at(s);
      packets = packets.filter(packet => {
        if (show.moved) packet.t += dt;
        const top = antenna(packet.mast);
        let p = { x: from.x + (top.x - from.x) * packet.t / 0.5, y: from.y + (top.y - from.y) * packet.t / 0.5 };
        if (packet.t > 0.5) {
          let away = wrap(GARAGE - packet.mast * spacing, track.length);
          if (away > track.length / 2) away -= track.length;
          const run = (packet.t - 0.5) * 760;
          if (run > Math.abs(away)) return false;
          p = fit.at(packet.mast * spacing + Math.sign(away) * run, -30);
        }
        drawDot(pen, p, packet.ours ? 5 : 2.4, packet.ours ? INK.yellow : '#bcdcff', '#0a1730');
        return true;
      });
    } else if (packets.length) packets = [];

    if (stage !== 'lap') for (const other of show.field.cars) if (other.number !== 66) drawDot(pen, fit.at(other.s, other.pit * 24), small ? 4 : 5.5, '#c9d9f5', '#0a1730');
    if (stage === 'control' && show.field.safetyCar.active) drawDot(pen, fit.at(show.field.safetyCar.s), 7, '#ff9d2e', '#0a1730');
    drawDot(pen, stopped ? fit.at(show.field.incident, -16) : fit.at(show.now('s')), small ? 6 : 8, INK.yellow, '#0a1730');
    pen.restore();
  }

  return {
    frame(dt: number) {
      const sized = sheet(canvas);
      size = sized;
      // The opening picture is part of the page itself, behind this canvas.
      if (show.stage === 'intro') return;
      if (show.stage === 'car') car(sized.pen); else map(sized.pen, dt);
    },
    setCover(next: Cover) { Object.assign(cover, next); },
    /** Where a part of the car is on the screen, as drawn in the still picture. */
    locate(part: Part) {
      const at = stills[shown].pins[part];
      return at && { x: frame.x + at[0] * frame.width, y: frame.y + at[1] * frame.height, visible: true, facing: true };
    }
  };
}
export type Flat = ReturnType<typeof createFlat>;
