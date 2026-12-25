/**
 * The sound of a whole film, made on the visitor's device. There are no recordings: a few soft
 * chords, a small wooden melody, and noises for the bag, the road, the bat and the night.
 *
 * The seven things go into the bag on seven rising notes, and come back out on the same seven notes
 * falling. On the ground every ball is one note, and the notes climb with the score.
 */
import { randomFrom } from '../f1-data/random.ts';
import { AWAY, GROUND, HOME, leaves, returns, timelines, type Timeline } from './clock.ts';
import { THINGS, type DayId } from './story.ts';

export const RATE = 48000;
const note = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** D major without the two notes that can clash. Everything that is not a chord comes from here. */
const FIVE = [0, 2, 4, 7, 9], scale = (step: number) => 62 + 12 * Math.floor(step / 5) + FIVE[((step % 5) + 5) % 5];
const CHORDS = { D: [38, 45, 54, 57, 62], G: [43, 50, 54, 59, 62], A: [45, 52, 57, 61, 64], Bm: [47, 54, 57, 62, 66], Gwide: [31, 43, 50, 59, 66], Dwide: [26, 38, 50, 57, 66] };

/** Noise of two colours, and the echo of a small hall. The same three for every part. */
function materials() {
  const random = randomFrom(1853), hall = new AudioBuffer({ length: Math.ceil(2.1 * RATE), numberOfChannels: 2, sampleRate: RATE });
  for (let c = 0; c < 2; c++) { const data = hall.getChannelData(c); let soft = 0; for (let i = 0; i < data.length; i++) { const k = i / data.length; soft += ((random() * 2 - 1) - soft) * (0.55 - 0.42 * k); data[i] = soft * (1 - k) ** 3.2 * Math.min(1, i / 500); } }
  const noise = new AudioBuffer({ length: RATE * 3, numberOfChannels: 1, sampleRate: RATE }), brown = new AudioBuffer({ length: RATE * 4, numberOfChannels: 1, sampleRate: RATE }), white = noise.getChannelData(0), deep = brown.getChannelData(0);
  for (let i = 0; i < white.length; i++) white[i] = random() * 2 - 1;
  let walk = 0; for (let i = 0; i < deep.length; i++) { walk = walk * 0.995 + (random() * 2 - 1) * 0.1; deep[i] = walk; }
  // The end runs into the beginning, or the loop would click.
  for (let i = 0; i < 4000; i++) { const k = i / 4000; deep[i] = deep[i] * k + deep[deep.length - 4000 + i] * (1 - k); }
  return { hall, noise, brown };
}
type Materials = ReturnType<typeof materials>;

