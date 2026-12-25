/**
 * Makes the video, on the visitor's own device. The page's 3D scenes draw every frame, the words go on
 * top, and the browser's own encoder packs them. Nothing leaves the device.
 *
 * Where the browser can only record what is on the screen, it plays the film once and records that.
 */
import { timelines } from '../clock.ts';
import type { Film } from '../scene/film.ts';
import { RATE, soundOf } from '../sound.ts';
import { video, type DayId } from '../story.ts';
import { createFrame, fileName, SIZES, type Shape } from './frame.ts';
import { writeMp4, type Piece, type Sound } from './mp4.ts';
import { AHEAD, createPacker, type Packer } from './pack.ts';

export interface Order { day: DayId; shape: Shape; sound: boolean; /** Record while it plays, even if the fast way is there. For tests. */ live?: boolean }
export interface Watch { paper: HTMLCanvasElement; signal: AbortSignal; tell(part: number, words: string): void }
export interface Made { blob: Blob; name: string; /** Something the visitor should know. */ note: string }

const FPS = 30;
/** The colours of HD video. */
const HD: VideoColorSpaceInit = { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false };
const bytes = (source: AllowSharedBufferSource) => ArrayBuffer.isView(source) ? new Uint8Array(source.buffer, source.byteOffset, source.byteLength).slice() : new Uint8Array(source as ArrayBuffer).slice();
/** Let the page breathe. Unlike a timer, this is not slowed down in a tab at the back. */
const breathe = () => new Promise<void>(done => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); done(); }; port2.postMessage(0); });

async function pictureEncoder(shape: Shape): Promise<VideoEncoderConfig | null> {
  if (!('VideoEncoder' in window)) return null;
  const [width, height] = SIZES[shape];
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.64002a', 'avc1.42002a']) {
    const config: VideoEncoderConfig = { codec, width, height, framerate: FPS, bitrate: Math.round(width * height * 3.6), latencyMode: 'quality', avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(config)).supported) return config; } catch { /* Not this one. */ }
  }
  return null;
}

async function packSound(film: AudioBuffer): Promise<Sound | null> {
  if (!('AudioEncoder' in window)) return null;
  for (const [codec, name, step, bitrate] of [['mp4a.40.2', 'aac', 1024, 160000], ['opus', 'opus', 960, 128000]] as const) {
    const config: AudioEncoderConfig = { codec, sampleRate: RATE, numberOfChannels: 2, bitrate };
    try {
      if (!(await AudioEncoder.isConfigSupported(config)).supported) continue;
      const pieces: Piece[] = []; let known: Uint8Array = name === 'aac' ? Uint8Array.of(0x11, 0x90) : new Uint8Array(0), broken: unknown = null;
      const encoder = new AudioEncoder({ output(chunk, about) { const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); pieces.push({ data, key: true, at: chunk.timestamp }); if (about?.decoderConfig?.description) known = bytes(about.decoderConfig.description); }, error(error) { broken = error; } });
      encoder.configure(config);
      const left = film.getChannelData(0), right = film.getChannelData(1), size = RATE / 10;
      for (let at = 0; at < film.length && !broken; at += size) {
        const count = Math.min(size, film.length - at), data = new Float32Array(count * 2); data.set(left.subarray(at, at + count)); data.set(right.subarray(at, at + count), count);
        const sample = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: count, numberOfChannels: 2, timestamp: Math.round(at / RATE * 1e6), data });
        encoder.encode(sample); sample.close();
      }
      await encoder.flush(); encoder.close();
      if (broken || !pieces.length) continue;
      return { codec: name, rate: RATE, channels: 2, config: known, step, pieces };
    } catch (error) { console.warn('No sound as', codec, error); }
  }
  return null;
}

