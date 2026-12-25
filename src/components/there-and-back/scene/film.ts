/**
 * The film. Ask for any moment of either day and it draws that moment, always the same way, whether
 * the page is playing, somebody is dragging the slider, or a video is being made frame by frame.
 */
import { CatmullRomCurve3, Group, MathUtils, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, Scene, Vector3, WebGLRenderer } from 'three';
import { AWAY, between, blend, clamp, DRIVE, gently, GROUND, HOME, minuteOf, sceneAt, sunAt, timelines, type Timeline } from '../clock.ts';
import { LAMPS, type DayId } from '../story.ts';
import { buildBoot, buildCar } from './car.ts';
import { buildField } from './field.ts';
import { BOOT, buildGarage, DRIVEWAY, fromBoot, type Garage } from './garage.ts';
import { buildNafi, type Nafi } from './nafi.ts';
import { buildRoad, GROUND_AT, ROAD } from './road.ts';
import { buildSky } from './sky.ts';
import { plain, solid, type Point } from './toy.ts';

/** Where the camera stands and what it looks at. `span` and `rise` are the metres that have to fit in the free part of the frame. */
interface Shot { eye: Point; aim: Point; fov: number; span: number; rise: number; /** How much of the fitting in is left to a wider lens, because there is no room to back away: 1 is all of it. */ tight?: number; /** What the view turns around when somebody drags it, if that is not the aim. */ hub?: Point }
/** Parts of the frame that are covered by words, as shares of its width and height. */
export interface Cover { left: number; right: number; top: number; bottom: number }
export interface Look { yaw: number; pitch: number; zoom: number }

const mix = (a: Point, b: Point, k: number): Point => [blend(a[0], b[0], k), blend(a[1], b[1], k), blend(a[2], b[2], k)];
/** From one shot to the next. The eyes can get there before the camera does. */
const cut = (a: Shot, b: Shot, k: number, eyes = k): Shot => k <= 0 && eyes <= 0 ? a : k >= 1 && eyes >= 1 ? b : { eye: mix(a.eye, b.eye, k), aim: mix(a.aim, b.aim, eyes), fov: blend(a.fov, b.fov, k), span: blend(a.span, b.span, k), rise: blend(a.rise, b.rise, k), tight: blend(a.tight ?? 0, b.tight ?? 0, k), hub: a.hub || b.hub ? mix(a.hub ?? a.aim, b.hub ?? b.aim, k) : undefined };
const path = (points: [number, number][]) => new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)), false, 'centripetal');

interface Cast { timeline: Timeline; group: Group; garage: Garage; atHome: Nafi; onField: Nafi }

