/** The small charts in the panels. All of them are drawn from the simulation, never from real data. */
import { drawCircuit, drawDot, drawTraces, fitCircuit, INK, ROWS, traceRows, type TraceBox } from '../draw.ts';
import { read, timeAtDistance, type Lap } from '../sim/lap.ts';
import { gaps, type Show } from '../sim/show.ts';
import { allPlans, bestPlan, RACE_LAPS, type Plan } from '../sim/strategy.ts';
import { cornerAhead, track } from '../sim/track.ts';

const MONO = 'ui-monospace, "Cascadia Mono", Consolas, Menlo, monospace';

/** Canvases that keep themselves sharp at any size. */
const known = new Map<HTMLCanvasElement, { width: number; height: number; changed: boolean }>();
let watcher: ResizeObserver | null = null;
export function sheet(canvas: HTMLCanvasElement, again = false) {
  let size = known.get(canvas);
  if (size && again) Object.assign(size, { width: canvas.clientWidth, height: canvas.clientHeight, changed: true });
  if (!size) {
    size = { width: canvas.clientWidth, height: canvas.clientHeight, changed: true };
    known.set(canvas, size);
    watcher ??= new ResizeObserver(entries => entries.forEach(entry => {
      const one = known.get(entry.target as HTMLCanvasElement);
      if (one) { one.width = entry.contentRect.width; one.height = entry.contentRect.height; one.changed = true; }
    }));
    watcher.observe(canvas);
  }
  const ratio = Math.min(2.5, window.devicePixelRatio || 1), pen = canvas.getContext('2d')!;
  if (size.changed) { canvas.width = Math.max(1, Math.round(size.width * ratio)); canvas.height = Math.max(1, Math.round(size.height * ratio)); size.changed = false; }
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  pen.clearRect(0, 0, size.width, size.height);
  return { pen, width: size.width, height: size.height };
}

const show1 = (row: typeof ROWS[number], value: number) => row.unit === '%' ? Math.round(value * 100) : Math.round(value);

/** Speed, throttle, brake and gear, with a line you can move to read any point of the lap. */
export function traceChart(figure: HTMLElement, lap: Lap) {
  const plot = figure.querySelector<HTMLElement>('.plot')!, canvas = plot.querySelector('canvas')!, tip = plot.querySelector<HTMLElement>('.read')!, lock = plot.querySelector<HTMLElement>('.lock')!;
  const labels = ROWS.map(row => { const label = plot.querySelector<HTMLElement>(`[data-row="${row.channel}"]`)!; return { row, label, value: label.querySelector('output')! }; });
  let cursor: number | null = null, reached = 0, laid = 0;
  lock.style.left = `${lap.lock.s / track.length * 100}%`;

  const point = (s: number | null) => {
    cursor = s;
    tip.hidden = s === null;
    if (s === null) return;
    const time = timeAtDistance(lap, s), corner = cornerAhead(s), share = s / track.length;
    tip.innerHTML = `<b>${Math.round(s)} m, turn ${corner.number}</b>${ROWS.map(row => `<span><i>${row.name}</i>${show1(row, read(lap, row.channel, time))}${row.unit === '%' ? '%' : ''}</span>`).join('')}`;
    tip.style.left = `${share * 100}%`;
    tip.style.transform = share > 0.55 ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)';
  };
  const fromPointer = (event: PointerEvent) => { const box = plot.getBoundingClientRect(); point(Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * (track.length - 1)); };
  plot.addEventListener('pointermove', fromPointer);
  plot.addEventListener('pointerdown', fromPointer);
  plot.addEventListener('pointerleave', () => point(null));
  plot.addEventListener('blur', () => point(null));
  plot.addEventListener('keydown', event => {
    const move = { ArrowRight: 40, ArrowLeft: -40, Home: -1e6, End: 1e6 }[event.key];
    if (event.key === 'Escape') { point(null); return; }
    if (move === undefined) return;
    event.preventDefault(); event.stopPropagation();
    point(Math.max(0, Math.min(track.length - 1, (cursor ?? reached) + move)));
    plot.setAttribute('aria-label', tip.innerText.replace(/\n+/g, ', '));
  });

  return {
    draw(s: number, time: number) {
      const { pen, width, height } = sheet(canvas), box: TraceBox = { x: 0, y: 14, width, height: height - 15 };
      reached = s;
      const rows = traceRows(box, 20);
      drawTraces(pen, lap, s, box, { gap: 20 });
      if (Math.abs(laid - height) > 1) { rows.forEach((r, i) => { labels[i].label.style.top = `${r.y - 16}px`; }); laid = height; }
      labels.forEach(({ row, value }) => { const text = String(show1(row, read(lap, row.channel, time))); if (value.textContent !== text) value.textContent = text; });
      if (cursor !== null) {
        const x = Math.round(cursor / track.length * width) + 0.5;
        pen.strokeStyle = INK.text; pen.lineWidth = 1; pen.beginPath(); pen.moveTo(x, box.y); pen.lineTo(x, box.y + box.height); pen.stroke();
      }
    }
  };
}

