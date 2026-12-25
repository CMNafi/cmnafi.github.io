/**
 * The 3D side of Explore. It is the same circuit, car and camera as "Where Does F1 Data Go?", with
 * eight set pieces standing beside the road and one ribbon between them. This file places them,
 * moves the car, and says where the camera should be. What happens and when is decided in tour.ts.
 */
import { Box3, MathUtils, Vector3 } from 'three';
import type { Chapter, Stop } from '../../../data/circuit.ts';
import { buildCar } from '../../f1-data/scene/car.ts';
import { buildSmoke } from '../../f1-data/scene/effects.ts';
import { createRig, ease, settle, type Cover, type Overview } from '../../f1-data/scene/rig.ts';
import { buildWorld } from '../../f1-data/scene/world.ts';
import type { Lap } from '../../f1-data/sim/lap.ts';
import { place, sample, track, wrap } from '../../f1-data/sim/track.ts';
import type { Tour } from '../tour.ts';
import { buildCard, type CardArt } from './connect.ts';
import { buildGround } from './cricket.ts';
import { buildDriveIn, type Film } from './films.ts';
import { BAY, buildGarage } from './garage.ts';
import { buildSky, type Graph } from './ideas.ts';
import { face, glide, type Piece } from './kit.ts';
import { buildShelf } from './notes.ts';
import { buildScreen } from './play.ts';
import { ribbonSide } from '../thread.ts';
import { buildGuide } from './guide.ts';
import { buildRibbon } from './ribbon.ts';
import { buildBook } from './story.ts';

/** What the set pieces show. The page collects it from the site's own data. */
export interface Props { chapters: Chapter[]; stops: Stop[]; graph: Graph; books: string[]; picks: string[]; films: Film[]; art: CardArt; lap: Lap; safe: Float32Array }
export interface Options { detail?: number; saveData?: boolean; rest?: () => Promise<void> }

const STORY = 0, IDEAS = 1, PLAY = 2, NOTES = 3, GARAGE = 4, CRICKET = 5, CONNECT = 7;
/** The view of the whole circuit: how steep, which lens, and from which sides it may look. */
const MAP: Overview = { up: 0.82, fov: 30, rounds: Array.from({ length: 16 }, (_, i) => i / 10), margin: 0.55 };
/** Where the car leaves the fastest line to stand better in the picture: at which stop, and metres to the right. */
const ASIDE: [stop: number, right: number][] = [[IDEAS, -8.2], [CONNECT, 4.4]];

interface View { eye: Vector3; aim: Vector3; fov: number; span: number; turn: number; sway: number }

