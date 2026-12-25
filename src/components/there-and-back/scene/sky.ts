/**
 * The sky and all the light that comes from it. Give it the height and direction of the sun and it
 * mixes everything else: the colours, the haze, the shadows, the stars, and the soft light that
 * fills the shade. The sun itself comes from clock.ts, so the light belongs to the real date.
 */
import { BackSide, Color, DirectionalLight, FogExp2, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3, type WebGLRenderer } from 'three';
import { blend, clamp } from '../clock.ts';
import { HOURS } from './hours.ts';

const TABLE = HOURS.map(([up, top, low, glow, glowing, sun, strength, cloud, shade, fill, exposure]) => ({ up, top: new Color(top), low: new Color(low), glow: new Color(glow), sun: new Color(sun), cloud: new Color(cloud), shade: new Color(shade), glowing, strength, fill, exposure }));

/** Add some of one colour to another. */
const add = (to: Color, other: Color, much: number) => { to.r += other.r * much; to.g += other.g * much; to.b += other.b * much; };
/** The half of the sky that is really the ground, as far as reflections are concerned. */
const GRASS = new Color('#5d7f45'), MOON = new Color('#a9c2ff');

export function buildSky(renderer: WebGLRenderer, scene: Scene, detail: number) {
  const uniforms = {
    uSun: { value: new Vector3(0, 1, 0) }, uTop: { value: new Color() }, uLow: { value: new Color() }, uGlow: { value: new Color() }, uDisc: { value: new Color() },
    uCloud: { value: new Color() }, uShade: { value: new Color() }, uGround: { value: new Color() }, uNight: { value: 0 }, uDrift: { value: 0 }, uFlat: { value: 0 }
  };
  const material = new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: `
      varying vec3 vWay;
      uniform vec3 uSun, uTop, uLow, uGlow, uDisc, uCloud, uShade, uGround; uniform float uNight, uDrift, uFlat;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float puffs(vec2 p) { float sum = 0.0, size = 0.5; for (int i = 0; i < 5; i++) { sum += noise(p) * size; p = p * 2.03 + 17.1; size *= 0.5; } return sum; }
      void main() {
        vec3 way = normalize(vWay);
        float high = max(way.y, 0.0), near = max(dot(way, uSun), 0.0), flatNear = max(dot(normalize(vec3(way.x, 0.0, way.z) + 1e-5), normalize(vec3(uSun.x, 0.0, uSun.z) + 1e-5)), 0.0);
        vec3 colour = mix(uLow, uTop, pow(smoothstep(0.0, 0.72, high), 0.62));
        // The warm side of the sky, low down and around the sun.
        colour += uGlow * (0.55 * pow(flatNear, 3.0) * exp(-high * 5.5) + 0.34 * pow(near, 14.0) + 1.25 * pow(near, 260.0));
        if (uFlat < 0.5) {
          if (way.y > 0.012) {
            vec2 p = way.xz / (way.y + 0.16) * vec2(0.62, 1.05) + vec2(uDrift, 0.0);
            float n = puffs(p), cover = smoothstep(0.50, 0.70, n) * smoothstep(0.012, 0.13, way.y) * (1.0 - 0.35 * high);
            float lit = smoothstep(0.80, 0.52, n) * 0.6 + 0.4 * puffs(p + uSun.xz * 0.25);
            colour = mix(colour, mix(uShade, uCloud, clamp(lit * 1.25, 0.0, 1.0)) + uGlow * 0.35 * pow(near, 8.0), cover * 0.82);
          }
          vec2 cell = floor(way.xz / (way.y + 0.55) * 210.0); float star = hash(cell);
          vec2 inside = fract(way.xz / (way.y + 0.55) * 210.0) - 0.5;
          colour += uNight * step(0.9935, star) * smoothstep(0.34, 0.0, length(inside)) * (0.35 + 0.9 * hash(cell + 7.0)) * smoothstep(0.03, 0.28, way.y);
          colour += uDisc * (smoothstep(0.99968, 0.99980, near) * 1.0) * step(-0.01, way.y);
        }
        colour = mix(colour, uGround, smoothstep(0.004, -0.05, way.y));
        // The light that fills the shade is much greyer than the sky it comes from.
        if (uFlat > 0.5) colour = mix(vec3(dot(colour, vec3(0.30, 0.59, 0.11))), colour, 0.46);
        gl_FragColor = vec4(colour, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const dome = new Mesh(new SphereGeometry(100, 48, 32), material);
  dome.frustumCulled = false; dome.renderOrder = -10;
  scene.add(dome);
  const haze = scene.fog = new FogExp2('#ffffff', 0.002);

  /** The sun, or the moon once the sun is down. Only one of them is ever bright enough to matter. */
  const lamp = new DirectionalLight('#ffffff', 1), size = detail >= 1 ? 2048 : 1024;
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(size, size);
  lamp.shadow.bias = -0.0004;
  scene.add(lamp, lamp.target);

  // Soft light from every side, made by photographing this sky. A new photo is only needed when the sun has moved.
  const studio = new Scene(), copy = new Mesh(dome.geometry, material), maker = new PMREMGenerator(renderer);
  copy.frustumCulled = false; studio.add(copy);
  let photo: { texture: unknown; dispose(): void } | null = null, taken = NaN;

  const now = { top: new Color(), low: new Color(), glow: new Color(), sun: new Color(), cloud: new Color(), shade: new Color() }, way = new Vector3(), moonWay = new Vector3(-0.34, 0.74, 0.58).normalize(), side = new Vector3(), above = new Vector3();
  const state = { night: 0, up: 0, exposure: 1 };

  return {
    state, lamp,
    /**
     * `up` and `round` are the sun's height and direction in degrees. `focus` is the middle of the
     * picture, and `reach` how many metres around it need shadows.
     */
    set(up: number, round: number, focus: Vector3, reach: number, thick: number, drift: number, brighter = 1) {
      let i = 0;
      while (i < TABLE.length - 2 && up > TABLE[i + 1].up) i++;
      const a = TABLE[i], b = TABLE[i + 1], k = clamp((up - a.up) / (b.up - a.up));
      for (const name of ['top', 'low', 'glow', 'sun', 'cloud', 'shade'] as const) now[name].lerpColors(a[name], b[name], k);
      const glowing = blend(a.glowing, b.glowing, k), strength = blend(a.strength, b.strength, k), moon = clamp((-3 - up) / 6);
      const h = up * Math.PI / 180, r = round * Math.PI / 180;
      way.set(Math.sin(r) * Math.cos(h), Math.sin(h), -Math.cos(r) * Math.cos(h));
      uniforms.uSun.value.copy(way);
      uniforms.uTop.value.copy(now.top); uniforms.uLow.value.copy(now.low); uniforms.uGlow.value.copy(now.glow).multiplyScalar(glowing);
      uniforms.uDisc.value.copy(now.sun).multiplyScalar(up > -1.5 ? blend(2.4, 6, clamp(up / 25)) : 0);
      uniforms.uCloud.value.copy(now.cloud); uniforms.uShade.value.copy(now.shade);
      uniforms.uNight.value = state.night = clamp((-5 - up) / 7);
      uniforms.uDrift.value = drift;
      uniforms.uGround.value.copy(now.low).multiplyScalar(0.55).multiply(GRASS);
      add(uniforms.uGround.value, now.sun, strength * 0.02);
      state.up = up;
      state.exposure = blend(a.exposure, b.exposure, k) * brighter;
      renderer.toneMappingExposure = state.exposure;
      haze.color.copy(now.low);
      add(haze.color, now.glow, glowing * 0.12);
      haze.density = thick;

      if (strength > 0) { lamp.color.copy(now.sun); lamp.intensity = strength; } else { lamp.color.copy(MOON); lamp.intensity = moon * 0.95; way.copy(moonWay); }
      // Low sun would throw endless shadows, so the lamp never drops below about four degrees.
      if (way.y < 0.075) { way.y = 0.075; way.normalize(); }
      // Move the shadow in whole pixels, so that its edges do not crawl.
      const camera = lamp.shadow.camera, pixel = reach * 2 / size;
      side.crossVectors(above.set(0, 1, 0), way).normalize(); above.crossVectors(way, side);
      const along = Math.round(focus.dot(side) / pixel) * pixel, rise = Math.round(focus.dot(above) / pixel) * pixel, deep = focus.dot(way);
      lamp.target.position.set(0, 0, 0).addScaledVector(side, along).addScaledVector(above, rise).addScaledVector(way, deep);
      lamp.position.copy(lamp.target.position).addScaledVector(way, 260);
      if (camera.right !== reach) { camera.left = camera.bottom = -reach; camera.right = camera.top = reach; camera.near = 20; camera.far = 520; camera.updateProjectionMatrix(); }
      lamp.shadow.normalBias = pixel * 1.6;
      lamp.shadow.radius = 2.2;

      // Small steps, or the light jumps at dusk.
      const step = Math.round(up > 20 ? 40 + (up - 20) / 3 : up * 2);
      if (step !== taken) {
        taken = step;
        uniforms.uFlat.value = 1;
        const next = maker.fromScene(studio, 0.03, 0.1, 100, { size: 128 });
        uniforms.uFlat.value = 0;
        scene.environment = next.texture;
        photo?.dispose();
        photo = next;
      }
      scene.environmentIntensity = blend(a.fill, b.fill, k);
    },
    dispose() { photo?.dispose(); maker.dispose(); }
  };
}
export type Sky = ReturnType<typeof buildSky>;
