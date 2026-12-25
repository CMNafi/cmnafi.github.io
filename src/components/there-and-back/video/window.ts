/** The window where a visitor picks a day and a shape, watches the video being made, and saves it. */
import { $, $$, say } from '../../f1-data/ui/dom.ts';
import type { Film } from '../scene/film.ts';
import { shell, video, type DayId } from '../story.ts';
import type { Shape } from './frame.ts';
import { makeVideo } from './make.ts';

/** What the page lends: its 3D scenes. */
export interface Page { borrow(): Promise<Film | null>; giveBack(): void }
let page: Page, working: AbortController | null = null, address = '', file: File | null = null, ready = false;

export function openVideo(day: DayId, from: Page) {
  page = from;
  const box = $<HTMLDialogElement>('#video-window');
  if (!ready) { ready = true; prepare(box); }
  $<HTMLInputElement>(`[name="video-day"][value="${day}"]`, box).checked = true;
  ask(box); box.showModal();
}

function ask(box: HTMLDialogElement) {
  $('[data-ask]', box).hidden = false; $('[data-work]', box).hidden = true;
  const film = $<HTMLVideoElement>('[data-result]', box); film.pause(); film.removeAttribute('src'); film.load();
  if (address) URL.revokeObjectURL(address); address = ''; file = null;
}

/** Shows the parts that belong to making, or to a finished video. */
function show(box: HTMLDialogElement, done: boolean) {
  $('[data-ask]', box).hidden = true; $('[data-work]', box).hidden = false;
  $('[data-preview]', box).hidden = done; $('[data-result]', box).hidden = !done; $('[data-progress]', box).hidden = done; $('[data-stop]', box).hidden = done;
  $('[data-save]', box).hidden = !done; $('[data-another]', box).hidden = !done; $('[data-share]', box).hidden = !done || !file || !navigator.canShare?.({ files: [file] });
}

function prepare(box: HTMLDialogElement) {
  const status = $('[data-status]', box), bar = $<HTMLProgressElement>('[data-progress]', box), result = $<HTMLVideoElement>('[data-result]', box), save = $<HTMLAnchorElement>('[data-save]', box), picked = (name: string) => $<HTMLInputElement>(`[name="${name}"]:checked`, box).value;
  async function make() {
    const work = working = new AbortController(); let awake: { release(): Promise<void> } | null = null;
    const paper = $<HTMLCanvasElement>('[data-preview]', box);
    show(box, false); bar.value = 0; say(status, video.working); $('[data-stop]', box).focus();
    // Keep a phone from going to sleep while it works.
    try { awake = await (navigator as { wakeLock?: { request(kind: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen') ?? null; } catch { /* It may still sleep. */ }
    try {
      const film = await page.borrow();
      if (!film) throw new Error(shell.noThree);
      const { blob, name, note } = await makeVideo(film, { day: picked('video-day') as DayId, shape: picked('video-shape') as Shape, sound: $<HTMLInputElement>('[name="video-sound"]', box).checked, live: new URLSearchParams(location.search).has('live') }, { paper, signal: work.signal, tell(part, words) { bar.value = part; say(status, words); } });
      if (work.signal.aborted) return;
      file = new File([blob], name, { type: blob.type }); address = URL.createObjectURL(blob);
      result.src = address; save.href = address; save.download = name;
      show(box, true); say(status, `${video.done} ${paper.width} by ${paper.height}, ${Math.max(1, Math.round(blob.size / 1e6))} MB.${note ? ` ${note}` : ''}`); save.focus();
    } catch (error) {
      if (!work.signal.aborted) console.warn('No video.', error);
      if (box.open) { ask(box); if (!work.signal.aborted) say($('[data-trouble]', box), video.failed); $('[data-make]', box).focus(); }
    } finally { if (working === work) working = null; page.giveBack(); void awake?.release(); }
  }
  $('[data-make]', box).addEventListener('click', () => { say($('[data-trouble]', box), ''); void make(); });
  $('[data-stop]', box).addEventListener('click', () => working?.abort());
  $('[data-another]', box).addEventListener('click', () => { ask(box); $<HTMLInputElement>('[name="video-shape"]:checked', box).focus(); });
  $('[data-share]', box).addEventListener('click', () => { if (file) navigator.share({ files: [file] }).catch(() => { /* Closed again. */ }); });
  box.addEventListener('close', () => { working?.abort(); ask(box); });
  // Click beside the window to close it, but not while it works.
  box.addEventListener('click', event => { if (event.target === box && !working) box.close(); });
  $$('input', box).forEach(input => input.addEventListener('keydown', event => { if (event.key === 'Enter') event.preventDefault(); }));
}
