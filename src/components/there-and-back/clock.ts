/**
 * When everything happens. Each film is a plain function of time: the picture, the sound, the
 * subtitles, the slider and the video all ask this file, so they can never drift apart.
 */
import { days, LAMPS, SCENES, THINGS, written, type Day, type DayId, type SceneId } from './story.ts';

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
/** How far `t` is between two moments, from 0 to 1. */
export const between = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
/** The same, starting and stopping gently. */
export const gently = (t: number, from: number, to: number) => { const k = between(t, from, to); return k * k * k * (k * (k * 6 - 15) + 10); };
export const blend = (a: number, b: number, k: number) => a + (b - a) * k;

/** Seconds inside the scenes. The two garage scenes mirror each other on purpose. */
export const HOME = { length: 12.8, window: 0.25, door: [0.5, 2.3], first: 2.7, every: 0.78, flight: 0.95, zip: [8.5, 9.3], lift: [9.3, 9.9], cut: 10.4, bagIn: [10.9, 11.7], lid: [11.95, 12.6] } as const;
export const DRIVE = { length: 8 } as const;
export const GROUND = { lead: 3.4, ball: 0.2, tail: 5.4 } as const;
export const AWAY = { length: 12.8, lid: [0.1, 0.8], bagOut: [0.75, 1.5], cut: 1.9, first: 2.3, every: 0.74, flight: 0.95, book: [7.85, 10.35], pen: [8.3, 9.9], light: 10.95, door: [11.0, 12.5], window: 12.75 } as const;
/** The picture stays for a moment after the last scene. */
export const HOLD = 2.4;

export interface Scene { id: SceneId; from: number; to: number }
export interface Ball {
  /** Seconds into the film at which the bat meets the ball. */
  at: number;
  runs: number;
  /** The score before this ball. */
  before: number;
}
export interface Timeline { day: Day; scenes: Scene[]; total: number; balls: Ball[]; innings: [from: number, to: number]; lines: { at: number; text: string }[] }

/**
 * The runs from each ball. Nobody wrote down the order, so June climbs at an even pace. In August I
 * know the fours and sixes, so those are spread through the innings and the rest is even.
 */
function perBall({ runs, balls, split }: Day): number[] {
  if (!split) return Array.from({ length: balls }, (_, i) => Math.round(runs * (i + 1) / balls) - Math.round(runs * i / balls));
  const big = split.fours + split.sixes, others = balls - big, rest = runs - split.fours * 4 - split.sixes * 6;
  const out: number[] = [];
  let hit = 0, six = 0, small = 0;
  for (let i = 0; i < balls; i++) {
    // Start slowly, finish quickly, and never two rules for the same ball.
    const due = big * ((i + 1) / balls) ** 1.25;
    if (hit < big && (due >= hit + 0.5 || balls - i <= big - hit)) { hit++; if (Math.round(split.sixes * hit / big) > six) { six++; out.push(6); } else out.push(4); }
    else { small++; out.push(Math.round(rest * small / others) - Math.round(rest * (small - 1) / others)); }
  }
  return out;
}

function build(day: Day): Timeline {
  const lengths = [HOME.length, DRIVE.length, GROUND.lead + day.balls * GROUND.ball + GROUND.tail, DRIVE.length, AWAY.length];
  let from = 0;
  const scenes = SCENES.map(({ id }, i) => { const scene = { id, from, to: from + lengths[i] }; from = scene.to; return scene; });
  const start = scenes[2].from + GROUND.lead;
  let before = 0;
  const balls = perBall(day).map((runs, i) => { const ball = { at: start + i * GROUND.ball, runs, before }; before += runs; return ball; });
  const lines = day.scenes.flatMap(({ lines }, i) => lines.map(([when, text]) => {
    if (typeof when === 'number') return { at: scenes[i].from + when, text };
    const goal = Number(when.slice(3)), ball = goal <= 1 ? balls[0] : balls.find(b => b.before + b.runs >= goal)!;
    return { at: ball.at + (goal <= 1 ? 0 : 0.12), text };
  }));
  return { day, scenes, total: from + HOLD, balls, innings: [start, start + day.balls * GROUND.ball], lines };
}
export const timelines: Record<DayId, Timeline> = { june: build(days.june), august: build(days.august) };

