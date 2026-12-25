/**
 * What is happening on Explore, without any drawing: where the car is, how it drives to the next
 * stop, what has been chosen there, and the tour that plays by itself. The 3D view, the flat map
 * and the words all follow this.
 */
import { chapters, onTheWay, stops } from '../../data/circuit.ts';
import { byDistance } from '../f1-data/draw.ts';
import type { Lap } from '../f1-data/sim/lap.ts';
import { track, wrap } from '../f1-data/sim/track.ts';

export type Where = 'map' | 'stop' | 'drive' | 'end' | 'race';
export type Change = 'where' | 'choice' | 'corner' | 'auto' | 'pause';

const LAP = track.length, STEP = 4;
/** On the grid, just behind the line. */
export const GRID = LAP - 12;
/** A race starts further back, so that you cross the line at full speed. That is when the clock starts. */
export const RACE_FROM = 3160;

/** What the tour shows by itself at each stop, and for how many seconds. */
const SHOW: { choices: number[]; seconds: number | number[] }[] = [
  { choices: [0, 1, 3], seconds: 4.8 }, { choices: [0, 1, 5], seconds: 4.8 }, { choices: [0, 1, 4], seconds: 4.6 }, { choices: [0, 2, 5], seconds: 5 },
  { choices: [0, 1, 3], seconds: 4.6 }, { choices: [0, 1, 2, 3, 4], seconds: [3.4, 5, 6.8, 5.6, 5.4] }, { choices: [0], seconds: 16 }, { choices: [0, 5], seconds: 4.8 }
];

/** A drive from one place to another: as quick as the race lap on the F1 page, but from standstill to standstill. */
class Leg {
  readonly long: number;
  readonly seconds: number;
  private readonly speeds: Float32Array;
  constructor(readonly from: number, to: number, lap: Lap) {
    const quick = byDistance(lap, 'speed'), count = Math.ceil((to - from) / STEP), speeds = this.speeds = new Float32Array(count + 1);
    this.long = to - from;
    for (let i = 0; i <= count; i++) speeds[i] = quick[Math.round(wrap(from + i * STEP, LAP) / LAP * (quick.length - 1))] / 3.6;
    speeds[0] = speeds[count] = 0;
    for (let i = 0; i < count; i++) speeds[i + 1] = Math.min(speeds[i + 1], Math.sqrt(speeds[i] ** 2 + 2 * STEP * 13 * (1 - speeds[i] / 130)));
    for (let i = count; i > 0; i--) speeds[i - 1] = Math.min(speeds[i - 1], Math.sqrt(speeds[i] ** 2 + 2 * STEP * 24));
    let seconds = 0;
    for (let i = 0; i < count; i++) seconds += STEP / Math.max(1, (speeds[i] + speeds[i + 1]) / 2);
    this.seconds = seconds;
  }
  /** How fast to go after this many metres. */
  speedAt(metres: number) {
    const f = Math.min(this.speeds.length - 1.001, Math.max(0, metres / STEP)), i = Math.floor(f), left = this.long - metres;
    // Close to either end the steps are too coarse, so work it out exactly.
    if (metres < STEP) return Math.max(1.5, Math.sqrt(2 * 13 * metres));
    if (left < STEP) return Math.max(0.8, Math.sqrt(2 * 24 * Math.max(0, left)));
    return Math.max(1.5, this.speeds[i] + (this.speeds[i + 1] - this.speeds[i]) * (f - i));
  }
}

export class Tour {
  where: Where = 'map';
  /** The stop we are at, or are driving to. */
  at = 0;
  /** What has been chosen at this stop, or -1 for nothing yet. */
  choice = 0;
  /** Where the car is, in metres from the start line. */
  s = GRID;
  /** Metres per second. */
  speed = 0;
  /** 0 to 1. */
  braking = 0;
  /** Seconds of movement since the page opened, and in this frame. */
  time = 0;
  moved = 0;
  paused = false;
  /** The tour plays by itself. */
  auto = false;
  /** Which chapter the car is driving through, as a place in `chapters`, or -1. */
  corner = -1;
  /** True in the last moments of a drive, so that the camera can get there first. */
  arriving = false;
  /** On the map: the stop someone is pointing at, or -1. */
  pointed = -1;
  /** In a race: how much it is sliding, from 0 to 1, and whether anyone has touched a pedal yet. */
  slip = 0;
  started = false;
  readonly seen = new Set<number>();
  private leg: Leg | null = null;
  private wait = 0;
  private script = { step: 0, clock: 0 };

  constructor(private readonly lap: Lap, private readonly changed: (what: Change) => void) {}

  private enter(where: Where) {
    this.where = where;
    this.leg = null; this.corner = -1; this.arriving = false; this.speed = 0; this.braking = 0; this.slip = 0; this.started = false; this.pointed = -1;
  }
  private arrive(i: number) {
    this.enter('stop');
    this.at = i; this.s = stops[i].s; this.choice = stops[i].before ? -1 : 0;
    this.seen.add(i);
    this.script = { step: 0, clock: stops[i].before ? -2.6 : 0 };
    this.changed('where');
  }

