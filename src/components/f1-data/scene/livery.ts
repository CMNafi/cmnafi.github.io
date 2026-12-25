/**
 * The paint on the car, drawn on a canvas instead of loaded from a file.
 *
 * It is my own made-up livery: navy with the red, yellow and blue slashes from my site's logo.
 * No team, sponsor or driver marks. Change the colours or the lettering here.
 */
import { CanvasTexture, SRGBColorSpace } from 'three';
import type { Point } from './shapes.ts';

export const COLOURS = {
  navy: '#0d2152', navyDark: '#07132f', red: '#f02642', yellow: '#ffc928', blue: '#2f82ff', white: '#f3f7ff'
};

/** The part of the car the texture covers, in metres. */
const BACK = -2.7, FRONT = 2.8, HEIGHT = 1.06, SPAN = FRONT - BACK;

/** Lay the texture on from the side. The two sides are stored apart so that lettering reads correctly on both. */
export const sideOn = (left: (point: Point, u: number, v: number) => boolean) => (point: Point, u: number, v: number): [number, number] => {
  const along = (point[0] - BACK) / SPAN, up = Math.min(1, Math.max(0, point[1] / HEIGHT));
  return left(point, u, v) ? [1 - along, up * 0.498 + 0.001] : [along, up * 0.498 + 0.501];
};

export function paintLivery(size = 2048) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size / 2;
  const pen = canvas.getContext('2d')!, row = canvas.height / 2, across = size / SPAN, up = row / HEIGHT;

  for (const left of [false, true]) {
    const top = left ? row : 0;
    const X = (x: number) => (left ? FRONT - x : x - BACK) * across, Y = (y: number) => top + row - y * up;
    const area = (points: [number, number][], colour: string) => {
      pen.fillStyle = colour;
      pen.beginPath();
      points.forEach(([x, y], i) => i ? pen.lineTo(X(x), Y(y)) : pen.moveTo(X(x), Y(y)));
      pen.fill();
    };
    pen.save();
    pen.beginPath();
    pen.rect(0, top, size, row);
    pen.clip();

    const base = pen.createLinearGradient(0, Y(1), 0, Y(0));
    base.addColorStop(0, COLOURS.navy);
    base.addColorStop(0.55, COLOURS.navy);
    base.addColorStop(1, COLOURS.navyDark);
    pen.fillStyle = base;
    pen.fillRect(0, top, size, row);

    // Nose: a red tip with a yellow edge.
    area([[2.8, 0], [2.8, 1], [2.36, 1], [2.20, 0]], COLOURS.red);
    area([[2.36, 1], [2.27, 1], [2.11, 0], [2.20, 0]], COLOURS.yellow);

    // A thin line that runs from the nose to the back of the sidepod.
    pen.strokeStyle = COLOURS.yellow;
    pen.lineWidth = 0.014 * up;
    pen.beginPath();
    [[2.2, 0.31], [1.7, 0.395], [1.2, 0.47], [0.75, 0.515], [0.35, 0.53]].forEach(([x, y], i) => i ? pen.lineTo(X(x), Y(y)) : pen.moveTo(X(x), Y(y)));
    pen.stroke();

    // The three slashes from the logo, across the back of the sidepod and the engine cover.
    const slash = (from: number, width: number, colour: string, low = 0, high = 1.06) => {
      const lean = 0.62;
      area([[from + low * lean, low], [from + high * lean, high], [from - width + high * lean, high], [from - width + low * lean, low]], colour);
    };
    slash(-1.20, 0.20, COLOURS.red);
    slash(-1.47, 0.12, COLOURS.yellow);
    slash(-1.66, 0.07, COLOURS.blue);

    // Lettering.
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = COLOURS.white;
    pen.font = `italic 900 ${0.155 * up}px "Arial Black", "Segoe UI", system-ui, sans-serif`;
    pen.save();
    pen.translate(X(-0.385), Y(0.40));
    pen.scale(across / up * 1.02, 1);
    pen.fillText('CM NAFI', 0, 0);
    pen.restore();
    pen.font = `italic 900 ${0.2 * up}px "Arial Black", "Segoe UI", system-ui, sans-serif`;
    pen.save();
    pen.translate(X(-1.62), Y(0.775));
    pen.scale(across / up, 1);
    pen.lineWidth = 0.03 * up;
    pen.lineJoin = 'round';
    pen.strokeStyle = COLOURS.navyDark;
    pen.strokeText('66', 0, 0);
    pen.fillText('66', 0, 0);
    pen.restore();
    pen.restore();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A small sign with lettering, for the rear wing and the nose. */
export function paintSign(text: string, width: number, height: number, ink = COLOURS.white, paper: string | null = null, size = 0.62) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round(512 * height / width);
  const pen = canvas.getContext('2d')!;
  if (paper) { pen.fillStyle = paper; pen.fillRect(0, 0, canvas.width, canvas.height); }
  pen.fillStyle = ink;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = `italic 900 ${canvas.height * size}px "Arial Black", "Segoe UI", system-ui, sans-serif`;
  pen.fillText(text, canvas.width / 2, canvas.height * 0.54);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
