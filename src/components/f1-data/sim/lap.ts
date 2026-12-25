/**
 * One simulated lap.
 *
 * A small physics model drives the circuit: how fast each bend can be taken, how late the car
 * can brake for it, and how hard it can pull away. Speed, pedals, gears, battery and tyres all
 * come out of that, so the traces on the page agree with what the 3D car is doing.
 *
 * None of this is real telemetry. The car's weight, grip and drag are rough guesses that give a
 * believable lap. The electric power limits are the published 2026 rules (see sources.ts).
 */
import { bend, smooth, track, wrap } from './track.ts';

const GRAVITY = 9.81;
const AIR = 1.2;
const kmh = (metresPerSecond: number) => metresPerSecond * 3.6;

/** Rough guesses. Change these to make the car quicker or slower. */
const CAR = {
  mass: 800,              // kg, with driver and a little fuel
  grip: 1.62,             // tyre grip in corners
  brakeGrip: 1.6,         // tyre grip in a straight line under braking
  traction: 1.02,         // tyre grip when pulling away
  enginePower: 400e3,     // watts from the combustion engine
  cornerWings: { drag: 1.3, load: 3.7 },   // drag and downforce areas with the wings closed
  straightWings: { drag: 0.82, load: 2.0 } // and with the wings open
};

/** From the FIA's 2026 technical regulations, C5.2.7 to C5.2.10. */
export const RULES = { electricPower: 350e3, batteryWindow: 4e6, rechargePerLap: 8.5e6 };

/** The electric motor has to fade out at high speed (C5.2.8). Speed in km/h, answer in watts. */
export function electricLimit(speed: number) {
  if (speed <= 290) return RULES.electricPower;
  if (speed <= 340) return Math.max(0, 1800 - 5 * speed) * 1e3;
  return Math.max(0, 6900 - 20 * speed) * 1e3;
}

/** Everything the page can read, one value per frame. */
export const CHANNELS = [
  's', 'speed', 'throttle', 'brake', 'gear', 'rpm', 'steer', 'electric', 'battery', 'wings',
  'gLat', 'gLong', 'tyreFL', 'tyreFR', 'tyreRL', 'tyreRR', 'discF', 'discR', 'wheelFL', 'pressureFL'
] as const;
export type Channel = typeof CHANNELS[number];

export interface Lap {
  /** Lap time in seconds. */
  time: number;
  /** Frames per second of the arrays in `data`. */
  rate: number;
  frames: number;
  data: Record<Channel, Float32Array>;
  /** Time of each sector, in seconds. */
  sectors: [number, number, number];
  topSpeed: number;
  slowest: number;
  /** Energy put back into the battery during the lap, in joules. */
  recharged: number;
  /** The fastest each point of the road can be taken, in metres per second, one value for every `track.step`. */
  limit: Float32Array;
  /** The moment this page follows: the front left tyre locks on the way into turn five. */
  lock: { time: number; s: number; speed: number; length: number };
}

interface Options {
  /** A qualifying lap empties the battery. A race lap ends with what it started with. */
  style: 'push' | 'race';
}

