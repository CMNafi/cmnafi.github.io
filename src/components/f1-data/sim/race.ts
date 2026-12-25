/**
 * Twelve made-up cars for the race control stage.
 *
 * Each car's position is kept as "seconds into the lap at racing speed". That makes the lesson
 * easy to see: under a virtual safety car everybody's clock slows by the same amount, so the gaps
 * hold. Behind a real safety car the queue closes up, so the gaps shrink.
 *
 * The behaviour follows the FIA's 2026 sporting regulations (B1.8.4, B5.12, B5.13 and B5.14).
 * The speeds, the gaps and the cars are invented.
 */
import { read, timeAtDistance, type Lap } from './lap.ts';
import { track, wrap } from './track.ts';

export type Flag = 'green' | 'yellow' | 'vsc' | 'sc' | 'red';
export type Light = 'off' | 'green' | 'yellow' | 'vsc' | 'sc' | 'red';

export const LOOPS = 30;    // timing loops around the lap (sourced, see sources.ts)
export const PANELS = 18;   // light panels, one per marshalling sector. A made-up number.

export interface RaceCar {
  /** Place in the entry list, which also picks the colour. */
  entry: number;
  number: number;
  code: string;
  /** Seconds of racing driven since the start, so whole laps are included. */
  clock: number;
  /** Small, steady difference in pace. */
  pace: number;
  /** Distance around the lap, in metres. */
  s: number;
  /** 0 on the track, 1 in the pit lane. */
  pit: number;
  /** Place in the red flag queue, or -1. */
  queue: number;
  out: boolean;
}

/** Numbers that no 2026 driver uses. The first car is the one this page follows. */
const FIELD: [number, string][] = [
  [66, 'NAF'], [29, 'DIN'], [58, 'RAN'], [90, 'CHA'], [37, 'DEC'], [74, 'ROC'],
  [48, 'SKY'], [85, 'BLK'], [52, 'DAS'], [71, 'LAK'], [19, 'PIP'], [34, 'TEA']
];
/** Seconds a lap each car is quicker than average. Ours is slowly catching the car ahead. */
const PACE = [0.14, 0.05, 0.02, -0.08, 0.03, -0.02, 0.04, -0.05, 0.01, -0.03, 0.02, -0.04];
const GAPS = [0, 1.9, 3.1, 1.4, 2.6, 2.2, 3.4, 1.2, 2.8, 1.7, 3.6, 2.1];
/** Our car runs fourth, so there is something happening on both sides of it. */
const ORDER = [1, 2, 3, 0, 4, 5, 6, 7, 8, 9, 10, 11];

/** The safety car queue: about ten car lengths at safety car speed. */
const QUEUE_GAP = 0.85;

export class Race {
  readonly lap: Lap;
  cars: RaceCar[] = [];
  flag: Flag = 'green';
  /** Where the trouble is, in metres around the lap. */
  readonly incident = track.cornerAt[4].to + 22;
  readonly incidentPanel = Math.floor(this.incident / track.length * PANELS);
  safetyCar = { active: false, clock: 0, s: 0 };
  lights: Light[] = Array(PANELS).fill('off');
  /** 1 when a car has just crossed a loop, fading to 0. */
  loops = new Float32Array(LOOPS);
  /** How much faster than real life the map runs, so a slow procedure can be watched. */
  timeLapse = 3;
  private greenFor = 0;
  private lapSeconds: number;
  private incidentClock: number;
  private pitEntry: number;

  constructor(lap: Lap) {
    this.lap = lap;
    this.lapSeconds = lap.time;
    this.incidentClock = timeAtDistance(lap, this.incident);
    this.pitEntry = timeAtDistance(lap, track.length - 170);
    this.reset();
  }

  reset() {
    let clock = this.lapSeconds * 2 + 41;
    this.cars = ORDER.map((index, position) => {
      clock -= GAPS[position];
      const [number, code] = FIELD[index];
      return { entry: index, number, code, clock, pace: 1 + PACE[index] / this.lapSeconds, s: read(this.lap, 's', clock), pit: 0, queue: -1, out: false };
    });
    this.flag = 'green';
    this.safetyCar.active = false;
    this.greenFor = 10;
    this.paintLights();
  }