/** The instruments, for one part of the film. Every time given to them is in seconds of the whole film. */
function studio(begins: number, ends: number, seed: number, { hall, noise, brown }: Materials) {
  const audio = new OfflineAudioContext(2, Math.ceil((ends - begins) * RATE), RATE), random = randomFrom(seed);
  const here = (at: number) => Math.max(0, at - begins);
  // A soft limiter at the end, and a small room for the melody and the chords.
  const glue = new DynamicsCompressorNode(audio, { threshold: -16, ratio: 3, knee: 14, attack: 0.006, release: 0.22 }), out = new GainNode(audio, { gain: 0.9 });
  out.connect(glue).connect(audio.destination);
  const room = new ConvolverNode(audio, { buffer: hall }), wet = new GainNode(audio, { gain: 0.34 });
  room.connect(wet).connect(out);

  /** A volume that follows a list of [time, level]. */
  const shaped = (points: [at: number, level: number][], into: AudioNode = out, side = 0) => {
    const gain = new GainNode(audio, { gain: 0 });
    gain.gain.setValueAtTime(points[0][1], here(points[0][0]));
    for (const [at, level] of points.slice(1)) gain.gain.linearRampToValueAtTime(level, here(at));
    if (side) gain.connect(new StereoPannerNode(audio, { pan: side })).connect(into); else gain.connect(into);
    return gain;
  };
  const tone = (type: OscillatorType, frequency: number, from: number, to: number, into: AudioNode, detune = 0) => { const wave = new OscillatorNode(audio, { type, frequency, detune }); wave.connect(into); wave.start(here(from)); wave.stop(here(to)); return wave; };
  const hiss = (from: number, to: number, into: AudioNode, buffer = noise) => { const source = new AudioBufferSourceNode(audio, { buffer, loop: true }); source.connect(into); source.start(here(from), random() * 2); source.stop(here(to)); return source; };
  /** A value that slides from one number to another. */
  const slide = (param: AudioParam, ...points: [at: number, value: number][]) => { param.setValueAtTime(points[0][1], here(points[0][0])); for (const [at, value] of points.slice(1)) param.linearRampToValueAtTime(value, here(at)); };
  const filter = (type: BiquadFilterType, frequency: number, Q: number, into: AudioNode) => { const node = new BiquadFilterNode(audio, { type, frequency, Q }); node.connect(into); return node; };
  const quiet = (gain: number, into: AudioNode) => { const node = new GainNode(audio, { gain }); node.connect(into); return node; };

  /* ---------------------------------------------------------------- instruments */
  function chord(notes: number[], from: number, to: number, loud = 1) {
    const body = shaped([[from - 0.9, 0], [from + 0.9, 0.040 * loud], [to - 0.4, 0.034 * loud], [to + 1.6, 0]]), soft = filter('lowpass', 1150, 0.4, body); body.connect(room);
    const voice = quiet(0.42, soft);
    notes.forEach((midi, i) => { for (const drift of [-4, 5]) tone(i > 1 ? 'sawtooth' : i ? 'triangle' : 'sine', note(midi), from - 0.9, to + 1.6, i > 1 ? voice : soft, drift + (random() - 0.5) * 2); });
  }
  /** A wooden bar with a soft ring, somewhere between a kalimba and a marimba. */
  function bar(midi: number, at: number, loud = 1, side = 0, ring = 0.9) {
    const f = note(midi), body = shaped([[at, 0], [at + 0.004, 0.20 * loud], [at + 0.05, 0.115 * loud], [at + ring * 0.4, 0.035 * loud], [at + ring, 0]], out, side), high = shaped([[at, 0], [at + 0.002, 0.07 * loud], [at + 0.09, 0]], out, side);
    body.connect(room);
    tone('sine', f, at, at + ring, body); tone('sine', f * 2.003, at, at + ring * 0.6, quiet(0.16, body));
    tone('sine', f * 5.42, at, at + 0.1, high);
  }
  /** Something soft lands on something else. */
  function thud(at: number, loud = 1, pitch = 120, side = 0) {
    const body = shaped([[at, 0], [at + 0.005, 0.30 * loud], [at + 0.16, 0]], out, side), wave = tone('sine', pitch, at, at + 0.18, body); slide(wave.frequency, [at, pitch], [at + 0.14, pitch * 0.5]);
    hiss(at, at + 0.09, filter('lowpass', 620, 0.6, shaped([[at, 0], [at + 0.004, 0.20 * loud], [at + 0.08, 0]], out, side)));
  }
  function click(at: number, loud = 1, pitch = 1500, side = 0) {
    hiss(at, at + 0.03, filter('bandpass', pitch, 3.2, shaped([[at, 0], [at + 0.001, 0.42 * loud], [at + 0.024, 0]], out, side)));
    tone('sine', pitch * 0.55, at, at + 0.05, shaped([[at, 0], [at + 0.001, 0.10 * loud], [at + 0.045, 0]], out, side));
  }
  /** Bat on ball. */
  function tock(at: number, loud: number) { click(at, 0.75 * loud, 1180, 0.05); tone('sine', 420, at, at + 0.06, shaped([[at, 0], [at + 0.001, 0.13 * loud], [at + 0.055, 0]])); }
  /** A few people clapping, not a stadium. */
  function applause(from: number, seconds: number, loud = 1, people = 11) {
    for (let p = 0; p < people; p++) {
      const pace = 0.19 + random() * 0.07, side = random() * 1.5 - 0.75, tint = 950 + random() * 1300;
      for (let at = from + random() * 0.35; at < from + seconds; at += pace * (0.92 + random() * 0.16)) { const k = (at - from) / seconds, level = Math.min(1, k * 7) * (1 - k) ** 0.8 * loud * (0.5 + random() * 0.5); if (level > 0.04) hiss(at, at + 0.03, filter('bandpass', tint, 1.4, shaped([[at, 0], [at + 0.0015, 0.115 * level], [at + 0.026, 0]], out, side))); }
    }
  }
  /** Insects in the grass: short groups of a very high, very quiet note. */
  function insects(from: number, to: number, loud = 1) {
    [[4350, -0.6, 0.62], [4720, 0.55, 0.81], [3980, 0.1, 1.07]].forEach(([pitch, side, every]) => {
      const level = shaped([[from, 0], [from + 0.7, 1], [to - 0.7, 1], [to, 0]], out, side), gate = new GainNode(audio, { gain: 0 }); gate.connect(level);
      for (let at = Math.max(0, from) + random() * every; at < to; at += every * (0.9 + random() * 0.25)) for (let n = 0; n < 4; n++) { const s = at + n * 0.055; slide(gate.gain, [s, 0], [s + 0.012, 0.0105 * loud], [s + 0.042, 0]); }
      tone('sine', pitch, from, to, gate);
    });
  }
  /** One bird, a long way off. */
  function bird(at: number, side: number, loud = 1) {
    [[0, 2900, 3500], [0.16, 3350, 2700], [0.34, 2850, 3300]].forEach(([wait, a, b]) => { const s = at + wait, wave = tone('sine', a, s, s + 0.14, shaped([[s, 0], [s + 0.03, 0.016 * loud], [s + 0.12, 0]], out, side)); slide(wave.frequency, [s, a], [s + 0.12, b]); });
  }
  /** Tyres on the road, with the whole car coming and going. */
  function road(from: number, to: number) {
    const near: [number, number][] = [[from, 0], [from + 0.9, 1], [to - 2.4, 0.8], [to - 0.5, 0.10], [to, 0]], low = filter('highpass', 85, 0.6, shaped(near.map(([at, k]) => [at, k * 0.20]))), high = shaped(near.map(([at, k]) => [at, k * 0.034]));
    hiss(from, to, filter('lowpass', 210, 0.5, low), brown); hiss(from, to, filter('bandpass', 760, 0.7, high));
    // The seams in the concrete, one axle after the other.
    for (let at = from + 0.7; at < to - 1.6; at += 0.92) for (const axle of [0, 0.11]) thud(at + axle, 0.13, 110);
  }
  function door(from: number, to: number) {
    const level = shaped([[from, 0], [from + 0.12, 1], [to - 0.12, 1], [to, 0]]), motor = filter('lowpass', 300, 0.8, quiet(0.034, level));
    tone('sawtooth', 58, from, to, motor); tone('sawtooth', 87.4, from, to, motor); hiss(from, to, filter('bandpass', 420, 0.8, quiet(0.05, level)));
    for (let i = 1; i < 5; i++) click(from + (to - from) * i / 5, 0.12, 900);
    thud(from, 0.30, 80); thud(to, 0.62, 70);
  }
  const boot = (at: number, loud = 1) => { thud(at, 0.9 * loud, 88); thud(at + 0.012, 0.5 * loud, 150); };
  /** Air rushing past while the camera flies. */
  const rush = (from: number, to: number, loud = 1) => { const level = shaped([[from, 0], [(from + to) / 2, 0.055 * loud], [to, 0]]), band = filter('bandpass', 300, 0.7, level); slide(band.frequency, [from, 260], [(from + to) / 2, 980], [to, 240]); hiss(from, to, band); };

  return { audio, random, shaped, tone, hiss, filter, quiet, slide, chord, bar, thud, click, tock, applause, insects, bird, road, door, boot, rush };
}
type Studio = ReturnType<typeof studio>;

