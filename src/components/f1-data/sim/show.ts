/**
 * What is happening right now, whichever stage is open.
 *
 * The 3D scene, the flat version and every panel read from this one object, so they can never
 * disagree with each other. Nothing in here knows how it will be drawn.
 */
import { lapClock, read, simulate, type Channel, type Lap } from './lap.ts';
import { Race, type Flag } from './race.ts';
import { gripLeft } from './strategy.ts';
import { track, wrap } from './track.ts';

export const STAGES = ['intro', 'car', 'link', 'wall', 'control', 'broadcast', 'lap'] as const;
export type Stage = typeof STAGES[number];

/** Stage one runs at one twentieth of real speed, so there is time to look. */
export const SLOW_MOTION = 20;
/** The part of the lap that stage one repeats, in seconds around the lock-up. */
const REPLAY = { before: 0.14, middle: 0.44, length: 0.86 };
/** How many packets a second the page draws. The real link is far busier. */
export const PACKETS_PER_SECOND = 34;
/** After a gap, held packets are sent on top of the new ones, this many times faster. */
const CATCH_UP = 2.2;
/** Laps already on the tyres when the pit wall stage opens, and when they are changed. */
const TYRE_LAPS = { start: 9, change: 26 };

export type Spot = 'tyres' | 'brakes' | 'power' | 'air' | 'position' | 'driver';
export type Graphic = 'tower' | 'tyres' | 'speed' | 'tracker' | 'battle';

export class Show {
  /** A race lap, which gives back as much energy as it spends. */
  readonly raceLap: Lap = simulate({ style: 'race' });
  /** A qualifying lap, which empties the battery. */
  readonly pushLap: Lap = simulate({ style: 'push' });
  readonly field = new Race(this.raceLap);

  stage: Stage = 'intro';
  /** Stops everything that moves by itself. On by default for visitors who ask for less motion. */
  paused = false;
  /** Seconds of movement since the page opened. */
  time = 0;
  /** How far the followed car moved on in the last frame, in lap seconds. */
  moved = 0;

  /** Stage one. */
  spot: Spot | null = null;
  xray = false;
  /** How many sensors to light up. 0 for none. */
  sensors = 0;
  /** Stage one's explainer can hold the wings open or closed, and the battery filling or emptying. */
  wings: 'lap' | 'corner' | 'straight' = 'lap';
  /** Stage two. */
  link = { signal: true, held: 0, arrived: 0, worst: 0 };
  /** Stage three. */
  place: 'wall' | 'factory' = 'wall';
  pace: 1 | 10 = 1;
  /** Stage five. */
  graphics: Record<Graphic, boolean> = { tower: true, tyres: false, speed: false, tracker: false, battle: false };
  /** Lap mode. */
  run = { state: 'ready' as 'ready' | 'running' | 'paused' | 'done', time: 0, rate: 1 as 1 | 2 };
  camera: 'auto' | 'chase' | 'onboard' | 'map' = 'auto';

  /** Start in the middle of the lock-up, so the first picture already shows it. */
  private replay = REPLAY.middle * SLOW_MOTION;

  /** The lap being driven. */
  get lap() { return this.stage === 'lap' ? this.pushLap : this.raceLap; }

  /** Seconds into that lap. */
  get clock() {
    if (this.stage === 'lap') return Math.min(this.run.time, this.pushLap.time - 0.001);
    if (this.stage === 'intro' || this.stage === 'car') return this.raceLap.lock.time - REPLAY.before + this.replay / SLOW_MOTION;
    return wrap(this.field.ours.clock, this.raceLap.time);
  }

  /** Read any channel of the followed car. */
  now(channel: Channel) { return read(this.lap, channel, this.clock); }

  /** 1 while the front left wheel is locked, 0 when it rolls. */
  get locked() { const speed = this.now('speed'); return speed < 20 ? 0 : Math.max(0, Math.min(1, (1 - this.now('wheelFL') / speed) / 0.82)); }

