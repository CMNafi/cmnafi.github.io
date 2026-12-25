/**
 * What is written on the pictures of a video: the date, the score, the subtitles, the sun on its curve,
 * and a title at both ends. Everything depends only on the moment, so every video comes out the same.
 */
import { between, blend, gently, HOLD, HORIZON, lineAt, noteAt, sceneAt, scoreAt, sunOn, sunPath, timelines } from '../clock.ts';
import { discColour, skyColour } from '../scene/hours.ts';
import type { Cover } from '../scene/film.ts';
import { days, intro, SCENES, video, type DayId } from '../story.ts';

export type Shape = (typeof video.shapes)[number]['id'];
export const SIZES: Record<Shape, [width: number, height: number]> = { tall: [1080, 1920], square: [1080, 1080], wide: [1920, 1080] };

/**
 * Where things go, in pixels. Apps lay their own buttons over tall videos: about 220 pixels at the top,
 * 420 at the bottom, and a strip on the right. Nothing important is drawn there.
 */
const PLACES = {
  tall: { edge: 84, head: 262, big: 44, title: 512, name: 196, tally: { x: 540, y: 520, size: 236, align: 'center' }, says: 1432, line: 60, raw: 32, wide: 830, curve: [84, 1486, 912, 92], cover: { left: 0, right: 0, top: 0.155, bottom: 0.33 }, ground: 0.27 },
  square: { edge: 56, head: 92, big: 38, title: 236, name: 118, tally: { x: 1024, y: 214, size: 168, align: 'right' }, says: 912, line: 48, raw: 27, wide: 900, curve: [56, 950, 968, 80], cover: { left: 0, right: 0, top: 0.13, bottom: 0.22 }, ground: 0.13 },
  wide: { edge: 76, head: 104, big: 42, title: 284, name: 168, tally: { x: 1844, y: 262, size: 218, align: 'right' }, says: 902, line: 52, raw: 29, wide: 1300, curve: [76, 944, 1768, 84], cover: { left: 0, right: 0, top: 0.09, bottom: 0.20 }, ground: 0.09 }
} as const;

type Pen = CanvasRenderingContext2D;

