/* 365 blocks, one for each day of a year. One set of blocks makes every picture on the page: it only moves them.
   Plain WebGL 2, no library. `state` is set by the page, and a frame is drawn only when something changed. */
export const DAYS = 365

const VERTEX = `#version 300 es
layout(location=0) in vec3 side;    // which corner, -1 or 1 on each axis
layout(location=1) in vec3 normal;
layout(location=2) in vec4 place;   // x, bottom, z, turn
layout(location=3) in vec3 size;
layout(location=4) in vec3 colour;
uniform mat4 view, light;
out vec3 n, c, at; out vec4 inLight;
void main(){
  float r = min(.15, .42 * min(size.x, size.y));
  vec3 p = side * (size * .5 - r) + normal * r;
  float s = sin(place.w), k = cos(place.w);
  mat3 turn = mat3(k,0.,-s, 0.,1.,0., s,0.,k);
  p = turn * p; n = turn * normal;
  at = p + vec3(place.x, place.y + size.y * .5, place.z);
  c = colour;
  inLight = light * vec4(at + n * .03, 1.);
  gl_Position = view * vec4(at, 1.);
}`
const SHADOW = `
uniform highp sampler2DShadow shade;
float lit(vec4 q){
  vec3 p = q.xyz / q.w * .5 + .5;
  if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1.) return 1.;
  float sum = 0., t = 1.6 / float(textureSize(shade, 0).x);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) sum += texture(shade, vec3(p.xy + vec2(x, y) * t, p.z - .0012));
  return sum / 9.;
}`
const FRAGMENT = `#version 300 es
precision highp float;
in vec3 n, c, at; in vec4 inLight;
uniform vec3 sun, eye; uniform float floorShade, night;
${SHADOW}
out vec4 o;
void main(){
  vec3 N = normalize(n);
  float d = max(dot(N, sun), 0.);
  float l = d * lit(inLight);
  float sky = .5 + .5 * N.y;
  float deep = mix(1., mix(.62, 1., smoothstep(0., 1.1, at.y)), floorShade);
  vec3 base = pow(c, vec3(2.2));
  vec3 col = base * (mix(.3, .5, sky) * deep + l * .66);
  vec3 h = normalize(sun + normalize(eye - at));
  col += pow(max(dot(N, h), 0.), 42.) * .1 * l * (.25 + base);
  o = vec4(pow(col, vec3(1. / 2.2)), 1.);
}`
const FLOOR_V = `#version 300 es
layout(location=0) in vec2 p; uniform mat4 view, light; out vec4 inLight; out vec2 q;
void main(){ vec4 w = vec4(p.x * 60., 0., p.y * 60., 1.); q = w.xz; inLight = light * w; gl_Position = view * w; }`
const FLOOR_F = `#version 300 es
precision highp float; in vec4 inLight; in vec2 q; uniform float night;
${SHADOW}
out vec4 o;
void main(){ o = vec4(0., 0., 0., (1. - lit(inLight)) * mix(.15, .5, night)); }`
const DEPTH_F = `#version 300 es
precision lowp float; void main(){}`

/** A cube with round edges. Only the edges have extra points, so the flat faces cost nothing. */
function roundedCube(steps) {
  const points = []
  const list = []
  const line = []
  for (const s of [-1, 1])
    for (let j = 0; j <= steps; j++) line.push([s, Math.tan(((s < 0 ? -1 + j / steps : j / steps) * Math.PI) / 4)])
  const faces = [[0, 1, 2, 1], [2, 1, 0, 1], [0, 1, 2, -1], [2, 1, 0, -1], [0, 2, 1, 1]]
  for (const [a, b, c, dir] of faces) {
    const first = points.length / 6
    for (const [sv, v] of line)
      for (const [su, u] of line) {
        const n = [0, 0, 0]
        n[a] = u
        n[b] = v
        n[c] = dir
        const long = Math.hypot(...n)
        const s = [0, 0, 0]
        s[a] = su
        s[b] = sv
        s[c] = dir
        points.push(...s, ...n.map((x) => x / long))
      }
    const w = line.length
    for (let y = 0; y < w - 1; y++)
      for (let x = 0; x < w - 1; x++) {
        const i = first + y * w + x
        list.push(i, i + 1, i + w, i + 1, i + w + 1, i + w)
      }
  }
  return { points: new Float32Array(points), list: new Uint16Array(list) }
}

