/** The control panels: buttons on the way in, live numbers on the way out. */
import { lapClock } from '../sim/lap.ts';
import type { Flag } from '../sim/race.ts';
import { gaps, type Graphic, type Show, type Spot } from '../sim/show.ts';
import { plan } from '../sim/strategy.ts';
import { track } from '../sim/track.ts';
import { LOOPS } from '../sim/race.ts';
import { drawGaps, drawMap, drawPlan, traceChart, verdict } from './charts.ts';
import { $, $$, press, say } from './dom.ts';

/**
 * `changed` is called after every press, so the picture can catch up even while motion is paused.
 * `speak` puts a new pair of lines in the subtitles.
 */
export function createDesks(show: Show, changed: () => void, speak: (raw: string, plain: string) => void) {
  /* ---------------------------------------------------------------- tabs */
  $$('.tabs').forEach(list => {
    const tabs = $$<HTMLButtonElement>('[role="tab"]', list);
    const open = (tab: HTMLButtonElement, focus = false) => {
      tabs.forEach(one => { const on = one === tab; one.setAttribute('aria-selected', String(on)); one.tabIndex = on ? 0 : -1; $(`#${one.getAttribute('aria-controls')}`).hidden = !on; });
      if (focus) tab.focus();
      if (tab.id === 'tab-wings') { choose(null); setWings('corner'); }
      if (tab.id === 'tab-sensors') setWings('lap');
      if (tab.id === 'tab-distance') sendAgain();
      changed();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => open(tab));
      tab.addEventListener('keydown', event => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (step) { event.preventDefault(); event.stopPropagation(); open(tabs[(i + step + tabs.length) % tabs.length], true); }
      });
    });
  });

  /* ---------------------------------------------------------------- stage one */
  const chips = $$('[data-spot]'), pins = $$('[data-pin]'), empty = $('[data-spot-empty]'), xray = $('[data-xray]');
  function choose(spot: Spot | null) {
    show.spot = spot;
    chips.forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.spot === spot)));
    pins.forEach(pin => pin.setAttribute('aria-pressed', String(pin.dataset.pin === spot)));
    $$('[data-spot-detail]').forEach(detail => { detail.hidden = detail.dataset.spotDetail !== spot; });
    empty.hidden = spot !== null;
    changed();
  }
  const pick = (spot: Spot) => { if (!$('#pane-wings').hidden) $('#tab-sensors').click(); choose(show.spot === spot ? null : spot); };
  chips.forEach(chip => chip.addEventListener('click', () => pick(chip.dataset.spot as Spot)));
  pins.forEach(pin => pin.addEventListener('click', () => pick(pin.dataset.pin as Spot)));

  const counts = $$('[data-count]');
  counts.forEach(button => button.addEventListener('click', () => {
    const off = button.getAttribute('aria-pressed') === 'true';
    press(counts, off ? null : button);
    show.sensors = off ? 0 : Number(button.dataset.count);
    const note = $('[data-count-note]');
    if (off) note.textContent = 'It depends who you ask. Press a number to light that many up.';
    else note.innerHTML = `According to ${button.dataset.who}<a class="cite" href="#source-${button.dataset.source}" aria-label="Source ${button.dataset.source}">${button.dataset.source}</a>. The dots are placed by chance, not by plan.`;
    changed();
  }));
  xray.addEventListener('click', () => { show.xray = !show.xray; xray.setAttribute('aria-checked', String(show.xray)); changed(); });

  const wings = $$('[data-wings]').filter(element => element.tagName === 'BUTTON');
  function setWings(value: Show['wings']) {
    show.wings = value;
    wings.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.wings === value)));
    $$('[data-wings-text]').forEach(text => { text.hidden = text.dataset.wingsText !== value; });
    changed();
  }
  wings.forEach(button => button.addEventListener('click', () => setWings(button.dataset.wings as Show['wings'])));

  /* ---------------------------------------------------------------- stage two */
  const signal = $('[data-signal]'), signalNote = $('[data-signal-note]'), signalText = signalNote.textContent!;
  const words: Record<'silent' | 'catching' | 'well', { raw: string; plain: string }> = JSON.parse(signal.dataset.words!);
  let news: keyof typeof words = 'well';
  function report(now: typeof news) { news = now; if (show.stage === 'link') speak(words[now].raw, words[now].plain); }
  function setSignal(on: boolean) {
    const held = Math.round(show.link.held);
    show.link.signal = on;
    signal.setAttribute('aria-pressed', String(!on));
    signal.textContent = on ? 'Cut the signal' : 'Bring the signal back';
    signalNote.textContent = !on ? 'No signal. The car keeps everything it wanted to say.' : held ? `Back again. ${held} waiting packets are sent on top of the new ones, so nothing is lost.` : signalText;
    report(!on ? 'silent' : held ? 'catching' : 'well');
    changed();
  }
  signal.addEventListener('click', () => setSignal(!show.link.signal));
  const lanes = $('[data-lanes]');
  function sendAgain() { lanes.classList.remove('go'); void lanes.offsetWidth; lanes.classList.add('go'); }
  $('[data-lanes-again]').addEventListener('click', sendAgain);

  /* ---------------------------------------------------------------- stage three */
  const places = $$('[data-place]'), paces = $$('[data-pace]');
  places.forEach(button => button.addEventListener('click', () => { press(places, button); show.place = button.dataset.place as Show['place']; changed(); onPlace(); }));
  paces.forEach(button => button.addEventListener('click', () => { press(paces, button); show.pace = Number(button.dataset.pace) as 1 | 10; changed(); }));
  let onPlace = () => {};
  const live = traceChart($('[data-traces="live"]'), show.raceLap), stint = $('.stint'), slider = $<HTMLInputElement>('[data-stop-input]');
  const callTyres = () => { const chosen = plan(Number(slider.value)); say($('[data-stop]'), slider.value); drawPlan(stint, chosen); say($('[data-verdict]'), verdict(chosen)); slider.setAttribute('aria-valuetext', `Lap ${slider.value}`); };
  slider.addEventListener('input', callTyres);
  /* Nothing in this chart moves by itself, so it is drawn when it appears and whenever its size changes. */
  new ResizeObserver(() => { if (seen(stint)) callTyres(); }).observe(stint);

  /* ---------------------------------------------------------------- stage four */
  const flags = $$('[data-flag]');
  function setFlag(flag: Flag) {
    flags.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.flag === flag)));
    $$('[data-flag-text]').forEach(text => { text.hidden = text.dataset.flagText !== flag; });
    show.setFlag(flag);
    const { raw, plain } = flags.find(button => button.dataset.flag === flag)!.dataset;
    speak(raw!, plain!);
    changed();
  }
  flags.forEach(button => button.addEventListener('click', () => setFlag(button.dataset.flag as Flag)));
  const feed = $('[data-feed]'), passed = new Map<number, number>(), crossings: string[][] = [];
  function watchLoops() {
    let fresh = false;
    for (const { car, position, ahead } of gaps(show.field)) {
      const loop = Math.floor(car.s / track.length * LOOPS);
      if (passed.has(car.number) && passed.get(car.number) !== loop && !car.out && car.queue < 0) { crossings.unshift([String(loop + 1), `${car.number} ${car.code}`, position === 1 ? 'Leader' : `+${ahead.toFixed(3)}`]); fresh = true; }
      passed.set(car.number, loop);
    }
    crossings.length = Math.min(crossings.length, 5);
    if (fresh) feed.innerHTML = crossings.map(([loop, car, gap]) => `<tr><th scope="row">${loop}</th><td>${car}</td><td>${gap}</td></tr>`).join('');
  }

  /* ---------------------------------------------------------------- stage five */
  $$('[data-graphic]').forEach(button => button.addEventListener('click', () => { const name = button.dataset.graphic as Graphic; show.graphics[name] = !show.graphics[name]; button.setAttribute('aria-checked', String(show.graphics[name])); changed(); }));

  /* ---------------------------------------------------------------- lap mode */
  const run = $('[data-run]'), rates = $$('[data-rate]'), cameras = $$('[data-camera]'), sectors = $$('[data-sector]'), result = $('[data-result]');
  const lapChart = traceChart($('[data-traces="lap"]'), show.pushLap);
  run.addEventListener('click', () => {
    const { state } = show.run;
    if (state === 'done') show.run.time = 0;
    show.run.state = state === 'running' ? 'paused' : 'running';
    changed();
  });
  rates.forEach(button => button.addEventListener('click', () => { press(rates, button); show.run.rate = Number(button.dataset.rate) as 1 | 2; }));
  cameras.forEach(button => button.addEventListener('click', () => { press(cameras, button); show.camera = button.dataset.camera as Show['camera']; changed(); onPlace(); }));

  /* ---------------------------------------------------------------- numbers */
  const fixed = (value: number, digits = 0) => { const text = value.toFixed(digits); return Number(text) === 0 ? (0).toFixed(digits) : text.replace('-', '−'); };
  const values: Record<string, () => string> = {
    wheelFL: () => fixed(show.now('wheelFL')), tyreFL: () => fixed(show.now('tyreFL')), pressureFL: () => fixed(show.now('pressureFL'), 1),
    brake: () => fixed(show.now('brake') * 100), discF: () => fixed(show.now('discF')), discR: () => fixed(show.now('discR')),
    rpm: () => String(Math.round(show.now('rpm') / 10) * 10), electric: () => fixed(show.now('electric')), battery: () => fixed(show.now('battery'), 2),
    speed: () => fixed(show.now('speed')), downforce: () => { const v = show.now('speed') / 3.6; return String(Math.round(0.6 * (3.7 - 1.7 * show.now('wings')) * v * v / 9.81 / 10) * 10); },
    s: () => fixed(show.now('s')), gLat: () => fixed(Math.abs(show.now('gLat')), 1), gLong: () => fixed(Math.max(0, -show.now('gLong')), 1),
    steer: () => fixed(show.now('steer')), throttle: () => fixed(show.now('throttle') * 100), gear: () => fixed(show.now('gear')),
    arrived: () => Math.round(show.link.arrived).toLocaleString('en-US'), held: () => String(Math.round(show.link.held)),
    lapNumber: () => String(show.raceLapNumber), spread: () => fixed(show.field.spread(), 1), timeLapse: () => String(show.field.timeLapse),
    lapTime: () => lapClock(show.run.time)
  };
  const outputs = $$('[data-live]').map(element => ({ element, read: values[element.dataset.live!], stage: element.closest<HTMLElement>('.desk')!.dataset.for }));
  const grips = $$('[data-grip]').map(element => ({ element, name: element.dataset.grip as 'FL', bar: $('u', element), value: $('output', element) }));
  const battery = $('[data-battery]'), flow = $('[data-flow]'), buffer = $('[data-buffer]');
  const sectorEnds = [show.pushLap.sectors[0], show.pushLap.sectors[0] + show.pushLap.sectors[1], show.pushLap.time - 0.0005];
  const seen = (element: Element) => (element as HTMLElement).offsetParent !== null;
  const plotLive = $('[data-traces="live"] .plot'), plotLap = $('[data-traces="lap"] .plot'), plotGaps = $<HTMLCanvasElement>('.gaps canvas'), mini = $<HTMLCanvasElement>('[data-mini]');

  return {
    choose, setFlag, setSignal, setWings,
    onPlace(callback: () => void) { onPlace = callback; },
    reset() {
      choose(null); setWings(show.stage === 'car' && !$('#pane-wings').hidden ? 'corner' : 'lap'); setSignal(true);
      if (show.stage !== 'control') { flags.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.flag === 'green'))); $$('[data-flag-text]').forEach(text => { text.hidden = text.dataset.flagText !== 'green'; }); }
      press(paces, paces[0]);
      show.sensors = 0; press(counts, null); show.xray = false; xray.setAttribute('aria-checked', 'false');
      say($('[data-count-note]'), 'It depends who you ask. Press a number to light that many up.');
      crossings.length = 0; passed.clear();
      if (show.stage === 'link' && !$('#pane-distance').hidden) sendAgain();
    },
    /** Lines and dots, at full speed. */
    charts() {
      const { stage } = show;
      if (stage === 'wall' && seen(plotLive)) live.draw(show.now('s'), show.clock);
      else if (stage === 'control' && seen(plotGaps)) drawGaps(plotGaps, show);
      else if (stage === 'lap') { if (seen(plotLap)) lapChart.draw(show.run.state === 'done' ? track.length : show.now('s'), show.clock); if (seen(mini)) drawMap(mini, show, { field: false, padding: 10 }); }
    },
    /** Numbers, a few times a second, so they can be read. */
    numbers() {
      const { stage } = show;
      for (const { element, read, stage: home } of outputs) if (home === stage && read) say(element, read());
      if (stage === 'link') {
        buffer.style.transform = `scaleX(${Math.min(1, show.link.held / 340)})`;
        if (news === 'catching' && show.link.held < 1) report('well');
      }
      if (stage === 'wall') {
        for (const { element, name, bar, value } of grips) { const grip = show.grip(name); bar.style.transform = `scaleY(${grip / 100})`; say(value, String(Math.round(grip))); element.classList.toggle('low', grip < 65 && grip >= 42); element.classList.toggle('gone', grip < 42); }
        battery.style.transform = `scaleX(${show.now('battery') / 4})`;
        const power = show.now('electric');
        say(flow, power > 30 ? 'Pushing the car' : power < -30 ? 'Charging under braking' : 'Holding');
      }
      if (stage === 'control') watchLoops();
      if (stage === 'lap') {
        const { state, time } = show.run;
        say(run, state === 'ready' ? 'Start the lap' : state === 'running' ? 'Pause' : state === 'paused' ? 'Carry on' : 'Run it again');
        sectors.forEach((sector, i) => { const done = time >= sectorEnds[i]; sector.classList.toggle('done', done); say($('output', sector), done ? show.pushLap.sectors[i].toFixed(3) : '--.---'); });
        result.hidden = state !== 'done';
      }
    }
  };
}
