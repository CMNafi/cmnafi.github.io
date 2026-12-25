/**
 * Writes an MP4 file: one H.264 picture track and, if there is sound, one sound track.
 *
 * The index comes before the pictures, so the file can start to play before all of it has arrived.
 * Everything is as in ISO/IEC 14496-12, -14 and -15. Numbers in an MP4 are big-endian.
 */
export interface Piece { data: Uint8Array; key: boolean; /** When it is shown, in microseconds. */ at: number }
export interface Picture { width: number; height: number; fps: number; /** The avcC record from the encoder. */ config: Uint8Array; colour?: { primaries?: string | null; transfer?: string | null; matrix?: string | null; fullRange?: boolean | null }; pieces: Piece[] }
export interface Sound { codec: 'aac' | 'opus'; rate: number; channels: number; /** What the encoder says a player has to know. */ config: Uint8Array; /** Samples in one piece. */ step: number; pieces: Piece[] }

const text = (s: string) => Uint8Array.from(s, letter => letter.charCodeAt(0)), u8 = (...n: number[]) => Uint8Array.from(n), none = (count: number) => new Uint8Array(count);
const u16 = (...n: number[]) => { const out = new DataView(new ArrayBuffer(n.length * 2)); n.forEach((value, i) => out.setUint16(i * 2, value)); return new Uint8Array(out.buffer); };
const u32 = (...n: number[]) => { const out = new DataView(new ArrayBuffer(n.length * 4)); n.forEach((value, i) => out.setUint32(i * 4, value)); return new Uint8Array(out.buffer); };
const join = (parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0)); let at = 0; for (const part of parts) { out.set(part, at); at += part.length; } return out; };
const box = (name: string, ...parts: Uint8Array[]) => { const body = join(parts); return join([u32(body.length + 8), text(name), body]); };
const full = (name: string, version: number, flags: number, ...parts: Uint8Array[]) => box(name, u32(version * 2 ** 24 + flags), ...parts);
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000), CLOCK = 1000;

/** The numbers that MP4 has for the names that a browser gives to colours. */
const PRIMARIES: Record<string, number> = { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 }, TRANSFER: Record<string, number> = { bt709: 1, smpte170m: 6, linear: 8, 'iec61966-2-1': 13 }, MATRICES: Record<string, number> = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 };

interface Track { id: number; scale: number; /** Length of one piece in this track's own clock. */ step: number; pieces: Piece[]; entry: Uint8Array; sound: boolean; width: number; height: number; /** Which pieces lie together, and where. */ groups: { count: number; at: number }[] }

/** The same number many times in a row is written once, with a count. */
function runs(values: number[]) { const out: number[] = []; for (const value of values) { if (out.length && out[out.length - 1] === value) out[out.length - 2]++; else out.push(1, value); } return out; }

function trak({ id, scale, step, pieces, entry, sound, width, height, groups }: Track, length: number) {
  // An encoder may hand over pictures out of order. Then a second list says how much later each one is shown.
  const later = pieces.map((piece, i) => Math.round(piece.at * scale / 1e6) - i * step), early = sound ? 0 : Math.max(0, -Math.min(...later.slice(0, 64))), waits = later.map(value => Math.max(0, value + early));
  const keys = pieces.flatMap((piece, i) => piece.key ? [i + 1] : []), perGroup: number[] = [];
  groups.forEach(({ count }, i) => { if (!i || groups[i - 1].count !== count) perGroup.push(i + 1, count, 1); });
  return box('trak',
    full('tkhd', 0, 3, u32(0, 0, id, 0, Math.round(length * CLOCK), 0, 0), u16(0, 0, sound ? 0x100 : 0, 0), MATRIX, u32(width * 65536, height * 65536)),
    box('edts', full('elst', 0, 0, u32(1, Math.round(length * CLOCK), early), u16(1, 0))),
    box('mdia',
      full('mdhd', 0, 0, u32(0, 0, scale, pieces.length * step), u16(0x55c4, 0)),
      full('hdlr', 0, 0, u32(0), text(sound ? 'soun' : 'vide'), none(12), text(sound ? 'Sound\0' : 'Picture\0')),
      box('minf',
        sound ? full('smhd', 0, 0, none(4)) : full('vmhd', 0, 1, none(8)),
        box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
        box('stbl',
          full('stsd', 0, 0, u32(1), entry),
          full('stts', 0, 0, u32(1, pieces.length, step)),
          ...(!sound && waits.some(Boolean) ? [full('ctts', 0, 0, u32(runs(waits).length / 2, ...runs(waits)))] : []),
          ...(sound ? [] : [full('stss', 0, 0, u32(keys.length, ...keys))]),
          full('stsc', 0, 0, u32(perGroup.length / 3, ...perGroup)),
          full('stsz', 0, 0, u32(0, pieces.length, ...pieces.map(piece => piece.data.length))),
          full('stco', 0, 0, u32(groups.length, ...groups.map(group => group.at)))))));
}

