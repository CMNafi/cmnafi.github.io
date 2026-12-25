/**
 * The circuit at night: road, kerbs, barriers, lights, stands, pits, race control, the antennas
 * and timing loops, and the factory that sits far away in the dark.
 *
 * Distances are in metres and match sim/track.ts. Most things are drawn as "instances", which
 * means one shape repeated many times for the price of one.
 */
import {
  AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide,
  Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, NearestFilter, Object3D, PlaneGeometry, Points,
  QuadraticBezierCurve3, RepeatWrapping, ShaderMaterial, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3
} from 'three';
import { TEAMS } from '../draw.ts';
import { HALF_WIDTH, place, smooth, track, turnBetween, wrap } from '../sim/track.ts';
import { LOOPS, PANELS } from '../sim/race.ts';
import { dot } from './car.ts';
import { merge, pipe, randomFrom, surface } from './shapes.ts';

const up = new Vector3(0, 1, 0);

/** Sideways positions of the pit lane, measured to the right of the main straight. */
export const PIT = { wall: 12.5, stand: 15.2, lane: 23, garage: 32, entry: track.length - 172, exit: 128 };

/** How far away the barriers stand. They move back in the corners and never fold over on the inside. */
const bends = smooth(track.curvature, 34 / track.step);
const cornerness = smooth(Float32Array.from(bends, k => Math.min(1, Math.abs(k) / 0.012)), 26 / track.step);
export function barrier(s: number, side: number) {
  const i = Math.round(wrap(s, track.length) / track.step) % track.count, k = bends[i], inside = Math.sign(k) === side;
  const away = 12 + 15 * cornerness[i];
  return inside ? Math.max(9.5, Math.min(away, 0.62 / Math.max(1e-4, Math.abs(k)))) : away;
}