/** The score: what is heard, and when. Each part reaches a little into the next one. */
function score({ scenes, total, balls, innings: [first, last], day }: Timeline): { from: number; to: number; play(studio: Studio): void }[] {
  const [home, drive, ground, back, away] = scenes, A = away.from, all = day.runs >= 114;
  /** The melody climbs with the score, two steps forward and one back. */
  const innings = (from: number, to: number) => ({ tock, bar, applause }: Studio) => balls.forEach(({ at, runs, before }, i) => {
    if (at < from || at >= to) return;
    tock(at, 0.42 + Math.min(6, runs) * 0.075);
    if (!runs) return;
    const climb = Math.floor((before + runs) / 114 * 9) + [0, 2, 1, 3][i % 4], big = !!day.split && runs >= 4, lands = at + GROUND.ball * 0.6;
    bar(scale(climb), lands, big ? 0.62 : 0.40, (i % 2 ? 1 : -1) * 0.35, big ? 0.9 : 0.55);
    if (big) bar(scale(climb + (runs === 6 ? 5 : 2)), lands + 0.05, 0.40, 0.2, 1.1);
    if (before < 100 && before + runs >= 100) applause(at + 0.15, 1.9, 0.55, 8);
  });
  const half = (first + last) / 2;
  return [
    // Home: the door, seven things on seven rising notes, the zip and the boot.
    { from: 0, to: home.to + 2.5, play({ insects, bird, click, door, chord, bar, thud, boot, shaped, filter, quiet, slide, tone, hiss, audio }) {
      insects(0, 4.2); bird(1.2, -0.5); bird(5.7, 0.6, 0.7); click(HOME.window, 0.35, 1900); door(...HOME.door);
      chord(CHORDS.D, 1.2, 7.6); chord(CHORDS.G, 7.8, 12.0);
      THINGS.forEach((_, i) => { const lands = leaves(i) + HOME.flight * 0.92; click(leaves(i), 0.28, 1700, 0.3); bar(scale(i), lands, 0.95, 0.15); thud(lands, 0.34, 130, -0.1); });
      // The zip: noise that the teeth switch on and off, faster and higher towards the end.
      const [from, to] = HOME.zip, band = filter('bandpass', 1400, 1.6, shaped([[from, 0], [from + 0.05, 0.085], [to - 0.06, 0.10], [to, 0]])), teeth = quiet(0.5, band), depth = new GainNode(audio, { gain: 0.5 }), buzz = tone('square', 70, from, to, depth);
      depth.connect(teeth.gain); slide(buzz.frequency, [from, 70], [to, 130]); slide(band.frequency, [from, 1400], [to, 3300]); hiss(from, to, teeth);
      thud(HOME.bagIn[1], 0.8, 105); boot(HOME.lid[1]);
    } },
    // The drive there, with the tune.
    { from: drive.from - 1, to: drive.to + 2.5, play({ road, chord, bar, bird }) {
      road(drive.from + 0.05, drive.to + 0.2); chord(CHORDS.Gwide, drive.from, drive.from + 3.8); chord(CHORDS.A, drive.from + 4.1, drive.to - 0.2);
      [0, 2, 4, 5, 4, 7].forEach((step, i) => bar(scale(step), drive.from + 0.8 + i * 1.12, 0.52, i % 2 ? 0.3 : -0.3, 1.4));
      bird(drive.from + 2.6, 0.7); bird(drive.from + 5.4, -0.6, 0.8);
    } },
    // The ground: the innings in two halves, then the bat goes up.
    { from: ground.from - 1, to: half + 2.6, play(studio) {
      const { rush, chord } = studio, part = (last - first) / 4;
      rush(ground.from + 0.1, first - 0.1); chord(CHORDS.D, ground.from, first - 0.2, 0.9); chord(CHORDS.D, first, first + part - 0.1, 0.95); chord(CHORDS.Bm, first + part, half - 0.1, 1.05);
      innings(first, half)(studio);
    } },
    { from: half - 1, to: last + 3, play(studio) {
      const part = (last - first) / 4;
      studio.chord(CHORDS.G, half, half + part - 0.1, 1.15); studio.chord(CHORDS.A, half + part, last - 0.1, 1.25);
      innings(half, last + 1)(studio);
    } },
    { from: last - 1, to: ground.to + 2.5, play({ chord, applause, bar, rush }) {
      chord(CHORDS.Dwide, last + 0.1, ground.to - 0.3, 1.25); applause(last + 0.1, 4.6, 1);
      if (all) [0, 2, 4, 5, 7, 9, 10].forEach((step, i) => bar(scale(step + 2), last + 0.1 + i * 0.165, 0.5, -0.6 + i * 0.2, 1.3));
      else [5, 4, 2].forEach((step, i) => bar(scale(step), last + 1.5 + i * 0.42, 0.42, 0, 1.6));
      rush(last + (all ? 0.9 : 2.4), last + (all ? 2.4 : 4.0), 0.8);
    } },
    // The drive home: the same tune, the other way round.
    { from: back.from - 1, to: back.to + 2.5, play({ road, chord, bar, insects }) {
      road(back.from, back.to - 0.1); chord(CHORDS.Bm, back.from + 0.1, back.from + 3.8); chord(CHORDS.G, back.from + 4.1, back.to - 0.1);
      [7, 4, 5, 4, 2, 0].forEach((step, i) => bar(scale(step), back.from + 0.8 + i * 1.12, 0.50, i % 2 ? -0.3 : 0.3, 1.4));
      insects(back.from + 3.6, A + 0.4, 0.8);
    } },
    // Everything goes back, on the same seven notes falling. Then the pen, the light and the door.
    { from: A - 1, to: total, play({ random, boot, thud, chord, bar, click, shaped, quiet, filter, hiss, door, insects }) {
      boot(A + AWAY.lid[0], 0.5); thud(A + AWAY.bagOut[0] + 0.1, 0.4, 110); thud(A + AWAY.cut + 0.15, 0.6, 105);
      chord(CHORDS.D, A + 1.6, A + 5.2); chord(CHORDS.G, A + 5.4, A + 8.4); chord(CHORDS.Dwide, A + 8.6, total - 1.8, 1.05);
      THINGS.forEach((_, i) => { const lands = A + returns(i) + AWAY.flight * 0.96; bar(scale(i), lands, 0.95, 0.15); click(lands, 0.36, 1500, 0.3); });
      const from = A + AWAY.pen[0], to = A + AWAY.pen[1], nib = quiet(0, shaped([[from, 0], [from + 0.02, 0.05], [to, 0.05], [to + 0.03, 0]])), strokes: [number, number][] = [[from, 0]];
      for (let at = from; at < to; at += 0.085) strokes.push([at + 0.07, random() < 0.16 ? 0.05 : 0.45 + random() * 0.55]);
      nib.gain.setValueAtTime(0, 0); strokes.forEach(([at, level]) => nib.gain.linearRampToValueAtTime(level, at - (A - 1)));
      hiss(from, to + 0.05, filter('bandpass', 3100, 0.9, nib));
      click(A + AWAY.light, 0.5, 2100); door(A + AWAY.door[0], A + AWAY.door[1]); insects(A + AWAY.light - 0.4, total, 1);
      click(A + AWAY.window, 0.3, 1900); bar(scale(0), A + AWAY.window + 0.1, 0.6, 0, 2.2); bar(scale(3), A + AWAY.window + 0.45, 0.42, 0.2, 2.2);
    } }
  ];
}

