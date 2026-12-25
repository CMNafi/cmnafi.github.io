/**
 * Things that move through the scene: tyre smoke, and the packets of data that this page is about.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Mesh, NormalBlending, Points,
  ShaderMaterial, Vector3
} from 'three';
import { place, track, wrap } from '../sim/track.ts';
import { dot } from './car.ts';
import { randomFrom } from './shapes.ts';
import { barrier, type World } from './world.ts';

/** Smoke from the locked front left tyre. Positions are in the car's own directions. */
export function buildSmoke(count = 54) {
  const random = randomFrom(9), places = new Float32Array(count * 3), traits = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    // Most of it hangs where the rubber meets the road, and the rest trails away behind.
    const age = (i / count) ** 1.45;
    places.set([1.52 - age * 3.6 + (random() - 0.5) * 0.24, 0.07 + age * (0.14 + random() * 0.44), -0.86 - age * (random() * 1.2 - 0.05)], i * 3);
    traits.set([age, random(), 0.24 + age * 1.0 + random() * 0.22], i * 3);
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(places, 3));
  shape.setAttribute('trait', new BufferAttribute(traits, 3));
  const look = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: NormalBlending,
    uniforms: { uTime: { value: 0 }, uAmount: { value: 1 }, uScale: { value: 800 }, uTint: { value: new Color('#c4d5f5') } },
    vertexShader: `
      attribute vec3 trait; uniform float uTime, uScale, uAmount; varying float vAge, vSeed;
      void main() {
        float drift = uTime * 0.06; vAge = trait.x; vSeed = trait.y;
        vec3 at = position + vec3(-0.35 * drift, 0.10 * sin(drift * 2.0 + trait.y * 9.0), -0.10 * sin(drift * 3.0 + trait.y * 6.0));
        vec4 seen = modelViewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = trait.z * (0.75 + 0.25 * uAmount) * uScale * projectionMatrix[1][1] / max(0.3, -seen.z);
      }`,
    fragmentShader: `
      uniform float uAmount, uTime; uniform vec3 uTint; varying float vAge, vSeed;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 at = gl_PointCoord - 0.5; float turn = vSeed * 6.28 + uTime * 0.05;
        at = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * at;
        float far = length(at) * 2.0, lumps = noise(at * 6.0 + vSeed * 31.0) * 0.65 + noise(at * 13.0 + vSeed * 17.0) * 0.35;
        float puff = smoothstep(1.0, 0.15, far + (lumps - 0.5) * 0.75);
        gl_FragColor = vec4(uTint * (0.62 + lumps * 0.5), puff * uAmount * (0.30 - vAge * 0.235));
        #include <colorspace_fragment>
      }`
  });
  const points = new Points(shape, look);
  points.frustumCulled = false;
  points.renderOrder = 6;
  return {
    points,
    update(time: number, pixels: number, amount: number) {
      points.visible = amount > 0.01;
      look.uniforms.uTime.value = time;
      look.uniforms.uScale.value = pixels;
      look.uniforms.uAmount.value = amount;
    }
  };
}

type Leg = 'air' | 'fibre' | 'arc' | 'tower' | 'sky';
interface Packet { leg: Leg; t: number; from: Vector3; mast: number; seed: number; ours: boolean; alive: boolean }

/**
 * Packets fly from the car to an antenna up the road, run along a cable beside the track to the
 * garage, and then on to the factory. Real packets are far too quick to see, so these are slowed
 * down a great deal, and the page says so.
 */
