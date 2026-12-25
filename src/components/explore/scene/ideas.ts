/**
 * Stop 2, Idea Map: the site's real idea map, hung in the night sky. Every light is a note or a
 * tool, every line is a link between two of them, and the ribbon follows one reading thread.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Group, LineBasicMaterial, LineSegments, Points,
  ShaderMaterial, Vector3
} from 'three';
import { randomFrom } from '../../f1-data/scene/shapes.ts';
import { glide, type Piece } from './kit.ts';
import type { Knot } from './ribbon.ts';

export interface Graph {
  /** Title, kind (0 essay, 1 book, 2 cricket, 3 tool) and which of the six threads it belongs to, from 0. */
  nodes: [title: string, kind: number, group: number][];
  links: [number, number][];
  /** The reading order of each thread, as places in `nodes`. */
  threads: number[][];
}

const TINT = ['#8fbcff', '#ffcf31', '#6fe3b0', '#ffffff'], SIZE = [2.3, 2.7, 2.5, 3.9];
const KNOTS = 27;

export function buildSky(graph: Graph): Piece {
  const group = new Group(), random = randomFrom(71), count = graph.nodes.length;

  /* Each thread has its own patch of sky, filled from the middle outwards like the seeds of a sunflower. */
  const filled = Array(6).fill(0) as number[];
  const at = graph.nodes.map(([, kind, home]) => {
    const i = filled[home]++, turn = i * 2.399963 + home, reach = 3.15 * Math.sqrt(i + 0.55) + (kind === 3 ? 2.2 : 0);
    return new Vector3((home % 3 - 1) * 29 + Math.cos(turn) * reach * 1.22, (home < 3 ? 41.5 : 23) + Math.sin(turn) * reach * 0.82, (random() - 0.5) * 17);
  });

  const places = new Float32Array(count * 3), tints = new Float32Array(count * 3), traits = new Float32Array(count * 3), shape = new BufferGeometry();
  at.forEach((p, i) => { const c = new Color(TINT[graph.nodes[i][1]]); places.set([p.x, p.y, p.z], i * 3); tints.set([c.r, c.g, c.b], i * 3); traits.set([SIZE[graph.nodes[i][1]], random(), 1], i * 3); });
  shape.setAttribute('position', new BufferAttribute(places, 3));
  shape.setAttribute('color', new BufferAttribute(tints, 3));
  shape.setAttribute('trait', new BufferAttribute(traits, 3));
  const look = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, vertexColors: true, toneMapped: false, uniforms: { uTime: { value: 0 }, uScale: { value: 800 }, uGrow: { value: 1 } },
    vertexShader: `
      attribute vec3 trait; uniform float uTime, uScale, uGrow; varying vec3 vTint; varying float vOn;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * seen;
        vOn = trait.z * (0.86 + 0.14 * sin(uTime * (0.8 + trait.y) + trait.y * 40.0)); vTint = color;
        gl_PointSize = max(3.0, trait.x * uGrow * (0.62 + 0.5 * trait.z) * uScale * projectionMatrix[1][1] / max(0.1, -seen.z));
      }`,
    fragmentShader: `
      varying vec3 vTint; varying float vOn;
      void main() {
        float far = length(gl_PointCoord - 0.5) * 2.0, core = smoothstep(0.40, 0.26, far), halo = pow(max(0.0, 1.0 - far), 2.6);
        gl_FragColor = vec4((vTint * halo * 0.55 + mix(vTint, vec3(1.0), 0.45) * core) * (0.22 + 0.95 * vOn), 1.0);
        #include <colorspace_fragment>
      }`
  });
  const lights = new Points(shape, look);
  lights.frustumCulled = false;

  const lines = new BufferGeometry(), ends = new Float32Array(graph.links.length * 6), glow = new Float32Array(graph.links.length * 6);
  graph.links.forEach(([a, b], i) => ends.set([at[a].x, at[a].y, at[a].z, at[b].x, at[b].y, at[b].z], i * 6));
  lines.setAttribute('position', new BufferAttribute(ends, 3));
  lines.setAttribute('color', new BufferAttribute(glow, 3));
  const web = new LineSegments(lines, new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
  web.frustumCulled = false;
  group.add(web, lights);

  let chosen = 0;
  const on = new Float32Array(count).fill(0.5), linkOn = new Float32Array(graph.links.length).fill(0.12);
  const inThread = (i: number) => graph.threads[chosen].includes(i);

  /** From the roadside up into the sky, along one thread, and back down again. */
  const path = (choice: number): Knot[] => {
    const nodes = graph.threads[Math.max(0, choice)].map(i => at[i]), out: [number, number, number] = [0, 0.12, 1];
    // Go through the thread from left to right or right to left, whichever leaves a shorter way home.
    const curve = new CatmullRomCurve3([new Vector3(-50, 15, 26), ...nodes.flatMap((p, i) => i ? [nodes[i - 1].clone().lerp(p, 0.5).add(new Vector3(0, -1.1, 2.2)), p.clone().setZ(p.z + 0.4)] : [p.clone().setZ(p.z + 0.4)]), new Vector3(50, 15, 26)], false, 'centripetal');
    const middle = Array.from({ length: KNOTS - 4 }, (_, i): Knot => { const p = curve.getPoint((i + 1) / (KNOTS - 3)); return { at: [p.x, p.y, p.z], face: out, s: 0, half: 0.52, loose: 0.12, every: 1.3 }; });
    return [
      { at: [-52, 4.5, 58], face: [0.5, 0.4, 0.8], s: 0, half: 0.7, loose: 0.6, every: 1.6 }, { at: [-51, 13, 33], face: [0.3, 0.6, 0.8], s: 0, half: 0.7, loose: 0.4, every: 1.6 },
      ...middle,
      { at: [51, 13, 33], face: [-0.3, 0.6, 0.8], s: 0, half: 0.7, loose: 0.4, every: 1.6 }, { at: [52, 4.5, 58], face: [-0.5, 0.4, 0.8], s: 0, half: 0.7, loose: 0.6, every: 1.6 }
    ];
  };

  return {
    group, onMap: { size: 1.7, turn: true }, top: new Vector3(0, 58, 0),
    ribbon: path,
    choose(index) { chosen = Math.max(0, index); },
    update({ time, dt, pixels, still, here, map }) {
      look.uniforms.uTime.value = still ? 0 : time;
      look.uniforms.uScale.value = pixels;
      look.uniforms.uGrow.value = 1 + map * 0.55;
      web.material.opacity = 1 - map * 0.72;
      let moving = false;
      for (let i = 0; i < count; i++) {
        const goal = !here ? 0.55 : inThread(i) ? 1.25 : 0.24, next = glide(on[i], goal, 4, dt, still);
        if (Math.abs(next - on[i]) > 1e-4) { on[i] = next; traits[i * 3 + 2] = next; moving = true; }
      }
      if (moving) shape.getAttribute('trait').needsUpdate = true;
      moving = false;
      graph.links.forEach(([a, b], i) => {
        const both = inThread(a) && inThread(b), next = glide(linkOn[i], !here ? 0.13 : both ? 0.34 : 0.085, 4, dt, still);
        if (Math.abs(next - linkOn[i]) > 1e-4) { linkOn[i] = next; moving = true; }
      });
      if (moving || !glow[0]) { linkOn.forEach((value, i) => glow.set([value * 0.42, value * 0.68, value, value * 0.42, value * 0.68, value], i * 6)); lines.getAttribute('color').needsUpdate = true; }
    },
    tags: () => graph.threads[chosen].map((i, k) => { const title = graph.nodes[i][0]; return { text: title.length > 25 ? `${title.slice(0, 23).trimEnd()}…` : title, at: at[i], kind: k ? '' : 'ours' }; })
  };
}
