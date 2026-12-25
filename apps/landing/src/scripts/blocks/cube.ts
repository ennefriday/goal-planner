/**
 * A cube with round edges. Only the edges have extra points, so the flat faces cost nothing. The side that stands on the
 * ground is never seen and left out.
 */
export function roundedCube(steps: number): { points: Float32Array; list: Uint16Array } {
  const points: number[] = []
  const list: number[] = []
  // Along one edge: the side it belongs to, and how far the surface has turned there.
  const line: [number, number][] = []
  for (const side of [-1, 1])
    for (let j = 0; j <= steps; j++) {
      const turned = side < 0 ? -1 + j / steps : j / steps
      line.push([side, Math.tan((turned * Math.PI) / 4)])
    }
  // Each face: its two axes, the axis it looks along, and which way.
  type Axis = 0 | 1 | 2
  const faces: [Axis, Axis, Axis, number][] = [
    [0, 1, 2, 1],
    [2, 1, 0, 1],
    [0, 1, 2, -1],
    [2, 1, 0, -1],
    [0, 2, 1, 1],
  ]
  for (const [a, b, c, way] of faces) {
    const first = points.length / 6
    for (const [sideV, v] of line)
      for (const [sideU, u] of line) {
        const side = [0, 0, 0]
        side[a] = sideU
        side[b] = sideV
        side[c] = way
        const normal = [0, 0, 0]
        normal[a] = u
        normal[b] = v
        normal[c] = way
        const long = Math.hypot(...normal)
        points.push(...side, ...normal.map((x) => x / long))
      }
    const width = line.length
    for (let y = 0; y < width - 1; y++)
      for (let x = 0; x < width - 1; x++) {
        const i = first + y * width + x
        list.push(i, i + 1, i + width, i + 1, i + width + 1, i + width)
      }
  }
  return { points: new Float32Array(points), list: new Uint16Array(list) }
}