/** Which scene a moment belongs to, and how many seconds into it. */
export function sceneAt({ scenes }: Timeline, t: number) {
  const index = Math.max(0, scenes.findLastIndex(scene => t >= scene.from - 1e-6));
  return { index, ...scenes[index], time: t - scenes[index].from };
}
export const lineAt = ({ lines }: Timeline, t: number) => lines.findLast(line => t >= line.at)?.text ?? '';

/** Runs and balls at a moment. The runs count up while the ball is on its way. */
export function scoreAt({ balls }: Timeline, t: number) {
  const index = balls.findLastIndex(ball => t >= ball.at);
  if (index < 0) return { runs: 0, balls: 0 };
  const { at, runs, before } = balls[index];
  return { runs: before + Math.round(runs * between(t, at, at + GROUND.ball * 0.8)), balls: index + 1 };
}

/** The best single picture of a scene, for people who prefer no motion. */
export function pictureTime(timeline: Timeline, scene: SceneId) {
  const { from } = timeline.scenes.find(({ id }) => id === scene)!;
  return scene === 'home' ? from + HOME.first + HOME.every * 3.6 : scene === 'drive' ? from + 3.4 : scene === 'ground' ? timeline.innings[1] + (timeline.day.runs < LAMPS ? 4.5 : 3.0) : scene === 'back' ? from + 4.6 : from + AWAY.first + AWAY.every * 5.3;
}

/** When each thing leaves the wall, and when it comes back. The last one in is the first one out. */
export const leaves = (thing: number) => HOME.first + HOME.every * thing;
export const returns = (thing: number) => AWAY.first + AWAY.every * (THINGS.length - 1 - thing);

/* ------------------------------------------------------------------ the sun */

const LAT = 28.21, LON = -82.46, RAD = Math.PI / 180;

/** Where the sun is over Land O' Lakes, from the usual almanac formulas. Minutes are Florida summer time. */
export function sunAt(iso: string, minutes: number) {
  const T = (Date.parse(`${iso}T04:00:00Z`) / 864e5 + minutes / 1440 + 2440587.5 - 2451545) / 36525;
  const L = 280.46646 + T * (36000.76983 + T * 0.0003032), M = (357.52911 + T * (35999.05029 - 0.0001537 * T)) * RAD, e = 0.016708634 - T * 0.000042037;
  const centre = Math.sin(M) * (1.914602 - T * 0.004817) + Math.sin(2 * M) * 0.019993 + Math.sin(3 * M) * 0.000289, om = (125.04 - 1934.136 * T) * RAD;
  const lambda = (L + centre - 0.00569 - 0.00478 * Math.sin(om)) * RAD, tilt = (23.439291 - 0.0130042 * T + 0.00256 * Math.cos(om)) * RAD;
  const decl = Math.asin(Math.sin(tilt) * Math.sin(lambda)), y = Math.tan(tilt / 2) ** 2, l = L * RAD;
  const equation = 4 / RAD * (y * Math.sin(2 * l) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * l) - 0.5 * y * y * Math.sin(4 * l) - 1.25 * e * e * Math.sin(2 * M));
  const hour = ((minutes + 240 + equation + 4 * LON) / 4 - 180) * RAD, lat = LAT * RAD;
  const up = Math.asin(Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hour));
  const round = Math.atan2(-Math.cos(decl) * Math.sin(hour), Math.sin(decl) * Math.cos(lat) - Math.cos(decl) * Math.cos(hour) * Math.sin(lat));
  /** Degrees above the horizon, and the direction as an angle from north towards the east. */
  return { up: up / RAD, round: (round / RAD + 360) % 360 };
}