  /** The whole circuit from above. */
  home() { this.enter('map'); this.auto = false; this.changed('where'); }
  /** Go straight to a stop, without driving. */
  visit(i: number) { this.arrive(i); }
  /** Drive to a stop from wherever the car is. It always goes forwards. */
  drive(i: number, delay = 0) {
    if (this.paused) { this.arrive(i); return; }
    const fromMap = this.where === 'map' || this.where === 'end', from = fromMap && i === 0 ? GRID : wrap(this.s, LAP), to = stops[i].s;
    this.enter('drive');
    this.at = i; this.s = from; this.wait = delay || (fromMap ? 1.7 : 0.25);
    this.leg = new Leg(from, to > from ? to : to + LAP, this.lap);
    this.changed('where');
  }
  /** The yellow button: on to the next stop, or get there at once if the car is already on its way. */
  next() {
    if (this.where === 'map' || this.where === 'end') this.drive(0);
    else if (this.where === 'drive') this.arrive(this.at);
    else if (this.at < stops.length - 1) this.drive(this.at + 1);
    else this.finish();
  }
  back() {
    if (this.where === 'end') this.arrive(stops.length - 1);
    else if (this.at > 0) this.arrive(this.at - 1);
    else this.home();
  }
  finish() { const s = this.s; this.enter('end'); this.auto = false; this.s = s; this.wait = 1.3; this.changed('where'); }
  race() { this.enter('race'); this.auto = false; this.s = RACE_FROM; this.changed('where'); }
  choose(i: number, byHand = true) {
    if (byHand) this.stopTour();
    if (this.where !== 'stop' || i === this.choice && !byHand) return;
    this.choice = i;
    this.changed('choice');
  }
  setPaused(paused: boolean) { if (paused === this.paused) return; this.paused = paused; if (paused) this.stopTour(); this.changed('pause'); }

  startTour() { if (this.auto) return; this.auto = true; if (this.where !== 'stop' && this.where !== 'drive') this.drive(0); else this.script = { step: Math.max(0, this.script.step), clock: 0 }; this.changed('auto'); }
  stopTour() { if (!this.auto) return; this.auto = false; this.changed('auto'); }

  tick(dt: number) {
    const d = this.moved = this.paused ? 0 : dt;
    this.time += d;
    if (this.where === 'drive') this.follow(d);
    else if (this.where === 'map') this.glide(dt);
    else if (this.where === 'end') this.carryOn(d);
    if (this.auto && this.where === 'stop') this.play(d);
  }

  private follow(dt: number) {
    const leg = this.leg!;
    if (this.wait > 0) { this.wait -= dt; this.speed = 0; return; }
    const done = wrap(this.s - leg.from, LAP), left = leg.long - done, before = this.speed;
    this.speed = leg.speedAt(done);
    this.braking = Math.min(1, Math.max(0, (before - this.speed) / Math.max(1e-3, dt) / 24));
    this.arriving = left < 46;
    const on = Math.min(left, this.speed * dt);
    this.s = wrap(this.s + on, LAP);
    if (left - on < 0.03) { this.arrive(this.at); return; }
    const corner = cornerAt(this.s, onTheWay[stops[this.at].id]);
    if (corner !== this.corner) { this.corner = corner; this.changed('corner'); }
  }

  /** On the map the little car goes to the stop someone is pointing at, the short way round. */
  private glide(dt: number) {
    if (this.pointed < 0) { this.speed = 0; return; }
    let way = wrap(stops[this.pointed].s - this.s, LAP);
    if (way > LAP / 2) way -= LAP;
    const on = this.paused || Math.abs(way) < 0.5 ? way : way * (1 - Math.exp(-5 * dt));
    this.s = wrap(this.s + on, LAP);
    this.speed = Math.min(80, Math.abs(on) / Math.max(1e-3, dt));
  }

  /** After the finish the lights go out and the car keeps going round. */
  private carryOn(dt: number) {
    if (this.wait > 0) { this.wait -= dt; return; }
    const quick = byDistance(this.lap, 'speed');
    this.speed = Math.min(quick[Math.round(this.s / LAP * (quick.length - 1))] / 3.6, this.speed + 13 * dt);
    this.s = wrap(this.s + this.speed * dt, LAP);
  }
  /** How much of the drive is done, from 0 to 1. */
  get done() { return this.leg ? wrap(this.s - this.leg.from, LAP) / this.leg.long : 1; }
  /** True while the red lights are still on. */
  get lights() { return this.where === 'race' ? !this.started : !(this.where === 'end' && this.wait <= 0.4); }

  private play(dt: number) {
    const { choices, seconds } = SHOW[this.at], { script } = this;
    script.clock += dt;
    if (script.clock < 0) return;
    if (script.clock - dt <= 0) this.choose(choices[script.step], false);
    if (script.clock < (Array.isArray(seconds) ? seconds[script.step] : seconds)) return;
    script.clock = 0;
    if (++script.step < choices.length) { this.choose(choices[script.step], false); return; }
    script.step = 0;
    if (this.at < stops.length - 1) this.drive(this.at + 1); else this.finish();
  }
}

/** The chapter to show at a distance, from the ones on the way to the next stop. */
function cornerAt(s: number, numbers: number[]) {
  for (let i = numbers.length - 1; i >= 0; i--) {
    const { from } = track.cornerAt[numbers[i] - 1], ahead = wrap(from - s, LAP);
    if (ahead < 150 || ahead > LAP / 2) return chapters.findIndex(chapter => chapter.number === numbers[i]);
  }
  return -1;
}
