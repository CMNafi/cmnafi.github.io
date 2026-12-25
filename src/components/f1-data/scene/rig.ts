/**
 * The camera and what it stands in: the renderer, the night sky, and smooth flights from one shot
 * to the next. Both 3D pages use it, "Where Does F1 Data Go?" and Explore.
 *
 * A page describes the picture it wants by filling in `shot` on every frame, then calls `point`.
 * The rig keeps the subject inside the part of the screen that is not covered by text, adds
 * whatever the visitor has dragged, and flies there if the picture has just changed.
 */
import { ACESFilmicToneMapping, Color, FogExp2, MathUtils, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { place, track } from '../sim/track.ts';
import { buildLamps, buildReflections } from './light.ts';

const NIGHT = '#0a1730';

/** Where the camera is and what it looks at. */
export interface Shot {
  eye: Vector3;
  aim: Vector3;
  fov: number;
  /** Thickness of the haze. Less of it from high up. */
  haze: number;
  /** Metres that have to fit across the free part of the screen. The camera backs off if they do not. */
  span: number;
  /** How far the visitor may turn the view sideways, in radians. */
  turn: number;
}

/** Margins of the screen that are covered by text or controls, in CSS pixels. */
export interface Cover { left: number; right: number; top: number; bottom: number }

/** A view of the whole circuit: how steeply it looks down in radians, the lens, and the angles to try. */
export interface Overview {
  up: number; fov: number; rounds: number[]; margin?: number;
  /** More points that have to fit, for things that stand beside the road. They may depend on the angle. */
  also?: (round: number) => { x: number; y: number; z: number }[];
}

export const ease = (t: number) => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
/** Move towards a target at the same pace on fast and slow screens. */
export const settle = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** Points around the lap that have to fit in a view of the whole circuit. */
const LAP = Array.from({ length: 60 }, (_, i) => place(i / 60 * track.length, 0));

export function createRig(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new Scene();
  scene.background = new Color(NIGHT);
  const haze = scene.fog = new FogExp2(NIGHT, 0.0016);
  scene.environment = buildReflections(renderer);
  buildLamps(scene);

  const camera = new PerspectiveCamera(34, 1, 0.1, 6000);
  const shot: Shot = { eye: new Vector3(), aim: new Vector3(), fov: 34, haze: 0.0016, span: 0, turn: Math.PI };
  const live = { eye: new Vector3(), aim: new Vector3(), fov: 34, haze: 0.0016 };
  const flight = { t: 1, length: 1.9, eye: new Vector3(), aim: new Vector3(), fov: 34, haze: 0.0016 };
  const cover: Cover = { left: 0, right: 0, top: 0, bottom: 0 }, coverGoal: Cover = { left: 0, right: 0, top: 0, bottom: 0 };
  const size = { width: 1, height: 1, ratio: 1 };
  const look = { yaw: 0, pitch: 0, zoom: 1, yawGoal: 0, pitchGoal: 0, zoomGoal: 1 };
  const map = { key: '', round: 0, reach: 1200, x: 0, z: 0 };
  const a = new Vector3();
  let first = true;

  /**
   * Find the view of the whole circuit that fills the free part of the screen best. The lap is long
   * and thin, so on most screens that means turning it on its side.
   */
  function overview({ up, fov, rounds, margin = 1, also }: Overview) {
    const free = { width: Math.max(120, size.width - coverGoal.left - coverGoal.right), height: Math.max(120, size.height - coverGoal.top - coverGoal.bottom) };
    const key = [size.width, size.height, free.width, free.height, up, fov].join();
    if (key !== map.key) {
      map.key = key;
      const room = { width: free.width - Math.min(130, free.width * 0.2) * margin, height: free.height - Math.min(70, free.height * 0.16) * margin }, lens = size.height / 2 / Math.tan(MathUtils.degToRad(fov / 2));
      let best = Infinity;
      for (const round of rounds) {
        const [sr, cr, su, cu] = [Math.sin(round), Math.cos(round), Math.sin(up), Math.cos(up)];
        const points = [...LAP.map(p => ({ x: p.x, y: 0, z: p.z })), ...also?.(round) ?? []];
        let reach = 1200, x = 0, z = 0;
        for (let turn = 0; turn < 14; turn++) {
          let [left, right, low, high] = [Infinity, -Infinity, Infinity, -Infinity];
          for (const p of points) {
            const dx = p.x - x, dz = p.z - z, away = dx * sr + dz * cr, depth = reach - away * cu - p.y * su, sx = (dx * cr - dz * sr) / depth * lens, sy = (p.y * cu - away * su) / depth * lens;
            left = Math.min(left, sx); right = Math.max(right, sx); low = Math.min(low, sy); high = Math.max(high, sy);
          }
          const across = (left + right) / 2 / lens * reach, along = (low + high) / 2 / lens * reach / su;
          x += across * cr - along * sr; z += -across * sr - along * cr;
          reach *= Math.max((right - left) / room.width, (high - low) / room.height);
        }
        if (reach < best) { best = reach; Object.assign(map, { round, reach, x, z }); }
      }
    }
    shot.aim.set(map.x, 0, map.z);
    shot.eye.set(Math.sin(map.round) * Math.cos(up), Math.sin(up), Math.cos(map.round) * Math.cos(up)).multiplyScalar(map.reach).add(shot.aim);
    shot.fov = fov;
    shot.haze = 0.00012;
  }

  /** Back away until `span` metres fit across the part of the screen that is free. */
  function fit() {
    const free = Math.max(120, size.width - cover.left - cover.right), reach = shot.eye.distanceTo(shot.aim);
    const across = 2 * reach * Math.tan(MathUtils.degToRad(shot.fov / 2)) * free / size.height;
    const tall = (size.height - cover.top - cover.bottom) / size.height;
    const back = shot.span ? Math.max(1, shot.span / across, shot.span * 0.32 / (across * size.height / free * tall)) : 1;
    if (back < 1.001) return;
    const low = shot.eye.y;
    a.copy(shot.eye).sub(shot.aim).multiplyScalar(back);
    shot.eye.copy(shot.aim).add(a);
    // A camera that looks up would sink into the ground.
    if (a.y < 0) shot.eye.y = low;
  }

  /** Turn the shot by however much the visitor has dragged it. */
  function turned(dt: number) {
    const rate = settle(10, dt);
    look.yaw += (look.yawGoal - look.yaw) * rate; look.pitch += (look.pitchGoal - look.pitch) * rate; look.zoom += (look.zoomGoal - look.zoom) * rate;
    if (Math.abs(look.yaw) + Math.abs(look.pitch) + Math.abs(look.zoom - 1) < 1e-4) return;
    a.copy(shot.eye).sub(shot.aim);
    const reach = a.length() * look.zoom, round = Math.atan2(a.z, a.x) + look.yaw;
    const up = MathUtils.clamp(Math.asin(MathUtils.clamp(a.y / a.length(), -1, 1)) + look.pitch, 0.03, 1.5);
    shot.eye.set(Math.cos(round) * Math.cos(up) * reach, Math.sin(up) * reach, Math.sin(round) * Math.cos(up) * reach).add(shot.aim);
    shot.eye.y = Math.max(0.22, shot.eye.y);
  }

  return {
    renderer, scene, camera, shot, live, size, cover, overview,

    /** Start describing a new picture, from sensible values. */
    begin() { shot.haze = 0.0016; shot.span = 0; shot.turn = Math.PI; },

    /** Point the camera at `shot`. `still` skips the slow settling, for visitors who asked for less motion. */
    point(dt: number, still = false) {
      for (const side of ['left', 'right', 'top', 'bottom'] as const) cover[side] += (coverGoal[side] - cover[side]) * (first || still ? 1 : settle(5, dt));
      fit();
      turned(dt);
      flight.t = Math.min(1, flight.t + dt / flight.length);
      const k = ease(flight.t);
      if (k >= 1) { live.eye.copy(shot.eye); live.aim.copy(shot.aim); live.fov = shot.fov; live.haze = shot.haze; }
      else {
        const far = flight.eye.distanceTo(shot.eye);
        live.eye.lerpVectors(flight.eye, shot.eye, k);
        live.eye.y += Math.sin(Math.PI * k) * Math.min(130, Math.max(0, far - 14) * 0.24);
        live.aim.lerpVectors(flight.aim, shot.aim, k);
        live.fov = flight.fov + (shot.fov - flight.fov) * k;
        live.haze = flight.haze + (shot.haze - flight.haze) * k;
      }
      camera.position.copy(live.eye);
      camera.lookAt(live.aim);
      camera.fov = live.fov;
      haze.density = live.haze;
      camera.near = MathUtils.clamp(live.eye.distanceTo(live.aim) * 0.02, 0.07, 6);
      camera.setViewOffset(size.width, size.height, -(cover.left - cover.right) / 2, -(cover.top - cover.bottom) / 2, size.width, size.height);
      camera.updateMatrixWorld(true);
      first = false;
    },

    /** True while the camera is on its way to a new picture. */
    get flying() { return flight.t < 1; },
    /** How far along it is, from 0 to 1. */
    get flight() { return flight.t; },
    /** Leave from wherever the camera is now, and arrive in `length` seconds. Without motion, simply cut. */
    fly(cut = false, length = 1.9) {
      look.yawGoal = look.pitchGoal = 0; look.zoomGoal = 1;
      // The dragged angle is already part of the camera's position, so start the new shot straight.
      look.yaw = look.pitch = 0; look.zoom = 1;
      if (cut) { flight.t = 1; return; }
      flight.eye.copy(live.eye); flight.aim.copy(live.aim); flight.fov = live.fov; flight.haze = live.haze;
      flight.length = live.eye.length() ? length : 0.01;
      flight.t = 0;
    },
    /** End a flight early. */
    land() { flight.t = 1; },

    /** Turn the view by a drag, in radians, or move closer. */
    turn(yaw: number, pitch: number, zoom = 1) {
      if (shot.turn === 0) return;
      look.yawGoal = MathUtils.clamp(look.yawGoal + yaw, -shot.turn, shot.turn);
      look.pitchGoal = MathUtils.clamp(look.pitchGoal + pitch, shot.turn < 1 ? -0.2 : -1.2, shot.turn < 1 ? 0.25 : 1.3);
      look.zoomGoal = MathUtils.clamp(look.zoomGoal * zoom, 0.55, 1.7);
    },
    get canTurn() { return shot.turn > 0; },
    /** The side from which `overview` looks at the circuit, as an angle. */
    get round() { return map.round; },
    get turned() { return Math.abs(look.yawGoal) + Math.abs(look.pitchGoal) + Math.abs(look.zoomGoal - 1) > 0.02; },
    straighten() { look.yawGoal = look.pitchGoal = 0; look.zoomGoal = 1; },

    resize(width: number, height: number, ratio: number) {
      Object.assign(size, { width, height, ratio });
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
    },
    /** Tell the camera which edges of the screen are covered, so it can centre on what is left. */
    setCover(next: Cover) { Object.assign(coverGoal, next); },
    /** Where a point in the world is on the screen, in CSS pixels. */
    onScreen(point: Vector3, facing = true) {
      a.copy(point).project(camera);
      return { x: (a.x + 1) / 2 * size.width, y: (1 - a.y) / 2 * size.height, visible: a.z < 1 && Math.abs(a.x) < 1.1 && Math.abs(a.y) < 1.1, facing };
    },
    draw() { renderer.render(scene, camera); },
    dispose() { renderer.dispose(); }
  };
}

export type Rig = ReturnType<typeof createRig>;
