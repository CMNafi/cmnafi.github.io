/**
 * The 3D side of the page: puts the car, the circuit and the packets where the show says they
 * are, and tells the camera what each stage should look like. The camera itself is in rig.ts.
 */
import { BufferAttribute, BufferGeometry, Color, MathUtils, Points, Vector3 } from 'three';
import { paintScreen } from '../draw.ts';
import type { Show, Spot, Stage } from '../sim/show.ts';
import { place, sample, track, turnBetween, wrap } from '../sim/track.ts';
import { buildCar, dot, MAX_SENSORS, type Part } from './car.ts';
import { buildMarker, buildPackets, buildSmoke } from './effects.ts';
import { createRig, settle, type Overview } from './rig.ts';
import { barrier, buildWorld, PIT } from './world.ts';

/** Close-ups for each point on the car, in the car's own directions: forward, up, right. */
const CLOSE: Record<Spot, { eye: [number, number, number]; aim: [number, number, number]; fov: number; span: number }> = {
  tyres: { eye: [3.9, 1.05, -3.3], aim: [1.45, 0.42, -0.75], fov: 28, span: 2.5 },
  brakes: { eye: [-2.7, 0.95, -4.1], aim: [-1.55, 0.44, -0.7], fov: 28, span: 2.6 },
  power: { eye: [-2.3, 2.5, -4.2], aim: [-0.75, 0.52, 0], fov: 30, span: 3.9 },
  air: { eye: [3.6, 1.65, -3.6], aim: [0.75, 0.55, -0.35], fov: 30, span: 3.4 },
  position: { eye: [1.9, 2.3, -3.5], aim: [-0.55, 0.78, 0], fov: 30, span: 3.4 },
  driver: { eye: [-0.42, 1.34, -0.62], aim: [0.66, 0.60, 0.03], fov: 42, span: 1.1 }
};

/** The view for the wings and battery: low enough to see the flaps tilt at both ends. */
const FLAPS = { eye: [4.6, 1.0, -3.2], aim: [0, 0.5, 0], fov: 34, span: 4.7 };

/**
 * Television cameras around the lap: metres from the line, which side of the road (-1 is left), and
 * how far each one follows the car. Checked so that no barrier or grandstand ever gets in the way.
 */
const TV = ([
  [160, -1, 314], [480, -1, 634], [800, -1, 954], [1140, -1, 1294], [1460, -1, 1614], [1800, -1, 1954],
  [2140, 1, 2294], [2460, -1, 2614], [2800, -1, 2944], [3200, 1, 3354], [3380, -1, track.length]
] as const).map(([s, side, until]) => {
  const p = place(s, side * (barrier(s, side) + 1.2));
  return { until, eye: new Vector3(p.x, 6.5 + (s * 7 % 4), p.z) };
});

