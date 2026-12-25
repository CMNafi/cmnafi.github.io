/**
 * Runs Explore: moves between the map, the stops, the drives in between and the race, loads the 3D
 * scene when there is time for it, and keeps the picture, the words and the subtitles in step.
 */
import { filled, type Facts } from '../components/explore/facts';
import { createFlat } from '../components/explore/flat';
import type { Explorer } from '../components/explore/scene/explorer';
import { Tour, type Change } from '../components/explore/tour';
import { simulate } from '../components/f1-data/sim/lap';
import { $, $$, press, say } from '../components/f1-data/ui/dom';
import { lookAround, Pace, smallness, tagLayer } from '../components/f1-data/ui/view';
import { chapters, end, intro, meta, race as raceWords, shell } from '../data/circuit';
import { CircuitRace, safeSpeeds } from './circuitRace';

const facts: Facts = JSON.parse($('#circuit-facts').textContent!), stops = filled(facts);
const body = document.body, view = $('.view'), scene = $<HTMLCanvasElement>('.scene'), grab = $('.grab');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), wide = matchMedia('(min-width: 1000px)');
const KEPT = 'cmnafi.circuit.stop';

const lap = simulate({ style: 'race' }), target = simulate({ style: 'push' }), safe = safeSpeeds(target.limit);
const tour = new Tour(lap, changed), race = new CircuitRace(tour, target.limit, safe, target.time, () => wake());
const maps = $$<SVGSVGElement>('.track').map(createFlat);

let explorer: Explorer | null = null, simple = false, loading: Promise<void> | null = null, leaving = false;
let awake = 0, visible = true, dragged = false, size = { width: 1, height: 1 }, cover = { left: 0, right: 0, top: 0, bottom: 0 };

/** Keep drawing for a while, even when motion is paused. */
const wake = (seconds = 2.6) => { awake = Math.max(awake, performance.now() + seconds * 1000); };
const hint = $('[data-hint]'), wait = $('[data-wait]');
let struggling = false;
const pace = new Pace(() => Math.min(devicePixelRatio || 1, wide.matches ? 1.75 : 1.6), () => explorer?.resize(size.width, size.height, pace.ratio), () => { struggling = true; say(hint, shell.slow); hint.classList.add('on'); });

/* ------------------------------------------------------------------ what the page says */
const articles = $$('.word'), steps = $$<HTMLAnchorElement>('.path [data-visit]'), path = $('.path'), next = $('[data-next]'), back = $('[data-back]');
const says = { who: $('.says [data-who]'), raw: $('.says [data-raw]'), plain: $('.says [data-plain]') };
const article = () => articles.find(item => item.hasAttribute('data-shown'))!;
const speak = (raw: string, plain: string) => {
  say(says.raw, raw);
  if (says.plain.textContent !== plain) { const span = document.createElement('span'); span.textContent = plain; says.plain.replaceChildren(span); }
};
const place = () => tour.where === 'stop' ? stops[tour.at].id : tour.where;
const hash = () => ({ map: location.pathname + location.search, stop: `#stop-${stops[tour.at].id}`, drive: '', race: '#race', end: '#finish' })[tour.where];

function changed(what: Change) {
  if (what === 'where') showPlace();
  else if (what === 'choice') showChoice();
  else if (what === 'corner') showCorner();
  else showButtons();
  wake(3.4);
}

function showPlace() {
  const { where, at } = tour, stop = stops[at], was = document.activeElement, overview = where === 'map' || where === 'end';
  body.dataset.stage = overview ? 'intro' : where === 'stop' ? stop.id : where;
  body.dataset.where = where;
  for (const item of articles) item.toggleAttribute('data-shown', item.dataset.for === place());
  steps.forEach((step, i) => {
    if (where === 'stop' && i === at) step.setAttribute('aria-current', 'step'); else step.removeAttribute('aria-current');
    step.classList.toggle('done', i < at || where === 'end');
  });
  for (const link of $$('.spot, .stop')) if (where === 'stop' && Number(link.dataset.visit) === at) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
  const last = at === stops.length - 1;
  say($('span', next), where === 'drive' ? shell.skip : last ? shell.finish : shell.next);
  next.setAttribute('aria-label', where === 'drive' ? `Skip the drive, go to ${stop.name}` : last ? 'Finish the lap' : `Next: drive to ${stops[at + 1].name}`);
  say($('[data-now]'), where === 'drive' ? `${shell.onward} ${stop.name}` : `${at + 1} of ${stops.length}, ${stop.name}`);
  document.title = `${where === 'stop' ? `${stop.name}: ` : where === 'race' ? `${raceWords.title}: ` : ''}${meta.title} | C M Nafi`;
  grab.setAttribute('aria-label', `3D view. ${where === 'stop' ? stop.scene : where === 'end' ? end.scene : where === 'map' ? intro.scene : ''} Drag, or use the arrow keys, to look around. Plus and minus move closer and further away.`);
  if (where === 'race') race.reset();
  if (where === 'drive') showCorner();
  if (where === 'stop') showChoice();
  showButtons();
  measure();
  if (!ready || where === 'drive') return;
  const url = hash();
  if (url !== (location.hash || location.pathname + location.search)) history[tour.auto ? 'replaceState' : 'pushState']({ at: where === 'stop' ? at : -1 }, '', url);
  remember();
  // Read the new title out, unless someone is in the middle of something else or the lap plays by itself.
  if (tour.auto || (was && was !== body && was.isConnected && (was as HTMLElement).offsetParent !== null && !was.closest('.path, .top, .view, .word'))) return;
  window.scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
  $('h1, h2', article()).focus({ preventScroll: true });
}