export function simulate({ style }: Options): Lap {
  const { count, step, length } = track;
  const grip = CAR.grip * (style === 'push' ? 1 : 0.965);

  // The driven line is a little straighter than the middle of the road.
  const px = new Float32Array(count), pz = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    px[i] = track.x[i] - Math.sin(track.heading[i]) * track.line[i];
    pz[i] = track.z[i] + Math.cos(track.heading[i]) * track.line[i];
  }
  const curve = smooth(bend(px, pz).curvature, 9 / step);

  /** Wings open where the road is straight enough, closed everywhere else. */
  const wings = smooth(Float32Array.from(curve, (_, i) => {
    let bendy = 0;
    for (let k = -8; k <= 42; k++) bendy = Math.max(bendy, Math.abs(curve[(i + k + count) % count]));
    return bendy < 0.0022 ? 1 : 0;
  }), 12 / step);
  const dragArea = (i: number) => CAR.cornerWings.drag + (CAR.straightWings.drag - CAR.cornerWings.drag) * wings[i];
  const loadArea = (i: number) => CAR.cornerWings.load + (CAR.straightWings.load - CAR.cornerWings.load) * wings[i];
  const push = (i: number, v: number) => GRAVITY + 0.5 * AIR * loadArea(i) * v * v / CAR.mass;
  const drag = (i: number, v: number) => 0.5 * AIR * dragArea(i) * v * v / CAR.mass;

  // Fastest each point can be taken, from grip = sideways force.
  const limit = Float32Array.from(curve, (k, i) => {
    const bendy = Math.max(1e-5, Math.abs(k));
    const lift = 0.5 * AIR * loadArea(i) / CAR.mass * grip;
    const spare = bendy - lift;
    return Math.min(98, spare <= 0 ? 98 : Math.sqrt(grip * GRAVITY / spare));
  });

  /** Drive the lap with the motor fading out at a chosen speed. */
  function drive(fadeSpeed: number) {
    const speed = Float32Array.from(limit), motor = new Float32Array(count);
    const spareGrip = (i: number, v: number) => {
      const side = v * v * Math.abs(curve[i]) / (grip * push(i, v));
      return Math.sqrt(Math.max(0.02, 1 - Math.min(1, side) ** 2));
    };
    for (let pass = 0; pass < 2; pass++) for (let i = count - 1; i >= 0; i--) {
      const j = (i + 1) % count, v = speed[j];
      const slowing = CAR.brakeGrip * push(i, v) * spareGrip(i, v) * 0.94 + drag(i, v);
      speed[i] = Math.min(speed[i], Math.sqrt(v * v + 2 * slowing * step));
    }
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < count; i++) {
      const j = (i + 1) % count, v = speed[i];
      const fade = Math.min(1, Math.max(0, (fadeSpeed - kmh(v)) / 28));
      const electric = Math.min(electricLimit(kmh(v)), RULES.electricPower * fade);
      const pull = Math.min((CAR.enginePower + electric) / (Math.max(v, 12) * CAR.mass), CAR.traction * push(i, v) * spareGrip(i, v));
      const next = Math.sqrt(Math.max(4, v * v + 2 * (pull - drag(i, v)) * step));
      if (next <= speed[j]) speed[j] = next;
      motor[i] = electric;
    }
    return { speed, motor };
  }

  /** Follow the battery around the lap. Power out is positive. */
  function charge(run: ReturnType<typeof drive>, start: number) {
    const flow = new Float32Array(count), battery = new Float32Array(count), pedal = new Float32Array(count), stop = new Float32Array(count);
    let level = start, recharged = 0, lowest = start;
    for (let i = 0; i < count; i++) {
      const v = run.speed[i], next = run.speed[(i + 1) % count], dt = step / Math.max(1, (v + next) / 2);
      const change = (next * next - v * v) / (2 * step), needed = change + drag(i, v);
      const available = (CAR.enginePower + run.motor[i]) / (Math.max(v, 12) * CAR.mass);
      if (needed >= 0) {
        pedal[i] = Math.min(1, needed / Math.min(available, CAR.traction * push(i, v)));
        flow[i] = pedal[i] > 0.6 ? run.motor[i] * pedal[i] : 0;
      } else {
        stop[i] = Math.min(1, -needed / (CAR.brakeGrip * GRAVITY * 2.1));
        const room = Math.max(0, RULES.batteryWindow - level), braking = -needed * CAR.mass * v;
        const back = Math.min(RULES.electricPower, braking * 0.62, room / dt, Math.max(0, RULES.rechargePerLap - recharged) / dt);
        flow[i] = -back;
        recharged += back * dt;
      }
      level = Math.min(RULES.batteryWindow, level - flow[i] * dt);
      lowest = Math.min(lowest, level);
      battery[i] = level;
    }
    return { flow, battery, pedal, stop, recharged, lowest, end: level };
  }

  // Search for the fade speed that spends the right amount of energy.
  const start = style === 'push' ? RULES.batteryWindow : 2.4e6;
  let low = 60, high = 345;
  for (let k = 0; k < 22; k++) {
    const middle = (low + high) / 2, result = charge(drive(middle), start);
    const spent = style === 'push' ? result.lowest < 0.12e6 : result.end < start || result.lowest < 0.1e6;
    if (spent) high = middle; else low = middle;
  }
  const run = drive(low), energy = charge(run, start);

  // Clock the lap.
  const clock = new Float64Array(count + 1);
  for (let i = 0; i < count; i++) clock[i + 1] = clock[i] + step / ((run.speed[i] + run.speed[(i + 1) % count]) / 2);
  const time = clock[count], rate = 60, frames = Math.floor(time * rate) + 1;
  const timeAt = (s: number) => { const f = Math.min(count, s / step), i = Math.min(count - 1, Math.floor(f)); return clock[i] + (clock[i + 1] - clock[i]) * (f - i); };
  const [first, second] = track.sectorAt.map(timeAt);

  // The lock-up: late in the braking zone for turn five, when the wings have stopped helping.
  const five = track.cornerAt[4].from;
  let lockS = five - 34;
  for (let s = five - 160; s < five; s += step) if (energy.stop[Math.round(s / step) % count] > 0.4 && kmh(run.speed[Math.round(s / step) % count]) < 168) { lockS = s; break; }
  const lock = { time: timeAt(lockS), s: lockS, speed: kmh(run.speed[Math.round(lockS / step)]), length: 0.42 };

  // Resample from "every two metres" to "sixty times a second".
  const data = Object.fromEntries(CHANNELS.map(name => [name, new Float32Array(frames)])) as Lap['data'];
  const pedal = smooth(energy.pedal, 3 / step), stop = smooth(energy.stop, 2.4 / step), flow = smooth(energy.flow, 5 / step);
  const tops = [0, 96, 134, 171, 207, 243, 279, 315, 356];
  let gear = 1, j = 0;
  const temperature = { FL: 98, FR: 97, RL: 102, RR: 101 }, disc = { F: 420, R: 380 };
  // The model settles after one warm-up lap, so run it twice and keep the second.
  for (let pass = 0; pass < 2; pass++) {
    j = 0;
    for (let f = 0; f < frames; f++) {
      const t = f / rate, dt = 1 / rate;
      while (j < count - 1 && clock[j + 1] < t) j++;
      const mix = Math.min(1, (t - clock[j]) / (clock[j + 1] - clock[j])), k = (j + 1) % count;
      const read = (values: ArrayLike<number>) => values[j] + (values[k] - values[j]) * mix;
      const v = read(run.speed), fast = kmh(v), bendHere = read(curve), across = v * v * bendHere / GRAVITY;
      const along = (run.speed[k] ** 2 - run.speed[j] ** 2) / (2 * step) / GRAVITY;
      while (gear < 8 && fast > tops[gear] * 0.955) gear++;
      while (gear > 1 && fast < tops[gear - 1] * 0.86) gear--;
      const press = read(pedal), brake = read(stop) < 0.02 ? 0 : read(stop);

      // Tyres heat up when they are asked to do more, and cool in the air going past.
      const work = (Math.abs(across) * 0.8 + Math.abs(along) * 0.55) * v / 60;
      const heat = (now: number, share: number) => now + dt * (share * work * 4.2 - (now - 28) * (0.045 + v * 0.00052));
      const left = 0.5 + Math.max(-0.4, Math.min(0.4, across * 0.13)), right = 1 - left; // a right turn loads the left side
      temperature.FL = heat(temperature.FL, 0.35 + left * 1.02);
      temperature.FR = heat(temperature.FR, 0.35 + right * 1.02);
      temperature.RL = heat(temperature.RL, 0.42 + left * 1.02);
      temperature.RR = heat(temperature.RR, 0.42 + right * 1.02);
      const cool = (now: number, share: number) => now + dt * (share * brake * v * 16.5 - (now - 90) * (0.09 + v * 0.0042));
      disc.F = cool(disc.F, 1);
      disc.R = cool(disc.R, 0.72);

      const since = t - lock.time, locked = since > 0 && since < lock.length ? Math.sin(Math.PI * since / lock.length) ** 0.6 : 0;
      const spike = since > 0 ? 17 * Math.exp(-since / 2.6) * Math.min(1, since / 0.18) : 0;

      data.s[f] = Math.min(length - 0.001, (j + mix) * step);
      data.speed[f] = fast;
      data.throttle[f] = press;
      data.brake[f] = brake;
      data.gear[f] = gear;
      data.rpm[f] = 1000 * Math.min(12.3, Math.max(5.2, 12.1 * fast / tops[gear]));
      data.steer[f] = Math.max(-150, Math.min(150, bendHere * 3.4 * 57.3 * 11 * (1 + v / 90)));
      data.electric[f] = read(flow) / 1e3;
      data.battery[f] = read(energy.battery) / 1e6;
      data.wings[f] = read(wings);
      data.gLat[f] = across;
      data.gLong[f] = along;
      data.tyreFL[f] = temperature.FL + spike;
      data.tyreFR[f] = temperature.FR;
      data.tyreRL[f] = temperature.RL;
      data.tyreRR[f] = temperature.RR;
      data.discF[f] = disc.F;
      data.discR[f] = disc.R;
      data.wheelFL[f] = fast * (1 - locked * 0.82);
      data.pressureFL[f] = 19.4 + (temperature.FL + spike - 28) * 0.047;
    }
  }
  return {
    time, rate, frames, data,
    sectors: [first, second - first, time - second],
    topSpeed: kmh(Math.max(...run.speed)), slowest: kmh(Math.min(...run.speed)),
    recharged: energy.recharged, limit, lock
  };
}