const multiply = (a, b) => {
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
  return o
}
const mix = (a, b, t) => a + (b - a) * t
const clamp = (x) => Math.min(1, Math.max(0, x))
export const ease = (x) => { const t = clamp(x); return t * t * t * (t * (t * 6 - 15) + 10) }
const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
function hills(x, y) {
  const at = (i, j) => hash(i * 57 + j * 131)
  const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j)
  return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v)
}

/** Looks at `target` from an angle. `shift` moves the picture on the screen without turning anything. */
function camera({ target, yaw, pitch, dist, shift }, aspect, fov) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw)
  const back = [sy * cp, sp, cy * cp], right = [cy, 0, -sy]
  const up = [back[1] * right[2] - back[2] * right[1], back[2] * right[0] - back[0] * right[2], back[0] * right[1] - back[1] * right[0]]
  const eye = target.map((t, k) => t + back[k] * dist)
  const dot = (a) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2])
  const look = [right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, dot(right), dot(up), dot(back), 1]
  const f = 1 / Math.tan(fov / 2), near = Math.max(.5, dist - 60), far = dist + 90
  const lens = [f / aspect, 0, 0, 0, 0, f, 0, 0, -shift[0], -shift[1], (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]
  return { matrix: multiply(lens, look), eye, right, up, back, f }
}

const hex = (c) => [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16) / 255)

