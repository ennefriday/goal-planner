import { roundedCube } from './cube'
import { cross, dot, unit, type Vec3 } from './maths'
import { BLOCK, GROUND, GROUND_SHADE, NOTHING, PAINT } from './shaders'

/** Numbers for each block: x, bottom, z, turn, its three sizes and its colour. */
export const PER_BLOCK = 10

const SUN = unit([-0.46, 0.8, 0.39])

export interface Frame {
  blocks: Float32Array
  view: Float32Array
  eye: Vec3
  /** What the sun shines on: how far around, and how high above the ground its middle is. */
  around: number
  middle: number
  /** Darker between the blocks, from 0 to 1. */
  floorShade: number
  night: boolean
}

const nextFrame = () => new Promise((done) => requestAnimationFrame(done))

/** The sun sees everything the camera is about, as a flat picture of how far away it is. */
function sunFor(around: number, middle: number): Float32Array {
  const right = unit([SUN[2], 0, -SUN[0]])
  const up = cross(SUN, right)
  const centre: Vec3 = [0, middle, 0]
  const size = [1 / around, 1 / around, -1 / 40]
  const turn = [right, up, SUN].map((axis) => [...axis, -dot(axis, centre)] as const)
  const row = (r: number) => [0, 1, 2, 3].map((c) => (turn[r]?.[c] ?? 0) * (size[r] ?? 0))
  const [x, y, z] = [row(0), row(1), row(2)]
  return new Float32Array(
    [0, 1, 2, 3].flatMap((c) => [x[c] ?? 0, y[c] ?? 0, z[c] ?? 0, c < 3 ? 0 : 1]),
  )
}

/**
 * Everything that stays on the graphics chip. It is made in small steps, so that the page can be used meanwhile. Null when
 * the device can't do it.
 */
export async function gpuFor(gl: WebGL2RenderingContext, count: number, small: boolean) {
  // The browser may build the programs on the side. Asking for the result too early would make it wait.
  const aside = gl.getExtension('KHR_parallel_shader_compile')
  const start = (vertex: string, fragment: string) => {
    const program = gl.createProgram()
    for (const [type, text] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)
      if (!shader) continue
      gl.shaderSource(shader, text)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    return program
  }
  const programs = [
    start(BLOCK, PAINT),
    start(BLOCK, NOTHING),
    start(GROUND, GROUND_SHADE),
  ] as const
  for (const program of programs) {
    do await nextFrame()
    while (
      aside &&
      !gl.getProgramParameter(program, aside.COMPLETION_STATUS_KHR) &&
      !gl.isContextLost()
    )
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  }
  const [paint, depth, ground] = programs.map((program) => ({
    program,
    at: (name: string) => gl.getUniformLocation(program, name),
  }))
  if (!paint || !depth || !ground) return null

  const cube = roundedCube(small ? 2 : 3)
  const blockShape = gl.createVertexArray()
  gl.bindVertexArray(blockShape)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, cube.points, gl.STATIC_DRAW)
  for (const place of [0, 1]) {
    gl.enableVertexAttribArray(place)
    gl.vertexAttribPointer(place, 3, gl.FLOAT, false, 24, place * 12)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cube.list, gl.STATIC_DRAW)
  const each = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, each)
  gl.bufferData(gl.ARRAY_BUFFER, count * PER_BLOCK * 4, gl.DYNAMIC_DRAW)
  for (const [place, numbers, from] of [
    [2, 4, 0],
    [3, 3, 16],
    [4, 3, 28],
  ] as const) {
    gl.enableVertexAttribArray(place)
    gl.vertexAttribPointer(place, numbers, gl.FLOAT, false, PER_BLOCK * 4, from)
    gl.vertexAttribDivisor(place, 1)
  }
  const plane = gl.createVertexArray()
  gl.bindVertexArray(plane)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  const map = small ? 1024 : 2048
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, map, map)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
  for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR)
  for (const edge of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, edge, gl.CLAMP_TO_EDGE)
  const shade = gl.getParameter(gl.TEXTURE_BINDING_2D)
  const frame = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)

  const matrices = {
    paint: [paint.at('view'), paint.at('light')],
    depth: [depth.at('view'), depth.at('light')],
    ground: [ground.at('view'), ground.at('light')],
  } as const
  const [sun, eye, floorShade, night] = [
    paint.at('sun'),
    paint.at('eye'),
    paint.at('floorShade'),
    ground.at('night'),
  ]
  const drawBlocks = () =>
    gl.drawElementsInstanced(gl.TRIANGLES, cube.list.length, gl.UNSIGNED_SHORT, 0, count)

  return (scene: Frame) => {
    const light = sunFor(scene.around, scene.middle)
    const use = (program: WebGLProgram, [v, l]: (typeof matrices)['paint'], view: Float32Array) => {
      gl.useProgram(program)
      gl.uniformMatrix4fv(v, false, view)
      gl.uniformMatrix4fv(l, false, light)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, each)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, scene.blocks)

    // First from the sun, for the shadows.
    gl.enable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    gl.viewport(0, 0, map, map)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    use(depth.program, matrices.depth, light)
    gl.enable(gl.POLYGON_OFFSET_FILL)
    gl.polygonOffset(1.5, 2)
    gl.bindVertexArray(blockShape)
    drawBlocks()
    gl.disable(gl.POLYGON_OFFSET_FILL)

    // Then what is seen: the blocks, and the shadows on the page around them.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.bindTexture(gl.TEXTURE_2D, shade)
    use(paint.program, matrices.paint, scene.view)
    gl.uniform3fv(sun, SUN)
    gl.uniform3fv(eye, scene.eye)
    gl.uniform1f(floorShade, scene.floorShade)
    drawBlocks()
    use(ground.program, matrices.ground, scene.view)
    gl.uniform1f(night, scene.night ? 1 : 0)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.bindVertexArray(plane)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
}