/** Minutes after midnight of sunrise and sunset: the moment the top edge of the sun is on the horizon. */
export function sunTimes(iso: string) {
  const crossing = (low: number, high: number) => { const rising = sunAt(iso, high).up > sunAt(iso, low).up; for (let i = 0; i < 40; i++) { const middle = (low + high) / 2; if ((sunAt(iso, middle).up > -0.833) === rising) high = middle; else low = middle; } return (low + high) / 2; };
  return { rise: crossing(300, 720), set: crossing(900, 1320) };
}
export const clockFace = (minutes: number) => { const m = Math.round(minutes), h = Math.floor(m / 60); return `${(h + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')}`; };

const suns: Record<DayId, { rise: number; set: number }> = { june: sunTimes(days.june.iso), august: sunTimes(days.august.iso) };

/**
 * The time of day in the picture. I did not write down when I left or when we played, so only the
 * light is real: dawn at home, sunrise on the road, sunset on the way back.
 */
export function minuteOf(timeline: Timeline, t: number) {
  const { rise, set } = suns[timeline.day.id], [home, drive, ground, back, away] = timeline.scenes, [first, last] = timeline.innings;
  const keys = [[0, rise - 30], [home.to, rise + 9], [drive.to, rise + 50], [ground.from + 0.6, rise + 75], [first, 14 * 60 + 30], [last, set - 64], [ground.to, set - 15], [back.to, set + 27], [away.from + AWAY.cut, set + 40], [away.to, set + 96], [timeline.total, set + 100]];
  const i = Math.max(1, keys.findIndex(([at]) => at >= t));
  if (t >= timeline.total) return keys[keys.length - 1][1];
  const [a, b] = [keys[i - 1], keys[i]], k = between(t, a[0], b[0]);
  // The clock runs fastest while we fly over the trees, so let it start and stop gently there.
  return blend(a[1], b[1], i === 4 ? k * k * (3 - 2 * k) : k);
}

/**
 * The small line over the subtitles: what somebody would write down at that moment. Things in the
 * bag, the sun, the score, things on the wall, and at the very end the score of the next match.
 */
export function noteAt(timeline: Timeline, t: number) {
  const { day } = timeline, { id, time } = sceneAt(timeline, t), { rise, set } = suns[day.id], count = (done: (thing: number) => boolean) => THINGS.filter((_, i) => done(i)).length;
  if (id === 'home') return time < HOME.first ? '' : `In the bag ${count(i => time >= leaves(i) + HOME.flight * 0.8)}/${THINGS.length}`;
  if (id === 'drive') return time < 4 ? `Sunrise ${clockFace(rise)} AM` : '0 (0)';
  if (id === 'ground') { const { runs, balls } = scoreAt(timeline, t); return written(day, runs, balls); }
  if (id === 'back') return time < 4 ? `Sunset ${clockFace(set)} PM` : written(day);
  return time < AWAY.first ? '' : time < AWAY.book[0] ? `On the wall ${count(i => time >= returns(i) + AWAY.flight * 0.9)}/${THINGS.length}` : time < AWAY.light ? written(day) : '0 (0)';
}

/** The sun in the film, and how high it sits on the curve of the slider: 0 is the top, 100 the bottom, 62 the horizon. */
export const HORIZON = 62;
export function sunOn(timeline: Timeline, t: number) {
  const { up, round } = sunAt(timeline.day.iso, minuteOf(timeline, t)), s = Math.sin(up * RAD);
  return { up, round, y: s > 0 ? HORIZON - 54 * s ** 0.8 : HORIZON + 34 * (-s) ** 0.7 };
}
/** The whole curve as a path in a box of 1000 by 100. */
export function sunPath(timeline: Timeline, steps = 160) {
  return Array.from({ length: steps + 1 }, (_, i) => { const k = i / steps; return `${i ? 'L' : 'M'}${Math.round(k * 1000)} ${sunOn(timeline, k * timeline.total).y.toFixed(1)}`; }).join('');
}

/** The same moment on the other day: the same share of the same scene. */
export function sameMoment(from: Timeline, to: Timeline, t: number) {
  if (t >= from.scenes[4].to) return to.scenes[4].to + (t - from.scenes[4].to);
  const { index, time } = sceneAt(from, t), a = from.scenes[index], b = to.scenes[index];
  return b.from + time / (a.to - a.from) * (b.to - b.from);
}
