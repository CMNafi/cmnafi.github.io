/** One picture for every scene of both days. They are used when there is no 3D, and made with stills/take.js. */
import type { DayId, SceneId } from '../story.ts';
const files = import.meta.glob<string>('./*-*.webp', { eager: true, query: '?url', import: 'default' });
export const still = (day: DayId, scene: SceneId): string | undefined => files[`./${day}-${scene}.webp`];