function showChoice() {
  const { at, choice } = tour, stop = stops[at], chosen = stop.choices[choice], said = chosen ?? stop.before!, words = article();
  press($$('[data-choice]', words), $$('[data-choice]', words)[choice] ?? null);
  const link = $<HTMLAnchorElement>('[data-link]', words), to = (chosen ?? stop.choices[0]).link;
  say(link, to[0]); link.href = to[1];
  link.parentElement!.classList.toggle('none', !chosen);
  say(says.who, chosen?.who ?? stop.who);
  speak(said.raw, said.plain);
  explorer?.choose(at, choice);
}

/** While driving: the chapter that this corner is named after. */
function showCorner() {
  const { at, corner } = tour, chapter = chapters[corner], link = $<HTMLAnchorElement>('[data-corner-link]');
  say($('[data-turn]'), chapter ? `Turn ${chapter.number}, ${chapter.when.charAt(0).toLowerCase()}${chapter.when.slice(1)}` : shell.onward);
  say($('[data-corner]'), chapter ? chapter.name : stops[at].name);
  say($('[data-corner-text]'), chapter?.text ?? '');
  link.parentElement!.hidden = !chapter;
  if (chapter) { say(link, 'Read this chapter'); link.href = `/story/#${chapter.slug}`; }
}

/* ------------------------------------------------------------------ buttons */
const motion = $('[data-motion]'), simpler = $('[data-simple]'), self = $('[data-tour]');
const label = (button: HTMLElement, on: boolean, text: string) => { button.setAttribute('aria-pressed', String(on)); say($('span', button), text); button.setAttribute('aria-label', text); };
function showButtons() {
  label(motion, tour.paused, tour.paused ? shell.resume : shell.pause);
  document.body.classList.toggle('still', tour.paused);
  label(self, tour.auto, tour.auto ? shell.stopTour : shell.tour);
  self.hidden = calm.matches && tour.paused;
}
motion.addEventListener('click', () => { if (race.running) race.pause(); tour.setPaused(!tour.paused); });
calm.addEventListener('change', () => tour.setPaused(calm.matches));
self.addEventListener('click', () => { if (tour.auto) tour.stopTour(); else { tour.setPaused(false); tour.startTour(); } });
next.addEventListener('click', () => { tour.stopTour(); tour.next(); });
back.addEventListener('click', () => { tour.stopTour(); tour.back(); });

/** Which part of the page an address stands for. Null for anything this page does not know. */
function open(address: string) {
  const at = stops.findIndex(stop => address === `#stop-${stop.id}`);
  if (at >= 0) tour.visit(at);
  else if (address === '#race') tour.race();
  else if (address === '#finish') tour.finish();
  else if (!address || address === '#start') tour.home();
  else return false;
  return true;
}
addEventListener('popstate', () => { if (hash() !== location.hash) { tour.stopTour(); open(location.hash); } });

/* The stops as links: on the map, along the path and in the list. A plain click moves there, and anything else opens the page. */
const plain = (event: MouseEvent) => !event.defaultPrevented && !event.button && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
document.addEventListener('click', event => {
  const link = (event.target as Element).closest<HTMLAnchorElement | SVGAElement>('a, button');
  if (!link || !plain(event)) return;
  const { visit, drive, choice } = link.dataset;
  if (visit) { event.preventDefault(); tour.stopTour(); tour.visit(Number(visit)); }
  else if (drive) { event.preventDefault(); tour.drive(Number(drive)); }
  else if (link.hasAttribute('data-race')) { event.preventDefault(); tour.race(); }
  else if (link.hasAttribute('data-home')) { event.preventDefault(); tour.home(); }
  else if (choice) tour.choose(Number(choice));
  else if (link.hasAttribute('data-leave')) { event.preventDefault(); leave((link as HTMLAnchorElement).href); }
});
for (const link of $$('.spot, .stop, .places a')) {
  const i = Number(link.dataset.visit), point = (on: boolean) => { if (tour.where === 'map' || tour.where === 'end') { tour.pointed = on ? i : tour.pointed === i ? -1 : tour.pointed; wake(); } };
  link.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') point(true); });
  link.addEventListener('pointerleave', () => point(false));
  link.addEventListener('focus', () => point(true));
  link.addEventListener('blur', () => point(false));
}

addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented || tour.where === 'race' || directory.open) return;
  if ((event.target as Element).closest?.('.grab')) return;
  if (event.key === 'ArrowRight') { event.preventDefault(); tour.stopTour(); tour.next(); }
  else if (event.key === 'ArrowLeft') { event.preventDefault(); tour.stopTour(); tour.back(); }
  else if (event.key === 'Escape') { if (tour.auto) tour.stopTour(); else if (tour.where === 'drive') tour.next(); else if (explorer?.turned) explorer.straighten(); else if (tour.where === 'stop') tour.home(); }
});

/* The list of all pages */
const directory = $<HTMLDialogElement>('#directory');
$('[data-pages]').addEventListener('click', () => { race.pause(); tour.stopTour(); directory.showModal(); });
$('button', directory).addEventListener('click', () => directory.close());
directory.addEventListener('click', event => { if (event.target === directory) directory.close(); });

/* Leaving: remember where we were, and let the ribbon sweep across the screen. */
const wipe = $('.wipe');
function remember() { try { sessionStorage.setItem(KEPT, tour.where === 'stop' ? stops[tour.at].id : ''); } catch { /* a private window */ } }
function leave(address: string) {
  if (leaving) return;
  leaving = true;
  directory.close();
  remember();
  if (cut()) { location.assign(address); return; }
  wipe.animate([{ transform: 'translateX(-104%)' }, { transform: 'translateX(0)' }], { duration: 420, easing: 'cubic-bezier(.5,.05,.4,1)', fill: 'forwards' }).onfinish = () => location.assign(address);
}
addEventListener('pageshow', event => { if (!event.persisted) return; leaving = false; for (const sweep of wipe.getAnimations()) sweep.cancel(); wake(); });
const cut = () => calm.matches || tour.paused;

/* ------------------------------------------------------------------ 3D or flat */
function useFlat(on: boolean, why = '') {
  simple = on;
  body.classList.toggle('flat', on);
  label(simpler, on, on ? shell.full : shell.simple);
  view.toggleAttribute('data-fixed', on);
  say(wait, why);
  if (why) setTimeout(() => say(wait, ''), 7000);
  if (!on) loading ??= load();
  measure();
  wake();
}
async function load() {
  try {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('No WebGL 2');
    const { createExplorer } = await import('../components/explore/scene/explorer');
    const art = $<HTMLTemplateElement>('#card-art').content, rest = () => new Promise<void>(done => setTimeout(done));
    measure();
    const made = await createExplorer(scene, tour, {
      chapters, stops, graph: facts.graph, picks: facts.picks, books: facts.books, films: facts.films, lap, safe,
      art: { lake: art.querySelector<SVGElement>('[data-lake] svg'), stamps: [...art.querySelectorAll<SVGElement>('[data-stamp] svg')] }
    }, { detail: wide.matches ? 1 : 0.6, saveData: saving, rest });
    scene.addEventListener('webglcontextlost', event => { event.preventDefault(); explorer = null; simpler.hidden = true; useFlat(true, shell.noThree); });
    explorer = made;
    measure();
    made.choose(tour.at, tour.choice);
    if (tour.where === 'map' && wide.matches && !cut()) {
      // The wide drawing is a plan of the 3D circuit, so the 3D view can start as an exact copy of it.
      const box = $('.track.long').getBoundingClientRect(), out = view.getBoundingClientRect(), scale = box.width / 1160;
      made.open({ x: box.left - out.left + 572 * scale, y: box.top - out.top + 275 * scale, each: 1.2 / scale }, cover);
    }
    made.frame(0);
    view.dataset.ready = '';
    wake();
  } catch (error) {
    console.warn('The 3D scene did not start.', error);
    explorer = null;
    simpler.hidden = true;
    useFlat(true, shell.noThree);
  }
}
simpler.addEventListener('click', () => useFlat(!simple));