function pictureEntry({ width, height, config, colour }: Picture) {
  const tag = colour && [PRIMARIES[colour.primaries ?? ''], TRANSFER[colour.transfer ?? ''], MATRICES[colour.matrix ?? '']];
  return box('avc1', none(6), u16(1), none(16), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), none(32), u16(0x18, 0xffff), box('avcC', config),
    ...(tag && tag.every(value => value !== undefined) ? [box('colr', text('nclx'), u16(...tag), u8(colour!.fullRange ? 0x80 : 0))] : []));
}
function soundEntry({ codec, rate, channels, config, pieces, step }: Sound) {
  const head = [none(6), u16(1), none(8), u16(channels, 16, 0, 0), u32(rate * 65536)];
  if (codec === 'opus') { // The same facts as in the encoder's own header, which counts the other way round.
    const from = new DataView(config.buffer, config.byteOffset, config.byteLength), ok = config.length >= 19;
    return box('Opus', ...head, box('dOps', u8(0, channels), u16(ok ? from.getUint16(10, true) : 312), u32(rate), u16(0), u8(0)));
  }
  const rateNow = Math.round(pieces.reduce((sum, piece) => sum + piece.data.length, 0) * 8 / (pieces.length * step / rate)), part = (tag: number, ...bytes: Uint8Array[]) => { const body = join(bytes); return join([u8(tag, body.length), body]); };
  return box('mp4a', ...head, full('esds', 0, 0, part(3, u16(2), u8(0), part(4, u8(0x40, 0x15, 0, 0, 0), u32(rateNow, rateNow), part(5, config)), part(6, u8(2)))));
}

export function writeMp4(picture: Picture, sound: Sound | null): Blob {
  const length = picture.pieces.length / picture.fps, tracks: Track[] = [{ id: 1, scale: picture.fps * 512, step: 512, pieces: picture.pieces, entry: pictureEntry(picture), sound: false, width: picture.width, height: picture.height, groups: [] }];
  if (sound) tracks.push({ id: 2, scale: sound.rate, step: sound.step, pieces: sound.pieces, entry: soundEntry(sound), sound: true, width: 0, height: 0, groups: [] });

  // Half a second of pictures, then half a second of sound, and so on, so a player never has to jump around in the file.
  const order: { track: Track; group: number; pieces: Piece[] }[] = [];
  for (let half = 0, more = true; more; half++) {
    more = false;
    for (const track of tracks) {
      const each = Math.round(track.scale / 2 / track.step), pieces = track.pieces.slice(half * each, (half + 1) * each);
      if (!pieces.length) continue;
      more = true; track.groups.push({ count: pieces.length, at: 0 }); order.push({ track, group: track.groups.length - 1, pieces });
    }
  }
  const type = box('ftyp', text('isom'), u32(512), text('isomiso2avc1mp41'));
  const index = () => box('moov', full('mvhd', 0, 0, u32(0, 0, CLOCK, Math.round(length * CLOCK), 0x10000), u16(0x100), none(10), MATRIX, none(24), u32(tracks.length + 1)), ...tracks.map(track => trak(track, length)));
  // The index says where everything is, and its own size decides that. So it is written twice.
  let at = type.length + index().length + 8, size = 8;
  for (const { track, group, pieces } of order) { track.groups[group].at = at; for (const { data } of pieces) { at += data.length; size += data.length; } }
  return new Blob([type, index(), u32(size), text('mdat'), ...order.flatMap(({ pieces }) => pieces.map(piece => piece.data as BlobPart))], { type: 'video/mp4' });
}