export function buildPackets(world: World, count = 420) {
  const random = randomFrom(404), places = new Float32Array(count * 3), tints = new Float32Array(count * 3);
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(places, 3));
  shape.setAttribute('color', new BufferAttribute(tints, 3));
  const look = dot(0.72, false, 2.4), points = new Points(shape, look);
  points.frustumCulled = false;
  points.renderOrder = 7;
  const heroPlace = new Float32Array(3), heroShape = new BufferGeometry(), trailCount = 16, trail = new Float32Array(trailCount * 3), trailTint = new Float32Array(trailCount * 3);
  heroShape.setAttribute('position', new BufferAttribute(trail, 3));
  heroShape.setAttribute('color', new BufferAttribute(trailTint, 3));
  const heroLook = dot(2.6, false, 7), hero = new Points(heroShape, heroLook);
  hero.frustumCulled = false;
  hero.renderOrder = 8;
  const yellow = new Color('#ffcf31');
  for (let i = 0; i < trailCount; i++) { const k = ((i + 1) / trailCount) ** 2.4; trailTint.set([yellow.r * k, yellow.g * k, yellow.b * k], i * 3); }

  const packets: Packet[] = Array.from({ length: count }, () => ({ leg: 'air', t: 0, from: new Vector3(), mast: 0, seed: random(), ours: false, alive: false }));
  const colours = [new Color('#ffffff'), new Color('#8ec5ff'), new Color('#4f9dff')];
  const spot = new Vector3(), bend = new Vector3();
  const cable = (s: number, out: Vector3) => { const p = place(s, -barrier(s, -1) - 1.3); return out.set(p.x, 0.8, p.z); };
  const garageS = wrap(world.standS, track.length);
  let waiting = 0, active = 0, due = 0, heroDue = 1.8, shown = 0;
  let ours: Packet | null = null;

  /** Where a packet is on its way. Returns false once it has arrived. */
  function locate(packet: Packet, out: Vector3): boolean {
    const mast = world.antennas[packet.mast], spread = packet.seed - 0.5;
    if (packet.leg === 'air') {
      const t = packet.t;
      bend.copy(packet.from).lerp(mast.top, 0.5); bend.y += 7 + spread * 7; bend.x += spread * 9; bend.z -= spread * 9;
      out.set(0, 0, 0).addScaledVector(packet.from, (1 - t) ** 2).addScaledVector(bend, 2 * (1 - t) * t).addScaledVector(mast.top, t * t);
      return t < 1;
    }
    if (packet.leg === 'fibre') {
      let away = wrap(garageS - mast.s, track.length);
      if (away > track.length / 2) away -= track.length;
      const run = Math.abs(away), done = packet.t * 420;
      if (done >= run) { out.copy(world.garageTop); return false; }
      cable(mast.s + Math.sign(away) * done, out);
      // Down the mast first, and across the road if it stands on the other side.
      out.lerpVectors(mast.top, out, Math.min(1, done / 60));
      const arrive = Math.min(1, (run - done) / 40);
      out.lerp(world.garageTop, (1 - arrive) ** 2);
      out.y += spread * 0.7;
      return true;
    }
    if (packet.leg === 'arc') { if (packet.t >= 1) return false; world.arc.getPoint(packet.t, out); out.x += spread * 3; out.y += spread * 3; return true; }
    const goal = packet.leg === 'tower' ? world.towerTop : world.uplink, t = packet.t;
    if (t >= 1) return false;
    if (packet.leg === 'sky' && t > 0.45) { const k = (t - 0.45) / 0.55; out.copy(world.uplink); out.x += k * 130 + spread * 8; out.y += k * 260; out.z -= k * 60; return true; }
    const k = packet.leg === 'sky' ? t / 0.45 : t;
    bend.copy(packet.from).lerp(goal, 0.5).setY(26 + packet.seed * 16);
    out.set(0, 0, 0).addScaledVector(packet.from, (1 - k) ** 2).addScaledVector(bend, 2 * (1 - k) * k).addScaledVector(goal, k * k);
    return true;
  }

  function launch(leg: Leg, from: Vector3, isOurs = false) {
    const free = packets.find(p => !p.alive);
    if (!free) return;
    Object.assign(free, { leg, t: 0, mast: active, ours: isOurs, alive: true });
    free.from.copy(from);
    if (isOurs) { ours = free; for (let i = 0; i < trailCount; i++) trail.set([from.x, from.y, from.z], i * 3); }
  }

  return {
    points, hero,
    /** Packets held in the car while there is no signal. */
    get held() { return Math.round(waiting); },
    get heroPlace() { return ours ? spot.fromArray(heroPlace) : null; },
    get heroLeg() { return ours?.leg ?? null; },
    clear() { packets.forEach(p => { p.alive = false; }); ours = null; waiting = 0; heroDue = 1.8; },
    sendOurs() { heroDue = 0; },
    update(dt: number, pixels: number, options: {
      from: Vector3; mast: number; amount: number; signal: boolean; flow: 'air' | 'wall' | 'tower' | 'sky' | 'none'; pace?: number; sources?: Vector3[];
    }) {
      const { from, amount, signal, flow, pace = 1, sources } = options;
      shown += (amount - shown) * Math.min(1, dt * 4);
      points.visible = hero.visible = shown > 0.01;
      look.uniforms.uScale.value = heroLook.uniforms.uScale.value = pixels;
      look.uniforms.uOpacity.value = shown;
      heroLook.uniforms.uOpacity.value = shown;
      if (!points.visible && amount < 0.01) return;

      active = options.mast;

      const rate = 34 * pace;
      if (flow === 'air') {
        if (!signal) waiting += rate * dt;
        else {
          due += rate * dt;
          if (waiting > 0) { const extra = Math.min(waiting, rate * 2.2 * dt); waiting -= extra; due += extra; }
          while (due >= 1) { due--; launch('air', from); }
          heroDue -= dt;
          if (heroDue <= 0 && !ours) { launch('air', from, true); heroDue = 6.5; }
        }
      } else if (flow !== 'none') {
        due += rate * 0.5 * dt;
        while (due >= 1) {
          due--;
          if (flow === 'wall') launch('arc', world.garageTop);
          else { const source = sources?.length ? sources[Math.floor(random() * sources.length)] : world.garageTop; launch(flow, source); }
        }
      }

      packets.forEach((packet, i) => {
        if (packet.alive) {
          packet.t += dt * pace * (packet.leg === 'air' ? 1 / (packet.ours ? 1.7 : 0.75 + packet.seed * 0.3) : packet.leg === 'fibre' ? 1 : packet.leg === 'arc' ? 0.42 : 0.55);
          if (!locate(packet, spot)) {
            if (packet.leg === 'air') { packet.leg = 'fibre'; packet.t = 0; }
            else if (packet.leg === 'fibre') { packet.leg = 'arc'; packet.t = 0; }
            else { packet.alive = false; if (packet === ours) ours = null; }
          }
        }
        if (!packet.alive || packet.ours) { places.set([0, -500, 0], i * 3); if (!packet.ours || !packet.alive) return; }
        if (packet === ours) {
          heroPlace.set([spot.x, spot.y, spot.z]);
          trail.copyWithin(0, 3); trail.set(heroPlace, (trailCount - 1) * 3);
          return;
        }
        places.set([spot.x, spot.y, spot.z], i * 3);
        const c = colours[Math.floor(packet.seed * 3)];
        tints.set([c.r, c.g, c.b], i * 3);
      });
      if (!ours) for (let i = 0; i < trailCount; i++) trail.set([0, -500, 0], i * 3);
      for (const name of ['position', 'color']) shape.getAttribute(name).needsUpdate = true;
      heroShape.getAttribute('position').needsUpdate = true;
    }
  };
}

/** A thin column of light that marks where our moment happened. */
export function buildMarker() {
  const shape = new CylinderGeometry(1.1, 1.1, 90, 20, 1, true).translate(0, 45, 0);
  const look = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { uAmount: { value: 0 } },
    vertexShader: 'varying float vUp; void main(){ vUp = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying float vUp; uniform float uAmount; void main(){ gl_FragColor = vec4(vec3(1.0,0.62,0.05) * uAmount * pow(1.0 - vUp, 1.8), 1.0); }'
  });
  const mesh = new Mesh(shape, look);
  mesh.renderOrder = 5;
  return { mesh, set(amount: number) { look.uniforms.uAmount.value = amount; mesh.visible = amount > 0.01; } };
}