export async function makeSound(timeline: Timeline): Promise<AudioBuffer> {
  const { total, day } = timeline, stuff = materials(), parts = score(timeline);
  // Each part is made on its own, all at the same time, and then they are laid over each other.
  const takes = await Promise.all(parts.map(({ from, to, play }, i) => { const room = studio(Math.max(0, from), to, day.runs * 7 + i, stuff); play(room); return room.audio.startRendering(); }));
  const film = new AudioBuffer({ length: Math.ceil(total * RATE), numberOfChannels: 2, sampleRate: RATE });
  let peak = 0;
  for (let c = 0; c < 2; c++) {
    const data = film.getChannelData(c);
    takes.forEach((take, n) => { const from = take.getChannelData(c), start = Math.round(Math.max(0, parts[n].from) * RATE), length = Math.min(from.length, data.length - start); for (let i = 0; i < length; i++) data[start + i] += from[i]; });
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  }
  // One level for the whole film, and a soft end.
  const lift = Math.min(3, 0.89 / Math.max(0.05, peak)), fade = Math.round(1.2 * RATE);
  for (let c = 0; c < 2; c++) { const data = film.getChannelData(c); for (let i = 0; i < data.length; i++) data[i] *= lift * Math.min(1, (data.length - i) / fade); }
  return film;
}