/** Read a channel at any time. Time wraps around, so laps can repeat. */
export function read(lap: Lap, channel: Channel, time: number) {
  const values = lap.data[channel], f = wrap(time, lap.time) * lap.rate, i = Math.min(lap.frames - 1, Math.floor(f));
  if (channel === 'gear') return values[i];
  const j = i + 1 < lap.frames ? i + 1 : 0, mix = f - i;
  if (channel === 's') { const next = j === 0 ? values[0] + track.length : values[j]; return wrap(values[i] + (next - values[i]) * mix, track.length); }
  return values[i] + (values[j] - values[i]) * mix;
}

/** Time of day in the lap when the car passes a distance. */
export function timeAtDistance(lap: Lap, s: number) {
  const values = lap.data.s, target = wrap(s, track.length);
  let low = 0, high = lap.frames - 1;
  while (low < high) { const middle = (low + high) >> 1; if (values[middle] < target) low = middle + 1; else high = middle; }
  return low / lap.rate;
}

/** 62.418 becomes "1:02.418". */
export function lapClock(seconds: number, digits = 3) {
  const safe = Math.max(0, seconds), minutes = Math.floor(safe / 60), rest = safe - minutes * 60;
  const text = (Math.floor(rest * 10 ** digits) / 10 ** digits).toFixed(digits);
  return minutes ? `${minutes}:${text.padStart(digits ? digits + 3 : 2, '0')}` : text;
}