export function createDirector(canvas: HTMLCanvasElement, show: Show, { detail = 1 }: { detail?: number } = {}) {
  const rig = createRig(canvas), { scene, shot, live, size, cover } = rig;

  const car = buildCar({ detail }), world = buildWorld({ detail });
  const smoke = buildSmoke(detail < 1 ? 34 : 54), packets = buildPackets(world), marker = buildMarker();
  car.group.add(smoke.points);
  scene.add(world.group, car.group, packets.points, packets.hero, marker.mesh);

  /* Big dots stand in for the cars when they are too small to see from the air. */
  const dotPlaces = new Float32Array(14 * 3), dotTints = new Float32Array(14 * 3), dotShape = new BufferGeometry();
  dotShape.setAttribute('position', new BufferAttribute(dotPlaces, 3));
  dotShape.setAttribute('color', new BufferAttribute(dotTints, 3));
  const dotLook = dot(36, false, 9), dots = new Points(dotShape, dotLook);
  dots.frustumCulled = false;
  dots.renderOrder = 9;
  scene.add(dots);

  /** Values that glide to where they should be. */
  let snap = true;
  const soft = { xray: 0, wingGhost: 0, sensors: 0, rakes: 0, wings: 0, heading: 0, chase: 0, flat: 0, overview: 0, glow: 0 };
  let stage: Stage = show.stage, lastPaint = -1, painted = 0, first = true, tv = 0, tvSeen = -1, drift = 0;
  const here = new Vector3(), forward = new Vector3(), a = new Vector3(), b = new Vector3(), spot = new Vector3();
  const factoryView = { eye: [7.6, 5.9, 16.5], aim: [-0.6, 2.9, -8] }, wallView = { eye: [1.55, 2.18, 3.7], aim: [-0.25, 1.62, -6] };

  /* ---------------------------------------------------------------- putting things in place */

  /** Where a race car is: on the road, or somewhere along the pit lane. */
  function lineUp(s: number, pit: number, queue: number) {
    if (pit <= 0 && queue < 0) return { s, right: sample(track.line, s) };
    const goal = track.length + PIT.exit - 34 - Math.max(0, queue) * 8.5, at = PIT.entry + (goal - PIT.entry) * (1 - (1 - pit) ** 1.6);
    return { s: at, right: world.pitLane(wrap(at, track.length)) };
  }

  function placeCar(dt: number) {
    const s = show.now('s'), ours = show.field.ours, racing = stage !== 'lap' && stage !== 'intro' && stage !== 'car';
    let heading: number;
    if (racing && ours.out) {
      // Stopped on the outside of turn five, facing the wrong way.
      const p = place(show.field.incident, -HALF_ROAD - 4.5);
      here.set(p.x, 0, p.z);
      heading = p.heading + 2.3;
    } else {
      const at = racing ? lineUp(s, ours.pit, ours.queue) : { s, right: sample(track.line, s) };
      const back = place(at.s - 2.2, at.right + (sample(track.line, at.s - 2.2) - sample(track.line, at.s))), front = place(at.s + 2.2, at.right + (sample(track.line, at.s + 2.2) - sample(track.line, at.s)));
      here.set((back.x + front.x) / 2, 0, (back.z + front.z) / 2);
      heading = Math.atan2(front.z - back.z, front.x - back.x);
    }
    car.group.position.copy(here);
    car.group.rotation.y = -heading;
    forward.set(Math.cos(heading), 0, Math.sin(heading));

    soft.heading = snap ? heading : soft.heading + turnBetween(soft.heading, heading) * settle(stage === 'lap' ? 7 : 1.8, dt);

    const stopped = racing && ours.out, metres = stopped ? 0 : show.now('speed') / 3.6 * show.moved;
    car.roll('FR', metres); car.roll('RL', metres); car.roll('RR', metres);
    car.roll('FL', stopped ? 0 : show.now('wheelFL') / 3.6 * show.moved);
    car.setSteer(stopped ? 0.3 : MathUtils.degToRad(show.now('steer') / 11));
    const along = show.now('gLong'), across = show.now('gLat');
    car.body.rotation.z = MathUtils.clamp(along * 0.0032, -0.018, 0.01);
    car.body.rotation.x = MathUtils.clamp(across * 0.0034, -0.016, 0.016);
    car.body.position.y = -0.004 * Math.min(1, show.now('speed') / 250) + (show.moved && stage === 'lap' ? Math.sin(show.time * 71) * 0.0016 : 0);
    car.setDiscs(show.now('discF'), show.now('discR'));

    const explaining = stage === 'car' && show.wings !== 'lap';
    soft.wings += ((explaining ? show.wings === 'straight' ? 1 : 0 : show.now('wings')) - soft.wings) * settle(9, dt);
    car.setWings(soft.wings);
    const harvesting = show.now('electric') < -40;
    car.setLamp(harvesting && !stopped);
    car.setCharge(explaining ? 0.5 + 0.42 * Math.sin(show.time * 0.9) * (show.wings === 'straight' ? -1 : 1) : show.now('battery') / 4);

    const inside = stage === 'car' && (show.xray || show.sensors > 0 || show.spot === 'power' || explaining);
    soft.xray += ((inside ? 1 : 0) - soft.xray) * settle(5, dt);
    soft.sensors += ((stage === 'car' ? show.sensors : 0) - soft.sensors) * settle(4, dt);
    soft.rakes += ((stage === 'car' && show.spot === 'air' ? 1 : 0) - soft.rakes) * settle(6, dt);
    // The wings stay solid while they are being explained.
    soft.wingGhost += ((inside && !explaining ? 1 : 0) - soft.wingGhost) * settle(5, dt);
    car.setXray(soft.xray < 0.004 ? 0 : soft.xray, soft.wingGhost < 0.004 ? 0 : soft.wingGhost);
    car.setSensors(Math.min(MAX_SENSORS, Math.round(soft.sensors)), 1);
    car.setRakes(soft.rakes < 0.01 ? 0 : soft.rakes);
    car.group.updateMatrixWorld(true);
  }

  function placeField() {
    const shown = stage === 'link' || stage === 'wall' || stage === 'control' || stage === 'broadcast';
    show.field.cars.forEach(other => {
      const i = other.entry, at = lineUp(other.s, other.pit, other.queue);
      if (other.number === 66 || !shown) world.setField(i, 0, 0, false);
      else world.setField(i, at.s, at.right + (other.pit ? 0 : ((i * 37) % 5 - 2) * 0.35), true);
      const p = other.number === 66 ? { x: here.x, z: here.z } : place(at.s, at.right), colour = other.number === 66 ? YELLOW : world.fieldColours[i];
      dotPlaces.set([p.x, shown || other.number === 66 ? 7 : -900, p.z], i * 3);
      const strength = soft.overview * (other.number === 66 ? 1.15 : 0.62);
      dotTints.set([colour.r * strength, colour.g * strength, colour.b * strength], i * 3);
    });
    const { safetyCar } = show.field, p = place(safetyCar.s, 0), flash = 0.55 + 0.45 * Math.sin(show.time * 9);
    dotPlaces.set([p.x, safetyCar.active && stage === 'control' ? 9 : -900, p.z], 36);
    dotTints.set([1 * flash, 0.42 * flash, 0.04], 36);
    world.flushField();
    dotShape.getAttribute('position').needsUpdate = dotShape.getAttribute('color').needsUpdate = true;
    dots.visible = soft.overview > 0.02;
    dotLook.uniforms.uSize.value = stage === 'lap' ? 24 : 36;
  }

  /* ---------------------------------------------------------------- where the camera goes */

  const fromCar = (point: ArrayLike<number>, out: Vector3) => car.group.localToWorld(out.set(point[0], point[1], point[2]));

  /**
   * Stage two looks along the line from the car to the antenna it talks to, so that both are in the
   * picture. The car talks to an antenna up the road, the one most nearly in line with the camera.
   */
  const link = { antenna: 0, since: 0, axis: 0, spin: 0 };
  function followSignal(dt: number) {
    const s = show.now('s'), heading = Math.atan2(forward.z, forward.x);
    const angle = (i: number) => Math.atan2(world.antennas[i].top.z - here.z, world.antennas[i].top.x - here.x);
    const cost = (i: number) => {
      const { s: at, top } = world.antennas[i], ahead = wrap(at - s, track.length);
      return Math.abs(turnBetween(link.axis, angle(i))) + top.distanceTo(here) / 1000 + (ahead < 55 || ahead > 340 ? 4 : 0) - (i === link.antenna ? 0.12 : 0);
    };
    if (snap) link.axis = heading;
    link.since += dt;
    let best = link.antenna, least = cost(best);
    if (snap || link.since > 0.5 || least > 3) world.antennas.forEach((_, i) => { const c = cost(i); if (c < least) { least = c; best = i; } });
    if (best !== link.antenna) { link.antenna = best; link.since = 0; }
    // A soft spring, so that the picture never jerks when the car hands over to the next one.
    const goal = heading + MathUtils.clamp(turnBetween(heading, angle(best)), -1.2, 1.2);
    if (snap) { link.axis = goal; link.spin = 0; return; }
    link.spin += (16 * turnBetween(link.axis, goal) - 8 * link.spin) * dt;
    link.axis += link.spin * dt;
  }

  function direct(dt: number) {
    drift += show.paused ? 0 : dt;
    rig.begin();
    const chase = () => {
      a.set(Math.cos(soft.heading), 0, Math.sin(soft.heading));
      const fast = show.now('speed') / 300;
      shot.eye.copy(here).addScaledVector(a, -7.4 - fast * 1.3).setY(2.15);
      shot.aim.copy(here).addScaledVector(a, 5).setY(0.75);
      shot.fov = 46 + fast * 12;
      shot.span = 3.4;
    };
    const television = (across: number) => {
      const s = show.now('s');
      tv = Math.max(0, TV.findIndex(c => c.until > s));
      shot.eye.copy(TV[tv].eye);
      shot.aim.copy(here).setY(0.8);
      // These cameras cannot move, so they zoom: the car stays about the same size all the way past.
      const free = Math.max(120, size.width - cover.left - cover.right);
      shot.fov = MathUtils.clamp(MathUtils.radToDeg(2 * Math.atan(across * size.height / free / 2 / shot.eye.distanceTo(shot.aim))), 2.5, 62);
      shot.turn = 0;
    };
    /** High above the car, still following it, but leaning towards the middle of the circuit. */
    const air = () => {
      shot.aim.copy(here).multiplyScalar(0.72);
      shot.eye.copy(shot.aim).add(a.set(0, 430, 290));
      shot.fov = 40; shot.span = 560; shot.haze = 0.0004;
    };
    if (stage === 'intro') {
      fromCar([4.75 + Math.sin(drift * 0.09) * 0.5, 1.12, -4.1 + Math.cos(drift * 0.09) * 0.4], shot.eye);
      fromCar([0.15, 0.46, -0.1], shot.aim);
      shot.fov = 34; shot.span = 6.1;
    } else if (stage === 'car') {
      const close = show.spot ? CLOSE[show.spot] : show.wings !== 'lap' ? FLAPS : null;
      if (close) { fromCar(close.eye, shot.eye); fromCar(close.aim, shot.aim); shot.fov = close.fov; shot.span = close.span; }
      else { fromCar([4.75, 1.85, -4.35], shot.eye); fromCar([0.1, 0.42, -0.05], shot.aim); shot.fov = 34; shot.span = 5.35; }
    } else if (stage === 'link') {
      followSignal(dt);
      a.set(Math.cos(link.axis), 0, Math.sin(link.axis));
      shot.eye.copy(here).addScaledVector(a, -20).add(b.set(a.z * 1.2, 7.5, -a.x * 1.2));
      shot.aim.copy(here).addScaledVector(a, 12).setY(3.2);
      shot.fov = 42; shot.span = 22; shot.haze = 0.0013;
    } else if (stage === 'wall') {
      const view = show.place === 'factory' ? factoryView : wallView, room = show.place === 'factory' ? world.factory : world.post;
      room.localToWorld(shot.eye.fromArray(view.eye).add(a.set(Math.sin(drift * 0.13) * 0.25, Math.sin(drift * 0.17) * 0.05, 0)));
      room.localToWorld(shot.aim.fromArray(view.aim));
      shot.fov = show.place === 'factory' ? 44 : 48; shot.span = show.place === 'factory' ? 17 : 5.6; shot.turn = 0.5;
    } else if (stage === 'control') rig.overview(MAP);
    else if (stage === 'broadcast') television(9.2);
    else {
      const view = show.camera === 'auto' ? autoCamera() : show.camera;
      if (view === 'onboard') { fromCar([-0.72, 1.30, 0], shot.eye); fromCar([7, 0.32, 0], shot.aim); shot.fov = 66; shot.turn = 0.7; }
      else if (view === 'map') air();
      else if (view === 'tv') television(8.4);
      else chase();
      const cut = view === 'tv' ? 10 + tv : ['chase', 'onboard', 'map'].indexOf(view);
      if (cut !== tvSeen) { if (view !== 'map') rig.land(); tvSeen = cut; }
    }
  }

  /** Lap mode cuts between cameras the way a broadcast would. */
  function autoCamera(): 'chase' | 'onboard' | 'map' | 'tv' {
    if (show.run.state === 'ready' || show.run.state === 'done') return 'chase';
    const s = show.now('s');
    if (s < 314) return 'chase';
    if (s < 634) return 'tv';
    if (s < 954) return 'onboard';
    if (s < 1294) return 'tv';
    if (s < 1614) return 'chase';
    if (s < 1954) return 'tv';
    if (s < 2294) return 'onboard';
    if (s < 2614) return 'tv';
    if (s < 2944) return 'chase';
    if (s < 3200) return 'onboard';
    return 'chase';
  }

  /* ---------------------------------------------------------------- one frame */

  function frame(dt: number, draw = true) {
    const pixels = size.height * size.ratio, still = show.paused;
    stage = show.stage;
    placeCar(dt);
    const high = stage === 'control' || (stage === 'lap' && show.camera === 'map');
    soft.overview += ((high ? stage === 'lap' ? 0.75 : 1 : 0) - soft.overview) * (first ? 1 : settle(3.2, dt));
    placeField();
    direct(dt);
    rig.point(dt, show.paused);

    smoke.update(show.time, pixels, show.field.ours.out && stage === 'control' ? 0 : show.smoke * 0.85 * (1 - soft.xray * 0.72));
    const flow = stage === 'link' ? 'air' : stage === 'wall' ? 'wall' : stage === 'control' ? 'tower' : stage === 'broadcast' ? 'sky' : 'none';
    const showing = stage === 'link' ? 1 : stage === 'wall' ? 0.8 : 0;
    fromCar([-0.47, 1.06, 0], spot);
    packets.update(still ? 0 : show.moved ? Math.min(0.05, dt) : 0, pixels, { from: spot, mast: link.antenna, amount: showing, signal: show.link.signal, flow });
    world.setAntenna(stage === 'link' ? link.antenna : -1, 0.5 + 0.5 * Math.sin(show.time * 12));
    soft.flat += ((stage === 'link' ? 1 : 0) - soft.flat) * settle(3, dt);
    world.setFibre(soft.flat);
    soft.glow += ((stage === 'wall' ? 1 : 0) - soft.glow) * settle(3, dt);
    world.setBeam(show.place === 'factory' ? 0 : soft.glow);
    world.setOverview(soft.overview);
    world.layLoops(0.4 + soft.overview * 7, 13 + soft.overview * 26);
    world.setLoops(show.field.loops, stage === 'lap' ? 0 : soft.overview * 0.65);
    world.setPanels(show.field.lights, Math.sin(show.time * 7) > 0 ? 1 : 0.25);
    marker.mesh.position.copy(show.field.ours.out ? here : a.copy(LOCK_PLACE));
    marker.set(stage === 'control' ? (show.field.ours.out ? 0.85 : 0.4) * soft.overview : 0);
    if (marker.mesh.visible) marker.mesh.scale.set(5, 1.7, 5);

    // The screens in the pit wall and the factory. One at a time, so that no single frame has to draw
    // them all, except on arrival.
    const every = lastPaint < 0 || show.time < lastPaint || (stage === 'wall' && snap);
    if (every || (stage === 'wall' && show.time - lastPaint > 0.045)) {
      const cars = show.field.cars.map(c => ({ s: c.s, ours: c.number === 66, pit: c.pit })), grip = (['FL', 'FR', 'RL', 'RR'] as const).map(name => show.grip(name));
      const view = { lap: show.raceLap, clock: wrap(show.field.ours.clock, show.raceLap.time), cars, grip, battery: show.now('battery') };
      (['lap', 'map', 'car'] as const).forEach((kind, i) => {
        if (!every && i !== painted % 3) return;
        paintScreen(world.screens[i].canvas, kind, { ...view, label: ['CAR 66', 'TRACK', 'TYRES'][i] });
        world.screens[i].texture.needsUpdate = true;
      });
      painted++;
      lastPaint = show.time;
    }

    car.group.visible = live.eye.distanceTo(here) < 420;
    world.factory.visible = stage === 'wall' || rig.flying;
    car.update(show.time, pixels, still);
    world.update(show.time, pixels, still);
    dotLook.uniforms.uScale.value = pixels;
    canvas.style.opacity = String(1 - show.blink * 0.9);
    if (draw) rig.draw();
    first = snap = false;
  }

  return {
    car, world, frame,
    /** Leave from wherever the camera is now. Without motion, simply cut. */
    fly(cut = false) { snap = true; rig.fly(cut); },
    turn: rig.turn,
    get canTurn() { return rig.canTurn; },
    straighten: rig.straighten,
    resize: rig.resize,
    setCover: rig.setCover,
    /** Where a part of the car is on the screen, in CSS pixels, and whether it faces the camera. */
    locate(part: Part) {
      fromCar(car.anchors[part].toArray(), spot);
      const facing = part === 'power' || part === 'position' || part === 'driver' || part === 'wings' || part === 'antenna' ? true : a.copy(live.eye).sub(here).dot(b.set(forward.z, 0, -forward.x)) > 0;
      return rig.onScreen(spot, facing);
    },
    /** Where a place in the world is on the screen. */
    locatePlace(x: number, y: number, z: number) { return rig.onScreen(spot.set(x, y, z)); },
    get antennaPlace() { return world.antennas[link.antenna].top; },
    get packetPlace() { return packets.heroPlace; },
    get packetLeg() { return packets.heroLeg; },
    dispose() { rig.dispose(); }
  };
}

/** The view of the whole circuit in race control. */
const MAP: Overview = { up: 0.95, fov: 32, rounds: [0, 0.35, 0.7, 0.95, 1.2] };
const HALF_ROAD = 6.5;
const YELLOW = new Color('#ffcf31');
const LOCK_PLACE = (() => { const p = place(track.cornerAt[4].from - 20, 0); return new Vector3(p.x, 0, p.z); })();

export type Director = ReturnType<typeof createDirector>;