export function createFrame(id: DayId, shape: Shape) {
  const [w, h] = SIZES[shape], place = PLACES[shape], timeline = timelines[id], { day, scenes, total, innings: [first] } = timeline, look = getComputedStyle(document.body);
  const sans = look.getPropertyValue('--sans') || 'system-ui, sans-serif', mono = look.getPropertyValue('--mono') || 'monospace', [cx, cy, cw, ch] = place.curve;
  const inBox = (path: string) => { const out = new Path2D(); out.addPath(new Path2D(path), new DOMMatrix([cw / 1000, 0, 0, ch / 100, cx, cy])); return out; };
  const way = inBox(sunPath(timeline)), air = inBox(`${sunPath(timeline)}L1000 100L0 100Z`);
  // A tall frame is too narrow for the title in one line.
  const title = shape === 'tall' ? intro.title.split(/ (.+)/).filter(Boolean) : [intro.title];
  let hours: CanvasGradient | null = null, top: CanvasGradient | null = null, low: CanvasGradient | null = null;

  const shadow = (pen: Pen, blur: number, dark = 0.6) => { pen.shadowColor = `rgba(4,10,24,${dark})`; pen.shadowBlur = blur; };
  /** Break a line where both halves are about as long. */
  function broken(pen: Pen, text: string, room: number) {
    if (pen.measureText(text).width <= room) return [text];
    const words = text.split(' '); let best = [text], worst = Infinity;
    for (let i = 1; i < words.length; i++) { const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')], wide = Math.max(...pair.map(part => pen.measureText(part).width)); if (wide < worst) { worst = wide; best = pair; } }
    return best;
  }
  const strip = (pen: Pen, text: string, x: number, y: number, size: number, pad: number, colour: string, back: string) => { const wide = pen.measureText(text).width; pen.fillStyle = back; pen.fillRect(x - wide / 2 - pad, y - size * 0.98, wide + pad * 2, size * 1.34); pen.fillStyle = colour; pen.fillText(text, x, y); };

  return {
    width: w, height: h,
    /** The part of the frame that the words need. On the ground a tall frame keeps room for the score. */
    cover(t: number): Cover { const [, drive, ground, back] = scenes, k = gently(t, drive.to - 1.2, ground.from + 1.2) * (1 - gently(t, ground.to - 1.8, back.from + 0.6)); return { ...place.cover, top: blend(place.cover.top, place.ground, k) }; },

    /** Everything that lies over the picture at this moment. */
    draw(pen: Pen, t: number) {
      const { id: scene, index } = sceneAt(timeline, t), opening = 1 - gently(t, 1.9, 2.5), leaving = gently(t, total - HOLD, total - HOLD + 0.35), ending = gently(t, total - HOLD + 0.35, total - HOLD + 0.95);
      pen.save(); pen.textBaseline = 'alphabetic'; pen.lineJoin = 'round';
      if (!top || !low || !hours) {
        top = pen.createLinearGradient(0, 0, 0, h * 0.24); top.addColorStop(0, 'rgba(6,14,30,0.66)'); top.addColorStop(1, 'rgba(6,14,30,0)');
        const from = place.says / h - 0.16; low = pen.createLinearGradient(0, h * from, 0, h); low.addColorStop(0, 'rgba(6,14,30,0)'); low.addColorStop(0.55, 'rgba(6,14,30,0.62)'); low.addColorStop(1, 'rgba(6,14,30,0.80)');
        hours = pen.createLinearGradient(cx, 0, cx + cw, 0); for (let i = 0; i <= 40; i++) hours.addColorStop(i / 40, skyColour(sunOn(timeline, i / 40 * total).up));
      }
      pen.fillStyle = top; pen.fillRect(0, 0, w, h * 0.24);
      pen.fillStyle = low; pen.fillRect(0, h * 0.4, w, h * 0.6);

      /* The three colours, the date, and where we are. */
      const size = place.big, k = size / 24;
      pen.save(); pen.translate(place.edge, place.head - size * 0.88); pen.scale(k, k);
      ([['#f42c49', 0, 11], ['#ffcb21', 15, 8], ['#3186ff', 27, 7]] as const).forEach(([colour, x, wide]) => { pen.fillStyle = colour; pen.beginPath(); pen.moveTo(x, 24); pen.lineTo(x + 15, 0); pen.lineTo(x + 15 + wide, 0); pen.lineTo(x + wide, 24); pen.fill(); });
      pen.restore();
      shadow(pen, 16, 0.55); pen.textAlign = 'left';
      pen.fillStyle = '#ffffff'; pen.font = `800 ${size}px ${sans}`; const from = place.edge + 49 * k + size * 0.5; pen.fillText(day.date, from, place.head);
      pen.globalAlpha = Math.min(1 - opening, 1 - leaving); shadow(pen, 12, 0.9); pen.font = `600 ${Math.round(size * 0.76)}px ${sans}`; pen.fillText(scene === 'ground' ? day.match : SCENES[index].name, from, place.head + size * 1.12); pen.globalAlpha = 1;

      /* The title at the start, and the address at the end. */
      const titled = Math.max(opening, ending);
      if (titled > 0.001) {
        pen.globalAlpha = titled; shadow(pen, 34, 0.75); pen.fillStyle = '#ffffff'; pen.font = `900 ${place.name}px ${sans}`; pen.letterSpacing = `${-place.name * 0.024}px`;
        title.forEach((part, i) => pen.fillText(part, place.edge - place.name * 0.05, place.title + i * place.name * 0.94)); pen.letterSpacing = '0px';
        pen.fillStyle = '#ffffff'; pen.font = `650 ${Math.round(place.big * 1.3)}px ${sans}`; pen.fillText(`${day.runs}${day.notOut ? ' not out' : ''} off ${day.balls} balls`, place.edge, place.title + (title.length - 1) * place.name * 0.94 + place.big * 2.1);
        pen.globalAlpha = 1;
      }

      /* The score, as large as on TV. */
      const shown = scene === 'ground' ? gently(t, first - 0.6, first - 0.2) * (1 - gently(t, scenes[2].to - 0.5, scenes[2].to - 0.1)) : 0;
      if (shown > 0.001) {
        const score = scoreAt(timeline, t), star = day.notOut && score.runs === day.runs, { x, y, size, align } = place.tally;
        pen.globalAlpha = shown; shadow(pen, 40, 0.6); pen.letterSpacing = `${-size * 0.045}px`; pen.font = `900 ${size}px ${sans}`; pen.textAlign = 'left';
        const wide = pen.measureText(String(score.runs)).width, more = star ? pen.measureText('*').width : 0, left = align === 'center' ? x - wide / 2 : x - wide - more;
        pen.fillStyle = '#ffffff'; pen.fillText(String(score.runs), left, y); if (star) { pen.fillStyle = '#ffcf31'; pen.fillText('*', left + wide, y); }
        pen.letterSpacing = '0px'; pen.textAlign = align; pen.font = `700 ${Math.round(size * 0.18)}px ${sans}`; shadow(pen, 18, 0.85); pen.fillStyle = '#ffffff'; pen.fillText(score.balls === 1 ? '1 ball' : `${score.balls} balls`, x, y + size * 0.27);
        pen.globalAlpha = 1;
      }

      /* The subtitles: the short note first, then the plain line. */
      pen.shadowColor = 'transparent'; pen.textAlign = 'center';
      const line = lineAt(timeline, t), since = timeline.lines.findLast(({ at }) => t >= at)?.at ?? 0, note = scene === 'ground' ? '' : noteAt(timeline, t), middle = w / 2;
      if (leaving < 1) {
        pen.font = `750 ${place.line}px ${sans}`;
        const lines = line ? broken(pen, line, place.wide) : [], rise = between(t, since, since + 0.16);
        pen.globalAlpha = (1 - leaving) * (0.25 + 0.75 * rise);
        lines.forEach((text, i) => strip(pen, text, middle, place.says - (lines.length - 1 - i) * place.line * 1.34, place.line, place.line * 0.36, '#ffffff', 'rgba(2,6,14,0.8)'));
        pen.globalAlpha = 1 - leaving;
        if (note) { pen.font = `500 ${place.raw}px ${mono}`; strip(pen, note, middle, place.says - Math.max(1, lines.length) * place.line * 1.34 - place.raw * 0.42, place.raw, place.raw * 0.45, '#cfdaee', 'rgba(2,6,14,0.62)'); }
      }
      if (ending > 0) { pen.globalAlpha = ending; pen.font = `700 ${Math.round(place.line * 0.78)}px ${sans}`; strip(pen, video.address, middle, place.says, Math.round(place.line * 0.78), place.line * 0.36, '#ffffff', 'rgba(2,6,14,0.8)'); }
      pen.globalAlpha = 1;

      /* The sun on its curve. */
      const sun = sunOn(timeline, t), x = cx + cw * t / total, y = cy + ch * sun.y / 100, colour = discColour(sun.up);
      pen.lineCap = 'round';
      pen.fillStyle = hours; pen.globalAlpha = 0.26; pen.fill(air); pen.globalAlpha = 1;
      pen.strokeStyle = 'rgba(255,255,255,0.34)'; pen.lineWidth = 2.5; pen.stroke(way);
      pen.save(); pen.beginPath(); pen.rect(cx - 10, cy - 40, x - cx + 10, ch + 80); pen.clip(); pen.globalAlpha = 0.92; pen.fill(air); pen.globalAlpha = 1; pen.strokeStyle = '#ffffff'; pen.lineWidth = 4; pen.stroke(way); pen.restore();
      pen.strokeStyle = 'rgba(255,255,255,0.32)'; pen.lineWidth = 1.5; pen.beginPath(); pen.moveTo(cx, cy + ch * HORIZON / 100); pen.lineTo(cx + cw, cy + ch * HORIZON / 100); pen.stroke();
      pen.fillStyle = 'rgba(6,14,30,0.7)'; pen.beginPath(); pen.arc(x, y, 25, 0, 7); pen.fill();
      pen.shadowColor = colour; pen.shadowBlur = 34; pen.fillStyle = colour; pen.beginPath(); pen.arc(x, y, 19, 0, 7); pen.fill();
      pen.restore();
    }
  };
}
export const fileName = (id: DayId, shape: Shape, kind = 'mp4') => { const { name, runs, notOut } = days[id]; return `there-and-back-${name.toLowerCase().replace(/\W+/g, '-')}-${runs}${notOut ? '-not-out' : ''}-${shape}.${kind}`; };
