/**
 * Stop 6, Cricket: the last over, seen from the bowler's mark. Pick a ball and it is bowled again.
 * The pitch and the creases have their real sizes. The players are nobody in particular, and the
 * lines the ball takes are drawn from the match report, not measured. The ribbon is the rope.
 */
import {
  BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, Points, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3
} from 'three';
import { merge, type Point } from '../../f1-data/scene/shapes.ts';
import { lit } from '../../f1-data/scene/world.ts';
import { box, INK, MONO, paint, painted, picture, player, SANS, type Piece, type Pose } from './kit.ts';

/** From the middle of the pitch to the stumps, and to the rope. */
const STUMPS = 10.06, ROPE = 52;

/* ------------------------------------------------------------------ the six balls that matter */

interface Flight { from: Point; to: Point; lift: number; seconds: number }
interface Ball { flights: Flight[]; wide?: boolean; caught?: boolean }
const HAND: Point = [-0.62, 2.3, STUMPS - 1.3], CATCHER: Point = [15.5, 0, -31];
const bowl = (...points: [Point, lift: number, seconds: number][]): Flight[] => points.map(([to, lift, seconds], i) => ({ from: i ? points[i - 1][0] : HAND, to, lift, seconds }));

const DOT: Ball = { flights: bowl([[0.02, 0.06, -4.1], 0.34, 0.62], [[0.12, 0.82, -9.2], 0.16, 0.26], [[0.1, 0.75, -17.2], 0.18, 0.42]) };
const DOT_2: Ball = { flights: bowl([[0.18, 0.06, -5.0], 0.32, 0.60], [[0.26, 0.66, -9.2], 0.12, 0.24], [[0.22, 0.7, -17.2], 0.2, 0.42]) };
const DOT_3: Ball = { flights: bowl([[-0.12, 0.06, -5.7], 0.30, 0.60], [[-0.05, 0.52, -9.2], 0.1, 0.20], [[-0.02, 0.66, -17.2], 0.2, 0.42]) };
const WIDE: Ball = { wide: true, flights: bowl([[-1.05, 0.06, -4.6], 0.32, 0.62], [[-1.62, 0.78, -9.2], 0.14, 0.26], [[-1.05, 0.85, -17.2], 0.2, 0.44]) };
const WIDE_2: Ball = { wide: true, flights: bowl([[-1.2, 0.06, -5.6], 0.30, 0.60], [[-1.80, 0.60, -9.2], 0.12, 0.24], [[-1.05, 0.8, -17.2], 0.2, 0.44]) };
const CAUGHT: Ball = { caught: true, flights: bowl([[0.05, 0.06, -5.6], 0.32, 0.60], [[0.25, 0.74, -8.7], 0.1, 0.20], [[CATCHER[0], 2.05, CATCHER[2]], 11.5, 2.5]) };
const LAST: Ball = { flights: bowl([[0.02, 0.06, -7.7], 0.26, 0.66], [[0.06, 0.24, -8.6], 0.02, 0.10], [[0.25, 0.10, 2], 0.03, 0.9], [[0.2, 0.10, STUMPS + 2.4], 0, 1.1]) };

/** What is bowled for each choice, and what the scoreboard says afterwards. The first line is before the over. */
const OVER: { balls: Ball[]; score: string; line: string; small: string }[] = [
  { balls: [], score: '89/4', line: 'NEED 7', small: 'FROM 6 BALLS' },
  { balls: [DOT], score: '89/4', line: 'NEED 7', small: 'FROM 5 BALLS' },
  { balls: [WIDE, WIDE_2], score: '91/4', line: 'NEED 5', small: 'FROM 5 BALLS' },
  { balls: [DOT, DOT_2, DOT_3, WIDE], score: '92/4', line: 'NEED 4', small: 'FROM 2 BALLS' },
  { balls: [CAUGHT], score: '92/5', line: 'NEED 4', small: 'FROM 1 BALL' },
  { balls: [LAST], score: '92/5', line: 'WON BY 3', small: 'RUNS' }
];
const PAUSE = 0.55, HOLD = 2.4;

