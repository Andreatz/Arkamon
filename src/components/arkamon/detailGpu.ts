import type { DetailRequest } from './detail.worker'

// Combine the original video with the authored alpha, highlights and despill
// in a single GPU pass. Never read a full canvas back to the main thread.
export function createDetailGpu() {
  const surface = new OffscreenCanvas(1, 1)
  const gl = surface.getContext('webgl2', { antialias: false, depth: false, failIfMajorPerformanceCaveat: true })
  if (!gl) return
  const program = gl.createProgram()!
  const attach = (type: number, source: string) => {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  attach(gl.VERTEX_SHADER, `#version 300 es
    out vec2 uv;
    void main() {
      vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      uv = vec2(p.x, 1.0 - p.y);
      gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
    }`)
  attach(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    uniform sampler2D video, matte;
    uniform vec4 crop, cell;
    uniform int screen;
    in vec2 uv;
    out vec4 result;
    float spill(vec3 c) {
      return screen == 0 ? c.g - max(c.r, c.b)
        : screen == 1 ? c.b - max(c.r, c.g) : min(c.r, c.b) - c.g;
    }
    void main() {
      vec4 base = texture(matte, cell.xy + uv * cell.zw);
      result = base;
      if (base.a < 235.0 / 255.0) return;
      vec3 rgb = texture(video, crop.xy + uv * crop.zw).rgb;
      if (spill(rgb) <= max(0.0, spill(base.rgb / base.a)) + 12.0 / 255.0)
        result.rgb = rgb * base.a;
    }`)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
  gl.useProgram(program)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const cell = uniform('cell'), crop = uniform('crop'), screen = uniform('screen')
  for (const [unit, name] of ['video', 'matte'].entries()) {
    gl.uniform1i(uniform(name), unit)
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }
  return ({ width, height, geometry, video, page, x, y }: DetailRequest, matte: ImageBitmap) => {
    if (surface.width !== width) surface.width = width
    if (surface.height !== height) surface.height = height
    gl.viewport(0, 0, width, height)
    if (page) {
      gl.activeTexture(gl.TEXTURE1)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, page)
    }
    gl.activeTexture(gl.TEXTURE0)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video)
    const [left, top, w, h] = geometry.rect
    const [sx, sy, sw, sh] = geometry.crop
    gl.uniform4f(cell, (x + left) / matte.width, (y + top) / matte.height, w / matte.width, h / matte.height)
    gl.uniform4f(crop, sx / video.displayWidth, sy / video.displayHeight, sw / video.displayWidth, sh / video.displayHeight)
    gl.uniform1i(screen, geometry.screen === 'green' ? 0 : geometry.screen === 'blue' ? 1 : 2)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw new Error('HD composition failed')
    return surface.transferToImageBitmap()
  }
}
