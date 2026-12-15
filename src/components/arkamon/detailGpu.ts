import type { DetailRequest } from './detail.worker'
import { CHOKE, EDGE_RADIUS, GUIDED_EPS, HALO_RADIUS, HALO_THRESHOLD, HALO_AUTHORED, HALO_MIX, OPAQUE, PURE_GUIDE, SCREEN_MIN } from '../../../scripts/arkamon-edge-refine.mjs'

// Combine the original video with the authored alpha, highlights and despill
// on the GPU. Never read a full canvas back to the main thread.
//
// Contorni HD (14 dicembre 2026, scripts/arkamon-edge-refine.mjs): tre passaggi
// sulla griglia della maschera stimano alpha ≈ A·guida + B (filtro guidato),
// l'ultimo passaggio applica A e B al video HD sui soli bordi netti, toglie
// l'alone chiaro attorno alla linea scura e colora i bordi con il video senza
// la dominante dello schermo. Senza render target in virgola mobile resta la
// composizione di prima.

const VERTEX = `#version 300 es
  out vec2 uv;
  void main() {
    vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    uv = vec2(p.x, 1.0 - p.y);
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  }`

const COMMON = `#version 300 es
  precision highp float;
  uniform int screen;
  float spill(vec3 c) {
    return screen == 0 ? c.g - max(c.r, c.b)
      : screen == 1 ? c.b - max(c.r, c.g) : min(c.r, c.b) - c.g;
  }
  float excess(vec3 c) { return max(spill(c), 0.0); }
`

// Guide averaged over the footprint of each matte pixel, with the matte alpha.
const GUIDE = COMMON + `
  uniform sampler2D video, matte;
  uniform vec4 crop;
  uniform ivec2 origin, low;
  out vec4 result;
  void main() {
    ivec2 texel = ivec2(gl_FragCoord.xy);
    float sum = 0.0;
    for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
      vec2 f = (vec2(texel) + (vec2(x, y) + 0.5) / 4.0) / vec2(low);
      sum += excess(texture(video, crop.xy + f * crop.zw).rgb);
    }
    float g = sum / 16.0;
    vec4 m = texelFetch(matte, origin + texel, 0);
    float p = m.a;
    result = vec4(g, p, g * p, g * g);
  }`

// Local linear model on a 5×5 window, plus the hard-edge weight on 7×7.
const MODEL = COMMON + `
  uniform sampler2D stats;
  uniform ivec2 low;
  out vec4 result;
  void main() {
    ivec2 texel = ivec2(gl_FragCoord.xy);
    vec4 sum = vec4(0.0);
    float high = 0.0, floorAlpha = 1.0, solid = 1.0;
    for (int y = -${EDGE_RADIUS}; y <= ${EDGE_RADIUS}; y++) for (int x = -${EDGE_RADIUS}; x <= ${EDGE_RADIUS}; x++) {
      vec4 s = texelFetch(stats, clamp(texel + ivec2(x, y), ivec2(0), low - 1), 0);
      if (abs(x) <= 2 && abs(y) <= 2) sum += s;
      if (abs(x) <= 1 && abs(y) <= 1) solid = min(solid, s.y);
      high = max(high, s.y);
      floorAlpha = min(floorAlpha, s.y);
    }
    sum /= 25.0;
    float a = (sum.z - sum.x * sum.y) / (sum.w - sum.x * sum.x + ${GUIDED_EPS.toFixed(6)});
    float b = sum.y - a * sum.x;
    float weight = clamp((high - 0.85) / 0.1, 0.0, 1.0) * clamp((0.15 - floorAlpha) / 0.1, 0.0, 1.0);
    result = vec4(a, b, weight, solid);
  }`

// Mean of A and B over 3×3, as in the fast guided filter; weight and solid interior pass through.
const SMOOTH = COMMON + `
  uniform sampler2D model;
  uniform ivec2 low;
  out vec4 result;
  void main() {
    ivec2 texel = ivec2(gl_FragCoord.xy);
    vec2 sum = vec2(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++)
      sum += texelFetch(model, clamp(texel + ivec2(x, y), ivec2(0), low - 1), 0).xy;
    result = vec4(sum / 9.0, texelFetch(model, texel, 0).zw);
  }`

