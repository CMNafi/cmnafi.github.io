/**
 * Runs the page: plays the film, moves between scenes and days, and keeps the words, the subtitles,
 * the score, the sun on its curve and the sound at the same moment.
 */
import { $, $$, press, say } from '../../f1-data/ui/dom.ts';
import { lookAround, Pace, smallness } from '../../f1-data/ui/view.ts';
import { AWAY, blend, clamp, HOME, lineAt, noteAt, pictureTime, sameMoment, sceneAt, scoreAt, sunOn, timelines } from '../clock.ts';
import { discColour } from '../scene/hours.ts';
import type { Cover, Film } from '../scene/film.ts';
import { still } from '../stills/stills.ts';
import { days, meta, SCENES, shell, type DayId, type SceneId } from '../story.ts';
import type { Player } from '../sound.ts';

type Stage = 'intro' | SceneId;
/** The moment behind the title: the door is open and the first thing is about to move. */
const OPENING = { day: 'june', t: 2.5 } as const, DAYS: DayId[] = ['june', 'august'];
const hashOf = (day: DayId, scene: SceneId) => `#${day}-${SCENES.find(({ id }) => id === scene)!.hash}`;
function placeFrom(hash: string): { day: DayId; scene: SceneId } | null {
  for (const day of DAYS) for (const { id } of SCENES) if (hashOf(day, id) === hash) return { day, scene: id };
  return null;
}

