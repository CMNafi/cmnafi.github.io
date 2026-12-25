/**
 * The time trial on Explore. The car steers itself, and you do the pedals.
 *
 * It is the same circuit, with the same corner speeds, as the simulated laps on "Where Does F1 Data
 * Go?", and one of those is the lap to beat. This car is a little stronger than that one, to make up
 * for human reactions: brake within a third of a second of the sign, all the way round, and you win.
 * Auto drives carefully, finishes about a second behind the lap to beat, and never sets a record. Distances are metres, and speeds are metres per second until they reach the
 * instruments.
 */
import { RACE_FROM, type Tour } from '../components/explore/tour';
import { lapClock } from '../components/f1-data/sim/lap';
import { sample, track } from '../components/f1-data/sim/track';
import { $, $$, say } from '../components/f1-data/ui/dom';
import { race as words } from '../data/circuit';

const KEY = 'cmnafi.circuit.best.v2';
/** Top speed of each gear in km/h, the same as in the simulated lap. */
const GEARS = [0, 96, 134, 171, 207, 243, 279, 315, 360];
type Pedal = 'gas' | 'brake';

/** How hard it can slow down. The faster it goes, the harder the air presses it onto the road. */
const brakes = (v: number) => 15.5 + 0.0038 * v * v;
const drag = (v: number) => 0.00092 * v * v;
const engine = (v: number) => Math.min(12, 720 / Math.max(v, 12));
/** Auto takes everything a little slower than it could. */
const CAREFUL = 0.94;

/** The most you can be doing at each point of the lap and still make every corner ahead. */
export function safeSpeeds(limit: Float32Array) {
  const safe = limit.map(v => v * 0.985), n = safe.length;
  for (let pass = 0; pass < 2; pass++) for (let i = n - 1; i >= 0; i--) {
    const v = safe[(i + 1) % n];
    safe[i] = Math.min(safe[i], Math.sqrt(v * v + 2 * (brakes(v) * 0.86 + drag(v)) * track.step));
  }
  return safe;
}

export class CircuitRace {
  running = false;
  auto = false;
  /** Seconds on the clock. It starts at the line. */
  elapsed = 0;
  private timed = false;
  /** Auto has driven some of this lap, so it does not count. */
  private helped = false;
  private lap = 1;
  private best = Infinity;
  private readonly held = new Map<string, Pedal>();
  /** A click on a pedal, from a keyboard or a switch, counts as a short press. */
  private readonly tap = { gas: 0, brake: 0 };
  private readonly pedals = $$<HTMLButtonElement>('[data-pedal]');
  private readonly self = $<HTMLButtonElement>('[data-auto]');
  private readonly lamps = $$('[data-revs] i');

  /** `limit` is how fast each bend can be taken, `target` the time to beat, and `moved` is called when it starts. */
  constructor(private readonly tour: Tour, private readonly limit: Float32Array, private readonly safe: Float32Array, private readonly target: number, private readonly moved: () => void) {
    try { const saved = Number(localStorage.getItem(KEY)); if (saved > 20) this.best = saved; } catch { /* a private window */ }
    this.self.addEventListener('click', () => { if (this.auto && this.running) this.pause(); else { this.letGo(); this.setAuto(true); this.go(); } });
    $('[data-restart]').addEventListener('click', () => this.reset());
    for (const pedal of this.pedals) {
      const kind = pedal.dataset.pedal as Pedal;
      pedal.addEventListener('contextmenu', event => event.preventDefault());
      pedal.addEventListener('pointerdown', event => { if (event.button) return; pedal.setPointerCapture(event.pointerId); this.press(`p${event.pointerId}`, kind); });
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) pedal.addEventListener(name, event => this.release(`p${event.pointerId}`));
      pedal.addEventListener('click', event => { if (!event.detail) { this.press('click', kind); this.release('click'); } });
    }
    const keys: Record<string, Pedal> = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake' };
    addEventListener('keydown', event => {
      if (tour.where !== 'race' || event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
      if (keys[event.code]) { event.preventDefault(); if (!event.repeat) this.press(event.code, keys[event.code]); }
      else if (event.code === 'KeyR' && !event.repeat) this.reset();
      else if (event.code === 'Escape') this.pause();
    });
    addEventListener('keyup', event => this.release(event.code));
    addEventListener('blur', () => this.pause());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
  }