const FINAL = COMMON + `
  uniform sampler2D video, matte, model;
  uniform vec4 crop, cell;
  uniform vec2 size;
  uniform bool refine, keepBody;
  in vec2 uv;
  out vec4 result;
  float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
  vec3 despill(vec3 c) {
    if (screen == 0) return vec3(c.r, min(c.g, max(c.r, c.b)), c.b);
    if (screen == 1) return vec3(c.r, c.g, min(c.b, max(c.r, c.g)));
    float s = max(min(c.r, c.b) - c.g, 0.0);
    return vec3(c.r - s, c.g, c.b - s);
  }
  vec3 straight(vec4 m) { return m.a > 0.0 ? m.rgb / m.a : vec3(0.0); }
  void main() {
    vec4 base = texture(matte, cell.xy + uv * cell.zw);
    vec3 rgb = texture(video, crop.xy + uv * crop.zw).rgb;
    vec3 colour = straight(base);
    float alpha = base.a;
    bool spilled = spill(rgb) > max(0.0, spill(colour)) + 12.0 / 255.0;
    if (alpha >= ${OPAQUE}.0 / 255.0 && !spilled) colour = rgb;
    vec4 m = refine ? texture(model, uv) : vec4(0.0);
    if (m.z > 0.0) {
      float g = excess(rgb);
      float a = clamp((m.x * g + m.y - ${CHOKE[0]}) / ${(CHOKE[1] - CHOKE[0]).toFixed(2)}, 0.0, 1.0);
      a = a * a * (3.0 - 2.0 * a);
      // Interno pieno della maschera d'autore: il bordo HD non ci apre buchi.
      float solid = clamp((m.w - 0.9) / 0.1, 0.0, 1.0);
      a = max(solid, base.a + m.z * (a - base.a));
      if (keepBody) {
        if (base.a == 0.0 && a > 0.0) {
          vec4 near = vec4(0.0);
          for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++)
            near += texture(matte, cell.xy + (uv + vec2(x, y) / size) * cell.zw);
          colour = straight(near);
        }
      } else {
        // The darkest pure foreground nearby: a lighter screen-mixed pixel is a halo.
        float outline = 1e4, screenNear = 0.0;
        for (int y = -${HALO_RADIUS}; y <= ${HALO_RADIUS}; y++) for (int x = -${HALO_RADIUS}; x <= ${HALO_RADIUS}; x++) {
          vec2 q = uv + vec2(x, y) / size;
          vec3 c = texture(video, crop.xy + q * crop.zw).rgb;
          screenNear = max(screenNear, excess(c));
          if (excess(c) < ${PURE_GUIDE} && texture(matte, cell.xy + q * cell.zw).a > 0.9) outline = min(outline, luma(c));
        }
        vec3 clean = despill(rgb);
        float mixed = screenNear > ${SCREEN_MIN} ? g / screenNear : 0.0;
        if (mixed >= ${HALO_MIX} && base.a < ${HALO_AUTHORED}) a *= 1.0 - clamp((luma(clean) - outline - ${HALO_THRESHOLD}.0 / 255.0) / (40.0 / 255.0), 0.0, 1.0);
        if (screenNear > ${SCREEN_MIN}) a *= clamp((0.9 * screenNear - g) / (0.15 * screenNear), 0.0, 1.0);
        a = max(a, solid);
        colour = a >= ${OPAQUE}.0 / 255.0 && !spilled ? rgb : clean;
      }
      alpha = a;
    }
    result = vec4(colour * alpha, alpha);
  }`

type Program = { program: WebGLProgram; uniform: (name: string) => WebGLUniformLocation | null }

function compile(gl: WebGL2RenderingContext, fragment: string): Program | undefined {
  const program = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
  return { program, uniform: name => gl.getUniformLocation(program, name) }
}