  set(flag: Flag) {
    if (flag === this.flag) return;
    const before = this.flag, ours = this.ours;
    this.flag = flag;
    this.greenFor = 0;
    if (flag === 'green') {
      this.safetyCar.active = false;
      if (before === 'red') {
        // Everyone leaves the pit lane in order.
        const running = this.running();
        const head = Math.ceil(running[0].clock / this.lapSeconds) * this.lapSeconds + 7;
        running.forEach((car, i) => { car.clock = head - i * 1.6; car.pit = 0; car.queue = -1; });
      }
      if (ours.out) {
        // Our car rejoins at the back of the queue.
        const last = this.running()[this.running().length - 1];
        ours.out = false;
        ours.clock = last.clock - 2.4;
      }
    } else {
      ours.out = true;
      if (flag === 'sc' && !this.safetyCar.active) {
        this.safetyCar.active = true;
        this.safetyCar.clock = this.running()[0].clock + 5.5;
      }
      if (flag !== 'sc') this.safetyCar.active = false;
    }
    this.paintLights();
  }

  /** Cars still going, leader first. In the pit lane, the first to arrive is first in the queue. */
  running() {
    const place = (car: RaceCar) => car.queue < 0 ? 99 : car.queue;
    return this.cars.filter(car => !car.out).sort((a, b) => place(a) - place(b) || b.clock - a.clock);
  }

  /** Time from first to last, in seconds at racing speed. */
  spread() { const cars = this.running(); return cars[0].clock - cars[cars.length - 1].clock; }

  /** The car this page follows. */
  get ours() { return this.cars.find(car => car.number === 66)!; }

  /** Move everyone by the same amount, so our car is `time` seconds into its lap. */
  cue(time: number) {
    const shift = time - wrap(this.ours.clock, this.lapSeconds);
    for (const car of this.cars) { car.clock += shift; car.s = read(this.lap, 's', car.clock); }
  }

  /** Move on by `realSeconds`. The map view runs faster than life, everything else at `speed` 1. */
  step(realSeconds: number, speed?: number) {
    this.timeLapse = this.flag === 'red' ? 6 : this.flag === 'sc' ? 4 : 3;
    // Small steps keep the queue behind the safety car steady at any frame rate.
    let left = Math.min(0.1, realSeconds) * (speed ?? this.timeLapse);
    while (left > 1e-4) { const dt = Math.min(0.05, left); this.tick(dt); left -= dt; }
    for (let i = 0; i < LOOPS; i++) this.loops[i] = Math.max(0, this.loops[i] - realSeconds * 2.4);
    if (this.flag === 'green' && this.greenFor < 9) { this.greenFor += realSeconds; if (this.greenFor >= 9) this.paintLights(); }
  }

  private tick(dt: number) {
    const cars = this.running();
    if (this.safetyCar.active) { this.safetyCar.clock += dt * 0.56; this.safetyCar.s = read(this.lap, 's', this.safetyCar.clock); }
    let arrived = cars.filter(car => car.queue >= 0).length;
    cars.forEach((car, position) => {
      let rate = car.pace;
      const ahead = position === 0 ? null : cars[position - 1];
      if (this.flag === 'yellow') {
        const inside = wrap(car.clock - this.incidentClock + 4.2, this.lapSeconds);
        if (inside < 5.4) rate = 0.72;
      } else if (this.flag === 'vsc') rate = 0.62;
      else if (this.flag === 'sc') {
        const target = ahead ? ahead.clock - QUEUE_GAP : this.safetyCar.clock - QUEUE_GAP;
        rate = Math.max(0.4, Math.min(0.92, 0.56 + (target - car.clock) * 0.6));
      } else if (this.flag === 'red') rate = 0.66;

      const before = car.clock;
      if (this.flag === 'red' && car.queue >= 0) { car.pit = Math.min(1, car.pit + dt * 0.12); return; }
      car.clock += dt * rate;
      if (this.flag !== 'sc' && ahead && ahead.queue < 0 && car.clock > ahead.clock - 0.55) car.clock = Math.max(before, ahead.clock - 0.55);
      if (this.flag === 'red' && Math.floor((car.clock - this.pitEntry) / this.lapSeconds) > Math.floor((before - this.pitEntry) / this.lapSeconds)) car.queue = arrived++;
      const from = car.s;
      car.s = read(this.lap, 's', car.clock);
      const spacing = track.length / LOOPS, passed = Math.floor(car.s / spacing);
      if (passed !== Math.floor(from / spacing)) this.loops[passed % LOOPS] = 1;
    });
  }

  private paintLights() {
    this.lights = Array.from({ length: PANELS }, (_, i): Light => {
      if (this.flag === 'red') return 'red';
      if (this.flag === 'sc') return 'sc';
      if (this.flag === 'vsc') return 'vsc';
      if (this.flag === 'yellow') return i === this.incidentPanel || i === this.incidentPanel - 1 ? 'yellow' : i === this.incidentPanel + 1 ? 'green' : 'off';
      return this.greenFor < 9 ? 'green' : 'off';
    });
  }
}