  /** Smoke builds up while the wheel is locked and hangs around for a moment after. */
  get smoke() {
    const since = this.clock - this.lap.lock.time, length = this.lap.lock.length;
    if (since < 0) return 0;
    return Math.min(1, since / 0.16) * (since < length ? 1 : Math.exp(-(since - length) / (this.moving ? 0.35 : 0.9)));
  }
  private get moving() { return this.stage !== 'intro' && this.stage !== 'car'; }

  /** The replay blinks as it starts again. 1 is fully dark. */
  get blink() {
    if (this.moving || this.paused) return 0;
    const length = REPLAY.length * SLOW_MOTION, edge = Math.min(this.replay, length - this.replay);
    return Math.max(0, 1 - edge / 0.4);
  }

  /** Race laps done, starting at a number that makes the tyre stage worth watching. */
  get raceLapNumber() { return TYRE_LAPS.start + Math.floor(this.field.ours.clock / this.raceLap.time) - 1; }
  get tyreAge() { return (TYRE_LAPS.start + this.field.ours.clock / this.raceLap.time - 2) % TYRE_LAPS.change; }
  /** Grip left in each tyre. The front left works hardest on this circuit. */
  grip(tyre: 'FL' | 'FR' | 'RL' | 'RR') { return gripLeft(this.tyreAge, { FL: 1, FR: 0.82, RL: 0.94, RR: 0.86 }[tyre]); }

  go(stage: Stage) {
    const before = this.stage;
    this.stage = stage;
    if (stage === before) return;
    // Stage one opens just before the wheel stops, so you see it happen. A still picture shows the middle of it.
    if (stage === 'car' || stage === 'intro') this.replay = stage === 'car' && !this.paused ? 0 : REPLAY.middle * SLOW_MOTION;
    if (stage === 'link') this.field.cue(this.raceLap.lock.time - 2.6);
    if (before === 'control' && this.field.flag !== 'green') { this.field.reset(); this.field.cue(this.raceLap.lock.time - 5); }
    if (stage === 'broadcast') this.field.cue(this.raceLap.lock.time - 5);
    if (stage === 'lap') this.run = { state: 'ready', time: 0, rate: this.run.rate };
    this.link.signal = true;
    this.link.held = 0;
    this.pace = 1;
  }

  setFlag(flag: Flag) { this.field.set(flag); }

  tick(realSeconds: number) {
    const dt = Math.min(0.1, realSeconds);
    this.moved = 0;
    if (this.stage === 'lap') {
      if (this.run.state !== 'running') return;
      this.moved = dt * this.run.rate;
      this.time += dt;
      this.run.time += this.moved;
      if (this.run.time >= this.pushLap.time) { this.run.time = this.pushLap.time; this.run.state = 'done'; }
      return;
    }
    if (this.paused) return;
    this.time += dt;
    if (!this.moving) {
      const length = REPLAY.length * SLOW_MOTION;
      this.replay = (this.replay + dt) % length;
      this.moved = dt / SLOW_MOTION;
      return;
    }
    const before = this.field.ours.clock;
    this.field.step(dt, this.stage === 'control' ? undefined : this.stage === 'wall' ? this.pace : 1);
    this.moved = this.field.ours.clock - before;
    if (this.stage === 'link') {
      const { link } = this;
      if (!link.signal) { link.held += PACKETS_PER_SECOND * dt; link.worst = link.held; }
      else {
        const extra = Math.min(link.held, PACKETS_PER_SECOND * CATCH_UP * dt);
        link.held -= extra;
        link.arrived += PACKETS_PER_SECOND * dt + extra;
      }
    }
  }
}

/** Gaps to the leader, as timing screens show them. */
export function gaps(race: Race) {
  const running = race.running(), first = running[0];
  const list = running.map((car, i) => ({ car, position: i + 1, gap: first.clock - car.clock, ahead: i ? running[i - 1].clock - car.clock : 0 }));
  return [...list, ...race.cars.filter(car => car.out).map(car => ({ car, position: list.length + 1, gap: Infinity, ahead: Infinity }))];
}

export { lapClock, track };