export function start() {
  const body = document.body, section = $('#show'), view = $('.view'), canvas = $<HTMLCanvasElement>('.scene'), flat = $<HTMLImageElement>('.flat'), grab = $('.grab'), reel = $('.reel');
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), wide = matchMedia('(min-width: 1000px)'), sideways = matchMedia('(max-width: 999.98px) and (max-height: 560px) and (orientation: landscape)');
  let day: DayId = 'june', stage: Stage = 'intro', t = 0, playing = false, simple = false, film: Film | null = null, loading: Promise<void> | null = null, player: Player | null = null, busy = false;
  let awake = 0, visible = true, dragged = false, size = { width: 1, height: 1 }, cover: Cover = { left: 0, right: 0, top: 0, bottom: 0 }, shown: Cover | null = null;
  const gaze = { yaw: 0, pitch: 0, zoom: 1, touched: 0 };
  const now = () => timelines[day], over = () => t >= now().total - 0.01;
  /** Keep drawing for a while, even when the film is paused. */
  const wake = (seconds = 1.2) => { awake = Math.max(awake, performance.now() + seconds * 1000); };

  const wait = $('[data-wait]'), hint = $('[data-hint]');
  let struggling = false;
  const pace = new Pace(() => Math.min(devicePixelRatio || 1, wide.matches ? 1.75 : 2), () => { if (!busy) film?.resize(size.width, size.height, pace.ratio); }, () => { struggling = true; say(hint, shell.slow); hint.classList.add('on'); });

  /* ---------------------------------------------------------------- what is on the page at this moment */
  const raw = $('[data-raw]'), plain = $('[data-plain]'), after = $('[data-after]'), tally = $('[data-tally]'), runs = $('[data-runs]'), balls = $('[data-balls]'), seek = $<HTMLInputElement>('[data-seek]'), label = $('[data-now]');
  const toggle = $<HTMLButtonElement>('[data-toggle]'), back = $('[data-back]'), next = $('[data-next]'), articles = $$('.word'), steps = $$<HTMLAnchorElement>('.path [data-go]'), past = $$<SVGRectElement>('[data-past]');
  const speak = (text: string) => { if (plain.textContent === text) return; const span = document.createElement('span'); span.textContent = text; plain.replaceChildren(...(text ? [span] : [])); };

  /** Everything that changes from one frame to the next. */
  function write(spoken = false) {
    const film = now(), at = t / film.total, sun = sunOn(film, t), { id, index } = sceneAt(film, t);
    reel.style.setProperty('--at', at.toFixed(5)); reel.style.setProperty('--y', sun.y.toFixed(2)); reel.style.setProperty('--disc', discColour(sun.up));
    past.forEach(rect => rect.setAttribute('width', (at * 1000 + 20).toFixed(1)));
    if (stage === 'intro') return;
    say(raw, noteAt(film, t)); speak(lineAt(film, t));
    const batting = id === 'ground' && t >= film.innings[0] - 0.6;
    tally.classList.toggle('on', batting);
    if (batting) {
      const score = scoreAt(film, t), star = film.day.notOut && score.runs === film.day.runs;
      if (runs.dataset.is !== `${score.runs}${star}`) { runs.dataset.is = `${score.runs}${star}`; runs.innerHTML = `${score.runs}${star ? '<i>*</i>' : ''}`; }
      say(balls, score.balls === 1 ? '1 ball' : `${score.balls} balls`);
    }
    if (id !== stage) setStage(id, { remember: false });
    if (spoken || !playing) {
      seek.value = t.toFixed(1);
      seek.setAttribute('aria-valuetext', `${film.day.name}. ${SCENES[index].name}. ${noteAt(film, t)}. ${Math.round(t)} of ${Math.round(film.total)} seconds`);
    }
    const ended = over();
    if (after.hidden === ended) { after.hidden = !ended; plain.hidden = ended; say($('[data-other]'), day === 'june' ? `Now ${days.august.name}` : shell.finish); }
  }

  /** The words, the address and the names that belong to a scene. */
  function setStage(to: Stage, { remember = true } = {}) {
    stage = to;
    body.dataset.stage = to; body.dataset.day = day;
    articles.forEach(article => article.classList.toggle('on', to === 'intro' ? article.dataset.for === 'intro' : article.dataset.for === to && article.dataset.dayOf === day));
    steps.forEach(step => { if (step.dataset.day === day && step.dataset.go === to) step.setAttribute('aria-current', 'step'); else step.removeAttribute('aria-current'); });
    $$('[data-reel]').forEach(element => { element.toggleAttribute('hidden', element.dataset.reel !== day); });
    press($$('[data-pick]'), $<HTMLElement>(`[data-pick="${day}"]`));
    seek.max = now().total.toFixed(1);
    const index = SCENES.findIndex(({ id }) => id === to), copy = days[day].scenes[index];
    say(label, copy ? `${index + 1} of ${SCENES.length}, ${SCENES[index].name}` : '');
    next.setAttribute('aria-label', index < SCENES.length - 1 ? `${shell.next}: ${SCENES[index + 1].name}` : day === 'june' ? `Now ${days.august.name}` : shell.finish);
    document.title = `${copy ? `${days[day].name}, ${SCENES[index].name.toLowerCase()}: ` : ''}${meta.title} | C M Nafi`;
    grab.setAttribute('role', simple ? 'img' : 'group'); grab.tabIndex = simple ? -1 : 0;
    grab.setAttribute('aria-label', `${simple ? '' : '3D view. '}${(copy ?? days.june.scenes[0]).picture}${simple ? '' : ' Drag, or use the arrow keys, to look around.'}`);
    if (simple) picture();
    const address = to === 'intro' ? location.pathname + location.search : hashOf(day, to);
    if (remember) history.pushState(null, '', address); else if (to !== 'intro') history.replaceState(null, '', address);
    measure();
  }

  /* ---------------------------------------------------------------- playing, stopping and moving */
  function label2() {
    const state = playing ? 'on' : stage !== 'intro' && over() ? 'again' : 'off', text = playing ? shell.pause : state === 'again' ? shell.again : shell.play;
    toggle.dataset.state = state; say($('span', toggle), text); toggle.setAttribute('aria-label', text);
  }
  function play(on: boolean) {
    if (on && stage === 'intro') { t = 0; setStage('home'); }
    if (on && over()) t = 0;
    playing = on;
    if (on) player?.start(day, t); else player?.stop();
    label2(); write(true); wake();
  }
  /** Go to a moment. The film keeps playing if it was playing. */
  function move(to: number) {
    t = clamp(to, 0, now().total);
    if (stage === 'intro') setStage(sceneAt(now(), t).id, { remember: false });
    if (over()) playing = false;
    if (playing) player?.start(day, t); else player?.stop();
    label2(); write(true); wake();
  }
  function go(toDay: DayId, scene: SceneId, { remember = true, focus = false, begin = playing } = {}) {
    day = toDay;
    const { from } = now().scenes.find(({ id }) => id === scene)!;
    // Standing still, the best picture of a scene says more than its first frame.
    t = begin ? from : pictureTime(now(), scene);
    straighten();
    setStage(scene, { remember });
    playing = false; play(begin);
    if (focus) { section.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); $(`#title-${toDay}-${scene}`).focus({ preventScroll: true }); }
  }
  function finish() { play(false); const title = $('#ending-title'); title.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' }); title.focus({ preventScroll: true }); }
  function forward() {
    if (stage === 'intro') { go('june', 'home', { begin: !calm.matches }); return; }
    const index = SCENES.findIndex(({ id }) => id === stage);
    if (index < SCENES.length - 1) go(day, SCENES[index + 1].id); else if (day === 'june') go('august', 'home', { begin: playing || over() && !calm.matches }); else finish();
  }
  function backward() {
    if (stage === 'intro') return;
    const index = SCENES.findIndex(({ id }) => id === stage), { time } = sceneAt(now(), t);
    // Like any player: first to the start of this scene, then to the one before.
    if (playing && time > 2.5) go(day, stage as SceneId, { remember: false });
    else if (index > 0) go(day, SCENES[index - 1].id);
    else if (day === 'august') go('june', 'away');
    else { play(false); t = 0; setStage('intro'); label2(); wake(); }
  }
  toggle.addEventListener('click', () => play(!playing));
  next.addEventListener('click', forward);
  back.addEventListener('click', backward);
  $('[data-other]').addEventListener('click', () => { if (day === 'june') go('august', 'home', { begin: !calm.matches, focus: true }); else finish(); });
  seek.addEventListener('input', () => move(Number(seek.value)));
  $$('[data-pick]').forEach(button => button.addEventListener('click', () => {
    const to = button.dataset.pick as DayId;
    if (to === day) return;
    const moment = sameMoment(now(), timelines[to], t);
    day = to; t = moment; setStage(stage); move(moment);
  }));
  document.addEventListener('click', event => {
    const link = (event.target as Element).closest<HTMLElement>('a[data-go]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    go(link.dataset.day as DayId, link.dataset.go as SceneId, { focus: !link.closest('.path'), begin: link.hasAttribute('data-play') ? !calm.matches : playing });
  });
  addEventListener('popstate', () => { const place = placeFrom(location.hash); if (place) go(place.day, place.scene, { remember: false }); else if (!location.hash || location.hash === '#start') { play(false); setStage('intro', { remember: false }); label2(); } });
  addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    if ((event.target as HTMLElement).closest('input, button, a, .grab, dialog') || section.getBoundingClientRect().bottom < innerHeight * 0.45) return;
    if (event.key === ' ') { event.preventDefault(); play(!playing); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); forward(); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); backward(); }
  });

  /* ---------------------------------------------------------------- looking around */
  function straighten() { gaze.yaw = gaze.pitch = 0; gaze.zoom = 1; }
  lookAround(grab, () => simple || !film ? null : {
    canTurn: true, straighten,
    turn(yaw, pitch, zoom = 1) {
      // Inside the garage there are walls to stay out of.
      const room = stage === 'home' || stage === 'away' || stage === 'intro' ? 0.24 : 0.7;
      gaze.yaw = clamp(gaze.yaw - yaw * 0.5, -room, room); gaze.pitch = clamp(gaze.pitch + pitch * 0.5, -0.1, 0.45); gaze.zoom = clamp(gaze.zoom * zoom, 0.72, 1.3); gaze.touched = performance.now();
    }
  }, byHand => { dragged ||= byHand; hint.classList.remove('on'); wake(); });

  /* ---------------------------------------------------------------- 3D or still pictures */
  const simpler = $('[data-simple]');
  function picture() {
    const scene = stage === 'intro' ? 'home' : stage, address = still(stage === 'intro' ? 'june' : day, scene);
    if (address && flat.getAttribute('src') !== address) flat.src = address;
  }
  function useStills(on: boolean, why = '') {
    simple = on; flat.hidden = !on; canvas.hidden = on;
    simpler.setAttribute('aria-pressed', String(on));
    say($('span', simpler), on ? shell.full : shell.simple); simpler.setAttribute('aria-label', on ? shell.full : shell.simple);
    view.toggleAttribute('data-fixed', on);
    say(wait, why); if (why) setTimeout(() => say(wait, ''), 7000);
    setStage(stage, { remember: false });
    if (!on) loading ??= load();
    wake();
  }
  async function load() {
    say(wait, shell.loading);
    try {
      if (!document.createElement('canvas').getContext('webgl2')) throw new Error('No WebGL 2');
      const { createFilm } = await import('../scene/film.ts');
      await new Promise(requestAnimationFrame);
      film = createFilm(canvas, { detail: wide.matches ? 1 : 0.6 });
      canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); film = null; simpler.hidden = true; useStills(true, shell.noThree); });
      measure(); draw(performance.now(), 0);
      view.dataset.ready = ''; say(wait, ''); wake(3); void rehearse();
    } catch (error) {
      console.warn('The 3D scenes did not start.', error);
      film = null; simpler.hidden = true; useStills(true, shell.noThree);
    }
  }
  /** Draws every scene once while the title is being read, so that the first cut to it does not stutter. The page itself never shows it. */
  async function rehearse() {
    for (const [who, moment] of [['june', 14], ['june', 24], ['june', 44], ['june', 57], ['august', 3]] as const) {
      await new Promise(done => setTimeout(done, 500));
      if (!film || busy || simple || playing) return;
      film.draw(who, moment, { cover }); draw(performance.now(), 0);
    }
  }
  simpler.addEventListener('click', () => useStills(!simple));

  /** How big the picture is, and which parts of it the words cover. */
  function measure() {
    size = { width: Math.max(1, view.clientWidth), height: Math.max(1, view.clientHeight) };
    cover = { left: 0, right: 0, top: 0.06, bottom: sideways.matches && stage !== 'intro' ? 0.22 : 0.06 };
    if (wide.matches) {
      const words = $('.words').getBoundingClientRect(), box = view.getBoundingClientRect(), small = smallness($('.words')), left = stage === 'intro' ? Math.min(innerWidth * 0.46, 660) * small + words.left - box.left : words.right - box.left;
      cover = { left: (left + 10) / size.width, right: 0.01, top: 64 * small / size.height, bottom: (stage === 'intro' ? 118 : 178) * small / size.height };
    }
    view.style.setProperty('--mid', `${(cover.left + (1 - cover.left - cover.right) / 2) * 100}%`);
    pace.resized();
    if (!busy) film?.resize(size.width, size.height, pace.ratio);
  }
  new ResizeObserver(() => { measure(); shown = null; wake(); }).observe(view);
  wide.addEventListener('change', measure);
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; if (!visible && playing) play(false); }).observe(view);
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing && !busy) play(false); });

  /* ---------------------------------------------------------------- sound */
  const speaker = $('[data-sound]');
  speaker.addEventListener('click', async () => {
    if (player) { player.close(); player = null; speaker.setAttribute('aria-pressed', 'false'); return; }
    speaker.setAttribute('aria-pressed', 'true');
    try {
      const { createPlayer } = await import('../sound.ts');
      player = createPlayer(on => say(wait, on ? 'Making the sound.' : ''));
      if (playing) player.start(day, t); else player.ready(day);
    } catch (error) { console.warn('No sound.', error); player = null; speaker.setAttribute('aria-pressed', 'false'); say(wait, shell.noSound); setTimeout(() => say(wait, ''), 5000); }
  });

  /* ---------------------------------------------------------------- the video window */
  $$('[data-video]').forEach(button => button.addEventListener('click', async () => {
    play(false);
    const { openVideo } = await import('../video/window.ts');
    openVideo(button.dataset.video as DayId || day, {
      /** The 3D scenes of this page do the drawing, so nothing has to be loaded twice. */
      async borrow() { if (!film) { loading ??= load(); await loading; } busy = !!film; return film; },
      giveBack() { busy = false; measure(); wake(); }
    });
  }));

  /* ---------------------------------------------------------------- the loop */
  function draw(time: number, dt: number) {
    if (!film || simple || busy) return;
    // The words come and go, and the picture makes room for them without a jump.
    const k = shown ? 1 - Math.exp(-dt * 4.5) : 1;
    shown = shown ? { left: blend(shown.left, cover.left, k), right: blend(shown.right, cover.right, k), top: blend(shown.top, cover.top, k), bottom: blend(shown.bottom, cover.bottom, k) } : { ...cover };
    if (playing && time - gaze.touched > 1800) { const ease = Math.exp(-dt * 1.6); gaze.yaw *= ease; gaze.pitch *= ease; gaze.zoom = 1 + (gaze.zoom - 1) * ease; }
    const intro = stage === 'intro', sway = intro && !calm.matches ? Math.sin(time / 4200) * 0.045 : 0;
    film.draw(intro ? OPENING.day : day, intro ? OPENING.t : t, { cover: shown, look: { yaw: gaze.yaw + sway, pitch: gaze.pitch + Math.abs(sway) * 0.4, zoom: gaze.zoom } });
  }
  let last = performance.now(), spoken = 0;
  function loop(time: number) {
    requestAnimationFrame(loop);
    const real = (time - last) / 1000, dt = Math.min(0.1, real);
    last = time;
    if (!visible || document.hidden || busy) return;
    const moving = playing || stage === 'intro' && !calm.matches && !!film && !simple;
    if (!moving && time > awake) return;
    if (playing) {
      t = Math.min(now().total, player?.time() ?? t + dt);
      if (over()) { playing = false; player?.stop(); label2(); }
      const tell = time - spoken > 500; if (tell) spoken = time;
      write(tell);
    }
    draw(time, dt);
    if (!struggling) hint.classList.toggle('on', !dragged && !!film && !simple && playing && t > 3 && t < 8 && day === 'june');
    if (film && !simple && moving) pace.tick(real);
  }

  /* ---------------------------------------------------------------- begin */
  const first = placeFrom(location.hash);
  if (first) go(first.day, first.scene, { remember: false, begin: false }); else { setStage('intro', { remember: false }); write(); }
  label2();
  requestAnimationFrame(loop);
  const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData, asked = new URLSearchParams(location.search).get('view') === '2d';
  if (asked || saving) useStills(true);
  else {
    const begin = () => { loading ??= load(); };
    if (document.readyState === 'complete') setTimeout(begin, 60); else addEventListener('load', () => setTimeout(begin, 60));
  }
  if (import.meta.env.DEV) Object.assign(window, { there: { get film() { return film; }, get t() { return t; }, get day() { return day; }, get playing() { return playing; }, move, go, play, HOME, AWAY } });
}