/** `software` accepts a software renderer: only for the visual checks of the shaders. */
export function createDetailGpu({ software = false } = {}) {
  const surface = new OffscreenCanvas(1, 1)
  const gl = surface.getContext('webgl2', { antialias: false, depth: false, failIfMajorPerformanceCaveat: !software })
  if (!gl) return
  const final = compile(gl, FINAL)
  if (!final) return
  // Float render targets are needed for the signed slope of the guided filter.
  const floats = !!gl.getExtension('EXT_color_buffer_float')
  const guide = floats ? compile(gl, GUIDE) : undefined
  const model = floats ? compile(gl, MODEL) : undefined
  const smooth = floats ? compile(gl, SMOOTH) : undefined
  const refine = !!(guide && model && smooth)

  const texture = (filter: number) => {
    const t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  // Units: 0 video, 1 matte, 2 statistics, 3 raw model, 4 smoothed model.
  const units = [texture(gl.LINEAR), texture(gl.LINEAR), texture(gl.NEAREST), texture(gl.NEAREST), texture(gl.LINEAR)]
  units.forEach((t, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t) })
  const targets = [2, 3, 4].map(unit => ({ unit, framebuffer: gl.createFramebuffer()!, width: 0, height: 0 }))
  const sizeTarget = (target: typeof targets[number], width: number, height: number) => {
    if (target.width === width && target.height === height) return
    gl.activeTexture(gl.TEXTURE0 + target.unit)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, units[target.unit], 0)
    target.width = width
    target.height = height
  }
  const use = ({ program, uniform }: Program, ints: Record<string, number> = {}) => {
    gl.useProgram(program)
    for (const [name, value] of Object.entries(ints)) gl.uniform1i(uniform(name), value)
  }

  return ({ width, height, geometry, video, page, x, y }: DetailRequest, matte: ImageBitmap) => {
    if (page) {
      gl.activeTexture(gl.TEXTURE1)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, page)
    }
    gl.activeTexture(gl.TEXTURE0)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video)
    const [left, top, w, h] = geometry.rect
    const [sx, sy, sw, sh] = geometry.crop
    const crop = [sx / video.displayWidth, sy / video.displayHeight, sw / video.displayWidth, sh / video.displayHeight] as const
    const screen = geometry.screen === 'green' ? 0 : geometry.screen === 'blue' ? 1 : 2

    if (refine) {
      const [statsTarget, modelTarget, smoothTarget] = targets
      for (const target of targets) sizeTarget(target, w, h)
      gl.viewport(0, 0, w, h)
      gl.bindFramebuffer(gl.FRAMEBUFFER, statsTarget.framebuffer)
      use(guide!, { video: 0, matte: 1, screen })
      gl.uniform4f(guide!.uniform('crop'), ...crop)
      gl.uniform2i(guide!.uniform('origin'), x + left, y + top)
      gl.uniform2i(guide!.uniform('low'), w, h)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindFramebuffer(gl.FRAMEBUFFER, modelTarget.framebuffer)
      use(model!, { stats: 2, screen })
      gl.uniform2i(model!.uniform('low'), w, h)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindFramebuffer(gl.FRAMEBUFFER, smoothTarget.framebuffer)
      use(smooth!, { model: 3, screen })
      gl.uniform2i(smooth!.uniform('low'), w, h)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    if (surface.width !== width) surface.width = width
    if (surface.height !== height) surface.height = height
    gl.viewport(0, 0, width, height)
    use(final, { video: 0, matte: 1, model: 4, screen, refine: refine ? 1 : 0, keepBody: geometry.keepBody ? 1 : 0 })
    gl.uniform4f(final.uniform('cell'), (x + left) / matte.width, (y + top) / matte.height, w / matte.width, h / matte.height)
    gl.uniform4f(final.uniform('crop'), ...crop)
    gl.uniform2f(final.uniform('size'), width, height)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw new Error('HD composition failed')
    return surface.transferToImageBitmap()
  }
}