  /** Back to the start, with the clock at zero. */
  reset() {
    this.letGo(); this.setAuto(false);
    this.running = this.timed = this.helped = false; this.elapsed = 0; this.lap = 1;
    Object.assign(this.tour, { s: RACE_FROM, speed: 0, braking: 0, slip: 0, started: false });
    this.note(matchMedia('(pointer: coarse)').matches ? words.ready : words.keys);
    say($('[data-best]'), this.best < Infinity ? lapClock(this.best) : words.none);
    say($('[data-target]'), lapClock(this.target));
    this.show(false);
    this.moved();
  }
  pause() {
    if (!this.running) return;
    this.letGo(); this.setAuto(false);
    this.running = false;
    this.note(words.paused);
    document.body.classList.remove('slow-down');
  }
  private go() {
    if (this.tour.where !== 'race') return;
    this.running = this.tour.started = true;
    this.note(this.auto ? words.auto : words.driving);
    this.moved();
  }
  private letGo() { this.held.clear(); this.tap.gas = this.tap.brake = 0; for (const pedal of this.pedals) pedal.classList.remove('held'); }
  private setAuto(on: boolean) { this.auto = on; this.helped ||= on; this.self.setAttribute('aria-pressed', String(on)); }
  private press(id: string, pedal: Pedal) {
    if (this.tour.where !== 'race') return;
    const tookOver = this.auto;
    this.setAuto(false);
    this.held.set(id, pedal);
    this.tap[pedal] = 0.17;
    this.pedals.find(button => button.dataset.pedal === pedal)?.classList.add('held');
    if (!this.running || tookOver) this.go();
  }
  private release(id: string) {
    const pedal = this.held.get(id);
    if (!pedal) return;
    this.held.delete(id);
    if (![...this.held.values()].includes(pedal)) this.pedals.find(button => button.dataset.pedal === pedal)?.classList.remove('held');
  }

  tick(dt: number) {
    // Someone went on to a stop or back to the map in the middle of a lap.
    if (this.tour.where !== 'race') this.pause();
    if (!this.running) return;
    // Small steps, so that slow devices do not drive a different race.
    for (let left = dt; left > 1e-6;) { const step = Math.min(left, 1 / 120); left -= step; this.drive(step); }
    this.show(this.tour.speed > sample(this.safe, this.tour.s + this.tour.speed * 0.28) + 1);
  }

  private drive(dt: number) {
    const { tour } = this, v = tour.speed, held = [...this.held.values()];
    let brake = held.includes('brake') || this.tap.brake > 0, gas = !brake && (held.includes('gas') || this.tap.gas > 0);
    if (this.auto) { const calm = sample(this.safe, tour.s + v * 0.1) * CAREFUL - 0.8; brake = v > calm + 0.7; gas = v < calm; }
    this.tap.gas -= dt; this.tap.brake -= dt;
    // Too fast for the bend: the tyres slide, and that costs more time than braking would have.
    const over = Math.max(0, v - sample(this.limit, tour.s) * 1.02), slide = over ? 13 + over * 2.4 : 0;
    const next = Math.max(0, v + ((brake ? -brakes(v) : gas ? engine(v) : -3.4) - drag(v) - slide) * dt), on = (v + next) / 2 * dt;
    tour.speed = next;
    tour.braking += ((brake && v > 0.5 ? 1 : 0) - tour.braking) * Math.min(1, dt * 14);
    tour.slip += (Math.min(1, over / 6) - tour.slip) * Math.min(1, dt * 9);
    tour.s += on;
    if (this.timed) this.elapsed += dt;
    if (tour.s < track.length) return;
    tour.s -= track.length;
    const late = on > 0 ? dt * Math.min(1, tour.s / on) : 0;
    if (this.timed) this.finish(this.elapsed - late);
    this.timed = true;
    this.helped = this.auto;
    this.elapsed = late;
  }

  private finish(time: number) {
    const before = this.best, record = time < before, beaten = time < this.target;
    this.lap++;
    if (this.helped) { this.note(`${lapClock(time)}. ${words.helped}`); return; }
    if (record) {
      this.best = time;
      say($('[data-best]'), lapClock(time));
      try { localStorage.setItem(KEY, String(time)); } catch { /* a private window */ }
    }
    const gap = Math.abs(time - (record ? this.target : before)).toFixed(3);
    this.note(`${lapClock(time)}. ${(beaten && record ? words.beaten : record ? words.record : words.slower).replace('{gap}', gap)}`);
  }

  private note(text: string) { say($('[data-race-note]'), text); }
  private show(slow: boolean) {
    const { tour } = this, fast = Math.round(tour.speed * 3.6);
    let gear = 1;
    while (gear < 8 && fast > GEARS[gear] * 0.955) gear++;
    const revs = Math.min(1, Math.max(0, (fast / GEARS[gear] - 0.62) / 0.34));
    say($('[data-speed]'), String(fast)); say($('[data-gear]'), String(gear)); say($('[data-clock]'), lapClock(this.elapsed)); say($('[data-lap]'), String(this.lap));
    this.lamps.forEach((lamp, i) => lamp.classList.toggle('on', i < revs * this.lamps.length));
    $('[data-lap-bar]').style.transform = `scaleX(${this.timed ? tour.s / track.length : 0})`;
    document.body.classList.toggle('slow-down', slow);
  }
}
