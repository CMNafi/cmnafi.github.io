/**
 * What every 3D view on this site needs: looking around by touch, mouse, wheel or keyboard, labels
 * that sit on the picture without covering each other, and fewer pixels on devices that struggle.
 */
import { say } from './dom.ts';

interface Camera {
  readonly canTurn: boolean;
  turn(yaw: number, pitch: number, zoom?: number): void;
  straighten(): void;
}

/** Drag to look around, pinch or Ctrl and the wheel to move closer, arrow keys when the view has focus. */
export function lookAround(grab: HTMLElement, camera: () => Camera | null, changed: (byHand: boolean) => void) {
  const touching = new Map<number, PointerEvent>();
  const spread = () => { const [a, b] = [...touching.values()]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); };
  let pinch = 0;
  grab.addEventListener('pointerdown', event => { if (!camera()?.canTurn) return; touching.set(event.pointerId, event); grab.setPointerCapture(event.pointerId); if (touching.size === 2) pinch = spread(); });
  grab.addEventListener('pointermove', event => {
    const before = touching.get(event.pointerId), view = camera();
    if (!before || !view) return;
    touching.set(event.pointerId, event);
    if (touching.size === 2) { const now = spread(); view.turn(0, 0, pinch / now); pinch = now; }
    else view.turn((event.clientX - before.clientX) * 0.0062, (event.clientY - before.clientY) * 0.0045);
    changed(true);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) grab.addEventListener(name, event => { touching.delete(event.pointerId); });
  grab.addEventListener('wheel', event => { const view = camera(); if (!event.ctrlKey || !view) return; event.preventDefault(); view.turn(0, 0, Math.exp(event.deltaY * 0.008)); changed(false); }, { passive: false });
  grab.addEventListener('dblclick', () => { camera()?.straighten(); changed(false); });
  grab.addEventListener('keydown', event => {
    const move: Record<string, [number, number, number]> = { ArrowLeft: [-0.18, 0, 1], ArrowRight: [0.18, 0, 1], ArrowUp: [0, 0.1, 1], ArrowDown: [0, -0.1, 1], '+': [0, 0, 0.88], '=': [0, 0, 0.88], '-': [0, 0, 1.14] };
    const view = camera();
    if (event.key === 'Escape') { view?.straighten(); changed(false); return; }
    if (!move[event.key] || !view) return;
    event.preventDefault();
    view.turn(...move[event.key]);
    changed(true);
  });
}

export interface Tag { text: string; x: number; y: number; kind?: string }

/** About how wide a label will be, in CSS pixels. */
export const tagWidth = (text: string) => text.length * 7.3 + 16;

/** Labels on the picture, most important first. One near the edge moves in, and one that would cover an earlier one is left out. */
export function tagLayer(box: HTMLElement) {
  const tags: HTMLElement[] = [];
  return (all: Tag[], width: number) => {
    const list: Tag[] = [], inside = (tag: Tag) => { const half = tagWidth(tag.text) / 2 + 3; return { ...tag, x: Math.max(half, Math.min(width - half, tag.x)) }; };
    for (const item of all.map(inside)) if (!list.some(other => Math.abs(other.y - item.y) < 23 && Math.abs(other.x - item.x) < (tagWidth(other.text) + tagWidth(item.text)) / 2)) list.push(item);
    while (tags.length < list.length) { const tag = document.createElement('span'); box.append(tag); tags.push(tag); }
    tags.forEach((tag, i) => {
      const item = list[i];
      tag.hidden = !item;
      if (!item) return;
      say(tag, item.text);
      if (tag.className !== (item.kind ?? '')) tag.className = item.kind ?? '';
      tag.style.transform = `translate(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px) translate(-50%, -50%)`;
    });
  };
}

/** How much the words and panels are scaled down in a short window. See --small in base.css. */
export const smallness = (element: HTMLElement) => Number((getComputedStyle(element) as { zoom?: string }).zoom) || 1;

/** Watches the frame rate. `ratio` is how many real pixels to draw for each CSS pixel. */
export class Pace {
  ratio = 1;
  private steps = 0;
  private frames = 0;
  private spent = 0;
  private gaveUp = false;
  constructor(private readonly best: () => number, private readonly change: () => void, private readonly struggling: () => void) {}
  /** The screen changed size. Go back to the best quality unless this device has already struggled. */
  resized() { const best = this.best(); if (this.ratio > best || !this.steps) this.ratio = best; }
  /** Tell it how long the last frame took, in seconds. */
  tick(seconds: number) {
    this.frames++; this.spent += seconds;
    if (this.frames < 50) return;
    const average = this.spent / this.frames;
    this.frames = this.spent = 0;
    if (average > 0.026 && this.ratio > 0.75) { this.steps++; this.ratio = Math.max(0.75, this.ratio * 0.8); this.change(); }
    else if (average > 0.055 && !this.gaveUp) { this.gaveUp = true; this.struggling(); }
  }
}
