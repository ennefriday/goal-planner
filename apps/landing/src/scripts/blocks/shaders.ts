/** A block: which corner it is, moved to its place and made as large as it should be, with edges that stay round. */
export const BLOCK = `#version 300 es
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

/** How much of the sun reaches a point: nine looks at the shadow map. */
const SHADOW = `
uniform highp sampler2DShadow shade;
float lit(vec4 q){
  vec3 p = q.xyz / q.w * .5 + .5;
  if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1.) return 1.;
  float sum = 0., t = 1.6 / float(textureSize(shade, 0).x);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) sum += texture(shade, vec3(p.xy + vec2(x, y) * t, p.z - .0012));
  return sum / 9.;
}`

/** Sun, sky from above, a little shine, and darker between the blocks where they stand on the ground. */
export const PAINT = `#version 300 es
precision highp float;
in vec3 n, c, at; in vec4 inLight;
uniform vec3 sun, eye; uniform float floorShade;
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

/** The ground is the page itself. Only the shadows on it are drawn. */
export const GROUND = `#version 300 es
layout(location=0) in vec2 p; uniform mat4 view, light; out vec4 inLight;
void main(){ vec4 w = vec4(p.x * 60., 0., p.y * 60., 1.); inLight = light * w; gl_Position = view * w; }`
export const GROUND_SHADE = `#version 300 es
precision highp float; in vec4 inLight; uniform float night;
${SHADOW}
out vec4 o;
void main(){ o = vec4(0., 0., 0., (1. - lit(inLight)) * mix(.15, .5, night)); }`

/** For the shadow map only the distance counts. */
export const NOTHING = `#version 300 es
precision lowp float; void main(){}`
