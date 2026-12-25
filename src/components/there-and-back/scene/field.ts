/**
 * The ground. The pitch, the creases and the stumps have their real sizes. Around the rope stand
 * 114 lamps, one for every run of the best score, and each ball lights the next ones in the row.
 *
 * Nobody recorded where the balls went, so every shot here simply goes to its own lamps.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  PlaneGeometry, Points, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3
} from 'three';
import { MONO, picture, player, SANS, type Pose as Stance } from '../../explore/scene/kit.ts';
import { between, blend, clamp, gently, GROUND, scoreAt, type Timeline } from '../clock.ts';
import { LAMPS } from '../story.ts';
import { parked } from './car.ts';
import { between2, pose, type Nafi, type Pose } from './nafi.ts';
import { GROUND_AT } from './road.ts';
import { block, matte, merge, plain, rod, solid, toy, turned, type Part, type Point } from './toy.ts';

const STUMPS = 10.06, ROPE = 50, HIGH = 1.02;
/** Where I bat, measured from the middle of the pitch: at the north end, facing the camera. */
const CREASE: Point = [0.42, 0, -STUMPS + 1.05];
/** The lamps start at the front, just left of the middle, and go round with the clock. */
export const lampAt = (run: number): Point => { const a = (run - 0.5) / LAMPS * Math.PI * 2; return [-Math.sin(a) * ROPE, HIGH, Math.cos(a) * ROPE]; };

/* ------------------------------------------------------------------ batting */

/** All seen from the batter: the bowler is at +x, the off side at +z, the leg side at -z. */
const GUARD = pose({ hip: [0, 0.83, -0.02], chest: [0.05, 1.25, 0.16], twist: 0.15, face: [1.22, 0.14], left: [0.05, 0.84, 0.37], right: [-0.05, 0.79, 0.39], footLeft: [0.21, 0.07, 0.03], footRight: [-0.21, 0.07, 0], toes: [0.30, 0.05] });
interface Stroke { body: Pose; blade: Point }
const READY: Stroke = { body: GUARD, blade: [-0.32, -1, 0.05] };
const LIFT: Stroke = { body: { ...GUARD, chest: [0.0, 1.28, 0.12], left: [-0.12, 1.05, 0.33], right: [-0.23, 1.06, 0.29] }, blade: [-0.72, 0.68, -0.14] };
const DRIVE: Stroke = { body: { ...GUARD, hip: [0.16, 0.78, 0.02], chest: [0.29, 1.20, 0.14], twist: 0.35, face: [1.05, 0.08], left: [0.52, 1.30, 0.34], right: [0.46, 1.23, 0.40], footLeft: [0.52, 0.07, 0.12], footRight: [-0.30, 0.09, -0.02], toes: [0.9, 0.2] }, blade: [0.42, 0.90, -0.12] };
const CUT: Stroke = { body: { ...GUARD, hip: [-0.10, 0.80, 0.02], chest: [-0.12, 1.21, 0.20], twist: -0.12, face: [0.35, 0.10], left: [-0.10, 1.12, 0.56], right: [-0.18, 1.10, 0.52], footLeft: [0.18, 0.07, 0.03], footRight: [-0.42, 0.07, 0.16], toes: [0.1, -0.3] }, blade: [-0.35, 0.16, 0.95] };
const PULL: Stroke = { body: { ...GUARD, hip: [-0.05, 0.82, 0], chest: [-0.04, 1.27, 0.02], twist: 1.55, face: [0.65, -0.05], left: [0.32, 1.36, -0.30], right: [0.40, 1.32, -0.22], footLeft: [0.10, 0.07, -0.30], footRight: [-0.24, 0.07, 0.10], toes: [1.7, 0.9] }, blade: [-0.30, 0.34, -0.92] };
const LOFT: Stroke = { body: { ...GUARD, hip: [0.12, 0.84, 0.0], chest: [0.15, 1.30, 0.03], twist: 0.75, face: [0.85, -0.42], left: [0.24, 1.66, 0.10], right: [0.18, 1.60, 0.18], footLeft: [0.46, 0.07, 0.02], footRight: [-0.28, 0.12, 0.05], toes: [1.1, 0.8] }, blade: [-0.62, 0.52, -0.62] };
const mix = (a: Point, b: Point, k: number): Point => [blend(a[0], b[0], k), blend(a[1], b[1], k), blend(a[2], b[2], k)];
/** The stroke that sends a ball towards an angle round the ring: 0 is back past the bowler, a quarter is the off side. */
const strokeFor = (share: number, runs: number) => runs === 6 ? LOFT : share < 0.12 || share > 0.90 ? DRIVE : share < 0.52 ? CUT : PULL;

