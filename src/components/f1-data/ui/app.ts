/**
 * Runs the page: moves between stages, loads the 3D scene when there is time for it, and keeps
 * the picture, the panels and the subtitles in step.
 */
import type { shell as Shell, StageCopy } from '../copy.ts';
import type { Director } from '../scene/director.ts';
import { Show, type Spot, type Stage } from '../sim/show.ts';
import { place, sample, track } from '../sim/track.ts';
import { stills } from '../stills/stills.ts';
import type { Part } from '../scene/car.ts';
import { createDesks } from './desks.ts';
import { $, $$, say } from './dom.ts';
import { createFlat, type Flat } from './flat.ts';
import { createTv } from './tv.ts';
import { lookAround, Pace, smallness, tagLayer, tagWidth, type Tag } from './view.ts';

/** Written into the page by ui/Path.astro, from copy.ts. */
interface Words { title: string; stages: Pick<StageCopy, 'id' | 'hash' | 'name' | 'says' | 'scene'>[]; captions: { from: number; text: string }[]; captionReady: string; captionDone: string; shell: typeof Shell }
const { title, stages, captions, captionReady, captionDone, shell }: Words = JSON.parse($('#f1-words').textContent!);

const ORDER: Stage[] = ['intro', 'car', 'link', 'wall', 'control', 'broadcast'];
const HASH: Partial<Record<Stage, string>> = { lap: '#lap', ...Object.fromEntries(stages.map(stage => [stage.id, `#${stage.hash}`])) };
const stageFrom = (hash: string): Stage | null => !hash || hash === '#start' ? 'intro' : (Object.entries(HASH).find(([, value]) => value === hash)?.[0] as Stage | undefined) ?? null;
const pad = (value: number, digits = 3) => String(Math.round(value)).padStart(digits, '0');