/** Made once for each day, then kept. */
const made = new Map<DayId, Promise<AudioBuffer>>();
export const soundOf = (day: DayId) => { let film = made.get(day); if (!film) { film = makeSound(timelines[day]); made.set(day, film); film.catch(() => made.delete(day)); } return film; };

/** Plays the sound of a film, and keeps the time for it. */
export function createPlayer(busy: (making: boolean) => void) {
  const context = new AudioContext({ latencyHint: 'playback' }), gate = new GainNode(context, { gain: 0.9 });
  gate.connect(context.destination); void context.resume();
  let source: AudioBufferSourceNode | null = null, began = 0, from = 0, turn = 0;
  const stop = () => { turn++; source?.stop(); source?.disconnect(); source = null; };
  async function ready(day: DayId) { let waiting = true; const slow = setTimeout(() => { if (waiting) busy(true); }, 150); try { return await soundOf(day); } finally { waiting = false; clearTimeout(slow); busy(false); } }
  return {
    ready,
    async start(day: DayId, at: number) {
      stop();
      const mine = turn, asked = context.currentTime, buffer = await ready(day);
      // Something else happened while the sound was being made.
      if (mine !== turn) return;
      await context.resume();
      if (mine !== turn) return;
      const late = context.currentTime - asked;
      source = new AudioBufferSourceNode(context, { buffer }); source.connect(gate);
      from = Math.min(buffer.duration, at + late); began = context.currentTime + 0.02;
      source.start(began, from);
    },
    stop,
    /** Where the sound is, in seconds of the film, or null while there is none. */
    time: () => source ? from + Math.max(0, context.currentTime - began - (context.outputLatency || 0)) : null,
    close() { stop(); void context.close(); }
  };
}
export type Player = ReturnType<typeof createPlayer>;
