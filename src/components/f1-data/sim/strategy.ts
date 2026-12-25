/**
 * The tyre call: one stop, two sets of tyres, and a slider for when to change them.
 *
 * All of these numbers are invented. They are shaped so that a fresh soft-ish tyre is quick and
 * fades, a hard tyre is slower and lasts, and there is a best lap to stop that you have to find.
 */
export const RACE_LAPS = 50;
export const FIRST_STOP = 6;
export const LAST_STOP = 44;
const PIT_LOSS = 21;        // seconds lost driving through the pit lane
const BASE = 74.6;          // a fresh medium tyre, in seconds
const FUEL = 0.024;         // seconds gained per lap as the fuel burns off

const compounds = {
  medium: { offset: 0, wear: 0.046, cliff: 15, drop: 0.0125 },
  hard: { offset: 0.62, wear: 0.024, cliff: 25, drop: 0.0062 }
};

export interface Plan { stop: number; laps: number[]; total: number }

function lapTime(kind: keyof typeof compounds, age: number, lap: number) {
  const tyre = compounds[kind], over = Math.max(0, age - tyre.cliff);
  return BASE + tyre.offset + tyre.wear * age + tyre.drop * over * over - FUEL * lap;
}

/** Lap times for a race that stops at the end of lap `stop`. */
export function plan(stop: number): Plan {
  const laps = Array.from({ length: RACE_LAPS }, (_, i) => i < stop ? lapTime('medium', i, i) : lapTime('hard', i - stop, i));
  return { stop, laps, total: laps.reduce((sum, value) => sum + value, PIT_LOSS) };
}

export const allPlans = Array.from({ length: LAST_STOP - FIRST_STOP + 1 }, (_, i) => plan(FIRST_STOP + i));
export const bestPlan = allPlans.reduce((best, next) => next.total < best.total ? next : best);

/** Grip left in a tyre after some laps, as a percentage, for the live panel. */
export const gripLeft = (laps: number, share: number) => Math.max(18, 100 - share * (laps * 2.5 + Math.max(0, laps - 14) ** 2 * 0.16));