export function createFilm(canvas: HTMLCanvasElement | OffscreenCanvas, { detail = 1, keep = false } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: keep });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene(), sky = buildSky(renderer, scene, detail), camera = new PerspectiveCamera(34, 1, 0.05, 1500), focus = new Vector3();
  scene.add(solid(new PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), plain('#7c9c58', { roughness: 1 }), false));
  const car = buildCar(), boot = buildBoot(), road = buildRoad(detail), field = buildField(detail);
  scene.add(car.group, boot.group, road.group, field.group);
  boot.group.position.set(BOOT.x, BOOT.y, BOOT.z); boot.group.rotation.y = DRIVEWAY.turn;
  // The little lamp every boot has, and a soft one near the camera for faces.
  const bootLamp = new PointLight('#fff0d6', 0, 4.5, 1.6), kind = new PointLight('#ffe2c0', 0, 9, 1.4);
  bootLamp.position.set(...([fromBoot(0.1, -0.12)].map(([x, z]) => [x, BOOT.y + 0.98, z])[0] as Point)); scene.add(bootLamp, kind);

  /** Everything that belongs to one of the two days. Each is built the first time it is needed. */
  const casts = new Map<DayId, Cast>();
  function cast(id: DayId): Cast {
    let one = casts.get(id);
    if (!one) {
      const timeline = timelines[id], group = new Group(), garage = buildGarage(timeline), atHome = buildNafi(timeline.day, true), onField = buildNafi(timeline.day);
      atHome.bat(null);
      group.add(garage.group, atHome.group, onField.group);
      scene.add(group);
      casts.set(id, one = { timeline, group, garage, atHome, onField });
    }
    return one;
  }

  /* ---------------------------------------------------------------- the car's two trips */
  const there = path([[14, ROAD.z + ROAD.east], [60, ROAD.z + ROAD.east], [120, ROAD.z + ROAD.east], [200, ROAD.z + ROAD.east], [216, ROAD.z + ROAD.east], [226, ROAD.z + 0.6], [232, 10.5], [236, 6.6], [239.5, 4.4]]);
  const home2 = path([[226, ROAD.z + ROAD.west], [160, ROAD.z + ROAD.west], [90, ROAD.z + ROAD.west], [26, ROAD.z + ROAD.west], [14, ROAD.z + ROAD.west - 0.1], [8.4, 11.2], [6.0, 8.2]]);
  const long = { there: there.getLength(), back: home2.getLength() }, spot = new Vector3(), nose = new Vector3();
  /** Steady speed, then slowing down for the last part. */
  const travel = (k: number, steady: number) => { const all = steady + (1 - steady) / 2, u = clamp((k - steady) / (1 - steady)); return (Math.min(k, steady) + (1 - steady) * (u - u * u / 2)) / all; };
  function drive(curve: CatmullRomCurve3, length: number, share: number) {
    curve.getPointAt(share, spot); curve.getTangentAt(share, nose);
    car.group.position.copy(spot); car.group.rotation.y = Math.atan2(-nose.z, nose.x);
    return share * length;
  }

  /* ---------------------------------------------------------------- the shots */
  const size = { width: 1, height: 1, ratio: 1 }, eye = new Vector3(), aim = new Vector3(), back = new Vector3();
  const HOUSE: Shot = { eye: [-1.7, 1.75, 15.5], aim: [-1.0, 1.95, -1], fov: 32, span: 8.4, rise: 5.6 }, WALL: Shot = { eye: [0.45, 1.52, 2.6], aim: [0.18, 1.32, -5.2], fov: 32, span: 4.35, rise: 2.7 }, CLOSE: Shot = { eye: [0.55, 1.62, -0.2], aim: [-0.30, 1.02, -4.0], fov: 32, span: 2.5, rise: 1.8 };
  const [ex, ez] = fromBoot(0.40, 1.28), [ax, az] = fromBoot(-0.04, 0), TRUNK: Shot = { eye: [ex, BOOT.y + 0.47, ez], aim: [ax, BOOT.y + 0.52, az], fov: 46, span: 1.16, rise: 1.06, tight: 1 };
  const BOOK: Shot = { eye: [1.86, 1.62, -2.72], aim: [2.44, 0.95, -2.76], fov: 32, span: 0.70, rise: 0.46 };
  const homeShot = (t: number): Shot => t >= HOME.cut ? TRUNK : cut(cut(HOUSE, cut(WALL, { ...WALL, eye: [0.35, 1.5, 2.0] }, between(t, 3.4, HOME.zip[0])), gently(t, 1.0, 3.5)), CLOSE, gently(t, HOME.zip[0] - 0.8, HOME.zip[1]));
  const awayShot = (t: number): Shot => t < AWAY.cut ? TRUNK : t < AWAY.book[0] ? cut({ ...WALL, eye: [0.35, 1.5, 2.0] }, WALL, between(t, AWAY.cut, AWAY.book[0])) : t < AWAY.book[1] ? cut(BOOK, { ...BOOK, eye: [1.92, 1.56, -2.73] }, between(t, ...AWAY.book)) : cut({ ...WALL, eye: [0.45, 1.6, 4.6] }, HOUSE, gently(t, AWAY.book[1] + 0.1, AWAY.door[1]));

  /** Behind the car, so that it drives towards an angle on the compass. */
  const behind = (compass: number, far: number, up: number, ahead: number, fov = 34): Shot => { const a = compass * Math.PI / 180, x = Math.sin(a), z = -Math.cos(a); return { eye: [spot.x - x * far, up, spot.z - z * far], aim: [spot.x + x * ahead, 1.15, spot.z + z * ahead], fov, span: 6.2, rise: 3.2, hub: [spot.x, 1, spot.z] }; };
  const g = (x: number, y: number, z: number): Point => [GROUND_AT.x + x, y, GROUND_AT.z + z];
  const ARRIVE: Shot = { eye: [205, 9, 33], aim: [246, 1, -12], fov: 40, span: 34, rise: 14 }, CLOSER: Shot = { eye: g(-3.7, 1.25, -2.9), aim: g(0.55, 1.02, -9.05), fov: 30, span: 3.1, rise: 2.5 }, RISING: Shot = { eye: g(-9, 11, 34), aim: g(0, 0, -8), fov: 36, span: 40, rise: 22 };
  // From above. The narrower the picture, the steeper the view, so that the ring always fills it.
  const above = (free: number): Shot => { const a = blend(62, 25, between(free, 0.6, 1.55)) * Math.PI / 180, turn = -0.11; return { eye: g(Math.sin(turn) * Math.cos(a) * 95, Math.sin(a) * 95, Math.cos(turn) * Math.cos(a) * 95 + 2), aim: g(0, -2, 2), fov: 36, span: 111, rise: 26 + 82 * Math.sin(a) }; };
  /** The one lamp that stays dark, seen from outside the rope. The sight screen is one metre behind the camera, so it comes down in front of it. */
  const DARK: Shot = { eye: g(2.4, 1.75, 58), aim: g(1.38, 1.18, 49.98), fov: 32, span: 7, rise: 2.6, tight: 1 }, OVER: Shot = { eye: g(2.2, 13, 57.4), aim: g(1.2, 0.6, 41), fov: 34, span: 20, rise: 11, tight: 1 };
  const HERO: Shot = { eye: g(4.4, 1.05, -7.35), aim: g(0.42, 1.52, -9.0), fov: 32, span: 1.9, rise: 2.05 };
  function groundShot(timeline: Timeline, t: number, free: number): Shot {
    const { from } = timeline.scenes[2], [first, last] = timeline.innings, time = t - from, ABOVE = above(free), late = timeline.day.runs < LAMPS ? 1.9 : 0;
    if (t < first) return cut(cut(ARRIVE, ABOVE, gently(time, 0, 1.7)), CLOSER, gently(time, 1.45, GROUND.lead));
    const k = between(t, first, last), high = cut(cut(CLOSER, RISING, gently(k, 0.10, 0.36)), ABOVE, gently(k, 0.28, 0.62)), low = late ? cut(cut(high, OVER, gently(t, last + 0.15, last + 0.95)), DARK, gently(t, last + 0.8, last + 1.55)) : high;
    const hero = late ? cut(low, HERO, gently(t, last + 2.45, last + 4.1), gently(t, last + 2.3, last + 3.0)) : cut(low, HERO, gently(t, last + 0.95, last + 2.3));
    return cut(hero, { ...HERO, eye: g(5.6, 1.5, -6.7), aim: g(0.2, 1.75, -9.1), span: 2.6, rise: 2.6 }, gently(t, last + (late ? 3.9 : 2.2), last + GROUND.tail + late * 0.5));
  }

  return {
    renderer, scene, camera, size, sky,
    resize(width: number, height: number, ratio = 1) {
      Object.assign(size, { width, height, ratio });
      renderer.setPixelRatio(ratio); renderer.setSize(width, height, false);
      camera.aspect = width / height;
    },
    /** Draw one moment. `look` is how far the visitor has turned the view, in radians. */
    draw(id: DayId, moment: number, { cover = { left: 0, right: 0, top: 0, bottom: 0 }, look = { yaw: 0, pitch: 0, zoom: 1 } }: { cover?: Cover; look?: Look } = {}) {
      const { timeline, garage, atHome, onField } = cast(id), t = clamp(moment, 0, timeline.total), at = sceneAt(timeline, t), sun = sunAt(timeline.day.iso, minuteOf(timeline, t)), dark = clamp((1 - sun.up) / 7), pixels = size.height * size.ratio;
      casts.forEach((other, key) => { other.group.visible = key === id; });
      const indoors = at.id === 'home' || at.id === 'away', inBoot = at.id === 'home' ? at.time >= HOME.cut : at.id === 'away' && at.time < AWAY.cut;
      let shot = HOUSE, reach = 11, brighter = 1, haze = 0.0021;
      garage.room.visible = indoors; atHome.group.visible = indoors; onField.group.visible = false; boot.group.visible = inBoot; car.group.visible = !inBoot; field.group.visible = at.id === 'drive' || at.id === 'ground'; garage.bag.visible = indoors;
      bootLamp.intensity = 0; kind.intensity = 0;
      const free = { x: 1 - cover.left - cover.right, y: 1 - cover.top - cover.bottom }, shape = size.width * free.x / (size.height * free.y);
      road.set(dark, at.index >= 3, pixels);
      if (indoors) { car.group.position.set(DRIVEWAY.x, 0, DRIVEWAY.z); car.group.rotation.y = DRIVEWAY.turn - Math.PI / 2; focus.set(0, 0, 1); }
      if (at.id === 'home') {
        garage.pack(at.time, atHome);
        garage.lights(gently(at.time, 0.35, 0.75)); garage.windows(gently(at.time, HOME.window - 0.1, HOME.window + 0.1), 0);
        shot = homeShot(at.time);
        const on = gently(at.time, 0.35, 0.75); atHome.dim(0.22 + 0.78 * on);
        if (inBoot) bootLamp.intensity = 1.1;
        boot.open(1 - gently(at.time, ...HOME.lid));
        car.set(0, 0, dark);
      } else if (at.id === 'drive') {
        const k = at.time / DRIVE.length, rolled = drive(there, long.there, travel(k, 0.62));
        garage.door(0); garage.windows(0, 0);
        car.set(rolled, 0.25, dark);
        field.play(timeline, t, onField, dark, clamp((26 - sun.up) / 22), size.width * size.ratio, pixels);
        const follow = cut(behind(sun.round - 34, 7.6, 1.35, 3.5), behind(sun.round - 13, 9.6, 1.75, 5), gently(at.time, 0.2, 5.4));
        shot = cut(follow, ARRIVE, gently(at.time, 5.3, 8.4));
        focus.copy(spot); reach = 30; brighter = gently(at.time, 0, 0.45);
      } else if (at.id === 'ground') {
        const [first, last] = timeline.innings, high = gently(at.time, 0.4, 2) * (1 - gently(at.time, 2.2, GROUND.lead)) + gently(t, first + 1, first + 4) * (1 - gently(t, last + 1.2, last + 2.2));
        car.set(drive(there, long.there, 1), 0, dark);
        garage.door(0);
        field.play(timeline, t, onField, dark, clamp((26 - sun.up) / 22), size.width * size.ratio, pixels);
        shot = groundShot(timeline, t, shape);
        const face = gently(t, last + 1.6, last + 2.4); kind.position.set(...g(3.4, 2.0, -6.6)); kind.intensity = 9 * face;
        focus.set(...g(0, 0, blend(-7, 2, high))); reach = blend(17, 66, high); haze = 0.0016;
      } else if (at.id === 'back') {
        const k = at.time / DRIVE.length, rolled = drive(home2, long.back, travel(k, 0.60));
        garage.door(0); garage.windows(0, dark);
        car.set(rolled, clamp((5 - sun.up) / 5), dark);
        shot = cut(behind(sun.round + 15, 9.4, 1.7, 5), behind(sun.round + 26, 8.2, 1.5, 4), gently(at.time, 0.4, 6.4));
        // The camera stays with the car until it turns in, and then looks at the house.
        const turning = gently(at.time, 5.9, 7.7);
        shot = cut(shot, { eye: [21, 5.6, 31], aim: mix([spot.x, 1.1, spot.z], [2.5, 1.4, 4], turning), fov: 36, span: blend(9, 16, turning), rise: blend(5, 8, turning) }, gently(at.time, 4.4, 7.1), gently(at.time, 4.4, 5.6));
        focus.copy(spot); reach = 30; brighter = 1 - gently(at.time, 7.55, 7.98);
      } else {
        garage.unpack(at.time, atHome);
        const on = 1 - between(at.time, AWAY.light, AWAY.light + 0.06); atHome.dim(0.22 + 0.78 * on);
        if (inBoot) bootLamp.intensity = 1.5;
        // While the pen writes, nobody's head should be in the way.
        atHome.group.visible = at.time < AWAY.book[0] || at.time > AWAY.book[1];
        garage.lights(on); garage.windows(gently(at.time, AWAY.window - 0.08, AWAY.window + 0.08), 0);
        shot = awayShot(at.time);
        const leaving = gently(at.time, AWAY.book[1], AWAY.book[1] + 0.3) * on; kind.position.set(1.0, 1.7, 1.6); kind.intensity = 3.2 * leaving;
        boot.open(gently(at.time, ...AWAY.lid));
        car.set(0, 0, dark);
      }
      sky.set(sun.up, sun.round, focus, reach, haze, t * 0.004, brighter);

      /* The camera: back away until everything fits, then make room for the words. */
      const tall = 2 * Math.tan(MathUtils.degToRad(shot.fov / 2));
      eye.set(...shot.eye); aim.set(...shot.aim); back.copy(eye).sub(aim);
      const far = back.length(), fits = Math.max(shot.span / (far * tall * camera.aspect * free.x), shot.rise / (far * tall * free.y), 0.2);
      const need = Math.max(1, fits), tight = shot.tight ?? 0, fov = Math.min(84, MathUtils.radToDeg(2 * Math.atan(tall / 2 * need ** tight)));
      back.multiplyScalar((need * look.zoom) ** (1 - tight));
      if (look.yaw || look.pitch) { const reachOut = back.length(), round = Math.atan2(back.x, back.z) + look.yaw, up = clamp(Math.asin(clamp(back.y / reachOut, -1, 1)) + look.pitch, 0.01, 1.4); back.set(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up)).multiplyScalar(reachOut); }
      if (look.yaw && shot.hub) { const [x, , z] = shot.hub, dx = aim.x - x, dz = aim.z - z, s = Math.sin(look.yaw), c = Math.cos(look.yaw); aim.x = x + dx * c + dz * s; aim.z = z + dz * c - dx * s; }
      camera.position.copy(aim).add(back);
      camera.position.y = Math.max(0.16, camera.position.y);
      camera.lookAt(aim);
      camera.fov = fov;
      camera.near = clamp(back.length() * 0.02, 0.03, 1);
      camera.setViewOffset(size.width, size.height, -(cover.left - cover.right) / 2 * size.width, -(cover.top - cover.bottom) / 2 * size.height, size.width, size.height);
      renderer.render(scene, camera);
      return { at, sun };
    },
    dispose() { sky.dispose(); renderer.dispose(); }
  };
}
export type Film = ReturnType<typeof createFilm>;
