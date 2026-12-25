/**
 * The line on the road in front of the car in a race. It is blue where you can keep going like this,
 * and red where you would arrive too fast, so you see a corner coming before you have to brake.
 */
import { AdditiveBlending, BufferAttribute, Color, DoubleSide, Mesh, ShaderMaterial } from 'three';
import { strip } from '../../f1-data/scene/world.ts';
import { sample, track, wrap } from '../../f1-data/sim/track.ts';

/** `safe` is the most you can be doing at each point and still make the next corners, in metres per second. */
export function buildGuide(safe: Float32Array) {
  const middle = (s: number) => sample(track.line, s), shape = strip(s => middle(s) - 0.62, s => middle(s) + 0.62, 0.05, { every: 2 });
  const uv = shape.getAttribute('uv'), most = new Float32Array(uv.count);
  for (let i = 0; i < uv.count; i++) most[i] = sample(safe, uv.getY(i));
  shape.setAttribute('most', new BufferAttribute(most, 1));
  const look = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false, blending: AdditiveBlending,
    uniforms: { uAt: { value: 0 }, uSpeed: { value: 0 }, uLap: { value: track.length }, uGo: { value: new Color('#3b8dff') }, uSlow: { value: new Color('#ff2440') } },
    vertexShader: `
      attribute float most; varying float vMost, vAlong, vEdge;
      void main() { vMost = most; vAlong = uv.y; vEdge = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uAt, uSpeed, uLap; uniform vec3 uGo, uSlow; varying float vMost, vAlong, vEdge;
      void main() {
        float ahead = mod(vAlong - uAt + uLap * 0.5, uLap) - uLap * 0.5, reach = 34.0 + uSpeed * 2.1;
        if (ahead < 4.0 || ahead > reach) discard;
        float slow = smoothstep(-1.5, 3.5, uSpeed - vMost), arrow = step(0.5, fract((vAlong - abs(vEdge - 0.5) * 3.2) / 6.0));
        float shown = smoothstep(4.0, 9.0, ahead) * (1.0 - smoothstep(reach * 0.6, reach, ahead));
        gl_FragColor = vec4(mix(uGo * 0.62, uSlow * 1.25, slow) * (0.45 + 0.55 * arrow) * shown, 1.0);
        #include <colorspace_fragment>
      }`
  });
  const mesh = new Mesh(shape, look);
  mesh.visible = false;
  mesh.renderOrder = 2;
  return {
    mesh,
    update(on: boolean, s: number, speed: number) {
      mesh.visible = on;
      look.uniforms.uAt.value = wrap(s, track.length);
      look.uniforms.uSpeed.value = speed;
    }
  };
}