export async function createExplorer(canvas: HTMLCanvasElement, tour: Tour, props: Props, { detail = 1, saveData = false, rest = async () => {} }: Options = {}) {
  const rig = createRig(canvas), { scene, shot, live, size } = rig, { stops } = props;
  await rest();
  // The stands at turns seven and nine would be in front of the bookshelf and the garage.
  const world = buildWorld({ detail, without: [7, 9], unseen: [18] });
  world.factory.visible = false;
  world.aerials.visible = false; world.setFibre(0); world.setBeam(0); world.setLoops(new Float32Array(200), 0); world.flushField();
  scene.add(world.group);
  await rest();
  const car = buildCar({ detail }), smoke = buildSmoke(detail < 1 ? 34 : 54);
  car.setXray(0); car.setSensors(0, 0); car.setRakes(0); car.setWings(0);
  car.group.add(smoke.points);
  scene.add(car.group);
  await rest();

  /* ---------------------------------------------------------------- the eight set pieces */
  const labels = (i: number) => stops[i].choices.map(choice => choice.label);
  const make: (() => Piece)[] = [
    () => buildBook(props.chapters), () => buildSky(props.graph), () => buildScreen(props.lap), () => buildShelf(props.picks, props.books),
    () => buildGarage(labels(GARAGE), stops[GARAGE].choices.map(choice => choice.raw.includes('LIVE'))), () => buildGround(), () => buildDriveIn(props.films, saveData), () => buildCard(stops[CONNECT].choices, props.art)
  ];
  const s = stops.map(stop => stop.s), gap = (from: number, to: number) => Math.abs(wrap(to - from + track.length / 2, track.length) - track.length / 2);
  const aside = (at: number) => ASIDE.reduce((sum, [stop, right]) => sum + right * MathUtils.smootherstep(1 - gap(at, s[stop]) / 85, 0, 1), 0);
  /** Where the car stands or drives. The race keeps to the fastest line all the way round. */
  const pose = (at: number, line = tour.where === 'race') => {
    const side = (d: number) => sample(track.line, d) + (line ? 0 : aside(d)), back = place(at - 2.2, side(at - 2.2)), front = place(at + 2.2, side(at + 2.2));
    return { x: (back.x + front.x) / 2, z: (back.z + front.z) / 2, heading: Math.atan2(front.z - back.z, front.x - back.x) };
  };
  /** A point near the fastest line at `at`: metres ahead, above the road, and to the right. */
  const near = (at: number, ahead: number, up: number, right: number) => {
    const { x, z, heading } = pose(at, true), c = Math.cos(heading), k = Math.sin(heading);
    return new Vector3(x + c * ahead - k * right, up, z + k * ahead + c * right);
  };
  const eyes: Record<number, Vector3> = { [STORY]: near(s[STORY], -15, 3.2, -6), [PLAY]: near(s[PLAY], 5.3, 1.1, -4.4) };
  /** Where each piece stands, and the point its front looks at. */
  const spots: { at: Vector3; towards: Vector3 }[] = [
    { at: near(s[STORY], 34, 0, 38), towards: eyes[STORY] }, { at: new Vector3(10, 0, -175), towards: new Vector3(4, 0, -60) }, { at: near(1632, 0, 0, 46), towards: eyes[PLAY] }, { at: near(s[NOTES], 129, 0, 2), towards: near(s[NOTES], 0, 0, 0) },
    { at: new Vector3(26, 0, 40), towards: new Vector3(26, 0, 0) }, { at: new Vector3(-156, 0, 45), towards: new Vector3(-256, 0, 45) }, { at: new Vector3(-92, 0, 255), towards: new Vector3(-92, 0, 0) }, { at: near(24, 0, 0, 0), towards: near(0, 0, 0, 0) }
  ];
  const pieces: Piece[] = [], homes: { x: number; z: number; turn: number }[] = [], boxes: Box3[] = [];
  for (let i = 0; i < make.length; i++) {
    const piece = make[i](), { at, towards } = spots[i];
    boxes.push(new Box3().setFromObject(piece.group).expandByPoint(piece.top));
    face(piece.group, at.x, at.z, towards.x, towards.z);
    homes.push({ x: at.x, z: at.z, turn: piece.group.rotation.y });
    piece.choose(stops[i].before ? -1 : 0, true);
    scene.add(piece.group);
    pieces.push(piece);
    await rest();
  }
  /** The corners of every piece as it stands on the map, so that the view of the whole lap leaves room for them. */
  const whole: Overview = { ...MAP, also: round => pieces.flatMap(({ onMap: { size: bigger, move = [0, 0], turn } }, i) => {
    const { min, max } = boxes[i], angle = turn ? round : homes[i].turn, c = Math.cos(angle) * bigger, k = Math.sin(angle) * bigger;
    return [min.x, max.x].flatMap(x => [min.z, max.z].flatMap(z => [0, max.y].map(y => ({ x: homes[i].x + move[0] + x * c + z * k, y: y * bigger, z: homes[i].z + move[1] - x * k + z * c }))));
  }) };
  const card = pieces[CONNECT] as ReturnType<typeof buildCard>, ribbon = buildRibbon(pieces);
  const guide = buildGuide(props.safe);
  scene.add(ribbon.group, guide.mesh);

  /* ---------------------------------------------------------------- one picture for each stop */
  const inside = (i: number, x: number, y: number, z: number) => pieces[i].group.localToWorld(new Vector3(x, y, z));
  const views: View[] = [
    { eye: eyes[STORY], aim: near(s[STORY], 16, 6.4, 17.4), fov: 40, span: 37, turn: 0.45, sway: 0.4 },
    { eye: new Vector3(-14, 1.05, -70.9), aim: new Vector3(5, 24.5, -165), fov: 52, span: 92, turn: 0.5, sway: 0.3 },
    { eye: eyes[PLAY], aim: near(s[PLAY], 0.2, 1.95, -0.1), fov: 48, span: 6.4, turn: 0.35, sway: 0.12 },
    { eye: near(s[NOTES], -17, 2.2, -3), aim: near(s[NOTES], 40, 10.5, 0), fov: 46, span: 46, turn: 0.4, sway: 0.25 },
    { eye: near(s[GARAGE], 0, 2.6, 17), aim: near(s[GARAGE], -1.9, 2.9, -33), fov: 27, span: 23, turn: 0.4, sway: 0.4 },
    { eye: inside(CRICKET, 0.9, 3.5, 25.5), aim: inside(CRICKET, 0.2, 1.4, -10), fov: 32, span: 20, turn: 0.4, sway: 0.2 },
    { eye: new Vector3(-85, 2.7, 170), aim: new Vector3(-95, 8.4, 240), fov: 50, span: 56, turn: 0.4, sway: 0.4 },
    { eye: near(s[CONNECT], -19, 2.3, 1.6), aim: near(s[CONNECT], 36, 14.6, 0), fov: 47, span: 42, turn: 0.4, sway: 0.3 }
  ];

  /* ---------------------------------------------------------------- things that glide */
  /** In front of the garage the car rolls on to the door you open, and the camera rolls with it. */
  const roll = { now: 0, last: 0 }, doorAt = (choice: number) => inside(GARAGE, (choice - 3) * BAY, 0, 0).x;
  let round = 0, first = true, grow = tour.where === 'map' || tour.where === 'end' ? 1 : 0, picture = '', shown = tour.s, hold = false, soft = 0, heat = 400, drift = 0, opening = 1;
  const lifted = pieces.map(() => 0), turning = { stop: -1, from: 0, to: 0, t: 1 }, laid = pieces.map(() => 0);
  const here = new Vector3(), forward = new Vector3(), a = new Vector3(), b = new Vector3();

  /** Put a piece somewhere between its place beside the road (0) and its place on the map (1). */
  function settlePiece(i: number, m: number) {
    const { group, onMap: { size: bigger, move = [0, 0], turn } } = pieces[i], home = homes[i];
    // At the start they come up one after the other, in the order of the lap.
    const up = opening >= 1 ? 1 : MathUtils.smootherstep(opening * 1.35 - s[i] / track.length, 0, 0.3);
    group.scale.setScalar(Math.max(1e-3, (1 + (bigger * (1 + lifted[i] * 0.13) - 1) * m) * up));
    group.position.set(home.x + move[0] * m, 0, home.z + move[1] * m);
    const round = turn ? Math.atan2(Math.sin(rig.round - home.turn), Math.cos(rig.round - home.turn)) : 0;
    group.rotation.y = home.turn + round * m;
    group.updateMatrixWorld(true);
  }

  function arrange(dt: number, still: boolean) {
    const goal = tour.where === 'map' || tour.where === 'end' ? 1 : 0, before = grow;
    grow = still || first ? goal : MathUtils.clamp(grow + Math.sign(goal - grow) * dt / 1.5, 0, 1);
    const m = MathUtils.smootherstep(grow, 0, 1), growing = first || grow !== before || opening < 1 || (m > 0 && round !== rig.round);
    round = rig.round;
    if (opening < 1) { opening = Math.min(1, opening + dt / 3.4); ribbon.setPart(opening * 1.02); }
    if (turning.t < 1) turning.t = still ? 1 : Math.min(1, turning.t + dt / 0.75);
    pieces.forEach((_, i) => {
      const lift = glide(lifted[i], grow > 0.5 && tour.pointed === i ? 1 : 0, 7, dt, still), lifting = Math.abs(lift - lifted[i]) > 1e-3;
      lifted[i] = lift;
      if (growing || lifting) settlePiece(i, m);
      if (turning.stop === i && turning.t < 1) ribbon.lay(i, m, turning.to, turning.from, MathUtils.smootherstep(turning.t, 0, 1));
      else if (growing || lifting || turning.stop === i) { ribbon.lay(i, m, laid[i]); if (turning.stop === i) turning.stop = -1; }
    });
    return m;
  }

  function placeCar(dt: number, m: number, still: boolean) {
    // When the camera jumps to another stop, the car waits until it is out of sight.
    if (Math.abs(wrap(tour.s - shown + track.length / 2, track.length) - track.length / 2) > 30 && rig.flying && tour.where !== 'map') hold = true;
    if (hold && (!rig.flying || rig.flight > 0.45)) hold = false;
    if (!hold) shown = tour.s;
    const atGarage = tour.at === GARAGE && (tour.where === 'stop' || tour.arriving);
    roll.last = roll.now;
    roll.now = glide(roll.now, atGarage ? pose(s[GARAGE]).x - doorAt(Math.max(0, laid[GARAGE])) - 4 : 0, atGarage ? 2.1 : 0.9, dt, still || first || tour.where === 'map');
    const { x, z, heading } = pose(shown + roll.now), v = tour.speed;
    here.set(x, 0, z);
    forward.set(Math.cos(heading), 0, Math.sin(heading));
    car.group.position.copy(here);
    car.group.rotation.y = -heading;
    car.group.scale.setScalar(1 + 18 * m);
    const metres = v * tour.moved + roll.now - roll.last, atFive = tour.at === PLAY && (tour.where === 'stop' || tour.arriving);
    for (const wheel of ['FR', 'RL', 'RR'] as const) car.roll(wheel, metres);
    if (!atFive) car.roll('FL', metres);
    car.setSteer(MathUtils.clamp(sample(track.curvature, shown + 3) * 5.5, -0.32, 0.32));
    car.body.rotation.z = MathUtils.damp(car.body.rotation.z, atFive ? -0.016 : -0.014 * tour.braking, 8, still ? 1 : dt);
    car.body.position.y = v > 4 ? Math.sin(tour.time * 71) * 0.0014 : 0;
    heat += ((atFive ? 780 : 380 + 520 * tour.braking) - heat) * settle(1.4, dt);
    car.setDiscs(heat, heat * 0.86);
    car.setLamp(tour.where === 'stop' ? Math.sin(tour.time * 5) > 0 || still : tour.braking > 0.2);
    car.group.updateMatrixWorld(true);
    guide.update(tour.where === 'race', shown, v);
    return atFive ? 0.85 : tour.slip * 0.8;
  }

  /* ---------------------------------------------------------------- where the camera goes */
  /** The first move: from straight above the flat map in the page, down and around to the view of the map. */
  let above: { aim: Vector3; reach: number; t: number } | null = null;
  function descend(dt: number) {
    above!.t = Math.min(1, above!.t + dt / 3);
    const k = ease(above!.t), { aim, reach } = above!, low = a.copy(shot.eye).sub(shot.aim), far = low.length(), up = MathUtils.lerp(Math.PI / 2 - 0.0006, Math.asin(low.y / far), k), round = Math.atan2(low.x, low.z) * k;
    shot.aim.lerpVectors(aim, b.copy(shot.aim), k);
    shot.eye.set(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up)).multiplyScalar(reach * (far / reach) ** k).add(shot.aim);
    shot.fov = MathUtils.lerp(24, shot.fov, k); shot.haze *= k; shot.turn = 0;
    if (above!.t >= 1) above = null;
  }
  function chase() {
    const fast = tour.speed / 80, side = ribbonSide(shown), look = pose(shown + 10 + tour.speed * 0.25).heading;
    soft += Math.atan2(Math.sin(look - soft), Math.cos(look - soft)) * (first || picture !== 'chase' ? 1 : settle(5, 1 / 60));
    a.set(Math.cos(soft), 0, Math.sin(soft)); b.set(-a.z, 0, a.x);
    shot.eye.copy(here).addScaledVector(a, -8.6 - fast * 1.6).addScaledVector(b, side * -1.1).setY(2.75);
    shot.aim.copy(here).addScaledVector(a, 9).addScaledVector(b, side * 1.6).setY(1.5);
    shot.fov = 48 + fast * 11; shot.span = 4.2; shot.turn = 0.7;
  }

  function direct(dt: number, still: boolean) {
    const { where, at } = tour, key = where === 'map' || where === 'end' ? 'map' : where === 'race' || (where === 'drive' && !tour.arriving) ? 'chase' : `stop${at}`;
    if (key !== picture) {
      const length = key === 'map' ? 2.5 : picture === 'map' ? 2.6 : key === 'chase' ? 1.7 : picture === 'chase' ? 1.7 : 2.2;
      if (picture === 'above' && key === 'map') rig.land(); else if (!first) { above = null; rig.fly(still, length); }
      picture = key;
    }
    drift += still ? 0 : dt;
    rig.begin();
    if (key === 'map') {
      rig.overview(whole);
      shot.turn = 0.5;
      if (!still) { a.copy(shot.eye).sub(shot.aim); const sway = Math.sin(drift * 0.12) * 0.035; shot.eye.x += -a.z * sway; shot.eye.z += a.x * sway; }
      if (still) above = null; else if (above) descend(dt);
    } else if (key === 'chase') chase();
    else {
      const view = views[at];
      shot.eye.copy(view.eye); shot.aim.copy(view.aim);
      a.copy(view.aim).sub(view.eye).setY(0).normalize();
      if (at === GARAGE) { b.set(-roll.now, 0, 0); shot.eye.add(b); shot.aim.add(b); }
      const sway = Math.sin(drift * 0.23) * view.sway;
      shot.eye.x -= a.z * sway; shot.eye.z += a.x * sway; shot.eye.y += Math.sin(drift * 0.17) * view.sway * 0.12;
      shot.fov = view.fov; shot.span = view.span; shot.turn = view.turn;
      shot.haze = at === IDEAS || at === NOTES ? 0.0009 : 0.0013;
    }
  }

  /* ---------------------------------------------------------------- one frame */
  function frame(dt: number, draw = true) {
    const pixels = size.height * size.ratio, still = tour.paused;
    if (first) rig.overview(whole);
    const m = arrange(dt, still), smoking = placeCar(dt, m, still);
    direct(dt, still);
    rig.point(dt, still);
    const at = tour.where === 'stop' || tour.arriving ? tour.at : -1;
    card.setLights(tour.lights ? 5 : 0);
    pieces.forEach((piece, i) => {
      piece.group.visible = grow > 0.001 || i === IDEAS || live.eye.distanceTo(piece.group.position) < (i === NOTES ? 620 : 460);
      if (piece.group.visible) piece.update({ time: tour.time, dt, pixels, still, here: i === at, map: m });
    });
    ribbon.update(tour.time, pixels, live.fov, 1.1 + m * 0.7);
    smoke.update(tour.time, pixels, smoking);
    world.setOverview(m);
    car.group.visible = m > 0.001 || live.eye.distanceTo(here) < 420;
    car.update(tour.time, pixels, still);
    world.update(tour.time, pixels, still);
    if (draw) rig.draw();
    first = false;
  }

  return {
    frame, pieces, views, world, car, ribbon, rig,
    /** Something was chosen at a stop: tell the piece, and let the ribbon find its new way. */
    choose(i: number, choice: number) {
      const still = tour.paused || i !== tour.at || (tour.where !== 'stop' && !tour.arriving);
      pieces[i].choose(choice, still);
      Object.assign(turning, { stop: i, from: laid[i], to: choice, t: still ? 1 : 0 });
      laid[i] = choice;
    },
    /**
     * Start straight above the circuit, exactly over the flat map in the page, and let everything grow.
     * `x` and `y` say where the middle of the world is on the screen, and `each` how many metres one pixel is.
     */
    open({ x, y, each }: { x: number; y: number; each: number }, cover: Cover) {
      opening = 0;
      ribbon.setPart(0);
      // The point of the circuit that is in the middle of the free part of the screen.
      above = { aim: new Vector3((cover.left + (size.width - cover.left - cover.right) / 2 - x) * each, 0, (cover.top + (size.height - cover.top - cover.bottom) / 2 - y) * each), reach: size.height / 2 * each / Math.tan(MathUtils.degToRad(12)), t: 0 };
      picture = 'above';
    },
    get flying() { return rig.flying || above !== null; },
    turn: rig.turn, straighten: rig.straighten, resize: rig.resize, setCover: rig.setCover,
    get canTurn() { return rig.canTurn; },
    get turned() { return rig.turned; },
    /** Where the label of a stop goes on the map, in CSS pixels. */
    label(i: number) { return rig.onScreen(pieces[i].group.localToWorld(b.copy(pieces[i].top))); },
    /** Names to print on the picture at this stop. */
    tags() { return tour.where === 'stop' && !rig.flying ? (pieces[tour.at].tags?.() ?? []).map(({ text, at, kind }) => ({ text, kind, ...rig.onScreen(pieces[tour.at].group.localToWorld(b.copy(at))) })).filter(tag => tag.visible) : []; },
    says() { return tour.where === 'stop' ? pieces[tour.at].says?.() ?? null : null; },
    dispose() { rig.dispose(); }
  };
}

export type Explorer = Awaited<ReturnType<typeof createExplorer>>;