export function createBlocks(canvas, { colours, areaAt, calm, small }) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' })
  if (!gl) return null
  const program = (v, f) => {
    const p = gl.createProgram()
    for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(type)
      gl.shaderSource(s, text)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    const at = (name) => gl.getUniformLocation(p, name)
    return { p, at: Object.fromEntries(['view', 'light', 'sun', 'eye', 'shade', 'floorShade', 'night'].map((n) => [n, at(n)])) }
  }
  const main = program(VERTEX, FRAGMENT), depth = program(VERTEX, DEPTH_F), ground = program(FLOOR_V, FLOOR_F)

  const cube = roundedCube(small ? 2 : 3)
  const blocks = gl.createVertexArray()
  gl.bindVertexArray(blocks)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, cube.points, gl.STATIC_DRAW)
  for (const [k, at] of [[0, 0], [1, 12]]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 24, at) }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cube.list, gl.STATIC_DRAW)
  const each = new Float32Array(DAYS * 10), eachBuffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, eachBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, each.byteLength, gl.DYNAMIC_DRAW)
  for (const [k, n, at] of [[2, 4, 0], [3, 3, 16], [4, 3, 28]]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, 40, at); gl.vertexAttribDivisor(k, 1) }
  const plane = gl.createVertexArray()
  gl.bindVertexArray(plane)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  const MAP = small ? 1024 : 2048
  const shade = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, shade)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, MAP, MAP)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
  const frame = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)

  const SUN = [-.46, .8, .39].map((x, _, a) => x / Math.hypot(...a))
  const FOV = .42
  const fill = new Float32Array(DAYS), lift = new Float32Array(DAYS), fall = new Float32Array(DAYS).fill(calm ? 1 : 0)
  const roll = Float32Array.from({ length: DAYS }, (_, i) => hash(i + 3))
  let grid, tall, width = 1, height = 1, near = null, last = 0, dirty = true, running = false, born = 0
  /** What the page asks for. `week` 0 to 1 turns the field into seven towers. `year` 0 to 1 is the last scene. */
  const state = { scene: 'field', week: 0, year: 0, filled: () => false, area: 'health', today: 0, night: false, on: true, clear: 480 }

  function layout() {
    tall = innerWidth < innerHeight * .9
    const n = tall ? 15 : 25, rows = tall ? 25 : 15
    grid = Array.from({ length: DAYS }, (_, i) => {
      const y = Math.floor(i / n), x = i % n
      return { x: x - (n - 1) / 2, z: y - (rows - 1) / 2, area: areaAt(x, y, n, rows), high: .55 + 2.1 * hills(x * .34 + 9, y * .34 + 4) ** 1.5 + .25 * hash(i + 77) }
    })
    dirty = true
  }

  /** How far away the camera has to be for something this wide and high to fit. */
  const fit = (w, h, share) => {
    const f = 1 / Math.tan(FOV / 2)
    return Math.max((h * f) / 2 / share[1], (w * f) / 2 / share[0] / (width / height))
  }

  function pose() {
    const aspect = width / height, k = ease(state.week)
    if (state.scene === 'field') {
      const wide = clamp((aspect - .6) / 1.1)
      const a = { target: [0, 0, 0], yaw: mix(-.62, -.66, wide), pitch: mix(.72, .52, wide), dist: tall ? fit(15, 15, [.86, 1]) : fit(29, 13, [.79, .72]), shift: tall ? [.1, 1 - (2 * (state.clear + width * .47)) / height] : [.66, -.42] }
      const towers = fit(tall ? 17.5 : 24, 9.4, tall ? [.96, .5] : [.8, .46])
      const b = { target: [0, 4, 0], yaw: -.16, pitch: .2, dist: towers, shift: [0, tall ? -.36 : -.38] }
      return { target: a.target.map((x, i) => mix(x, b.target[i], k)), yaw: mix(a.yaw, b.yaw, k), pitch: mix(a.pitch, b.pitch, k), dist: mix(a.dist, b.dist, k), shift: a.shift.map((x, i) => mix(x, b.shift[i], k)) }
    }
    const t = ease(state.year), w = tall ? 15.4 : 25.4, h = tall ? 25.4 : 15.4
    const top = fit(w, h, tall ? [.92, .66] : [.88, .7])
    return { target: [mix(tall ? 1 : -3, 0, t), mix(1, 0, t), mix(2, 0, t)], yaw: mix(-.75, 0, t), pitch: mix(.2, Math.PI / 2, t), dist: mix(tall ? 26 : 19, top, t), shift: [0, mix(-.28, tall ? -.2 : -.17, t)] }
  }

  let sharp = Math.min(devicePixelRatio || 1, small ? 1.6 : 2), slow = 0
  const measure = () => { canvas.width = Math.round(width * sharp); canvas.height = Math.round(height * sharp) }

  function draw(now) {
    running = false
    if (!state.on) return
    // Eight slow frames in a row, and the picture gets a little less sharp instead of jerky.
    const took = now - last
    slow = took > 26 && took < 400 ? slow + 1 : 0
    if (slow > 7 && sharp > .8) { sharp *= .8; slow = 0; measure() }
    const step = Math.min(.05, (now - last) / 1000 || .016)
    last = now
    born ||= now
    const view = pose(), cam = camera(view, width / height, FOV)
    let still = true
    const go = (from, to, speed) => { const next = calm ? to : mix(from, to, 1 - Math.exp(-speed * step)); if (Math.abs(next - to) > .002) { still = false; return next } return to }

    // Where the pointer is on the ground.
    let hit = null
    if (near && !calm) {
      const x = (near[0] + -view.shift[0]) * (width / height) / cam.f, y = (near[1] - view.shift[1]) / cam.f
      const ray = [0, 1, 2].map((i) => cam.right[i] * x + cam.up[i] * y - cam.back[i])
      if (ray[1] < -.02) { const t = (.6 - cam.eye[1]) / ray[1]; hit = [cam.eye[0] + ray[0] * t, cam.eye[2] + ray[2] * t] }
    }

    const field = state.scene === 'field', flat = field ? 0 : ease((state.year - .35) / .5)
    const weekSize = tall ? 1.85 : 2.15, apart = tall ? 2.42 : 3.3
    const wish = colours[state.area]
    for (let i = 0; i < DAYS; i++) {
      const g = grid[i], [solid, tint] = colours[g.area]
      fill[i] = go(fill[i], state.filled(i) ? 1 : 0, 7)
      const d = hit ? Math.hypot(g.x - hit[0], g.z - hit[1]) : 9
      lift[i] = go(lift[i], hit && d < 5 ? Math.exp(-d * d / 3.2) : 0, 9)
      const wait = (Math.hypot(g.x, g.z) * .035 + roll[i] * .12) * 1000
      if (fall[i] < 1) { fall[i] = clamp((now - born - wait) / 750); if (fall[i] < 1) still = false }
      const drop = 1 - (1 - fall[i]) ** 4
      const high = mix(mix(.34, g.high, fill[i]), .5, flat) + lift[i] * mix(1.3, .5, flat)
      let x = g.x, y = (1 - drop) * 9, z = g.z, turn = 0, sx = .9, sy = high, sz = .9
      let r = mix(tint[0], solid[0], fill[i]), q = mix(tint[1], solid[1], fill[i]), b = mix(tint[2], solid[2], fill[i])
      if (field && state.week > 0) {
        const t = ease(clamp(state.week * 1.55 - roll[i] * .3 - (g.x / 25 + .5) * .25))
        const day = (state.today + i) % 7, level = Math.floor(i / 7)
        x = mix(x, (day - 3) * apart, t)
        z = mix(z, 0, t)
        y = mix(y, level * .162, t) + Math.sin(t * Math.PI) * (2 + roll[i] * 5)
        turn = Math.sin(t * Math.PI) * (roll[i] - .5) * 5 + t * (hash(i + 900) - .5) * .09
        sx = sz = mix(.9, weekSize, t)
        sy = mix(sy, .14, t)
        const c = i % 7 === 0 ? wish[0] : colours.plain
        r = mix(r, c[0], t); q = mix(q, c[1], t); b = mix(b, c[2], t)
      }
      each.set([x, y, z, turn, sx, sy, sz, r, q, b], i * 10)
    }

    // The sun sees everything the camera is about.
    const R = field ? mix(17, 14, ease(state.week)) : 17
    const S = SUN, sr = [S[2], 0, -S[0]].map((v) => v / Math.hypot(S[0], S[2]))
    const su = [S[1] * sr[2] - S[2] * sr[1], S[2] * sr[0] - S[0] * sr[2], S[0] * sr[1] - S[1] * sr[0]]
    const mid = field ? [0, 4 * ease(state.week), 0] : [0, 0, 0], dot = (a) => -(a[0] * mid[0] + a[1] * mid[1] + a[2] * mid[2])
    const light = new Float32Array([sr[0] / R, su[0] / R, -S[0] / 40, 0, sr[1] / R, su[1] / R, -S[1] / 40, 0, sr[2] / R, su[2] / R, -S[2] / 40, 0, dot(sr) / R, dot(su) / R, -dot(S) / 40, 1])

    gl.bindBuffer(gl.ARRAY_BUFFER, eachBuffer)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, each)
    gl.enable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    gl.viewport(0, 0, MAP, MAP)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.useProgram(depth.p)
    gl.uniformMatrix4fv(depth.at.view, false, light)
    gl.uniformMatrix4fv(depth.at.light, false, light)
    gl.enable(gl.POLYGON_OFFSET_FILL)
    gl.polygonOffset(1.5, 2)
    gl.bindVertexArray(blocks)
    gl.drawElementsInstanced(gl.TRIANGLES, cube.list.length, gl.UNSIGNED_SHORT, 0, DAYS)
    gl.disable(gl.POLYGON_OFFSET_FILL)

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.bindTexture(gl.TEXTURE_2D, shade)
    gl.useProgram(main.p)
    gl.uniformMatrix4fv(main.at.view, false, cam.matrix)
    gl.uniformMatrix4fv(main.at.light, false, light)
    gl.uniform3fv(main.at.sun, SUN)
    gl.uniform3fv(main.at.eye, cam.eye)
    gl.uniform1f(main.at.floorShade, field ? 1 - ease(state.week) : 1 - flat)
    gl.uniform1f(main.at.night, state.night ? 1 : 0)
    gl.drawElementsInstanced(gl.TRIANGLES, cube.list.length, gl.UNSIGNED_SHORT, 0, DAYS)
    gl.useProgram(ground.p)
    gl.uniformMatrix4fv(ground.at.view, false, cam.matrix)
    gl.uniformMatrix4fv(ground.at.light, false, light)
    gl.uniform1f(ground.at.night, state.night ? 1 : 0)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.bindVertexArray(plane)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    api.project = (p) => { const m = cam.matrix, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5) * width, (.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5) * height] }
    api.towers = Array.from({ length: 7 }, (_, d) => api.project([(d - 3) * apart, 0, weekSize / 2]))
    api.onDraw?.()
    if (!still || dirty) { dirty = false; ask() }
  }
  const ask = () => { if (!running && state.on) { running = true; requestAnimationFrame(draw) } }

  const api = {
    state,
    set(change) { Object.assign(state, change); ask() },
    point(x, y) { near = x === null ? null : [(x / width) * 2 - 1, 1 - (y / height) * 2]; ask() },
    resize() {
      width = canvas.clientWidth || innerWidth
      height = canvas.clientHeight || innerHeight
      measure()
      layout()
      ask()
    },
    colours(next) { Object.assign(colours, next); ask() },
  }
  api.resize()
  return api
}
export { hex }