/** A strip along the road between two sideways positions. */
export function strip(a: (s: number) => number, b: (s: number) => number, height: number, { from = 0, to = track.length, every = 3, repeat = 1 }: { from?: number; to?: number; every?: number; repeat?: number } = {}) {
  const steps = Math.max(2, Math.ceil((to - from) / every)), positions = new Float32Array((steps + 1) * 6), uvs = new Float32Array((steps + 1) * 4), index: number[] = [];
  const middle = (from + to) / 2, outward = b(middle) > a(middle);   // keeps the top side facing up
  for (let i = 0; i <= steps; i++) {
    const s = from + (to - from) * i / steps, p = place(s, a(s)), q = place(s, b(s));
    positions.set([p.x, height, p.z, q.x, height, q.z], i * 6);
    uvs.set([0, s / repeat, 1, s / repeat], i * 4);
    if (i < steps) { const n = i * 2; index.push(...(outward ? [n, n + 1, n + 2, n + 1, n + 3, n + 2] : [n, n + 2, n + 1, n + 1, n + 2, n + 3])); }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(positions.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

/** A low wall that follows the road. Its front always faces the road, so its boards read the right way round. */
function wall(offset: (s: number) => number, bottom: number, top: number, from = 0, to = track.length, reading = 1, every = 6) {
  const steps = Math.ceil((to - from) / every), positions = new Float32Array((steps + 1) * 6), uvs = new Float32Array((steps + 1) * 4), index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const s = from + (to - from) * i / steps, p = place(s, offset(s));
    positions.set([p.x, bottom, p.z, p.x, top, p.z], i * 6);
    uvs.set([reading * s / 24, 0, reading * s / 24, 1], i * 4);
    if (i < steps) { const n = i * 2; index.push(...(reading < 0 ? [n, n + 1, n + 2, n + 1, n + 3, n + 2] : [n, n + 2, n + 1, n + 1, n + 2, n + 3])); }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A picture drawn here, instead of loaded from a file. */
export function canvasTexture(width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void, repeat = false) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

export const matte = (color: string, extra = {}) => new MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.05, ...extra });
/** Something that shines by itself. A strength above 1 makes it glow. */
export const lit = (color: string, strength = 1) => new MeshBasicMaterial({ color: new Color(color).multiplyScalar(strength), toneMapped: false });

/** A small person: enough to read as someone working, not anyone in particular. */
function person() {
  const jacket = '#1b3a80', trim = '#ffcf31', skin = '#b98d72';
  const arm = (side: number) => pipe([[side * 0.215, 0.615, -0.005], [side * 0.262, 0.50, 0.03], [side * 0.255, 0.385, 0.13], [side * 0.17, 0.375, 0.36]], 0.052, 16, 8);
  const torso = surface((u, v) => {
    // Waist at the bottom, shoulders near the top, closing in to the neck.
    const rise = u < 0.86 ? u / 0.86 : 1, close = u < 0.80 ? 1 : Math.sqrt(Math.max(0, 1 - ((u - 0.80) / 0.20) ** 2)), wide = (0.150 + 0.085 * Math.sin(Math.min(1, rise * 1.05) * Math.PI / 2)) * (0.32 + 0.68 * close);
    return [Math.cos(v * Math.PI * 2) * wide, 0.20 + u * 0.50, Math.sin(v * Math.PI * 2) * wide * 0.56 - 0.012 * u];
  }, 20, 20);
  const parts: [BufferGeometry, string][] = [
    [torso, jacket], [arm(1), jacket], [arm(-1), jacket],
    [new SphereGeometry(0.045, 10, 8).translate(0.165, 0.375, 0.39), skin], [new SphereGeometry(0.045, 10, 8).translate(-0.165, 0.375, 0.39), skin],
    [new BoxGeometry(0.27, 0.03, 0.012).translate(0, 0.52, -0.134), trim],
    [new CylinderGeometry(0.05, 0.062, 0.10, 10).translate(0, 0.715, -0.005), skin],
    [new SphereGeometry(0.118, 18, 14).scale(0.88, 1.10, 1).translate(0, 0.845, 0.01), skin],
    [new SphereGeometry(0.124, 18, 12, 0, Math.PI * 2, 0, 1.62).scale(0.90, 1.06, 1.03).translate(0, 0.852, 0.0), '#0a142c'],
    [new TorusGeometry(0.122, 0.013, 6, 18, Math.PI).translate(0, 0.855, 0.005), '#dfe8fa'],
    [new SphereGeometry(0.042, 10, 8).scale(0.55, 1.05, 0.9).translate(0.114, 0.835, 0.01), '#dfe8fa'],
    [new SphereGeometry(0.042, 10, 8).scale(0.55, 1.05, 0.9).translate(-0.114, 0.835, 0.01), '#dfe8fa'],
    [new CylinderGeometry(0.20, 0.17, 0.07, 18).translate(0, 0.17, 0), '#0b1428'], [new CylinderGeometry(0.03, 0.03, 0.34, 8).translate(0, 0, 0), '#3d568c']
  ];
  return merge(parts.map(([shape, colour]) => tinted(shape, colour)));
}

/** Give a shape one flat colour, stored on its corners, so differently coloured parts can be merged. */
export function tinted(shape: BufferGeometry, colour: string) {
  const c = new Color(colour), count = shape.getAttribute('position').count, colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colours.set([c.r, c.g, c.b], i * 3);
  const out = new BufferGeometry(), index = shape.getIndex();
  out.setAttribute('position', shape.getAttribute('position'));
  out.setAttribute('normal', shape.getAttribute('normal'));
  out.setAttribute('color', new BufferAttribute(colours, 3));
  out.setIndex(index ? Array.from(index.array as ArrayLike<number>) : Array.from({ length: count }, (_, i) => i));
  return out;
}

/** A light car for the rest of the field. It is only ever seen small or in passing. */
export function simpleCar() {
  const dark = '#0c1018', body = '#ffffff';
  const tyre = (x: number, z: number, w: number) => tinted(new CylinderGeometry(0.355, 0.355, w, 18).rotateX(Math.PI / 2).translate(x, 0.355, z), dark);
  return merge([
    tinted(new BoxGeometry(2.6, 0.30, 0.52).translate(-0.4, 0.42, 0), body), tinted(new CylinderGeometry(0.06, 0.24, 2.1, 10).rotateZ(-Math.PI / 2).scale(1, 0.75, 1).translate(1.75, 0.36, 0), body),
    tinted(new BoxGeometry(1.6, 0.34, 1.36).translate(-0.5, 0.36, 0), body), tinted(new CylinderGeometry(0.10, 0.20, 1.5, 10).rotateZ(Math.PI / 2).translate(-1.05, 0.72, 0), body),
    tinted(new BoxGeometry(2.6, 0.04, 1.44).translate(-0.3, 0.09, 0), dark), tinted(new BoxGeometry(0.40, 0.04, 1.8).translate(2.45, 0.12, 0), body), tinted(new BoxGeometry(0.34, 0.12, 1.0).translate(-2.2, 0.90, 0), body),
    tinted(new SphereGeometry(0.13, 10, 8).translate(0, 0.78, 0), '#dfe8ff'),
    tyre(1.7, 0.80, 0.28), tyre(1.7, -0.80, 0.28), tyre(-1.7, 0.755, 0.375), tyre(-1.7, -0.755, 0.375)
  ]);
}

/**
 * `without` lists grandstands to leave out, by the corner they stand at (0 is the main straight).
 * `unseen` lists floodlights that light the road but do not show their mast, counted from the line.
 */
export function buildWorld({ detail = 1, without = [], unseen = [] }: { detail?: number; without?: number[]; unseen?: number[] } = {}) {
  const group = new Group(), random = randomFrom(2026), spot = new Object3D();
  const add = <T extends Object3D>(object: T, parent: Object3D = group) => { parent.add(object); return object; };
  /** Put an object beside the road, facing across it. */
  const stand = (s: number, right: number, y = 0, object: Object3D = spot) => {
    const p = place(s, right);
    object.position.set(p.x, y, p.z);
    object.rotation.set(0, -p.heading, 0);
    object.updateMatrix();
    return object;
  };

  /* ---------------------------------------------------------------- ground and road */
  const ground = new Mesh(new PlaneGeometry(5200, 5200), new ShaderMaterial({
    uniforms: { uNear: { value: new Color('#0c1937') }, uFar: { value: new Color('#060d1e') }, uLine: { value: new Color('#5b93e0') }, uGrid: { value: 1 } },
    vertexShader: 'varying vec3 vPlace; void main(){ vec4 p = modelMatrix * vec4(position,1.0); vPlace = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `
      varying vec3 vPlace; uniform vec3 uNear, uFar, uLine; uniform float uGrid;
      float lines(float size, float width) {
        vec2 at = vPlace.xz / size, wide = fwidth(at), near = abs(fract(at - 0.5) - 0.5) / max(wide, vec2(1e-5));
        return (1.0 - min(min(near.x, near.y) / width, 1.0)) * (1.0 - smoothstep(0.12, 0.5, max(wide.x, wide.y)));
      }
      void main() {
        float far = length(vPlace.xz * vec2(0.8, 1.15));
        vec3 colour = mix(uNear, uFar, smoothstep(180.0, 1150.0, far));
        colour += uLine * (lines(60.0, 1.2) * 0.075 + lines(12.0, 1.0) * 0.022) * uGrid * (1.0 - smoothstep(500.0, 1700.0, far));
        gl_FragColor = vec4(colour, 1.0);
        #include <colorspace_fragment>
      }`
  }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  add(ground);

  /* Floodlights stand on the outside of the lap. Each one lights a pool of road, worked out once and stored in the road itself. */
  const pitSide = (s: number) => { const w = wrap(s, track.length); return w > PIT.entry - 6 || w < PIT.exit + 6; };
  const masts: { s: number; side: number; x: number; z: number }[] = [];
  for (let s = 40; s < track.length; s += 118) {
    const k = bends[Math.round(s / track.step) % track.count], side = k > 0.001 ? -1 : k < -0.001 ? 1 : -1;
    if (!(side > 0 && pitSide(s))) masts.push({ s, side, ...place(s, side * 2) });
  }
  const lightUp = (geometry: BufferGeometry, dark = 0.42, bright = 1.15) => {
    const at = geometry.getAttribute('position'), colours = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) {
      let glow = 0;
      for (const mast of masts) { const d = ((at.getX(i) - mast.x) ** 2 + (at.getZ(i) - mast.z) ** 2) / 1500; if (d < 6) glow += Math.exp(-d); }
      const light = dark + bright * Math.min(1.1, glow);
      colours.set([light * 0.94, light * 0.98, light * 1.06], i * 3);
    }
    geometry.setAttribute('color', new BufferAttribute(colours, 3));
    return geometry;
  };

  const stripes = canvasTexture(64, 64, pen => {
    pen.fillStyle = '#12244a'; pen.fillRect(0, 0, 64, 64);
    pen.strokeStyle = '#172e5e'; pen.lineWidth = 9;
    for (let i = -64; i < 128; i += 32) { pen.beginPath(); pen.moveTo(i, 70); pen.lineTo(i + 76, -6); pen.stroke(); }
  }, true);
  const apron = matte('#ffffff', { map: stripes, roughness: 0.95, vertexColors: true, side: DoubleSide });
  for (const side of [1, -1]) {
    const run = strip(() => side * HALF_WIDTH, s => side * barrier(s, side), -0.02, { every: 5, repeat: 7 });
    const uv = run.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 2.6);
    add(new Mesh(lightUp(run, 0.5, 0.75), apron));
  }
  const stones = randomFrom(77), tarmac = canvasTexture(512, 512, pen => {
    // Asphalt from close by: small stones, a few darker patches, and the seam between two laid strips.
    pen.fillStyle = '#2b303b'; pen.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26; i++) {
      const r = 26 + stones() * 62, x = r + stones() * (512 - r * 2), y = r + stones() * (512 - r * 2), patch = pen.createRadialGradient(x, y, 0, x, y, r);
      patch.addColorStop(0, i % 3 ? 'rgba(6,9,18,.30)' : 'rgba(150,170,205,.07)'); patch.addColorStop(1, 'rgba(6,9,18,0)');
      pen.fillStyle = patch; pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const image = pen.getImageData(0, 0, 512, 512), { data } = image;
    for (let i = 0; i < data.length; i += 4) { const speck = (stones() + stones() - 1) * 13 + (stones() < 0.006 ? 24 : 0) - (stones() < 0.02 ? 12 : 0); data[i] += speck; data[i + 1] += speck; data[i + 2] += speck * 1.08; }
    pen.putImageData(image, 0, 0);
    pen.fillStyle = 'rgba(5,8,16,.55)'; pen.fillRect(0, 0, 3, 512);
  }, true);
  const asphalt = matte('#ffffff', { map: tarmac, roughness: 0.78, side: DoubleSide, vertexColors: true });
  const road = strip(() => -HALF_WIDTH, () => HALF_WIDTH, 0, { every: 3, repeat: HALF_WIDTH }), roadAcross = road.getAttribute('uv');
  for (let i = 0; i < roadAcross.count; i++) roadAcross.setX(i, roadAcross.getX(i) * 2);
  add(new Mesh(lightUp(road), asphalt));
  const line = (s: number) => track.line[Math.round(wrap(s, track.length) / track.step) % track.count];
  const rubber = canvasTexture(64, 4, pen => {
    const fade = pen.createLinearGradient(0, 0, 64, 0);
    [[0, 0], [0.25, 0.55], [0.5, 0.35], [0.75, 0.55], [1, 0]].forEach(([at, alpha]) => fade.addColorStop(at, `rgba(5,8,16,${alpha})`));
    pen.fillStyle = fade; pen.fillRect(0, 0, 64, 4);
  });
  add(new Mesh(strip(s => line(s) - 1.5, s => line(s) + 1.5, 0.006, { every: 4 }), new MeshBasicMaterial({ map: rubber, transparent: true, depthWrite: false, side: DoubleSide })));
  const whiteLine = lit('#c5d6f7', 0.5);
  whiteLine.side = DoubleSide;
  const edgeLine = whiteLine.clone();
  edgeLine.vertexColors = true;
  add(new Mesh(lightUp(merge([1, -1].map(side => strip(() => side * (HALF_WIDTH - 0.2), () => side * HALF_WIDTH, 0.012, { every: 4 }))), 0.55, 0.95), edgeLine));

  /* Kerbs wherever the road bends */
  const kerbPaint = canvasTexture(2, 2, pen => { pen.fillStyle = '#e42343'; pen.fillRect(0, 0, 2, 1); pen.fillStyle = '#e9f0ff'; pen.fillRect(0, 1, 2, 1); }, true);
  kerbPaint.magFilter = NearestFilter;
  const kerbs: BufferGeometry[] = [];
  let start = -1;
  for (let i = 0; i <= track.count; i++) {
    const bent = i < track.count && Math.abs(bends[i]) > 0.0055;
    if (bent && start < 0) start = i;
    else if (!bent && start >= 0) {
      if ((i - start) * track.step > 14) for (const side of [1, -1]) {
        const from = start * track.step, to = i * track.step, taper = (s: number) => Math.min(1, (s - from) / 7, (to - s) / 7);
        kerbs.push(strip(() => side * HALF_WIDTH, s => side * (HALF_WIDTH + 1.15 * Math.max(0.02, taper(s))), 0.03, { from, to, every: 1.4, repeat: 3.2 }));
      }
      start = -1;
    }
  }
  add(new Mesh(lightUp(merge(kerbs), 0.34, 0.6), new MeshStandardMaterial({ map: kerbPaint, roughness: 0.7, side: DoubleSide, vertexColors: true })));

  /* Start line and grid boxes */
  const chequer = canvasTexture(4, 32, pen => { for (let x = 0; x < 4; x++) for (let y = 0; y < 32; y++) { pen.fillStyle = (x + y) % 2 ? '#eef4ff' : '#0a0f1c'; pen.fillRect(x, y, 1, 1); } });
  chequer.magFilter = NearestFilter;
  const finish = add(new Mesh(new PlaneGeometry(1.9, HALF_WIDTH * 2).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: chequer })));
  stand(0, 0, 0.018, finish);
  const box = new PlaneGeometry(0.22, 2.7).rotateX(-Math.PI / 2), boxes = new InstancedMesh(box, whiteLine, 20);
  for (let i = 0; i < 20; i++) boxes.setMatrixAt(i, stand(-9 - i * 8, i % 2 ? 3 : -3, 0.016).matrix);
  add(boxes);

  /* ---------------------------------------------------------------- barriers and lights */
  const boards = canvasTexture(512, 32, pen => {
    pen.fillStyle = '#0d1b3a'; pen.fillRect(0, 0, 512, 32);
    pen.fillStyle = '#dbe7ff'; pen.fillRect(0, 0, 512, 3);
    [['#f02642', 40], ['#ffc928', 62], ['#2f82ff', 78]].forEach(([colour, x]) => { pen.fillStyle = colour as string; pen.beginPath(); pen.moveTo(+x, 32); pen.lineTo(+x + 16, 3); pen.lineTo(+x + 28, 3); pen.lineTo(+x + 12, 32); pen.fill(); });
    pen.fillStyle = '#1a3468'; pen.fillRect(256, 3, 256, 29);
    pen.fillStyle = '#eaf1ff'; pen.font = 'italic 900 21px "Arial Black", system-ui, sans-serif'; pen.textBaseline = 'middle'; pen.fillText('LEARN THE ROOM', 280, 19);
  }, true);
  const boardLook = new MeshStandardMaterial({ map: boards, roughness: 0.7, emissive: '#ffffff', emissiveMap: boards, emissiveIntensity: 0.22 }), boardBack = matte('#15274c', { side: BackSide });
  // The barrier on the right leaves a gap where the pits are.
  const fences = merge([wall(s => -barrier(s, -1), 0, 1.15), wall(s => barrier(s, 1), 0, 1.15, PIT.exit + 8, PIT.entry - 8, -1)]);
  add(new Mesh(fences, boardLook)); add(new Mesh(fences, boardBack));

  const poles = new InstancedMesh(new CylinderGeometry(0.16, 0.26, 21, 6).translate(0, 10.5, 0), matte('#24365c'), masts.length);
  const heads = new InstancedMesh(new BoxGeometry(5.2, 1.5, 0.4), lit('#e9f2ff', 2.2), masts.length);
  const flares = new Float32Array(masts.length * 3), flareTint = new Float32Array(masts.length * 3).fill(1);
  masts.forEach(({ s, side }, i) => {
    const off = side * (barrier(s, side) + 5), down = unseen.includes(i) ? -400 : 0;
    poles.setMatrixAt(i, stand(s, off, down).matrix);
    stand(s, off, 21 + down);
    spot.rotateX(side * 0.5);
    spot.updateMatrix();
    heads.setMatrixAt(i, spot.matrix);
    flares.set([spot.position.x, 21 + down, spot.position.z], i * 3);
  });
  add(poles); add(heads);
  const flareShape = new BufferGeometry();
  flareShape.setAttribute('position', new BufferAttribute(flares, 3));
  flareShape.setAttribute('color', new BufferAttribute(flareTint, 3));
  const flareLook = dot(11, false, 1.5);
  flareLook.uniforms.uOpacity.value = 0.5;
  const flare = add(new Points(flareShape, flareLook));
  flare.frustumCulled = false;

  /* ---------------------------------------------------------------- stands and crowd */
  const stands = [
    { at: 0, s: track.length - 60, side: -1, length: 230 }, { at: 5, s: track.cornerAt[4].from - 62, side: -1, length: 92 }, { at: 5, s: track.cornerAt[4].from + 72, side: -1, length: 84 },
    { at: 1, s: track.cornerAt[0].from - 60, side: -1, length: 70 }, { at: 7, s: track.cornerAt[6].from + 60, side: -1, length: 60 }, { at: 2, s: track.cornerAt[1].from - 40, side: -1, length: 80 }, { at: 9, s: track.cornerAt[8].from - 90, side: 1, length: 70 }
  ].filter(stand => !without.includes(stand.at));
  const tiers: BufferGeometry[] = [], roofs: BufferGeometry[] = [], strips: BufferGeometry[] = [], seats: number[] = [], seatTint: number[] = [];
  const crowd = [new Color('#dce8ff'), new Color('#6ea4f0'), new Color('#ffcf31'), new Color('#ff5468'), new Color('#2f5fb8')];
  for (const { s, side, length } of stands) {
    const off = side * (barrier(s, side) + 9), place3 = stand(s, off).matrix.clone();
    const local = (shape: BufferGeometry) => shape.applyMatrix4(place3);
    for (let t = 0; t < 6; t++) tiers.push(local(new BoxGeometry(length, 1.25, 2.4).translate(0, 1.6 + t * 1.25, side * (t * 2.2 + 1))));
    roofs.push(local(new BoxGeometry(length + 6, 0.35, 15).rotateX(side * -0.07).translate(0, 14.4, side * 7)), local(new BoxGeometry(length, 11, 0.5).translate(0, 6.5, side * 14.4)));
    strips.push(local(new BoxGeometry(length + 6, 0.18, 0.18).translate(0, 14.0, side * -0.6)));
    const people = Math.round(length * 5.2 * detail), v = new Vector3();
    for (let i = 0; i < people; i++) {
      const t = Math.floor(random() * 6);
      v.set((random() - 0.5) * length, 2.75 + t * 1.25 + random() * 0.4, side * (t * 2.2 + 0.7 + random() * 0.8)).applyMatrix4(place3);
      const c = crowd[random() < 0.46 ? 0 : random() < 0.5 ? 1 : random() < 0.42 ? 2 : random() < 0.5 ? 3 : 4], dim = 0.25 + random() * 0.5;
      seats.push(v.x, v.y, v.z);
      seatTint.push(c.r * dim, c.g * dim, c.b * dim);
    }
  }
  add(new Mesh(merge(tiers), matte('#13244a')));
  add(new Mesh(merge(roofs), matte('#1a3061')));
  add(new Mesh(merge(strips), lit('#9cc4ff', 1.4)));
  const crowdShape = new BufferGeometry();
  crowdShape.setAttribute('position', new BufferAttribute(new Float32Array(seats), 3));
  crowdShape.setAttribute('color', new BufferAttribute(new Float32Array(seatTint), 3));
  crowdShape.setAttribute('seed', new BufferAttribute(new Float32Array(seats.length / 3).map(() => random()), 1));
  const crowdLook = dot(0.62, true, 1);
  const people = add(new Points(crowdShape, crowdLook));
  people.frustumCulled = false;

  /* ---------------------------------------------------------------- pits */
  const pits = add(new Group());
  const centreS = track.length - 14, buildingLength = 236;
  add(new Mesh(strip(() => PIT.wall + 0.6, () => PIT.garage, 0.004, { from: PIT.entry - track.length + 26, to: PIT.exit - 24, every: 6 }), matte('#141924', { side: DoubleSide })), pits);
  const lane = (s: number) => { const w = s < 0 ? s + track.length : s, into = Math.min(1, Math.max(0, (w - PIT.entry) / 46)), out = Math.min(1, Math.max(0, (PIT.exit - w) / 46)); const t = w > PIT.entry ? into : w < PIT.exit ? out : 0; return PIT.lane * t * t * (3 - 2 * t); };
  add(new Mesh(lightUp(strip(s => lane(s) - 3.2, s => lane(s) + 3.2, 0.008, { from: PIT.entry - track.length, to: PIT.exit, every: 4, repeat: 6.4 })), asphalt), pits);
  add(new Mesh(merge([-3.2, 3.0].map(d => strip(s => lane(s) + d, s => lane(s) + d + 0.18, 0.014, { from: PIT.entry - track.length + 40, to: PIT.exit - 40, every: 6 }))), lit('#ffcf31', 0.65)), pits).material.side = DoubleSide;
  const pitWall = wall(() => PIT.wall, 0, 1.05, PIT.entry - track.length + 40, PIT.exit - 44, -1);
  add(new Mesh(pitWall, boardLook), pits); add(new Mesh(pitWall, boardBack), pits);

  const building = add(new Group(), pits);
  stand(centreS, PIT.garage, 0, building);
  const shellLook = matte('#152850'), bays = 12, bayWidth = buildingLength / bays;
  building.add(new Mesh(merge([
    new BoxGeometry(buildingLength, 4.4, 17).translate(0, 7.0, 9), new BoxGeometry(buildingLength + 8, 0.5, 21).translate(0, 9.5, 7.5), new BoxGeometry(buildingLength, 5, 0.6).translate(0, 2.5, 17.4),
    ...Array.from({ length: bays + 1 }, (_, i) => new BoxGeometry(1.5, 5, 17).translate(-buildingLength / 2 + i * bayWidth, 2.5, 9))
  ].map(shape => tinted(shape, '#152850'))), shellLook));
  const inside = canvasTexture(128, 64, pen => {
    const light = pen.createLinearGradient(0, 0, 0, 64); light.addColorStop(0, '#dcebff'); light.addColorStop(0.2, '#7ba6e6'); light.addColorStop(1, '#1b3568');
    pen.fillStyle = light; pen.fillRect(0, 0, 128, 64);
    pen.fillStyle = '#0c1a38'; for (const [x, w, h] of [[8, 16, 30], [27, 10, 22], [92, 26, 26], [44, 42, 9]]) pen.fillRect(x, 64 - h, w, h);
    pen.fillStyle = '#f2f7ff'; pen.fillRect(10, 5, 108, 3);
  });
  const doors = new InstancedMesh(new PlaneGeometry(bayWidth - 1.6, 4.9).rotateY(Math.PI).translate(0, 2.45, 7), new MeshBasicMaterial({ map: inside }), bays);
  const accents = ['#8fb4ee', '#9fc0f2', '#7ba0dd', '#a7c4f0'].map(c => new Color(c)), ours = 6;
  for (let i = 0; i < bays; i++) { doors.setMatrixAt(i, new Matrix4().makeTranslation(-buildingLength / 2 + (i + 0.5) * bayWidth, 0, 0)); doors.setColorAt(i, i === ours ? new Color('#ffffff') : accents[i % 4].clone().multiplyScalar(0.55)); }
  building.add(doors);
  const oursX = -buildingLength / 2 + (ours + 0.5) * bayWidth;
  building.add(new Mesh(new BoxGeometry(buildingLength + 8, 0.16, 0.16).translate(0, 9.2, -2.9), lit('#8fbcff', 1.6)));
  building.add(new Mesh(merge([new BoxGeometry(bayWidth - 1.5, 0.28, 0.25).translate(oursX, 5.15, 0.2)].map(s => tinted(s, '#ffcf31'))), lit('#ffcf31', 1.6)));
  const windows = canvasTexture(256, 16, pen => { pen.fillStyle = '#0d1d3f'; pen.fillRect(0, 0, 256, 16); for (let i = 0; i < 32; i++) { pen.fillStyle = random() < 0.6 ? '#ffe9b0' : '#6f9be0'; pen.globalAlpha = 0.35 + random() * 0.6; pen.fillRect(i * 8 + 1, 3, 6, 10); } });
  building.add(new Mesh(new PlaneGeometry(buildingLength - 2, 2.4).rotateY(Math.PI).translate(0, 7.3, 0.35), new MeshBasicMaterial({ map: windows })));

  /* The pit wall stand: six people, their screens, and the track behind them */
  const garage = new Vector3(oursX, 0, 0).applyMatrix4(building.matrix), standS = centreS + oursX;
  const post = add(new Group(), pits);
  stand(standS, PIT.stand, 0, post);
  const frame = matte('#1b3263', { roughness: 0.6, metalness: 0.3 });
  post.add(new Mesh(merge([
    new BoxGeometry(6.4, 0.35, 2.2).translate(0, 0.30, 0.1), new BoxGeometry(6.6, 0.12, 2.7).translate(0, 3.1, -0.1), new BoxGeometry(0.12, 2.9, 0.12).translate(-3.1, 1.6, -1.0), new BoxGeometry(0.12, 2.9, 0.12).translate(3.1, 1.6, -1.0),
    new BoxGeometry(6.2, 0.07, 0.62).translate(0, 1.16, -0.62), new BoxGeometry(6.2, 0.5, 0.05).translate(0, 0.85, -0.92)
  ].map(shape => tinted(shape, '#1b3263'))), frame));
  post.add(new Mesh(new BoxGeometry(6.6, 0.022, 0.022).translate(0, 3.03, 1.2), lit('#ffcf31', 1.1)));
  post.add(new Mesh(new BoxGeometry(6.2, 0.04, 0.04).translate(0, 3.0, -0.9), lit('#cfe1ff', 1.8)));
  const figure = person(), skin = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  const crew = new InstancedMesh(figure, skin, 5);
  for (let i = 0; i < 5; i++) { spot.position.set(-2.44 + i * 1.22, 0.62, 0.28); spot.rotation.set(-0.05, Math.PI + (random() - 0.5) * 0.5, 0); spot.updateMatrix(); crew.setMatrixAt(i, spot.matrix); }
  post.add(crew);
  /** Screens share one picture each: 0 the traces, 1 the map, 2 the tyres. The page paints them. */
  const screens = Array.from({ length: 3 }, () => { const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 288; const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace; return { canvas, texture, look: new MeshBasicMaterial({ map: texture, toneMapped: false }) }; });
  // The middle of the top row stays empty, so you can see the cars go past.
  for (let i = 0; i < 5; i++) for (let row = 0; row < 2; row++) {
    if (row && i > 0 && i < 4) continue;
    const face = new Mesh(new PlaneGeometry(1.06, 0.6), screens[(i + row * 2) % 3].look);
    face.position.set(-2.44 + i * 1.22, 1.62 + row * 0.66, -0.80);
    face.rotation.x = row ? 0.10 : -0.10;
    post.add(face);
    const back = new Mesh(new BoxGeometry(1.12, 0.66, 0.05), frame);
    back.position.copy(face.position).add(new Vector3(0, 0, -0.035));
    back.rotation.copy(face.rotation);
    post.add(back);
  }

  /* Race control: a taller block at the far end of the pits */
  const tower = add(new Group(), pits);
  stand(PIT.exit - 6, PIT.garage + 9, 0, tower);
  tower.add(new Mesh(merge([new BoxGeometry(26, 15, 18).translate(0, 7.5, 0), new BoxGeometry(30, 0.6, 22).translate(0, 15.2, 0), new BoxGeometry(18, 5, 12).translate(0, 18, 0)].map(s => tinted(s, '#17305f'))), matte('#17305f')));
  tower.add(new Mesh(new PlaneGeometry(24.5, 3.4).rotateY(Math.PI).translate(0, 11.6, -9.05), new MeshBasicMaterial({ map: windows, color: '#ffffff' })));
  tower.add(new Mesh(merge([new BoxGeometry(30, 0.2, 0.2).translate(0, 14.8, -10.9), new BoxGeometry(18.2, 0.2, 0.2).translate(0, 20.4, -6)].map(s => tinted(s, '#ff4a62'))), lit('#ff4a62', 1.7)));
  const towerTop = new Vector3(0, 21, 0).applyMatrix4(tower.matrix);

  /* Television trucks and dishes at the other end */
  const trucks = add(new Group(), pits);
  stand(PIT.entry + 34, PIT.garage + 15, 0, trucks);
  const dish = (x: number, size: number) => { const d = new SphereGeometry(size, 18, 8, 0, Math.PI * 2, 0, 0.95).rotateX(Math.PI).rotateZ(0.6).rotateY(0.7); return d.translate(x, size + 3.4, -7); };
  trucks.add(new Mesh(merge([0, 1, 2].flatMap(i => [tinted(new BoxGeometry(12, 3.6, 3).translate(-4, 2.2, i * 5), '#c9d8f2'), tinted(new BoxGeometry(12, 0.35, 3.05).translate(-4, 1.2, i * 5), '#e42343')])), new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })));
  trucks.add(new Mesh(merge([dish(-8, 1.7), dish(-2, 2.2), dish(4.5, 1.7)].map(s => tinted(s, '#dfe9fb'))), new MeshStandardMaterial({ color: '#dfe9fb', roughness: 0.5, side: DoubleSide })));
  const uplink = new Vector3(-2, 6, -7).applyMatrix4(trucks.matrix);

  /* ---------------------------------------------------------------- data gear: antennas, loops, light panels */
  /* One antenna at the end of each straight, where a driver sees it dead ahead, and more wherever the gap would be long. */
  const antenna = (s: number, side: number) => { const p = place(s, side * (barrier(s, side) + 2.2)); return { s: wrap(s, track.length), top: new Vector3(p.x, 13.2, p.z) }; };
  const ends = track.cornerAt.map(({ from }) => {
    const eye = place(from - 90, 0), off = ({ top }: { top: Vector3 }) => Math.abs(turnBetween(eye.heading, Math.atan2(top.z - eye.z, top.x - eye.x)));
    const spots = Array.from({ length: 70 }, (_, i) => from - 30 + i * 2).flatMap(s => pitSide(s) ? [antenna(s, -1)] : [antenna(s, -1), antenna(s, 1)]);
    return spots.reduce((best, next) => off(next) < off(best) ? next : best);
  }).sort((p, q) => p.s - q.s);
  const antennas = ends.flatMap((end, i) => {
    const gap = wrap(ends[(i + 1) % ends.length].s - end.s, track.length), parts = Math.ceil(gap / 300);
    return [end, ...Array.from({ length: parts - 1 }, (_, j) => antenna(end.s + gap * (j + 1) / parts, -1))];
  });
  const mastShape = merge([
    tinted(new CylinderGeometry(0.10, 0.20, 13, 6).translate(0, 6.5, 0), '#5d78ad'), tinted(new CylinderGeometry(0.34, 0.34, 1.5, 12).translate(0, 13.2, 0), '#e6eeff'), tinted(new CylinderGeometry(0.7, 0.7, 0.10, 16).translate(0, 12.2, 0), '#5d78ad')
  ]);
  /* In a group of their own, because Explore leaves them out. */
  const aerials = add(new Group());
  const mastMesh = add(new InstancedMesh(mastShape, new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3, emissive: '#223a66', emissiveIntensity: 0.6 }), antennas.length), aerials);
  const rings = add(new InstancedMesh(new TorusGeometry(0.95, 0.07, 6, 28).rotateX(Math.PI / 2), new MeshBasicMaterial({ toneMapped: false }), antennas.length), aerials);
  antennas.forEach((antenna, i) => {
    spot.position.set(antenna.top.x, 0, antenna.top.z); spot.rotation.set(0, 0, 0); spot.updateMatrix();
    mastMesh.setMatrixAt(i, spot.matrix);
    spot.position.y = 13.2; spot.updateMatrix();
    rings.setMatrixAt(i, spot.matrix);
    rings.setColorAt(i, new Color('#2f82ff'));
  });

  const loopShape = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const loops = add(new InstancedMesh(loopShape, new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), LOOPS));
  loops.renderOrder = 3;
  const loopAt = Array.from({ length: LOOPS }, (_, i) => i / LOOPS * track.length);
  const layLoops = (along: number, across: number) => {
    loopAt.forEach((s, i) => { stand(s, 0, 0.05); spot.scale.set(along, 1, across); spot.updateMatrix(); loops.setMatrixAt(i, spot.matrix); });
    spot.scale.set(1, 1, 1);
    loops.instanceMatrix.needsUpdate = true;
  };
  layLoops(0.4, HALF_WIDTH * 2);
  loopAt.forEach((_, i) => loops.setColorAt(i, new Color('#1c4c96')));

  const panelAt = Array.from({ length: PANELS }, (_, i) => (i + 0.02) / PANELS * track.length);
  const panelPosts = add(new InstancedMesh(new CylinderGeometry(0.06, 0.06, 2.6, 6).translate(0, 1.3, 0), matte('#3a5388'), PANELS));
  const panelFaces = add(new InstancedMesh(new BoxGeometry(0.16, 1.0, 1.3), new MeshBasicMaterial({ toneMapped: false }), PANELS));
  const panelPlaces = new Float32Array(PANELS * 3), panelTint = new Float32Array(PANELS * 3);
  panelAt.forEach((s, i) => {
    const off = -(barrier(s, -1) - 1.4);
    panelPosts.setMatrixAt(i, stand(s, off).matrix);
    panelFaces.setMatrixAt(i, stand(s, off, 3).matrix);
    panelFaces.setColorAt(i, new Color('#12213f'));
    panelPlaces.set([spot.position.x, 5, spot.position.z], i * 3);
  });
  const panelShape = new BufferGeometry();
  panelShape.setAttribute('position', new BufferAttribute(panelPlaces, 3));
  panelShape.setAttribute('color', new BufferAttribute(panelTint, 3));
  const panelLook = dot(9, false, 9), panelGlow = add(new Points(panelShape, panelLook));
  panelGlow.frustumCulled = false;

  /* A bright outline of the lap, for when the camera is high above it */
  const outline = add(new Mesh(strip(() => -HALF_WIDTH * 1.5, () => HALF_WIDTH * 1.5, 0.5, { every: 5 }), new MeshBasicMaterial({ color: '#5b9bff', transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, side: DoubleSide })));
  outline.visible = false;
  const fibre = add(new Mesh(strip(s => -barrier(s, -1) - 1.6, s => -barrier(s, -1) - 1.0, 0.25, { every: 5 }), new MeshBasicMaterial({ color: '#2f82ff', transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, side: DoubleSide })));

  /* ---------------------------------------------------------------- the factory, far from the track */
  const factory = add(new Group());
  factory.position.set(-250, 0, -640);
  const FLOOR = { width: 34, depth: 26 };
  factory.add(new Mesh(merge([
    new BoxGeometry(FLOOR.width, 0.6, FLOOR.depth).translate(0, -0.3, 0), new BoxGeometry(FLOOR.width, 8.4, 0.5).translate(0, 4.2, -FLOOR.depth / 2), new BoxGeometry(0.5, 8.4, FLOOR.depth * 0.62).translate(-FLOOR.width / 2, 4.2, -FLOOR.depth * 0.19), new BoxGeometry(0.5, 8.4, FLOOR.depth * 0.62).translate(FLOOR.width / 2, 4.2, -FLOOR.depth * 0.19)
  ].map(s => tinted(s, '#13264d'))), matte('#13264d')));
  factory.add(new Mesh(merge([new BoxGeometry(FLOOR.width, 0.14, 0.14).translate(0, 8.45, -FLOOR.depth / 2 + 0.3), new BoxGeometry(FLOOR.width, 0.1, 0.1).translate(0, 0.05, FLOOR.depth / 2)].map(s => tinted(s, '#8fbcff'))), lit('#8fbcff', 1.5)));
  const wallScreens = [[-10.2, 9.2, 0], [0, 10, 1], [10.2, 9.2, 2]].map(([x, w, which]) => { const face = new Mesh(new PlaneGeometry(w, w * 0.5625), screens[which].look); face.position.set(x, 4.7, -FLOOR.depth / 2 + 0.42); return face; });
  factory.add(...wallScreens);
  const desks: BufferGeometry[] = [], seated: Matrix4[] = [], monitors: Matrix4[] = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 8; i++) {
    const x = -12.6 + i * 3.6, z = -4 + row * 5.2, y = row * 0.42;
    desks.push(tinted(new BoxGeometry(3.2, 0.09, 1.1).translate(x, y + 1.02, z), '#24427f'), tinted(new BoxGeometry(3.2, 0.9, 0.08).translate(x, y + 0.55, z - 0.5), '#1a3265'));
    for (const d of [-0.78, 0.78]) monitors.push(new Matrix4().makeTranslation(x + d, y + 1.52, z - 0.2));
    if ((row * 8 + i) % 7 !== 5) { spot.position.set(x, y + 0.42, z + 1.0); spot.rotation.set(0, Math.PI + (random() - 0.5) * 0.7, 0); spot.updateMatrix(); seated.push(spot.matrix.clone()); }
  }
  for (let row = 1; row < 3; row++) desks.push(tinted(new BoxGeometry(FLOOR.width - 1, 0.42 * row, 5.2).translate(0, 0.21 * row, -4 + row * 5.2 + 0.8), '#162b57'));
  factory.add(new Mesh(merge(desks), new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })));
  const monitorMesh = new InstancedMesh(new PlaneGeometry(1.36, 0.76), screens[0].look, monitors.length);
  monitors.forEach((m, i) => monitorMesh.setMatrixAt(i, m));
  factory.add(monitorMesh);
  const staff = new InstancedMesh(figure, skin, seated.length);
  seated.forEach((m, i) => staff.setMatrixAt(i, m));
  factory.add(staff);
  const factoryTop = new Vector3(-250, 9, -640), garageTop = garage.clone().setY(10.5);
  const arc = new QuadraticBezierCurve3(garageTop, garageTop.clone().lerp(factoryTop, 0.5).setY(250), factoryTop);
  const beam = add(new Mesh(new TubeGeometry(arc, 90, 0.5, 5), new MeshBasicMaterial({ color: '#4f9dff', transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending })));

  /* ---------------------------------------------------------------- the rest of the field */
  const fieldLook = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 });
  const field = add(new InstancedMesh(simpleCar(), fieldLook, 12));
  field.frustumCulled = false;
  const fieldColours = TEAMS.map(c => new Color(c));
  for (let i = 0; i < 12; i++) { field.setColorAt(i, fieldColours[i]); field.setMatrixAt(i, new Matrix4().makeScale(0, 0, 0)); }

  const shade = new Color();
  const lightColours: Record<string, string> = { off: '#12213f', green: '#2fe08a', yellow: '#ffcf31', vsc: '#ffcf31', sc: '#ffcf31', red: '#ff2f45' };
  return {
    group, ground, stand, antennas, aerials, screens, garage, garageTop, towerTop, uplink, factory, factoryTop, arc, standS, fieldColours, field, pitLane: lane,
    /** Eyes-over-the-shoulder view of the pit wall, in the stand's own directions. */
    post, building,
    setField(index: number, s: number, right: number, visible: boolean, size = 1) {
      if (!visible) { field.setMatrixAt(index, spot.matrix.makeScale(0, 0, 0)); return; }
      stand(s, right, 0); spot.scale.setScalar(size); spot.updateMatrix(); field.setMatrixAt(index, spot.matrix); spot.scale.setScalar(1);
    },
    flushField() { field.instanceMatrix.needsUpdate = true; },
    setAntenna(active: number, strength: number) {
      antennas.forEach((_, i) => rings.setColorAt(i, shade.set(i === active ? '#ffcf31' : '#2f82ff').multiplyScalar(i === active ? 1.4 + strength : 0.8)));
      rings.instanceColor.needsUpdate = true;
    },
    setLoops(flash: ArrayLike<number>, base: number) {
      loops.visible = base > 0.02;
      for (let i = 0; i < LOOPS; i++) loops.setColorAt(i, shade.setRGB(0.16 * base + flash[i] * 1.5, 0.42 * base + flash[i] * 1.2, 1.0 * base + flash[i] * 0.35));
      loops.instanceColor.needsUpdate = true;
    },
    layLoops,
    setPanels(lights: string[], beat: number) {
      lights.forEach((light, i) => {
        shade.set(lightColours[light]);
        const on = light === 'off' ? 0 : light === 'green' ? 0.8 : 0.55 + 0.45 * beat;
        panelFaces.setColorAt(i, light === 'off' ? shade : shade.multiplyScalar(0.6 + on * 1.2));
        if (light !== 'off') shade.set(lightColours[light]).multiplyScalar(on);
        panelTint.set(light === 'off' ? [0, 0, 0] : [shade.r, shade.g, shade.b], i * 3);
      });
      panelFaces.instanceColor.needsUpdate = true;
      panelShape.getAttribute('color').needsUpdate = true;
    },
    setOverview(amount: number) { outline.visible = amount > 0.01; (outline.material as MeshBasicMaterial).opacity = amount * 0.34; ground.material.uniforms.uGrid.value = 1 + amount * 0.7; },
    setFibre(amount: number) { (fibre.material as MeshBasicMaterial).opacity = amount * 0.8; fibre.visible = amount > 0.01; },
    setBeam(amount: number) { (beam.material as MeshBasicMaterial).opacity = amount * 0.5; beam.visible = amount > 0.01; },
    update(time: number, pixels: number, still = false) {
      crowdLook.uniforms.uTime.value = still ? 0 : time;
      for (const look of [crowdLook, flareLook, panelLook]) look.uniforms.uScale.value = pixels;
    }
  };
}

export type World = ReturnType<typeof buildWorld>;
export { up };
