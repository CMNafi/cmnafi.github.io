/**
 * Gets each frame out of the graphics card, ready for the encoder.
 *
 * A browser can make a video frame straight from a canvas, but on many computers that takes longer than
 * drawing the picture. So the card does the work: it lays the words over the picture, turns the colours
 * into one plane of brightness and two small planes of colour (I420, BT.709, which is what HD video
 * uses), and sends them back while the next picture is already being drawn.
 */
import type { WebGLRenderer } from 'three';

const CORNERS = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`;
/** Four bytes of the result go into one pixel, so the target is a quarter as wide and half as high again. */
const PLANES = `#version 300 es
precision highp float;
uniform sampler2D film, words;
uniform vec2 size;
out vec4 bytes;
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
/* The finished picture at a point counted from the top left. Between pixels it is their average. */
vec3 at(vec2 p) { vec2 uv = vec2(p.x, size.y - p.y) / size; vec4 word = texture(words, uv); return texture(film, uv).rgb * (1.0 - word.a) + word.rgb; }
float light(vec2 p) { return (16.0 + 219.0 * dot(at(p), LUMA)) / 255.0; }
float tint(vec2 p, bool red) { vec3 c = at(p); float y = dot(c, LUMA); return (128.0 + 224.0 * (red ? (c.r - y) / 1.5748 : (c.b - y) / 1.8556)) / 255.0; }
void main() {
  vec2 cell = floor(gl_FragCoord.xy);
  if (cell.y < size.y) { vec2 p = vec2(cell.x * 4.0, cell.y) + 0.5; bytes = vec4(light(p), light(p + vec2(1, 0)), light(p + vec2(2, 0)), light(p + vec2(3, 0))); return; }
  float row = cell.y - size.y, quarter = size.y / 4.0, half_ = size.x / 8.0; bool red = row >= quarter;
  if (red) row -= quarter;
  /* One row of bytes holds two lines of colour, each half as long as the picture is wide. */
  vec2 p = vec2(cell.x, row * 2.0); if (p.x >= half_) p += vec2(-half_, 1);
  p = vec2(p.x * 8.0 + 1.0, p.y * 2.0 + 1.0);
  bytes = vec4(tint(p, red), tint(p + vec2(2, 0), red), tint(p + vec2(4, 0), red), tint(p + vec2(6, 0), red));
}`;
const breathe = () => new Promise<void>(done => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); done(); }; port2.postMessage(0); });

/** How many frames can be on their way at the same time. */
export const AHEAD = 3;

export function createPacker(renderer: WebGLRenderer, width: number, height: number) {
  const gl = renderer.getContext() as WebGL2RenderingContext, bytes = width * height * 3 / 2;
  if (width % 8 || height % 4) throw new Error('This size does not divide into planes.');
  const program = gl.createProgram()!;
  for (const [kind, code] of [[gl.VERTEX_SHADER, CORNERS], [gl.FRAGMENT_SHADER, PLANES]] as const) { const shader = gl.createShader(kind)!; gl.shaderSource(shader, code); gl.compileShader(shader); gl.attachShader(program, shader); }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`The planes did not compile. ${gl.getProgramInfoLog(program)}`);
  const sheet = (wide: number, high: number, filter: number) => { const texture = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, texture); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, wide, high); for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value); return texture; };
  const film = sheet(width, height, gl.LINEAR), words = sheet(width, height, gl.LINEAR), planes = sheet(width / 4, height * 3 / 2, gl.NEAREST), target = gl.createFramebuffer()!, nothing = gl.createVertexArray()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, planes, 0);
  const whole = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  const slots = Array.from({ length: AHEAD }, () => { const buffer = gl.createBuffer()!; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer); gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes, gl.STREAM_READ); return { buffer, done: null as WebGLSync | null }; });
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  gl.useProgram(program); gl.uniform1i(gl.getUniformLocation(program, 'film'), 0); gl.uniform1i(gl.getUniformLocation(program, 'words'), 1); gl.uniform2f(gl.getUniformLocation(program, 'size'), width, height);
  renderer.resetState();
  if (!whole) throw new Error('The planes have nowhere to go.');
  let put = 0, taken = 0;
  return {
    /** Take the picture that was just drawn, with these words over it, and start sending it back. */
    put(over: HTMLCanvasElement) {
      const slot = slots[put++ % AHEAD];
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, film); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, width, height);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, words);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, over);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, width / 4, height * 3 / 2);
      for (const test of [gl.DEPTH_TEST, gl.BLEND, gl.CULL_FACE, gl.STENCIL_TEST]) gl.disable(test);
      gl.colorMask(true, true, true, true); gl.useProgram(program); gl.bindVertexArray(nothing); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, slot.buffer); gl.readPixels(0, 0, width / 4, height * 3 / 2, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      slot.done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      // The 3D library remembers how it left the card, so tell it that things have moved.
      renderer.resetState();
    },
    /** The oldest frame that is still on its way. */
    async take(): Promise<Uint8Array> {
      const slot = slots[taken++ % AHEAD], out = new Uint8Array(bytes);
      for (;;) { const state = gl.clientWaitSync(slot.done!, 0, 0); if (state === gl.ALREADY_SIGNALED || state === gl.CONDITION_SATISFIED) break; if (state === gl.WAIT_FAILED || gl.isContextLost()) throw new Error('The graphics card stopped.'); await breathe(); }
      gl.deleteSync(slot.done); slot.done = null;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, slot.buffer); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      return out;
    },
    dispose() { for (const { buffer, done } of slots) { gl.deleteBuffer(buffer); if (done) gl.deleteSync(done); } for (const texture of [film, words, planes]) gl.deleteTexture(texture); gl.deleteFramebuffer(target); gl.deleteVertexArray(nothing); gl.deleteProgram(program); renderer.resetState(); }
  };
}
export type Packer = ReturnType<typeof createPacker>;