export function start() {
  const body = document.body, section = $('#show'), view = $('.view'), scene = $<HTMLCanvasElement>('.scene'), flatCanvas = $<HTMLCanvasElement>('.flat'), grab = $('.grab');
  const show = new Show(), calm = matchMedia('(prefers-reduced-motion: reduce)'), wide = matchMedia('(min-width: 1000px)');
  let director: Director | null = null, flat: Flat | null = null, simple = false, loading: Promise<void> | null = null;
  let awake = 0, visible = true, size = { width: 1, height: 1 }, dragged = false, cover = { left: 0, right: 0, top: 0, bottom: 0 };

  /** Draw fewer pixels if the device cannot keep up, and say so if even that does not help. */
  const badge = $('[data-badge]'), hint = $('[data-hint]');
  let struggling = false;
  const pace = new Pace(() => Math.min(devicePixelRatio || 1, wide.matches ? 1.75 : 1.6), () => director?.resize(size.width, size.height, pace.ratio), () => { struggling = true; say(hint, 'Running slowly? Simple view may suit this device better.'); hint.classList.add('on'); });
  /** Keep drawing for a while, even when motion is paused. */
  const wake = (seconds = 2.6) => { awake = Math.max(awake, performance.now() + seconds * 1000); };
  const cut = () => calm.matches || show.paused;
  const says = { who: $('.says [data-who]'), raw: $('.says [data-raw]'), plain: $('.says [data-plain]') };
  const speak = (text: string) => { if (says.plain.textContent !== text) { const span = document.createElement('span'); span.textContent = text; says.plain.replaceChildren(span); } };
  const desks = createDesks(show, () => { wake(); if (show.stage === 'car') director?.fly(cut()); }, (raw, plain) => { say(says.raw, raw); speak(plain); });
  const tv = createTv(show);
  desks.onPlace(() => director?.fly(cut()));

  /* ---------------------------------------------------------------- moving between stages */
  const path = $('.path'), steps = $$<HTMLAnchorElement>('.path [data-go]'), next = $('[data-next]'), back = $('[data-back]');

  function go(stage: Stage, { remember = true, focus = true } = {}) {
    const from = show.stage;
    show.go(stage);
    body.dataset.stage = stage;
    desks.reset();
    const index = stages.findIndex(item => item.id === stage), copy = stages[index];
    steps.forEach((step, i) => { if (i === index) step.setAttribute('aria-current', 'step'); else step.removeAttribute('aria-current'); step.classList.toggle('done', index > i); });
    path.style.setProperty('--at', String(Math.max(0, index) / (stages.length - 1)));
    say($('[data-now]'), copy ? `${index + 1} of ${stages.length}, ${copy.name}` : 'Lap mode');
    say($('span', next), stage === 'broadcast' ? 'Finish' : stage === 'lap' ? wide.matches ? 'Follow the data' : 'Story' : shell.next);
    next.setAttribute('aria-label', stage === 'broadcast' ? 'Finish, and read the ending' : stage === 'lap' ? wide.matches ? 'Follow the data, from the car' : 'Story: follow the data, from the car' : `Next: ${stages[index + 1]?.name ?? ''}`);
    if (copy) { say(says.who, copy.says.who); say(says.raw, copy.says.raw); speak(copy.says.plain); }
    if (stage === 'lap') speak(captionReady);
    describe();
    document.title = `${copy ? `${copy.name}: ` : stage === 'lap' ? 'A simulated lap: ' : ''}${title} | C M Nafi`;
    if (remember) history.pushState({ stage }, '', HASH[stage] ?? location.pathname + location.search);
    measure();
    if (stage !== from) { director?.fly(cut()); if (show.paused && stage !== 'intro' && stage !== 'car' && stage !== 'lap') preroll(); }
    if (focus) {
      window.scrollTo({ top: section.offsetTop, behavior: cut() ? 'auto' : 'smooth' });
      $(`#title-${stage}`).focus({ preventScroll: true });
    }
    wake(3.4);
  }

  /** What the picture shows, for people who cannot see it. */
  function describe() {
    const scene = stages.find(item => item.id === show.stage)?.scene ?? '', car = show.stage === 'intro' || show.stage === 'car';
    grab.tabIndex = simple ? -1 : 0;
    grab.setAttribute('role', simple ? 'img' : 'group');
    grab.setAttribute('aria-label', simple ? car ? shell.stillCar : shell.flatMap : `3D view. ${scene} Drag, or use the arrow keys, to look around. Plus and minus move closer and further away.`);
  }

  /** With motion off, jump to a moment where there is something to look at. */
  function preroll() {
    show.paused = false;
    for (let i = 0; i < 130; i++) { show.tick(1 / 30); director?.frame(1 / 30, false); }
    show.paused = true;
  }

  document.addEventListener('click', event => {
    const link = (event.target as Element).closest<HTMLElement>('[data-go]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    go(link.dataset.go as Stage);
  });
  const forward = () => {
    if (show.stage === 'lap') go('car');
    else if (show.stage === 'broadcast') { $('#recap').scrollIntoView({ behavior: cut() ? 'auto' : 'smooth' }); $('#recap-title').focus({ preventScroll: true }); }
    else go(ORDER[ORDER.indexOf(show.stage) + 1]);
  };
  const backward = () => { if (show.stage !== 'intro') go(show.stage === 'lap' ? 'intro' : ORDER[ORDER.indexOf(show.stage) - 1]); };
  next.addEventListener('click', forward);
  back.addEventListener('click', backward);
  addEventListener('popstate', () => { const stage = stageFrom(location.hash); if (stage && stage !== show.stage) go(stage, { remember: false, focus: false }); });
  addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    const target = event.target as HTMLElement;
    if (target.closest('input, [role="tab"], .grab, .plot, details') || section.getBoundingClientRect().bottom < innerHeight * 0.45) return;
    if (event.key === 'ArrowRight') { event.preventDefault(); forward(); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); backward(); }
    else if (event.key === 'Escape') { if (show.spot) desks.choose(null); else if (show.stage === 'lap') go('intro'); }
  });

  /* ---------------------------------------------------------------- motion and view buttons */
  const motion = $('[data-motion]'), simpler = $('[data-simple]');
  function setMotion(moving: boolean) {
    show.paused = !moving;
    motion.setAttribute('aria-pressed', String(!moving));
    say($('span', motion), moving ? motion.dataset.pause! : motion.dataset.resume!);
    motion.setAttribute('aria-label', moving ? motion.dataset.pause! : motion.dataset.resume!);
    wake();
  }
  motion.addEventListener('click', () => {
    if (show.stage === 'lap') { if (show.run.state === 'running') { show.run.state = 'paused'; setMotion(false); return; } if (show.run.state === 'paused') show.run.state = 'running'; }
    setMotion(show.paused);
  });
  calm.addEventListener('change', () => setMotion(!calm.matches));
  setMotion(!calm.matches);

  /* ---------------------------------------------------------------- 3D or flat */
  const wait = $('[data-wait]');
  function useFlat(on: boolean, why = '') {
    simple = on;
    if (on) flat ??= createFlat(flatCanvas, show, stills, wake);
    flatCanvas.hidden = !on;
    scene.hidden = on;
    simpler.setAttribute('aria-pressed', String(on));
    say($('span', simpler), on ? simpler.dataset.on! : simpler.dataset.off!);
    simpler.setAttribute('aria-label', on ? simpler.dataset.on! : simpler.dataset.off!);
    view.toggleAttribute('data-fixed', on);
    describe();
    say(wait, why);
    if (why) setTimeout(() => say(wait, ''), 7000);
    measure();
    wake();
    if (!on) loading ??= load();
  }
  async function load() {
    say(wait, shell.loading);
    try {
      if (!document.createElement('canvas').getContext('webgl2')) throw new Error('No WebGL 2');
      const { createDirector } = await import('../scene/director.ts');
      await new Promise(requestAnimationFrame);
      director = createDirector(scene, show, { detail: wide.matches ? 1 : 0.6 });
      scene.addEventListener('webglcontextlost', event => { event.preventDefault(); director = null; simpler.hidden = true; useFlat(true, shell.noThree); });
      measure();
      director.fly(true);
      if (show.paused && ORDER.indexOf(show.stage) > 1) preroll();
      director.frame(0);
      view.dataset.ready = '';
      say(wait, '');
      wake();
    } catch (error) {
      console.warn('The 3D scene did not start.', error);
      director = null;
      simpler.hidden = true;
      useFlat(true, shell.noThree);
    }
  }
  simpler.addEventListener('click', () => useFlat(!simple));

  /* ---------------------------------------------------------------- size, and how much of it is free */
  function measure() {
    size = { width: view.clientWidth, height: view.clientHeight };
    const box = view.getBoundingClientRect(), { stage } = show;
    cover = { left: 0, right: 0, top: 46, bottom: 10 };
    if (wide.matches) {
      const words = $('.words').getBoundingClientRect(), desk = $('.desks').getBoundingClientRect(), intro = stage === 'intro', small = smallness($('.words'));
      cover = { left: (intro ? Math.min(innerWidth * 0.46, 660) * small + words.left - box.left : words.right - box.left) + 18, right: intro ? 24 : box.right - desk.left + 14, top: 66 * small, bottom: (intro ? 60 : 206) * small };
    }
    // The timing tower would cover the flat map, so the map moves down. How far is in f1-data.css.
    if (simple && stage === 'broadcast') cover.top = Number(getComputedStyle(view).getPropertyValue('--map')) * (wide.matches ? smallness($('.words')) : 1);
    view.style.setProperty('--mid', `${cover.left + (size.width - cover.left - cover.right) / 2}px`);
    director?.setCover(cover);
    flat?.setCover(cover);
    pace.resized();
    director?.resize(size.width, size.height, pace.ratio);
  }
  new ResizeObserver(() => { measure(); wake(); }).observe(view);
  wide.addEventListener('change', measure);
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; }, { rootMargin: '80px' }).observe(view);

  lookAround(grab, () => simple ? null : director, byHand => { dragged ||= byHand; wake(); });

  /* ---------------------------------------------------------------- things that sit on the picture */
  const pins = $$('.pin'), put = tagLayer($('.tags'));
  const cornerPlaces = track.cornerAt.map(({ corner, from, to }) => { const s = (from + to) / 2, side = sample(track.curvature, s) > 0 ? -1 : 1, p = place(s, side * 62); return { corner, x: p.x, z: p.z }; });
  function overlay() {
    const { stage } = show, onCar = stage === 'car', wings = onCar && show.wings !== 'lap';
    const where = (part: Part) => simple ? flat?.locate(part) : director?.locate(part);
    for (const pin of pins) {
      const at = onCar && !wings ? where(pin.dataset.pin as Spot) : null;
      // Points that end up behind the text or the panel are left out. The buttons in the panel still reach them.
      pin.hidden = !at?.visible || at.x < cover.left - 14 || at.x > size.width - cover.right + 6;
      if (!at) continue;
      pin.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
      pin.classList.toggle('behind', !at.facing);
    }
    const list: Tag[] = [];
    const add = (text: string, p: { x: number; y: number; visible: boolean } | undefined, dy = 0, kind = '') => { if (p?.visible) list.push({ text, x: p.x, y: p.y + dy, kind }); };
    if (wings) {
      const open = show.wings === 'straight';
      add(open ? 'Rear flaps open' : 'Rear flaps shut', where('wings'), -26);
      add(open ? 'Front flaps open' : 'Front flaps shut', where('flap'), 34);
      add(open ? 'Battery, emptying' : 'Battery, filling', where('battery'), 38, 'ours');
    }
    if (director && !simple) {
      if (stage === 'link') {
        const mast = director.antennaPlace, packet = director.packetPlace;
        add('Antenna', director.locatePlace(mast.x, mast.y, mast.z), -24);
        if (packet && (director.packetLeg === 'air' || director.packetLeg === 'fibre')) add('Our moment', director.locatePlace(packet.x, packet.y, packet.z), -22, 'ours');
      } else if (stage === 'control') {
        const { ours, safetyCar } = { ours: show.field.ours, safetyCar: show.field.safetyCar }, p = place(ours.out ? show.field.incident : ours.s, ours.out ? -10 : 0);
        add(ours.out ? '66 stopped' : '66', director.locatePlace(p.x, 0, p.z), -22, ours.out ? 'alert' : 'ours');
        if (safetyCar.active) { const q = place(safetyCar.s); add('Safety car', director.locatePlace(q.x, 0, q.z), -22, 'ours'); }
        for (const { corner, x, z } of cornerPlaces) {
          const name = wide.matches ? `${corner.number} ${corner.name}` : String(corner.number), p = director.locatePlace(x, 0, z);
          // Not under the panel.
          add(name, { ...p, x: Math.min(p.x, size.width - cover.right + 10 - tagWidth(name) / 2) });
        }
      }
    }
    put(list, size.width);
    badge.classList.toggle('on', onCar && !show.paused && !!director && !simple);
    if (!struggling) hint.classList.toggle('on', onCar && !!director && !simple && !dragged && !show.spot);
  }

  /* ---------------------------------------------------------------- the loop */
  let last = performance.now(), numbers = 0, chart = 0;
  function loop(now: number) {
    requestAnimationFrame(loop);
    const real = (now - last) / 1000, dt = Math.min(0.1, real);
    last = now;
    if (!visible || document.hidden) return;
    const driving = show.stage === 'lap' && show.run.state === 'running';
    body.toggleAttribute('data-driving', driving);
    if (show.paused && !driving && now > awake) return;
    show.tick(dt);
    if (simple) flat?.frame(dt); else director?.frame(dt);
    overlay();
    tv.update(now);
    if (now - chart > 30) { desks.charts(); chart = now; }
    if (now - numbers > 90) {
      numbers = now;
      desks.numbers();
      if (show.stage === 'car') say(says.raw, `WSPD_FL ${pad(show.now('wheelFL'))}  WSPD_FR ${pad(show.now('speed'))}  BRK_F ${pad(show.now('brake') * 100, 2)}`);
      if (show.stage === 'lap') { const { state } = show.run, s = show.now('s'); speak(state === 'ready' ? captionReady : state === 'done' ? captionDone : [...captions].reverse().find(line => s >= line.from)!.text); }
    }
    if (director && !simple) pace.tick(real);
  }

  /* ---------------------------------------------------------------- begin */
  history.scrollRestoration = 'auto';
  const first = stageFrom(location.hash);
  if (first && first !== 'intro') go(first, { remember: false, focus: false }); else measure();
  requestAnimationFrame(loop);
  const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData, asked = new URLSearchParams(location.search).get('view') === '2d';
  if (asked || saving) useFlat(true);
  else {
    const begin = () => { loading ??= load(); };
    if (document.readyState === 'complete') setTimeout(begin, 60); else addEventListener('load', () => setTimeout(begin, 60));
  }
  if (import.meta.env.DEV) Object.assign(window, { f1data: { show, get director() { return director; }, go } });
}