/* ------------------------------------------------------------------ the ground */

export function buildField(detail: number) {
  const group = new Group(), paint = matte();
  group.position.set(GROUND_AT.x, 0, GROUND_AT.z);

  const turf = picture(detail >= 1 ? 2048 : 1024, detail >= 1 ? 2048 : 1024), reach = ROPE + 7;
  turf.paint((pen, w) => {
    const c = w / 2, m = c / reach;
    pen.fillStyle = '#5d9a4d'; pen.fillRect(0, 0, w, w);
    for (let i = 0; i < 30; i++) { pen.fillStyle = i % 2 ? '#66a455' : '#589449'; pen.fillRect(i * w / 30, 0, w / 30 + 1, w); }
    for (let i = 0; i < 9000; i++) { pen.fillStyle = i % 2 ? 'rgba(255,255,220,.035)' : 'rgba(10,40,10,.045)'; pen.fillRect((i * 7919) % w, (i * 104729) % w, 2, 5); }
    for (let i = -4; i <= 4; i++) { pen.fillStyle = i % 2 ? 'rgba(214,204,140,.20)' : 'rgba(214,204,140,.11)'; pen.fillRect(c + (i - 0.5) * 3.1 * m, c - 12.4 * m, 3.1 * m, 24.8 * m); }
    pen.strokeStyle = 'rgba(255,255,255,.80)'; pen.lineWidth = 0.13 * m; pen.setLineDash([1.1 * m, 1.6 * m]);
    const r = 27.43 * m, off = STUMPS * m; pen.beginPath(); pen.arc(c, c - off, r, Math.PI, 0); pen.lineTo(c + r, c + off); pen.arc(c, c + off, r, 0, Math.PI); pen.closePath(); pen.stroke();
  });
  const grass = solid(new CircleGeometry(reach, 96).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: turf.texture, roughness: 1 }), false);
  grass.position.y = 0.02;
  const strip = picture(192, 1424);
  strip.paint((pen, w, h) => {
    const m = h / 22.6, middle = h / 2, across = w / 3.05;
    pen.fillStyle = '#dcc592'; pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { pen.fillStyle = i % 3 ? 'rgba(130,100,54,.14)' : 'rgba(255,250,226,.20)'; pen.fillRect((i * 73) % w, (i * 211) % h, 2 + (i % 4), 12 + (i % 7) * 7); }
    for (const end of [-1, 1]) { const at = middle + end * 8.6 * m, worn = pen.createRadialGradient(w / 2, at, 4, w / 2, at, 1.9 * m); worn.addColorStop(0, 'rgba(130,96,50,.55)'); worn.addColorStop(1, 'rgba(130,96,50,0)'); pen.fillStyle = worn; pen.fillRect(0, 0, w, h); }
    pen.fillStyle = '#ffffff';
    for (const end of [-1, 1]) { const bowling = middle + end * STUMPS * m, popping = middle + end * (STUMPS - 1.22) * m; pen.fillRect(w / 2 - 1.32 * across, bowling - 2.5, 2.64 * across, 5); pen.fillRect(0, popping - 2.5, w, 5); for (const side of [-1, 1]) pen.fillRect(w / 2 + side * 1.32 * across - 2, end > 0 ? popping : bowling - 1.2 * m, 4, 2.44 * m); }
  });
  const pitch = solid(new PlaneGeometry(3.05, 22.6).rotateX(-Math.PI / 2).translate(0, 0.035, 0), new MeshStandardMaterial({ map: strip.texture, roughness: 1 }), false);
  group.add(grass, pitch, solid(new TorusGeometry(ROPE, 0.085, 7, 180).rotateX(Math.PI / 2).translate(0, 0.09, 0), plain('#f4f1ea')));
  const wickets: Part[] = [];
  for (const end of [-1, 1]) { for (const x of [-0.115, 0, 0.115]) wickets.push([rod(0.021, 0.72, x, 0.38, end * STUMPS, 0.021, 10), '#eecb86']); wickets.push([block(0.12, 0.024, 0.024, -0.06, 0.755, end * STUMPS, 0.008), '#e8152f'], [block(0.12, 0.024, 0.024, 0.06, 0.755, end * STUMPS, 0.008), '#e8152f']); }

  /* People. They are only seen from a distance, and they are nobody in particular. */
  const stand = (stance: Stance, shirt: string, trousers: string, cap: string, x: number, z: number, toX = CREASE[0], toZ = CREASE[2]) => player(stance, shirt, trousers, cap).rotateY(Math.atan2(toX - x, toZ - z)).translate(x, 0.03, z);
  /** Somebody who is only there for the match, and hops into place before it starts. */
  const crew: Mesh[] = [], join = (...who: Parameters<typeof stand>) => { const [stance, shirt, trousers, cap, x, z] = who, mesh = solid(player(stance, shirt, trousers, cap), paint); mesh.position.set(x, 0.03, z); mesh.rotation.y = Math.atan2(CREASE[0] - x, CREASE[2] - z); crew.push(mesh); group.add(mesh); return mesh; };
  const around: [number, number][] = [[-22, -14], [-30, -30], [-13, 12], [16, 13], [27, -8], [31, 22], [-34, 14], [21, -33], [4.2, -17.5]];
  join('stand', '#fbfaf5', '#262d3d', '#fbfaf5', -1.9, STUMPS + 1.8); join('stand', '#fbfaf5', '#262d3d', '#fbfaf5', 21, -STUMPS + 0.6);
  around.forEach(([x, z]) => join('ready', '#f2efe6', '#dcd8cb', '#355c9a', x, z)); join('keep', '#f2efe6', '#dcd8cb', '#355c9a', 0.35, -17.2); join('ready', '#f2efe6', '#dcd8cb', '#355c9a', -0.75, 7.0);

  /* The side of the ground: sight screens, a canopy, folding chairs, a cool box. */
  const side: Part[] = [...wickets];
  for (const end of [-1, 1]) side.push([block(9, 4.2, 0.12, end * 2.5, 2.5, end * (ROPE + 9), 0.02), '#fbfaf5'], ...[-3.6, 0, 3.6].map((x): Part => [block(0.14, 2.6, 1.3, x + end * 2.5, 0.9, end * (ROPE + 9.4), 0.03), '#c9cdd6']));
  const tent = (x: number, z: number, colour: string) => { side.push([turned([[3.05, 2.35], [2.95, 2.5], [0.1, 3.55], [0, 3.55]], 4).rotateY(Math.PI / 4).translate(x, 0, z), colour], ...([[-2, -2], [2, -2], [2, 2], [-2, 2]] as [number, number][]).map(([a, b]): Part => [rod(0.045, 2.45, x + a, 1.22, z + b, 0.045, 8), '#dfe3e8'])); };
  tent(-26, ROPE + 0.5, '#1d3570'); tent(-32.5, ROPE - 3, '#c23b4c');
  const chair = (x: number, z: number, turn: number, colour: string): Part[] => ([[block(0.5, 0.05, 0.46, 0, 0.44, 0, 0.02), colour], [block(0.5, 0.52, 0.05, 0, 0.72, -0.24, 0.02).rotateX(-0.12), colour], ...[-0.22, 0.22].flatMap((a): Part[] => [[rod(0.016, 0.62, 0, 0.3, 0, 0.016, 6).rotateX(0.6).translate(a, -0.02, 0.0), '#8d95a5'], [rod(0.016, 0.62, 0, 0.3, 0, 0.016, 6).rotateX(-0.6).translate(a, -0.02, 0.0), '#8d95a5']])] as Part[]).map(([shape, tint]) => [shape.rotateY(turn).translate(x, 0, z), tint]);
  [[-27.6, 0], [-26.4, 1], [-25.2, 2], [-24.0, 0], [-34.0, 1], [-32.4, 2], [-20.5, 1], [-18.9, 0]].forEach(([x, c], i) => side.push(...chair(x, ROPE + 0.7 - (x < -30 ? 3.6 : x > -21 ? -1.2 : 0), Math.PI + 0.35 + (i % 3) * 0.12, ['#0f8f93', '#f2b632', '#3f6cb0'][c])));
  side.push([block(0.9, 0.5, 0.5, -22.6, 0.26, ROPE + 1.0, 0.06), '#e8152f'], [block(0.94, 0.1, 0.54, -22.6, 0.55, ROPE + 1.0, 0.04), '#f4f1ea']);
  group.add(solid(toy(side), paint));
  group.add(solid(merge([['stand', '#e9e3d6', '#39435a', '#2b2320', -21.4, ROPE + 0.2], ['stand', '#c23b4c', '#2b3346', '#1b1e25', -29.6, ROPE - 0.8], ['lean', '#f2b632', '#39435a', '#2b2320', -30.4, ROPE - 1.6], ['stand', '#3f6cb0', '#d8cfbb', '#4a3a30', -17.2, ROPE + 1.9]].map(([stance, shirt, trousers, cap, x, z]) => stand(stance as Stance, shirt as string, trousers as string, cap as string, x as number, z as number))), paint));

  /* Somebody has to drive the others. */
  const cars: [number, number, number, string][] = [[-13.6, ROPE + 9.4, 1.62, '#a8323e'], [-10.2, ROPE + 9.8, 1.55, '#c9ced8'], [-6.8, ROPE + 9.5, 1.6, '#3f5f8f'], [-40.5, ROPE - 2.5, 0.9, '#5a6a5e']];
  group.add(solid(merge(cars.map(([x, z, turn, colour]) => parked(colour).rotateY(turn).translate(x, 0, z))), matte({ roughness: 0.35 })));

  /* The scoreboard, with painted plates like the old ones. */
  const board = picture(1200, 560, true), tin = new Mesh(new PlaneGeometry(9.6, 4.48), new MeshStandardMaterial({ map: board.texture, roughness: 0.7, emissiveMap: board.texture, emissive: '#ffffff', emissiveIntensity: 0.12 })), stands = new Group();
  let shown = '';
  const score = (runs: number, balls: number, out: string) => {
    const key = `${runs}${out}/${balls}`;
    if (key === shown) return;
    shown = key;
    board.paint((pen, w, h) => {
      pen.fillStyle = '#10204a'; pen.fillRect(0, 0, w, h);
      pen.textBaseline = 'middle'; pen.textAlign = 'left'; pen.fillStyle = '#ffcf31'; pen.font = `800 92px ${SANS}`; pen.fillText('NAFI', 56, 92);
      pen.textAlign = 'right'; pen.fillStyle = '#cfdaee'; pen.font = `700 58px ${SANS}`; pen.fillText('BALLS', w - 56, 96);
      const plates = (text: string, right: number, y: number, wide: number, high: number, size: number) => [...text].reverse().forEach((sign, i) => { const x = right - (i + 1) * (wide + 12); pen.fillStyle = '#050b1c'; pen.fillRect(x, y, wide, high); pen.fillStyle = '#fbfaf5'; pen.textAlign = 'center'; pen.font = `800 ${size}px ${MONO}`; pen.fillText(sign, x + wide / 2, y + high / 2 + size * 0.05); pen.fillStyle = 'rgba(255,255,255,.10)'; pen.fillRect(x, y + high / 2 - 2, wide, 4); });
      plates(`${runs}${out}`.padStart(4, ' '), 770, 176, 168, 322, 300); plates(String(balls).padStart(2, ' '), w - 44, 246, 150, 252, 224);
    });
  };
  tin.position.set(0, 4.0, 0.16);
  stands.add(tin, solid(toy([[block(10.1, 4.95, 0.24, 0, 4.0, 0, 0.04), '#f4f1ea'], [block(0.3, 2.2, 0.3, -3.9, 0.9, 0, 0.03), '#a87f48'], [block(0.3, 2.2, 0.3, 3.9, 0.9, 0, 0.03), '#a87f48'], [block(10.7, 0.2, 0.7, 0, 6.6, 0.1, 0.05), '#c23b4c']]), paint));
  stands.position.set(-47, 0, -39); stands.rotation.y = 0.80;
  group.add(stands);

  /* The lamps. Each knows when it is lit, so the same shader works for any moment. */
  const posts = new InstancedMesh(toy([[rod(0.035, HIGH - 0.1, 0, (HIGH - 0.1) / 2, 0, 0.028, 8), '#39435a'], [turned([[0.13, 0], [0.1, 0.05], [0.05, 0.1]], 12), '#39435a'], [turned([[0.02, 0.02], [0.13, 0], [0.12, -0.03]], 12).translate(0, HIGH + 0.24, 0), '#39435a']]), paint, LAMPS);
  const when = new InstancedBufferAttribute(new Float32Array(LAMPS), 1), bulbs = new SphereGeometry(0.275, 14, 10), matrix = new Matrix4(), places = new Float32Array(LAMPS * 3), whenPoint = new BufferAttribute(new Float32Array(LAMPS), 1), order = Float32Array.from({ length: LAMPS }, (_, i) => i / LAMPS);
  bulbs.setAttribute('aWhen', when); bulbs.setAttribute('aOrder', new InstancedBufferAttribute(order, 1));
  /** `uWave` runs from 0 to 1 while a brighter light goes once around the finished ring. */
  const uniforms = { uNow: { value: -1 }, uScale: { value: 800 }, uGlow: { value: 0.5 }, uSoft: { value: 0.4 }, uWave: { value: -1 } };
  const WAVE = 'attribute float aOrder; uniform float uWave; float wave() { float d = aOrder - uWave * 1.25; return uWave < 0.0 ? 0.0 : exp(-d * d * (d > 0.0 ? 5000.0 : 160.0)); }';
  const glass = new InstancedMesh(bulbs, new ShaderMaterial({
    uniforms, toneMapped: false,
    vertexShader: WAVE + 'attribute float aWhen; uniform float uNow; varying float vOn; varying vec3 vFace; void main() { float age = uNow - aWhen, w = wave(); vOn = step(0.0, age) * (1.0 + 1.6 * exp(-max(age, 0.0) * 5.0) + w); vFace = normalize(normalMatrix * mat3(instanceMatrix) * normal); float grow = 1.0 + (0.55 * exp(-max(age, 0.0) * 6.0) + 0.5 * w) * step(0.0, age); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position * grow, 1.0); }',
    fragmentShader: 'varying float vOn; varying vec3 vFace; uniform float uSoft; void main() { float facing = clamp(vFace.z, 0.0, 1.0); vec3 off = mix(vec3(0.10, 0.12, 0.17), vec3(0.42, 0.47, 0.55), facing * 0.5 + 0.5 * vFace.y * 0.5) * (0.20 + uSoft); vec3 on = mix(vec3(1.0, 0.55, 0.10), vec3(1.0, 0.86, 0.42), facing) * 1.25; gl_FragColor = vec4(mix(off, on * min(vOn, 1.7), min(vOn, 1.0)), 1.0);\n#include <colorspace_fragment>\n}'
  }), LAMPS);
  for (let i = 0; i < LAMPS; i++) { const [x, , z] = lampAt(i + 1); posts.setMatrixAt(i, matrix.makeTranslation(x, 0.02, z)); glass.setMatrixAt(i, matrix.makeTranslation(x, HIGH, z)); places.set([x, HIGH, z], i * 3); }
  posts.castShadow = true; posts.frustumCulled = glass.frustumCulled = false;
  const cloud = new BufferGeometry(); cloud.setAttribute('position', new BufferAttribute(places, 3)); cloud.setAttribute('aWhen', whenPoint); cloud.setAttribute('aOrder', new BufferAttribute(order, 1));
  const halo = new Points(cloud, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    vertexShader: WAVE + 'attribute float aWhen; uniform float uNow, uScale; varying float vOn; void main() { float age = uNow - aWhen, on = step(0.0, age); vOn = on * (1.0 + 2.2 * exp(-max(age, 0.0) * 4.5) + 2.6 * wave()); vec4 seen = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * seen; gl_Position.z -= 0.002 * gl_Position.w; gl_PointSize = on * (2.1 + 1.6 * exp(-max(age, 0.0) * 5.0)) * uScale * projectionMatrix[1][1] * 0.5 / max(0.1, -seen.z); }',
    fragmentShader: 'varying float vOn; uniform float uGlow; void main() { float d = length(gl_PointCoord - 0.5) * 2.0, a = max(0.0, 1.0 - d); gl_FragColor = vec4(vec3(1.0, 0.66, 0.22) * a * a * a * uGlow * vOn, 1.0); }'
  }));
  halo.frustumCulled = false;
  const poolAt = new InstancedMesh(new CircleGeometry(3.1, 28).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    vertexShader: 'attribute float aWhen; uniform float uNow; varying float vOn; varying vec2 vUv; void main() { vUv = uv; float age = uNow - aWhen; vOn = step(0.0, age) * (1.0 + 1.5 * exp(-max(age, 0.0) * 4.0)); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float vOn; varying vec2 vUv; uniform float uGlow; void main() { float a = max(0.0, 1.0 - length(vUv - 0.5) * 2.0); gl_FragColor = vec4(vec3(1.0, 0.62, 0.20) * a * a * 0.30 * uGlow * vOn, 1.0); }'
  }), LAMPS);
  poolAt.geometry.setAttribute('aWhen', when);
  for (let i = 0; i < LAMPS; i++) { const [x, , z] = lampAt(i + 1); poolAt.setMatrixAt(i, matrix.makeTranslation(x, 0.045, z)); }
  poolAt.frustumCulled = false;
  group.add(posts, glass, poolAt, halo);

  /* ---------------------------------------------------------------- the shots */
  const STEPS = 34, bat = new Vector3(CREASE[0] - 0.05, 0.55, CREASE[2] + 0.55), look = new ShaderMaterial({
    uniforms: { uNow: uniforms.uNow, uView: { value: [800, 600] } }, transparent: true, depthWrite: false, toneMapped: false, side: 2,
    vertexShader: `
      attribute vec3 next; attribute vec2 trait; attribute vec4 tint; uniform float uNow; uniform vec2 uView; varying vec4 vTint;
      void main() {
        vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0), b = projectionMatrix * modelViewMatrix * vec4(next, 1.0);
        vec2 along = (b.xy / b.w - a.xy / a.w) * uView; along = length(along) > 1e-5 ? normalize(along) : vec2(1.0, 0.0);
        float age = uNow - trait.x, on = step(0.0, age), fade = exp(-max(age, 0.0) * 2.1);
        float wide = clamp(tint.a * uView.y * projectionMatrix[1][1] * 0.5 / a.w, 1.1 * uView.y / 900.0, 6.5 * uView.y / 900.0) * (0.35 + 0.9 * exp(-max(age, 0.0) * 7.0));
        a.xy += vec2(-along.y, along.x) * trait.y * wide / uView * 2.0 * a.w * on;
        vTint = vec4(tint.rgb * (1.0 + 1.2 * exp(-max(age, 0.0) * 12.0)), on * fade * smoothstep(3.2, 1.2, age)); gl_Position = a;
      }`,
    fragmentShader: 'varying vec4 vTint; void main() { if (vTint.a < 0.012) discard; gl_FragColor = vec4(vTint.rgb, min(1.0, vTint.a * 1.15));\n#include <colorspace_fragment>\n}'
  });
  interface Innings { shots: Mesh; partner: Mesh; lamps: Float32Array }
  const innings = new Map<Timeline, Innings>();
  function inningsOf(timeline: Timeline): Innings {
    let one = innings.get(timeline);
    if (one) return one;
    const { balls, day } = timeline, many = balls.length * (STEPS + 1) * 2, at = new Float32Array(many * 3), next = new Float32Array(many * 3), trait = new Float32Array(many * 2), tint = new Float32Array(many * 4), index: number[] = [], lamps = new Float32Array(LAMPS).fill(1e6);
    const colours = { small: new Color('#fff3cf'), four: new Color('#58b4ff'), six: new Color('#ffc21f') };
    let n = 0;
    balls.forEach(({ at: start, runs, before }, b) => {
      for (let r = 0; r < runs; r++) lamps[before + r] = start + GROUND.ball * (0.55 + 0.4 * r / Math.max(1, runs));
      const [tx, , tz] = lampAt(before + Math.max(1, runs) / 2 + 0.5), big = !!day.split && runs >= 4, six = big && runs === 6, far = runs === 0 ? 0.22 : six ? 1.20 : 0.985, high = six ? 15.5 + (b % 3) * 2.2 : big ? 0.5 : 1.1 + (b % 4) * 0.55, seconds = GROUND.ball * (six ? 1.0 : 0.78);
      const path = (k: number): Point => [blend(bat.x, tx * far, k), Math.max(0.16, blend(bat.y, 0.16, k) + 4 * high * k * (1 - k)), blend(bat.z, tz * far, k)];
      const colour = six ? colours.six : big ? colours.four : colours.small, wide = six ? 0.24 : big ? 0.20 : 0.12;
      for (let s = 0; s <= STEPS; s++) {
        const k = s / STEPS, p = path(k), q = path(Math.min(1.02, k + 0.02));
        for (const edge of [-1, 1]) { at.set(p, n * 3); next.set(q, n * 3); trait.set([start + k * seconds, edge], n * 2); tint.set([colour.r, colour.g, colour.b, wide], n * 4); n++; }
        if (s < STEPS) index.push(n - 2, n - 1, n, n - 1, n + 1, n);
      }
    });
    const lines = new BufferGeometry();
    lines.setAttribute('position', new BufferAttribute(at, 3)); lines.setAttribute('next', new BufferAttribute(next, 3)); lines.setAttribute('trait', new BufferAttribute(trait, 2)); lines.setAttribute('tint', new BufferAttribute(tint, 4)); lines.setIndex(index);
    const shots = new Mesh(lines, look); shots.frustumCulled = false; shots.renderOrder = 3;
    const partner = join('lean', day.shirt.body, day.id === 'june' ? '#16285a' : '#0b5f66', '#16285a', 1.9, STUMPS - 1.5);
    group.add(shots);
    innings.set(timeline, one = { shots, partner, lamps });
    return one;
  }
  let current: Timeline | null = null;

  return {
    group,
    /** Draw the ground at a moment of the film. `night` is how dark it is. */
    play(timeline: Timeline, t: number, nafi: Nafi, night: number, low: number, width: number, height: number) {
      if (timeline !== current) {
        current = timeline;
        inningsOf(timeline);
        innings.forEach((one, key) => { one.shots.visible = key === timeline; });
        when.array.set(inningsOf(timeline).lamps); when.needsUpdate = true; whenPoint.array.set(when.array); whenPoint.needsUpdate = true;
      }
      const { balls, day, innings: [first, last] } = timeline, { runs, balls: faced } = scoreAt(timeline, t), here = t - timeline.scenes[2].from - 0.9;
      let n = 0;
      const partners = [...innings.entries()];
      for (const person of crew) {
        const other = partners.some(([key, one]) => one.partner === person && key !== timeline), k = clamp((here - n * 0.075) / 0.42);
        person.visible = k > 0 && !other;
        if (!other) n++;
        person.scale.setScalar(Math.max(0.001, 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2));
      }
      uniforms.uNow.value = t; uniforms.uScale.value = height; look.uniforms.uView.value = [width, height];
      // In full sun a lamp is only a yellow bulb. As the light goes, it begins to glow.
      uniforms.uGlow.value = blend(0.30, 1.0, clamp(low)); uniforms.uWave.value = day.runs >= LAMPS && t > last + 0.05 && t < last + 1.5 ? between(t, last + 0.05, last + 1.25) : -1; uniforms.uSoft.value = blend(0.72, 0.12, Math.max(night, clamp(low * 1.15 - 0.2)));
      score(runs, faced, day.notOut && t >= last ? '*' : '');

      /* The batter. */
      nafi.group.visible = here > 0.75;
      const hop = clamp((here - 0.75) / 0.42); nafi.group.scale.setScalar(Math.max(0.001, 1 + 2.4 * (hop - 1) ** 3 + 1.4 * (hop - 1) ** 2));
      nafi.group.position.set(GROUND_AT.x + CREASE[0], 0.03, GROUND_AT.z + CREASE[2]);
      const since = t - last;
      if (since < 0.9) {
        nafi.group.rotation.y = -Math.PI / 2;
        nafi.dress({ pads: true, gloves: true, lidOn: true });
        const i = Math.min(balls.length - 1, Math.floor((t - first) / GROUND.ball)), into = i < 0 ? 0 : t - balls[Math.max(0, i)].at;
        let stroke = READY;
        if (i >= 0 && t >= first) {
          // Bat up just before the ball, through it, and into the follow-through of that shot.
          const now = strokeFor((balls[i].before + balls[i].runs / 2) / LAMPS, balls[i].runs), k = clamp(into / GROUND.ball);
          const through = gently(k, 0.0, 0.42), again = i < balls.length - 1 ? gently(k, 0.62, 1.0) : gently(into, 0.55, 0.9) * 0;
          stroke = { body: between2(between2(LIFT.body, now.body, through), LIFT.body, again), blade: mix(mix(LIFT.blade, now.blade, through), LIFT.blade, again) };
        } else if (t > first - 0.45) { const k = gently(t, first - 0.45, first); stroke = { body: between2(READY.body, LIFT.body, k), blade: mix(READY.blade, LIFT.blade, k) }; }
        nafi.set(stroke.body);
        nafi.bat(new Vector3().copy(nafi.hands[0]).lerp(nafi.hands[1], 0.5), stroke.blade, [0.6, 0.1, 0.5]);
      } else {
        // The helmet comes off, the bat goes up, and then it comes down again.
        const late = day.runs < LAMPS ? 1.9 : 0, up = gently(since, 1.0 + late, 1.7 + late), down = late ? 0 : gently(since, 3.9, 4.8), k = up * (1 - down), sway = Math.sin(since * 2.4) * 0.03 * k;
        const quiet = pose({ hip: [0, 0.89, 0], left: [0.30, 0.95, 0.16], right: [-0.31, 0.90, 0.12], face: [0.1, 0.05], footLeft: [0.14, 0.07, 0.03], footRight: [-0.14, 0.07, -0.04] });
        const raised = pose({ hip: [0, 0.90, 0], chest: [0.02, 1.37, -0.03], left: [0.42, 1.20, 0.24], right: [-0.36 + sway, 1.90, 0.10], face: [-0.12, -0.20], footLeft: [0.16, 0.07, 0.03], footRight: [-0.16, 0.07, -0.05] });
        nafi.group.rotation.y = 1.16;
        nafi.dress({ pads: true, gloves: true, lidOn: false });
        nafi.set(between2(quiet, raised, k));
        nafi.bat(nafi.hands[1], mix([-0.12, -1, 0.18], [-0.20 + sway * 2, 1, 0.10], k), [0.2, 0, 1]);
      }
    },
  };
}
export type Field = ReturnType<typeof buildField>;