/* ------------------------------------------------------------------ size, and how much of it is free */
function measure() {
  size = { width: view.clientWidth, height: view.clientHeight };
  cover = { left: 0, right: 0, top: body.dataset.stage === 'intro' ? 78 : 46, bottom: tour.where === 'race' ? 84 : 10 };
  if (wide.matches) {
    const box = view.getBoundingClientRect(), words = article().getBoundingClientRect(), { where } = tour, overview = where === 'map' || where === 'end', small = smallness($('.words'));
    cover = { left: words.right - box.left + (overview ? 4 : 18), right: 22, top: overview ? 96 : 62 * small, bottom: overview ? 34 : (where === 'stop' ? 206 : where === 'race' ? 214 : 112) * small };
  }
  view.style.setProperty('--mid', `${cover.left + (size.width - cover.left - cover.right) / 2}px`);
  explorer?.setCover(cover);
  pace.resized();
  explorer?.resize(size.width, size.height, pace.ratio);
}
new ResizeObserver(() => { measure(); wake(); }).observe(view);
wide.addEventListener('change', measure);
new IntersectionObserver(entries => { visible = entries[0].isIntersecting; }, { rootMargin: '80px' }).observe(view);
lookAround(grab, () => simple ? null : explorer, byHand => { dragged ||= byHand; wake(); });

/* ------------------------------------------------------------------ things that sit on the picture */
const spots = $$('.spot'), badge = $('[data-badge]'), put = tagLayer($('.tags'));
function overlay() {
  const { where, at } = tour, there = !!explorer && !simple, overview = where === 'map' || where === 'end';
  spots.forEach((spot, i) => {
    const p = there && overview ? explorer!.label(i) : null;
    spot.hidden = !p?.visible;
    if (p) spot.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
  });
  view.classList.toggle('settled', !there || !explorer!.flying);
  put(there ? explorer!.tags() : [], size.width);
  if (where === 'stop') say(badge, stops[at].ribbon);
  badge.classList.toggle('on', where === 'stop' && there && !explorer!.flying);
  if (!struggling) { say(hint, shell.drag); hint.classList.toggle('on', where === 'stop' && at === 0 && there && !dragged && !explorer!.flying && !tour.auto); }
  const now = there ? explorer!.says() : null;
  if (now) speak(now.raw, now.plain);
}

/* ------------------------------------------------------------------ the loop */
let last = performance.now(), slowly = 0;
function loop(now: number) {
  requestAnimationFrame(loop);
  const real = (now - last) / 1000, dt = Math.min(0.1, real);
  last = now;
  if (!visible || document.hidden) return;
  if (tour.paused && !race.running && now > awake) return;
  tour.tick(dt);
  race.tick(dt);
  if (tour.where === 'race') { tour.moved = race.running ? dt : 0; }
  if (explorer && !simple) explorer.frame(dt);
  else for (const map of maps) map.place(tour.s, { speed: tour.speed, braking: tour.braking > 0.2, slipping: tour.slip > 0.2 && !calm.matches, guided: tour.where === 'race' });
  overlay();
  if (now - slowly > 120) {
    slowly = now;
    // The line along the path grows while the car drives.
    path.style.setProperty('--at', String(tour.where === 'end' ? 1 : Math.max(0, tour.at - (tour.where === 'drive' ? 1 - tour.done : 0)) / (stops.length - 1)));
  }
  if (explorer && !simple) pace.tick(real);
}

/* ------------------------------------------------------------------ begin */
/** Someone who comes back from a page starts at the stop that page belongs to. */
function returning() {
  try {
    const { type } = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming, kept = stops.findIndex(stop => stop.id === sessionStorage.getItem(KEPT));
    const from = document.referrer ? new URL(document.referrer) : null, inside = from?.origin === location.origin && from.pathname !== '/' && from.pathname !== location.pathname;
    if (type === 'reload') return -1;
    if (type === 'back_forward') return typeof history.state?.at === 'number' ? history.state.at : kept;
    if (!inside) return -1;
    const covers = (i: number) => [stops[i].path, ...stops[i].choices.map(choice => choice.link[1]), ...stops[i].more.map(item => item[1])].some(link => link.split(/[?#]/)[0] === from!.pathname);
    if (kept >= 0 && covers(kept)) return kept;
    const best = stops.map((stop, i) => ({ i, long: from!.pathname.startsWith(stop.path) ? stop.path.length : 0 })).sort((a, b) => b.long - a.long)[0];
    return best.long ? best.i : stops.findIndex((_, i) => covers(i));
  } catch { return -1; }
}
const saving = !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData, asked = new URLSearchParams(location.search).get('view') === '2d';
let ready = false;
history.scrollRestoration = 'manual';
tour.setPaused(calm.matches);
if (!location.hash || !open(location.hash)) { const at = returning(); if (at >= 0) tour.visit(at); else tour.home(); }
ready = true;
requestAnimationFrame(loop);
if (asked || saving) useFlat(true);
else if (document.readyState === 'complete') setTimeout(() => { loading ??= load(); }, 60);
else addEventListener('load', () => setTimeout(() => { loading ??= load(); }, 60));
if (import.meta.env.DEV) Object.assign(window, { circuit: { tour, race, get explorer() { return explorer; } } });
