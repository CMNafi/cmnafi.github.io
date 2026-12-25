/**
 * Stop 7, Films: a drive-in beside the main straight. The film on the screen is the real one. It is
 * only fetched when you get here, and never for people who asked for less motion or less data: they
 * get a title card. The ribbon has the holes of a strip of film, and runs around the screen.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PlaneGeometry, SRGBColorSpace, Vector3, VideoTexture
} from 'three';
import { TEAMS } from '../../f1-data/draw.ts';
import type { Point } from '../../f1-data/scene/shapes.ts';
import { lit, simpleCar } from '../../f1-data/scene/world.ts';
import { box, fitText, INK, paint, painted, picture, plinth, SANS, SERIF, type Pen, type Piece } from './kit.ts';

export interface Film {
  title: string;
  /** Small line under the title: the length. */
  length: string;
  src: string;
  /** What is on screen from `at` seconds on, as the shot list says it and as the film says it. */
  shots: { at: number; raw: string; plain: string }[];
}

const WIDE = 44, TALL = 24.75, LIFT = 8.2;

function titleCard(pen: Pen, w: number, h: number, film: Film) {
  const sky = pen.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#0b1c46'); sky.addColorStop(0.62, '#2a4f9b'); sky.addColorStop(0.63, '#0d2a3f'); sky.addColorStop(1, '#071421');
  pen.fillStyle = sky; pen.fillRect(0, 0, w, h);
  const glow = pen.createRadialGradient(w * 0.74, h * 0.62, 10, w * 0.74, h * 0.62, w * 0.42); glow.addColorStop(0, 'rgba(255,196,120,.75)'); glow.addColorStop(1, 'rgba(255,196,120,0)');
  pen.fillStyle = glow; pen.fillRect(0, 0, w, h * 0.625);
  pen.fillStyle = '#f4f8ff'; pen.textBaseline = 'alphabetic'; pen.textAlign = 'left';
  fitText(pen, film.title, w - 180, 112, px => `400 ${px}px ${SERIF}`); pen.fillText(film.title, 88, h * 0.47);
  pen.fillStyle = INK.soft; pen.font = `500 36px ${SANS}`; pen.fillText(film.length, 92, h * 0.47 + 66);
  // The ribbon runs through every one of my films.
  pen.strokeStyle = INK.red; pen.lineWidth = 16; pen.lineCap = 'round'; pen.beginPath(); pen.moveTo(-20, h * 0.80); pen.bezierCurveTo(w * 0.3, h * 0.66, w * 0.55, h * 0.95, w + 20, h * 0.74); pen.stroke();
}