/** Lap times for one race plan: medium tyres, then hard. */
export function drawPlan(figure: HTMLElement, plan: Plan) {
  // Drawn only now and then, so what it remembers about its size may be out of date.
  const { pen, width, height } = sheet(figure.querySelector('canvas')!, true), low = 73.6, high = 82, left = 38, bottom = height - 18;
  const x = (lap: number) => left + (lap + 0.5) / RACE_LAPS * (width - left - 4), y = (seconds: number) => 8 + (high - Math.min(high + 0.3, seconds)) / (high - low) * (bottom - 8);
  pen.font = `500 11.5px ${MONO}`; pen.textBaseline = 'middle'; pen.lineWidth = 1;
  for (const mark of [74, 77, 80]) {
    pen.strokeStyle = INK.hair; pen.beginPath(); pen.moveTo(left, Math.round(y(mark)) + 0.5); pen.lineTo(width, Math.round(y(mark)) + 0.5); pen.stroke();
    pen.fillStyle = INK.quiet; pen.textAlign = 'left'; pen.fillText(`1:${mark - 60}`, 0, y(mark));
  }
  pen.textAlign = 'center';
  for (const lap of [10, 20, 30, 40, 50]) pen.fillText(String(lap), x(lap - 1), height - 5);
  const stint = (from: number, to: number, colour: string) => {
    pen.beginPath();
    for (let i = from; i < to; i++) { if (i === from) pen.moveTo(x(i), y(plan.laps[i])); else pen.lineTo(x(i), y(plan.laps[i])); }
    pen.strokeStyle = colour; pen.lineWidth = 2.5; pen.lineJoin = 'round'; pen.stroke();
    drawDot(pen, { x: x(to - 1), y: y(plan.laps[to - 1]) }, 4, colour, '#0a1730');
  };
  stint(0, plan.stop, '#ffcf31');
  stint(plan.stop, RACE_LAPS, '#dfe7f6');
  const at = Math.round((x(plan.stop - 1) + x(plan.stop)) / 2) + 0.5;
  pen.strokeStyle = 'rgba(255,255,255,.5)'; pen.setLineDash([3, 3]); pen.lineWidth = 1; pen.beginPath(); pen.moveTo(at, 8); pen.lineTo(at, bottom); pen.stroke(); pen.setLineDash([]);
  const place = (name: string, lap: number, seconds: number) => { const key = figure.querySelector<HTMLElement>(`.key.${name}`)!; key.style.left = `${Math.min(width - 34, Math.max(left + 32, x(lap)))}px`; key.style.top = `${Math.max(0, y(seconds) - 27)}px`; };
  place('medium', Math.min(plan.stop, 9) / 2, plan.laps[Math.floor(Math.min(plan.stop, 9) / 2)]);
  place('hard', Math.min(RACE_LAPS - 6, plan.stop + 5), plan.laps[Math.min(RACE_LAPS - 6, plan.stop + 5)]);
}

export function verdict(plan: Plan) {
  const lost = plan.total - bestPlan.total, tried = allPlans.length;
  if (lost < 0.05) return `Lap ${plan.stop}. That is the quickest of the ${tried} laps you could pick.`;
  const early = plan.stop < bestPlan.stop;
  return `${lost.toFixed(1)} seconds slower than the best plan. ${lost < 2 ? 'Very close.' : early ? 'The second set has to last too long.' : 'The first set is finished before you stop.'} ${early ? 'Try later.' : 'Try earlier.'}`;
}

/** Every car on one line, by how far it is behind the leader. */
export function drawGaps(canvas: HTMLCanvasElement, show: Show) {
  const { pen, width, height } = sheet(canvas), list = gaps(show.field).filter(item => Number.isFinite(item.gap)), top = 34, left = 8, right = width - 12, line = 40;
  const x = (seconds: number) => left + Math.min(top, seconds) / top * (right - left);
  pen.font = `500 11.5px ${MONO}`; pen.textBaseline = 'middle'; pen.textAlign = 'center'; pen.lineWidth = 1;
  for (const mark of [0, 10, 20, 30]) {
    pen.strokeStyle = INK.hair; pen.beginPath(); pen.moveTo(Math.round(x(mark)) + 0.5, 18); pen.lineTo(Math.round(x(mark)) + 0.5, height - 18); pen.stroke();
    pen.fillStyle = INK.quiet; pen.fillText(String(mark), x(mark), height - 7);
  }
  pen.strokeStyle = 'rgba(255,255,255,.34)'; pen.beginPath(); pen.moveTo(left, line); pen.lineTo(right, line); pen.stroke();
  for (const { car, gap } of list) if (car.number !== 66) drawDot(pen, { x: x(gap), y: line }, 5, '#9fb6dc', '#0a1730');
  const ours = list.find(item => item.car.number === 66);
  if (ours) { drawDot(pen, { x: x(ours.gap), y: line }, 6.5, INK.yellow, '#0a1730'); pen.fillStyle = INK.text; pen.font = `600 12px ${MONO}`; pen.fillText('66', x(ours.gap), 12); }
  else { pen.fillStyle = INK.quiet; pen.textAlign = 'right'; pen.fillText('66 has stopped', right, 10); }
}

/** A small map with a dot for every car. */
export function drawMap(canvas: HTMLCanvasElement, show: Show, { field = true, padding = 14, road = '#36558d' } = {}) {
  const { pen, width, height } = sheet(canvas), fit = fitCircuit(width, height, padding);
  drawCircuit(pen, fit, { width: 5, road });
  if (field) for (const car of show.field.cars) if (car.number !== 66 && !car.out) drawDot(pen, fit.at(car.s), 3, '#c9d9f5', '#0a1730');
  drawDot(pen, fit.at(field && show.field.ours.out ? show.field.incident : show.now('s')), 4.5, INK.yellow, '#0a1730');
}