/** Follow the balls of one choice, one after the other, and note where the ball is every few milliseconds. */
function plan(balls: Ball[]) {
  const places: number[] = [], when: number[] = [], wides: number[] = [], events: { from: number; to: number; kind: 'wide' | 'catch' }[] = [];
  let clock = 0.35;
  for (const ball of balls) {
    const start = clock;
    ball.flights.forEach(({ from, to, lift, seconds }, i) => {
      const steps = Math.ceil(seconds * 90);
      for (let k = i ? 1 : 0; k <= steps; k++) {
        const t = k / steps;
        places.push(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + 4 * lift * t * (1 - t), from[2] + (to[2] - from[2]) * t);
        when.push(clock + t * seconds); wides.push(ball.wide ? 1 : 0);
      }
      clock += seconds;
    });
    if (ball.wide) events.push({ from: start + 0.95, to: clock + 1.15, kind: 'wide' });
    if (ball.caught) events.push({ from: start + 1.9, to: clock + HOLD, kind: 'catch' });
    clock += PAUSE;
  }
  return { places, when, wides, events, total: clock - PAUSE };
}

/* ------------------------------------------------------------------ the ground */

export function buildGround(): Piece {
  const group = new Group();

  const turf = picture(1024, 1024);
  turf.paint((pen, w) => {
    const c = w / 2, m = c / (ROPE + 4);   // pixels in a metre
    pen.fillStyle = '#0f4a3b'; pen.fillRect(0, 0, w, w);
    for (let i = 0; i < 28; i++) { pen.fillStyle = i % 2 ? '#155a47' : '#114f3f'; pen.fillRect(i * w / 28, 0, w / 28, w); }
    const light = pen.createRadialGradient(c, c, 0, c, c, c); light.addColorStop(0, 'rgba(150,255,196,.20)'); light.addColorStop(0.55, 'rgba(120,230,180,.05)'); light.addColorStop(1, 'rgba(2,10,24,.45)');
    pen.fillStyle = light; pen.fillRect(0, 0, w, w);
    // The square: strips next to the one in use, each cut a little differently.
    for (let i = -4; i <= 4; i++) { pen.fillStyle = i % 2 ? 'rgba(196,190,120,.09)' : 'rgba(196,190,120,.05)'; pen.fillRect(c + (i - 0.5) * 3.1 * m, c - 12.4 * m, 3.1 * m, 24.8 * m); }
    // The inner circle: thirty yards from each wicket.
    pen.strokeStyle = 'rgba(244,248,255,.62)'; pen.lineWidth = 2.6; pen.setLineDash([9, 13]);
    const r = 27.43 * m, off = STUMPS * m;
    pen.beginPath(); pen.arc(c, c - off, r, Math.PI, 0); pen.lineTo(c + r, c + off); pen.arc(c, c + off, r, 0, Math.PI); pen.closePath(); pen.stroke();
  });
  const grass = new Mesh(new CircleGeometry(ROPE + 4, 96).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: turf.texture, emissiveMap: turf.texture, emissive: '#ffffff', emissiveIntensity: 0.16, color: '#c3d2cc', roughness: 1 }));
  grass.position.y = 0.05;
  group.add(grass);
  group.add(new Mesh(painted([[new CylinderGeometry(ROPE + 5.2, ROPE + 5.8, 0.14, 96).translate(0, -0.03, 0), '#101f45']]), paint()));
  group.add(new Mesh(new TorusGeometry(ROPE + 5.1, 0.09, 6, 120).rotateX(Math.PI / 2).translate(0, 0.09, 0), lit('#6fa4ff')));

  const strip = picture(160, 1200);
  strip.paint((pen, w, h) => {
    const m = h / 22.6, middle = h / 2, across = w / 3.05;
    pen.fillStyle = '#d6c08c'; pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 240; i++) { pen.fillStyle = i % 3 ? 'rgba(122,96,52,.16)' : 'rgba(255,248,222,.18)'; const x = (i * 73) % w, y = (i * 211) % h; pen.fillRect(x, y, 2 + (i % 4), 12 + (i % 7) * 7); }
    for (const end of [-1, 1]) { const worn = pen.createRadialGradient(w / 2, middle + end * 8.6 * m, 4, w / 2, middle + end * 8.6 * m, 1.9 * m); worn.addColorStop(0, 'rgba(120,88,44,.55)'); worn.addColorStop(1, 'rgba(120,88,44,0)'); pen.fillStyle = worn; pen.fillRect(0, 0, w, h); }
    pen.fillStyle = '#ffffff';
    for (const end of [-1, 1]) {
      const bowling = middle + end * STUMPS * m, popping = middle + end * (STUMPS - 1.22) * m;
      pen.fillRect(w / 2 - 1.32 * across, bowling - 2.5, 2.64 * across, 5); pen.fillRect(0, popping - 2.5, w, 5);
      for (const side of [-1, 1]) pen.fillRect(w / 2 + side * 1.32 * across - 2, end > 0 ? popping : bowling - 1.2 * m, 4, 2.44 * m);
    }
  });
  const pitch = new Mesh(new PlaneGeometry(3.05, 22.6).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: strip.texture, emissiveMap: strip.texture, emissive: '#ffffff', emissiveIntensity: 0.42, roughness: 1 }));
  pitch.position.y = 0.075;
  group.add(pitch);

  // Stumps, a little thicker than real ones so that they can be seen from the bowler's mark.
  const wickets: BufferGeometry[] = [];
  for (const end of [-1, 1]) {
    for (const x of [-0.115, 0, 0.115]) wickets.push(new CylinderGeometry(0.027, 0.027, 0.72, 8).translate(x, 0.42, end * STUMPS));
    wickets.push(box(0.125, 0.03, 0.03, -0.06, 0.79, end * STUMPS), box(0.125, 0.03, 0.03, 0.06, 0.79, end * STUMPS));
  }
  group.add(new Mesh(merge(wickets), lit('#ffe9bd', 1.15)));

  /* ---------------------------------------------------------------- the players */
  const cloth = paint({ roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0 });
  const place = (pose: Pose, side: 'field' | 'bat' | 'umpire', x: number, z: number, looksX = 0, looksZ = -STUMPS) => {
    const [shirt, trousers, cap] = side === 'field' ? ['#4f8df0', '#1d3c86', '#12265a'] : side === 'bat' ? ['#f0c04a', '#f3e6c0', '#7d2437'] : ['#f1f4fb', '#1a2338', '#f1f4fb'];
    return player(pose, shirt, trousers, cap).rotateY(Math.atan2(looksX - x, looksZ - z)).translate(x, 0.06, z);
  };
  const figure = (shape: BufferGeometry) => { const mesh = new Mesh(shape, cloth); group.add(mesh); return mesh; };
  // Bowler's eyes are the camera, so there are ten in the field: keeper, one who takes the catch, and eight more.
  const around: [number, number][] = [[-19, -39], [-27, -15], [-24, 3], [-12.5, 19], [23, 5], [27.5, -14], [38, 14], [19, 41]];
  figure(merge([
    ...around.map(([x, z]) => place('ready', 'field', x, z)), place('keep', 'field', 0.35, -17.8, 0, STUMPS), place('lean', 'bat', 1.95, STUMPS - 1.6)
  ]));
  const striker = figure(place('bat', 'bat', 0.42, -STUMPS + 0.9, -0.25, STUMPS));
  const catcher = [figure(place('ready', 'field', CATCHER[0], CATCHER[2])), figure(place('hands', 'field', CATCHER[0], CATCHER[2]))];
  const umpire = [figure(merge([place('stand', 'umpire', -1.9, STUMPS + 1.7), place('stand', 'umpire', 21, -STUMPS + 0.6)])), figure(merge([place('signal', 'umpire', -1.9, STUMPS + 1.7), place('stand', 'umpire', 21, -STUMPS + 0.6)]))];
  striker.frustumCulled = false;

  /* ---------------------------------------------------------------- the scoreboard */
  const board = picture(1024, 440), stand = new Group();
  const score = (index: number) => board.paint((pen, w, h) => {
    const { score: total, line, small } = OVER[index], won = index === OVER.length - 1;
    pen.fillStyle = '#071029'; pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#0e1f4c'; pen.fillRect(0, 0, w, 116);
    pen.textBaseline = 'middle'; pen.textAlign = 'left'; pen.fillStyle = '#e4edff'; pen.font = `700 62px ${SANS}`; pen.fillText('HURRICANES', 40, 62);
    pen.textAlign = 'right'; pen.font = `700 78px ${MONO}`; pen.fillStyle = INK.yellow; pen.fillText(total, w - 40, 64);
    pen.textAlign = 'left'; pen.fillStyle = '#ffffff'; pen.font = `800 158px ${SANS}`; pen.fillText(line, 38, 224);
    pen.fillStyle = won ? INK.yellow : INK.soft; pen.font = `600 74px ${SANS}`; pen.fillText(small, 42, 360);
  });
  stand.add(new Mesh(new PlaneGeometry(21, 21 * 440 / 1024).translate(0, 9.4, 0.36), new MeshBasicMaterial({ map: board.texture, toneMapped: false })));
  stand.add(new Mesh(painted([[box(22, 10.1, 0.6, 0, 9.4, 0), '#1c3672'], [box(0.7, 5, 0.7, -8, 2.4, -0.1), '#2a4a92'], [box(0.7, 5, 0.7, 8, 2.4, -0.1), '#2a4a92'], [box(23, 0.5, 1.2, 0, 14.7, 0), '#2a4a92']]), paint()));
  stand.position.set(-13, 0, -ROPE - 11);
  stand.rotation.y = 0.16;
  group.add(stand);

  /* ---------------------------------------------------------------- the ball and the line it leaves */
  const plans = OVER.map(({ balls }) => plan(balls)), most = Math.max(...plans.map(p => p.when.length));
  const trail = new BufferGeometry(), at = new Float32Array(most * 3), traits = new Float32Array(most * 2);
  trail.setAttribute('position', new BufferAttribute(at, 3));
  trail.setAttribute('trait', new BufferAttribute(traits, 2));
  const look = new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: { uNow: { value: 0 }, uScale: { value: 800 }, uFair: { value: new Color(INK.yellow) }, uWide: { value: new Color('#ff4d66') } },
    vertexShader: `
      attribute vec2 trait; uniform float uNow, uScale; uniform vec3 uFair, uWide; varying vec4 vTint;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * seen;
        float age = uNow - trait.x, on = step(0.0, age);
        vTint = vec4(mix(uFair, uWide, trait.y) * (1.0 + 0.8 * exp(-age * 9.0)), on * (0.5 + 0.5 * exp(-age * 5.0)));
        gl_PointSize = on * max(2.4, (0.15 + 0.16 * exp(-age * 14.0)) * uScale * projectionMatrix[1][1] / max(0.1, -seen.z));
      }`,
    fragmentShader: `
      varying vec4 vTint;
      void main() { float far = length(gl_PointCoord - 0.5) * 2.0; if (far > 1.0) discard; gl_FragColor = vec4(vTint.rgb, vTint.a * smoothstep(1.0, 0.6, far));
        #include <colorspace_fragment>
      }`
  });
  const line = new Points(trail, look);
  line.frustumCulled = false;
  const ball = new Mesh(new SphereGeometry(0.085, 14, 10), lit('#fff6dc', 1.3));
  group.add(line, ball);

  let chosen = 0, clock = 0;
  const show = (now: number) => {
    const { when, places, events, total } = plans[chosen];
    look.uniforms.uNow.value = now;
    let i = 0;
    while (i < when.length - 1 && when[i + 1] <= now) i++;
    ball.visible = when.length > 0 && now >= when[0] && now < total + HOLD;
    if (ball.visible) ball.position.set(places[i * 3], places[i * 3 + 1], places[i * 3 + 2]);
    const wide = events.some(e => e.kind === 'wide' && now >= e.from && now < e.to), taking = events.some(e => e.kind === 'catch' && now >= e.from);
    umpire[0].visible = !wide; umpire[1].visible = wide;
    catcher[0].visible = !taking; catcher[1].visible = taking;
  };
  const reset = (still: boolean) => {
    const { places, when, wides } = plans[chosen];
    at.set(places); when.forEach((value, i) => traits.set([value, wides[i]], i * 2));
    trail.setDrawRange(0, when.length);
    trail.getAttribute('position').needsUpdate = trail.getAttribute('trait').needsUpdate = true;
    line.visible = when.length > 0;
    clock = 0;
    score(chosen);
    show(still ? plans[chosen].total : 0);
  };
  reset(true);

  return {
    group, onMap: { size: 1.25 }, top: new Vector3(0, 13, 0),
    ribbon() {
      const turn = (degrees: number, y: number, out = 0, half = 0.46) => { const a = degrees * Math.PI / 180, r = ROPE + out; return { at: [Math.sin(a) * r, y, -Math.cos(a) * r] as Point, face: [-Math.sin(a), 0.22, Math.cos(a)] as Point, s: 0, half, loose: 0, every: 1.7 }; };
      return [
        { ...turn(-25, 2.1, 13), loose: 0.5 }, turn(-29, 1.0, 3.5), ...Array.from({ length: 24 }, (_, i) => turn(-38 - i * 284 / 23, 0.62)), turn(-331, 1.0, 3.5), { ...turn(-335, 2.1, 13), loose: 0.5 }
      ];
    },
    choose(index, still) { const next = index + 1; if (next === chosen && !still && clock < 1) return; chosen = next; reset(still); },
    update({ dt, pixels, still, here }) {
      look.uniforms.uScale.value = pixels;
      if (still || !here || !plans[chosen].when.length) return;
      clock = (clock + dt) % (plans[chosen].total + HOLD);
      show(clock);
    }
  };
}