export function buildDriveIn(films: Film[], saveData: boolean): Piece {
  const group = new Group();
  group.add(plinth(66, 54, 0, 22.5, 0.8));

  /* The screen */
  const cards = films.map(film => { const card = picture(1280, 720); card.paint((pen, w, h) => titleCard(pen, w, h, film)); return card; });
  const show = new MeshBasicMaterial({ map: cards[0].texture, toneMapped: false });
  const middle = LIFT + TALL / 2;
  group.add(new Mesh(new PlaneGeometry(WIDE, TALL).translate(0, middle, 0), show));
  const legs = [-18, -6, 6, 18].flatMap((x): [BufferGeometry, string][] => [[box(0.7, LIFT + 1, 0.7, x, (LIFT + 1) / 2, -1), '#2c4a90'], [box(0.4, LIFT + 9, 0.4).rotateX(0.55).translate(x, (LIFT + 4) / 2, -5.2), '#22397a']]);
  group.add(new Mesh(painted([[box(WIDE + 1.8, TALL + 1.8, 0.8, 0, middle, -0.55), '#0c1836'], ...legs, [box(WIDE + 1.8, 0.4, 0.5, 0, LIFT - 1.1, -0.4), '#2c4a90']]), paint({ roughness: 0.6 })));

  /* The board that says what is on */
  const board = picture(700, 400), sign = new Group();
  const announce = (film: Film) => board.paint((pen, w, h) => {
    pen.fillStyle = '#f7f1e2'; pen.fillRect(0, 0, w, h);
    pen.fillStyle = INK.red; pen.fillRect(0, 0, w, 104);
    pen.fillStyle = '#ffffff'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = `800 58px ${SANS}`; pen.fillText('NOW SHOWING', w / 2, 56);
    pen.fillStyle = INK.text; fitText(pen, film.title, w - 60, 66, px => `700 ${px}px ${SANS}`); pen.fillText(film.title, w / 2, 214);
    pen.fillStyle = '#5a6480'; pen.font = `600 46px ${SANS}`; pen.fillText(film.length, w / 2, 314);
  });
  sign.add(new Mesh(new PlaneGeometry(10.5, 6).translate(0, 6.6, 0.32), new MeshBasicMaterial({ map: board.texture, toneMapped: false })));
  sign.add(new Mesh(painted([[box(11.2, 6.7, 0.5, 0, 6.6, 0), '#7d1a2c'], [box(0.5, 4, 0.5, -3.6, 1.9, 0), '#2c4a90'], [box(0.5, 4, 0.5, 3.6, 1.9, 0), '#2c4a90']]), paint()));
  const bulbs = Array.from({ length: 22 }, (_, i) => { const t = i / 22 * 34.4, [x, y] = t < 10.8 ? [-5.4 + t, 3.4] : t < 17.2 ? [5.4, 3.4 + t - 10.8] : t < 28 ? [5.4 - (t - 17.2), 9.8] : [-5.4, 9.8 - (t - 28)]; return box(0.26, 0.26, 0.26, x, y, 0.36); });
  sign.add(new Mesh(painted(bulbs.map(shape => [shape, '#ffe2a0'])), lit('#ffe2a0', 1.7)));
  sign.position.set(26, 0, 13);
  sign.rotation.y = -0.34;
  group.add(sign);

  /* The other cars have come to watch */
  const seats: [number, number, number][] = [];
  [[15, 6, 7.4], [25.5, 7, 7.6], [36, 6, 8.2]].forEach(([z, count, gap], row) => { for (let i = 0; i < count; i++) if (!(row === 1 && i === 3) && !(row === 2 && i === 4)) seats.push([(i - (count - 1) / 2) * gap + (row - 1) * 1.2, z + ((i * 37 + row * 11) % 5 - 2) * 0.35, ((i * 53 + row * 29) % 7 - 3) * 0.018]); });
  const spot = new Object3D(), cars = new InstancedMesh(simpleCar(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2 }), seats.length);
  const lamps = new InstancedMesh(box(0.10, 0.16, 0.34), lit('#ff2d44', 2.4), seats.length);
  seats.forEach(([x, z, turn], i) => {
    spot.position.set(x, 0.46, z); spot.rotation.set(0, Math.PI / 2 + turn, 0); spot.updateMatrix();
    cars.setMatrixAt(i, spot.matrix); cars.setColorAt(i, new Color(TEAMS[(i * 5 + 1) % TEAMS.length]));
    spot.translateX(-2.46); spot.translateY(0.36); spot.updateMatrix();
    lamps.setMatrixAt(i, spot.matrix);
  });
  const posts = seats.flatMap(([x, z]): [BufferGeometry, string][] => [[box(0.09, 1.5, 0.09, x + 2.1, 1.2, z - 0.6), '#5672b4'], [box(0.34, 0.42, 0.22, x + 2.1, 2.0, z - 0.6), '#c9d8f5']]);
  group.add(cars, lamps, new Mesh(painted(posts), paint()));

  /* The projector, and the light on its way to the screen */
  const from: Point = [-3.5, 3.5, 46.5];
  group.add(new Mesh(painted([[box(5.2, 2.7, 4, from[0], 1.8, 49), '#c3303f'], [box(5.9, 0.35, 4.7, from[0], 3.3, 49), '#f7f1e2'], [box(1.3, 0.8, 0.9, from[0], 3.7, 48.1), '#22345f'], [new CylinderGeometry(0.24, 0.30, 0.5, 14).rotateX(Math.PI / 2).translate(from[0], 3.7, 47.4), '#e8eefb']]), paint()));
  const corners: Point[] = [[-WIDE / 2, LIFT, 0.1], [WIDE / 2, LIFT, 0.1], [WIDE / 2, LIFT + TALL, 0.1], [-WIDE / 2, LIFT + TALL, 0.1]], light = new BufferGeometry();
  light.setAttribute('position', new BufferAttribute(new Float32Array(corners.flatMap((c, i) => [...from, ...c, ...corners[(i + 1) % 4]])), 3));
  light.setAttribute('color', new BufferAttribute(new Float32Array(corners.flatMap(() => [1, 1, 1, 0.10, 0.10, 0.10, 0.10, 0.10, 0.10])), 3));
  const beam = new Mesh(light, new MeshBasicMaterial({ color: new Color('#a9c8ff').multiplyScalar(0.16), vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false }));
  beam.renderOrder = 5;
  group.add(beam);

  /* ---------------------------------------------------------------- the film itself */
  let chosen = 0, video: HTMLVideoElement | null = null, moving: VideoTexture | null = null, loaded = -1, running = false;
  announce(films[0]);

  function load() {
    if (loaded === chosen) return;
    loaded = chosen;
    if (!video) {
      video = document.createElement('video');
      Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'auto' });
      moving = new VideoTexture(video);
      moving.colorSpace = SRGBColorSpace;
    }
    video.src = films[chosen].src;
  }

  return {
    group, onMap: { size: 2.1, turn: true, move: [0, 14] }, top: new Vector3(0, LIFT + TALL + 4, 0),
    ribbon() {
      const x = WIDE / 2 + 1.9, top = LIFT + TALL + 2.3, out: Point = [0, 0, 1], strip = { s: 0, half: 1.15 };
      return [
        { ...strip, at: [-41, 3.0, 58], face: [0.4, 0.4, 0.8], half: 0.75, loose: 0.6, every: 1.2 }, { ...strip, at: [-36, 5.5, 32], face: [0.5, 0.2, 0.8], half: 1, loose: 0.3, every: 1.2 }, { ...strip, at: [-30, 9.5, 9], face: [0.35, 0, 0.9], loose: 0.1, every: 1.2 },
        { ...strip, at: [-x, LIFT + 6, 0.6], face: out, every: 0.9 }, { ...strip, at: [-x, LIFT + TALL - 3.5, 0.5], face: out, every: 0.8 }, { ...strip, at: [-x + 2.6, top, 0.5], face: out, every: 0.5 },
        { ...strip, at: [-8, top + 0.35, 0.5], face: out, every: 1.2 }, { ...strip, at: [8, top + 0.35, 0.5], face: out, every: 1.2 },
        { ...strip, at: [x - 2.6, top, 0.5], face: out, every: 0.5 }, { ...strip, at: [x, LIFT + TALL - 3.5, 0.5], face: out, every: 0.8 }, { ...strip, at: [x, LIFT + 6, 0.6], face: out, every: 0.9 },
        { ...strip, at: [34, 9.5, 9], face: [-0.35, 0, 0.9], loose: 0.1, every: 1.2 }, { ...strip, at: [38, 5.5, 32], face: [-0.5, 0.2, 0.8], half: 1, loose: 0.3, every: 1.2 }, { ...strip, at: [41, 3.0, 58], face: [-0.4, 0.4, 0.8], half: 0.75, loose: 0.6, every: 1.2 }
      ];
    },
    choose(index) {
      const next = Math.max(0, index);
      if (next !== chosen) { chosen = next; announce(films[chosen]); show.map = cards[chosen].texture; running = false; video?.pause(); }
    },
    says() {
      if (!running || !video) return null;
      const { shots } = films[chosen];
      return shots.findLast(shot => shot.at <= video!.currentTime) ?? null;
    },
    update({ here, still }) {
      const wanted = here && !still && !saveData;
      if (!wanted) { if (video && !video.paused) video.pause(); return; }
      load();
      if (video!.paused && video!.readyState > 2) video!.play().catch(() => { loaded = -2; });
      if (!running && !video!.paused && video!.readyState > 2 && video!.currentTime > 0.05) { running = true; show.map = moving; }
    }
  };
}
