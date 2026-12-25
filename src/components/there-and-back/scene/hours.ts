/**
 * The colours of the sky for every height of the sun. One line per height, in degrees. Everything in
 * between is mixed from the two nearest lines: by the 3D sky, and by the curve under the film.
 */
export const HOURS: [up: number, top: string, low: string, glow: string, glowing: number, sun: string, strength: number, cloud: string, shade: string, fill: number, exposure: number][] = [
  [-20, '#030817', '#0a1838', '#122a5e', 0.10, '#ffffff', 0, '#0d1a3a', '#060e22', 1.7, 1.45],
  [-11, '#071231', '#1b2f62', '#5a4a86', 0.30, '#ffffff', 0, '#26356a', '#0f1c42', 1.7, 1.35],
  [-6, '#10244f', '#4c4f86', '#d06a6a', 0.62, '#ffffff', 0, '#5c5584', '#28345f', 1.45, 1.22],
  [-2.5, '#1d3a72', '#c07f7c', '#ff7a45', 0.95, '#ff8a50', 0, '#d98682', '#4d4f7e', 1.3, 1.12],
  [0.5, '#2f5596', '#f0a87a', '#ff8a3c', 1.10, '#ff8f4a', 1.1, '#ffb48c', '#7a6a90', 1.2, 1.02],
  [5, '#3c72b8', '#ffcf98', '#ffb055', 0.95, '#ffb469', 2.9, '#ffe2bd', '#a28fa4', 1.1, 0.95],
  [13, '#3f82cb', '#f6dfb9', '#ffd48f', 0.60, '#ffd9a2', 3.9, '#fff3df', '#b9b4c4', 1.05, 0.90],
  [30, '#2f7bd0', '#cfe6f4', '#fff0cf', 0.30, '#fff0d2', 4.4, '#ffffff', '#c3d0e0', 1.0, 0.88],
  [90, '#2874cc', '#bfe0f4', '#ffffff', 0.18, '#fff8ea', 4.6, '#ffffff', '#c8d6e6', 1.0, 0.88]
];

const mix = (a: string, b: string, k: number) => `#${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;
/** One colour for the whole sky at a height of the sun: night blue, orange, day blue. */
export function skyColour(up: number) {
  const i = Math.max(0, Math.min(HOURS.length - 2, HOURS.findLastIndex(([at]) => up >= at))), a = HOURS[i], b = HOURS[i + 1], k = Math.max(0, Math.min(1, (up - a[0]) / (b[0] - a[0]))), day = Math.max(0, Math.min(1, (up - 8) / 26));
  return mix(mix(a[2], b[2], k), mix(a[1], b[1], k), 0.25 + 0.6 * day);
}
/** The colour of the disc on the curve: the sun, or the moon once it is dark. */
export const discColour = (up: number) => up > 6 ? '#ffcf31' : up > -1 ? mix('#ff9a3d', '#ffcf31', (up + 1) / 7) : up > -5 ? mix('#cfdcf5', '#ff9a3d', (up + 5) / 4) : '#cfdcf5';