export async function makeVideo(film: Film, { day, shape, sound, live = false }: Order, { paper, signal, tell }: Watch): Promise<Made> {
  const [width, height] = SIZES[shape], frame = createFrame(day, shape), { total } = timelines[day], pen = paper.getContext('2d', { alpha: false })!;
  paper.width = width; paper.height = height;
  film.resize(width, height, 1);
  /** The whole frame on the paper, for the window and for the slow ways. */
  const draw = (t: number) => { film.draw(day, t, { cover: frame.cover(t) }); pen.drawImage(film.renderer.domElement, 0, 0, width, height); frame.draw(pen, t); };
  draw(0);

  let heard: AudioBuffer | null = null, note = '';
  if (sound) { tell(0, video.sounding); await breathe(); try { heard = await soundOf(day); } catch (error) { console.warn('No sound.', error); note = video.silent; } }
  signal.throwIfAborted();
  const config = live ? null : await pictureEncoder(shape);
  if (!config) return record(day, shape, total, heard, note, draw, { paper, signal, tell });
  const packed = heard && await packSound(heard);
  if (heard && !packed) note = video.silent;
  signal.throwIfAborted();

  const pieces: Piece[] = [], count = Math.round(total * FPS); let about: VideoDecoderConfig | undefined, broken: DOMException | null = null;
  // The words are drawn on a clear sheet of their own. The graphics card lays it over the picture.
  const sheet = Object.assign(document.createElement('canvas'), { width, height }), ink = sheet.getContext('2d')!;
  let packer: Packer | null = null; try { packer = createPacker(film.renderer, width, height); } catch (error) { console.warn('The slower way.', error); }
  const encoder = new VideoEncoder({ output(chunk, more) { const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); pieces.push({ data, key: chunk.type === 'key', at: chunk.timestamp }); about ??= more?.decoderConfig; }, error(error) { broken = error; } });
  try {
    encoder.configure(config);
    const began = performance.now(), shown = { timestamp: 0, duration: Math.round(1e6 / FPS) };
    const encode = async (picture: VideoFrame, i: number) => {
      encoder.encode(picture, { keyFrame: i % (FPS * 2) === 0 }); picture.close();
      // Do not let the frames pile up in memory.
      while (encoder.encodeQueueSize > 4 && !broken) await breathe();
    };
    const collect = async (i: number) => encode(new VideoFrame(await packer!.take(), { ...shown, timestamp: Math.round(i * 1e6 / FPS), format: 'I420', codedWidth: width, codedHeight: height, colorSpace: HD }), i);
    for (let i = 0; i < count; i++) {
      signal.throwIfAborted(); if (broken) throw broken;
      const t = i / FPS;
      if (packer) {
        film.draw(day, t, { cover: frame.cover(t) }); ink.clearRect(0, 0, width, height); frame.draw(ink, t); packer.put(sheet);
        if (i % 6 === 0) { pen.drawImage(film.renderer.domElement, 0, 0, width, height); pen.drawImage(sheet, 0, 0); }
        if (i >= AHEAD - 1) await collect(i - AHEAD + 1);
      } else { draw(t); await encode(new VideoFrame(paper, { ...shown, timestamp: Math.round(i * 1e6 / FPS) }), i); await breathe(); }
      if (i % 15 === 0) { const part = i / count, spent = (performance.now() - began) / 1000, left = spent / Math.max(part, 0.001) - spent; tell(part, `${video.working}. ${Math.round(part * 100)}%${spent > 3 ? `, about ${left < 90 ? `${Math.max(1, Math.round(left))} seconds` : `${Math.round(left / 60)} minutes`} left` : ''}.`); }
    }
    if (packer) for (let i = Math.max(0, count - AHEAD + 1); i < count; i++) await collect(i);
    await encoder.flush();
    if (broken) throw broken;
  } finally { if (encoder.state !== 'closed') encoder.close(); packer?.dispose(); }
  if (!about?.description) throw new Error('The encoder did not describe its pictures.');
  return { blob: writeMp4({ width, height, fps: FPS, config: bytes(about.description), colour: packer ? HD : about.colorSpace, pieces }, packed), name: fileName(day, shape), note };
}

/** The slow way: play the film once and record it. */
async function record(day: DayId, shape: Shape, total: number, heard: AudioBuffer | null, note: string, draw: (t: number) => void, { paper, signal, tell }: Watch): Promise<Made> {
  const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(kind => 'MediaRecorder' in window && MediaRecorder.isTypeSupported(kind));
  if (!type) throw new Error('This browser cannot record.');
  const stream = paper.captureStream(FPS), context = heard && new AudioContext(), source = context && new AudioBufferSourceNode(context, { buffer: heard }), parts: Blob[] = [];
  if (context && source) { const out = context.createMediaStreamDestination(); source.connect(out); stream.addTrack(out.stream.getAudioTracks()[0]); await context.resume(); }
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: paper.width * paper.height * 3.6, audioBitsPerSecond: 160000 });
  recorder.ondataavailable = ({ data }) => { if (data.size) parts.push(data); };
  const ended = new Promise<void>((done, failed) => { recorder.onstop = () => done(); recorder.onerror = () => failed(new Error('The recording stopped.')); });
  try {
    recorder.start(1000); source?.start();
    const began = performance.now();
    for (let t = 0, said = -1; t < total;) {
      signal.throwIfAborted();
      draw(t);
      if (Math.floor(t) !== said) { said = Math.floor(t); tell(t / total, `${video.working}. ${Math.round(t / total * 100)}%. ${video.live}`); }
      await new Promise(requestAnimationFrame);
      t = (performance.now() - began) / 1000;
    }
    draw(total); await new Promise(done => setTimeout(done, 120));
    recorder.stop(); await ended;
  } finally { if (recorder.state !== 'inactive') recorder.stop(); stream.getTracks().forEach(track => track.stop()); void context?.close(); }
  const kind = type.split(';')[0];
  return { blob: new Blob(parts, { type: kind }), name: fileName(day, shape, kind.endsWith('mp4') ? 'mp4' : 'webm'), note };
}
