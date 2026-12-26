// The sky over the page: every function is a bird. Plain WebGL 2, no library.
//
// At first everybody flies in one great swarm. It is sorted by folder, so every folder has its own stretch of it. Then
// the ones that always gave the same answer leave the swarm and fly together. Where a bird is only depends on the
// time, so the same moment always looks the same, and the film for the README is made picture by picture.
//
// It has to be quick on a laptop without a graphics card. So the clouds are painted small and then stretched, and where
// a bird is gets worked out once for the bird, not once for each of its corners.
//
// birds: how many there are. flocks: [{ who: [bird, bird…] }], biggest first. rifts: [{ a, b }], two flocks, or birds
// given as ~bird, that go by the same name and do not agree.
// What the birds of a flock wear: body, wing tip and band. Flock number 6 looks like flock number 0 again.
const COATS = [
  [0xd81f36, 0x1c4fd0, 0xffd23a],
  [0x1747c4, 0x0b2a86, 0xffffff],
  [0x0b8a55, 0xd81f36, 0x1c4fd0],
  [0xffffff, 0xf4b400, 0xffe9a8],
  [0x6a2fa0, 0x35136b, 0xff9cc2],
  [0xf2711c, 0x0b8a55, 0xfff0c0],
]
function makeSky(canvas, { birds, flocks, rifts }) {
  const gl = canvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  if (!gl) return null
  const TAU = Math.PI * 2
  const dice = (s) => () => (s = (s * 48271) % 2147483647) / 2147483647
  const roll = dice(20261225)
  const bell = () => (roll() + roll() + roll() + roll() - 2) / 2 // around 0, never more than 1
  const smooth = (a, b, x) => {
    x = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return x * x * (3 - 2 * x)
  }

  // ---------- who flies where ----------
  const size = Math.min(1.12, Math.max(0.4, Math.cbrt(birds / 13000)))
  const [RING, WIDE, HIGH] = [96 * size, 25 * size, 11 * size]
  const nests = flocks.map(({ who }, k) => {
    const n = who.length
    const out = Math.sqrt((k + 0.15) / Math.max(9, flocks.length))
    const a = k * 2.399963 + 1.15
    const r = 1.5 * Math.sqrt(n) + 1.5
    const far = 74 * size * out
    // The biggest ones fly highest, like the crown of a tree.
    const y = (34 * (1 - out * out) + 4 + bell() * 9) * size
    return { k, n, r, x: Math.cos(a) * far, y, z: Math.sin(a) * far, turn: k % 2 ? 1 : -1 }
  })
  for (let round = 0; round < 90; round++)
    for (let i = 0; i < nests.length; i++) {
      const a = nests[i]
      for (let j = i + 1; j < nests.length; j++) {
        const b = nests[j]
        const [dx, dy, dz] = [b.x - a.x, (b.y - a.y) * 1.25, b.z - a.z]
        const gap = a.r + b.r + 2.2 - Math.hypot(dx, dy, dz)
        if (gap <= 0) continue
        const d = Math.hypot(dx, dy, dz) || 1
        const part = b.n / (a.n + b.n)
        a.x -= (dx / d) * gap * part
        a.y -= (dy / d) * gap * part * 0.8
        a.z -= (dz / d) * gap * part
        b.x += (dx / d) * gap * (1 - part)
        b.y += (dy / d) * gap * (1 - part) * 0.8
        b.z += (dz / d) * gap * (1 - part)
      }
      const out = Math.hypot(a.x, a.z) / (84 * size)
      if (out > 1) ((a.x /= out), (a.z /= out))
      a.y = Math.max(-4 * size, Math.min(52 * size, a.y))
    }

  const ring = new Float32Array(birds * 4)
  for (let i = 0; i < birds; i++)
    ring.set([((i + roll()) / birds) * TAU, bell(), bell(), roll() * TAU], i * 4)
  const nestOf = new Map()
  for (const f of nests) flocks[f.k].who.forEach((i, j) => nestOf.has(i) || nestOf.set(i, [f, j]))
  const lone = []
  const flying = []
  for (let i = 0; i < birds; i++) (nestOf.has(i) ? flying : lone).push(i)
  const loneData = new Float32Array(lone.length * 4)
  lone.forEach((i, at) => loneData.set(ring.subarray(i * 4, i * 4 + 4), at * 4))
  // Its place in the swarm, its flock, its place in there, and then the colours and the number of the flock.
  const WIDTH = 14
  const flockData = new Float32Array(flying.length * WIDTH)
  flying.forEach((i, at) => {
    const [f, j] = nestOf.get(i)
    const r = f.r * (0.3 + 0.7 * Math.sqrt((j + 0.5) / f.n))
    flockData.set(ring.subarray(i * 4, i * 4 + 4), at * WIDTH)
    flockData.set(
      [
        f.x,
        f.y,
        f.z,
        r,
        j * 2.399963,
        bell() * 0.95,
        f.turn * (1.5 / Math.sqrt(f.r)),
        roll() * 0.55,
        f.k % COATS.length,
        f.k,
      ],
      at * WIDTH + 4,
    )
  })

  // ---------- the time of day ----------
  // hour, then the sky from the top down to the horizon, the glow of the sun, the clouds below in the shade and in the
  // light, the light on the birds, and the birds that are nobody's copy.
  const DAY = [
    [0, 0x030b18, 0x0a2a3a, 0x1d5a5c, 0x9fe0cf, 0x04121c, 0x2f6e72, 0x9cc8c8, 0xdfe9cf],
    [4.6, 0x07142b, 0x1c3a5a, 0x55708a, 0xffc9a0, 0x0c1c30, 0x4e7388, 0xa8c4d8, 0xe6ead8],
    [5.6, 0x35588f, 0x9aa9cf, 0xffc3a0, 0xffe2b8, 0x5a6796, 0xffd2bd, 0xffe3d2, 0x232b52],
    [6.6, 0x6fa8e4, 0xb9d3f0, 0xffe2c4, 0xfff3d6, 0x8a9cc8, 0xfff0e2, 0xfff4e6, 0x25315c],
    [10, 0x3f93ea, 0x93c8f6, 0xe6f4ff, 0xffffff, 0x8fb4dc, 0xffffff, 0xffffff, 0x1f3763],
    [15, 0x4a97e6, 0x9fcbf2, 0xf2f3f0, 0xfff8e2, 0x90aed4, 0xfffaf0, 0xfffaf0, 0x22345c],
    [17.5, 0xf07a1c, 0xffa92e, 0xffd07a, 0xfff0b4, 0xb8583a, 0xffdc9a, 0xfff0d2, 0x3a1a0c],
    [18.6, 0x8a3a5e, 0xe8694a, 0xffa75a, 0xffd38a, 0x5a2f4e, 0xf08a5e, 0xffc7a0, 0x2a1020],
    [19.6, 0x1b1f4a, 0x5a3f74, 0xc96a5e, 0xff9f70, 0x1d1c3c, 0x7a5472, 0xc0a0b8, 0xe8dcc8],
    [21, 0x050f20, 0x0e3040, 0x22605f, 0x9fe0cf, 0x06161f, 0x347377, 0x9cc8c8, 0xdfe9cf],
    [24, 0x030b18, 0x0a2a3a, 0x1d5a5c, 0x9fe0cf, 0x04121c, 0x2f6e72, 0x9cc8c8, 0xdfe9cf],
  ].map(([hour, ...colours]) => [
    hour,
    colours.map((n) => [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255) ** 2.2)),
  ])
  // Where something is in the sky: how far to the right of where one looks at first, and how high.
  const inSky = (side, up) => {
    const [a, b] = [((side - 24) * Math.PI) / 180, (up * Math.PI) / 180]
    return [Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)]
  }
  let known = null
  const light = (hour) => {
    hour = ((hour % 24) + 24) % 24
    if (known?.hour === hour) return known
    const i = DAY.findLastIndex(([h]) => h <= hour)
    const [[from, a], [to, b]] = [DAY[i], DAY[i + 1]]
    const x = smooth(from, to, hour)
    const mix = a.map((c, k) => c.map((v, n) => (v + (b[k][n] - v) * x) ** (1 / 2.2)))
    const [top, middle, low, glow, shade, bright, shine, ink] = mix
    const late = hour < 12 ? hour + 24 : hour
    return (known = {
      hour,
      ...{ top, middle, low, glow, shade, bright, shine, ink },
      night: 1 - smooth(4.4, 5.6, hour) + smooth(18.9, 20.4, hour),
      sun: inSky(-20 + (40 * (hour - 6)) / 12, 56 * Math.sin(((hour - 5.9) / 12.2) * Math.PI)),
      moon: inSky(-14 + (late - 19) * 4.2, 9.5 * Math.sin(((late - 19.2) / 10.6) * Math.PI)),
      dark: hour < 5.1 || hour > 18.95, // so words on it have to be light
    })
  }

  // ---------- shaders ----------
  const HAZE = `
uniform vec3 uSun, uMoon, uTop, uMiddle, uLow, uGlow, uShade, uBright; uniform float uNight, T;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 haze(vec3 d){
  float up = max(d.y, 0.), s = max(dot(d, uSun), 0.), m = max(dot(d, uMoon), 0.);
  vec3 c = mix(uLow, uMiddle, smoothstep(0., .2, up));
  c = mix(c, uTop, smoothstep(.1, .72, up));
  float s4 = s * s * s * s, s12 = s4 * s4 * s4, m4 = m * m * m * m, m12 = m4 * m4 * m4;
  c = mix(c, uGlow, (1. - uNight) * (.75 * s12 + .25 * s12 * s12 * s12 * s12));
  return c + uGlow * uNight * (.17 * m12 + .22 * m12 * m12 * m12 * m12);
}`
  // The slow part of the sky, painted small. How much cloud there is goes into the fourth number.
  const FAR = `#version 300 es
precision highp float; in vec3 vRay; out vec4 o; uniform vec3 uEye;
${HAZE}
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
float puff(vec2 p){ float s = 0., a = .55; for (int i = 0; i < 5; i++) { s += a * (1. - abs(2. * noise(p) - 1.)); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .47; } return s; }
void main(){
  vec3 d = normalize(vRay - uEye), c = haze(d), lamp = normalize(mix(uSun, uMoon, uNight));
  float a = 0.;
  if (d.y > 0.) {
    vec2 w = d.xz / (d.y + .16); float v = fbm(vec2(w.x * 1.1 + T * .006, w.y * 2.6) + 7.);
    a = smoothstep(.45, .86, v) * smoothstep(0., .09, d.y) * (1. - smoothstep(.2, .8, d.y));
    c = mix(c, mix(uBright, haze(lamp), .55), a * mix(.62, .34, uNight));
  } else {
    // A sea of clouds far below.
    vec2 q = d.xz / max(-d.y, .02) * 1.9 + vec2(T * .02, T * .01);
    float n = puff(q), m = puff(q + normalize(lamp.xz) * .13), lit = clamp((n - m) * 2.4 + .5, 0., 1.);
    vec3 sea = mix(uShade, uBright, smoothstep(.08, 1., lit * .66 + n * .44));
    // The sun lays a path on them.
    sea += uGlow * .3 * pow(max(dot(normalize(vec3(d.x, -d.y * .4, d.z)), lamp), 0.), 14.) * lit * (1. - .35 * uNight);
    a = smoothstep(.0, .2, -d.y) * .95;
    c = mix(c, sea, a);
  }
  o = vec4(c, a);
}`
  // The quick part: the clouds stretched to the size of the page, the sun, the moon and the stars.
  const NEAR = `#version 300 es
precision highp float; in vec3 vRay; in vec2 vAt; out vec4 o; uniform vec3 uEye; uniform sampler2D uFar;
${HAZE}
void main(){
  vec3 d = normalize(vRay - uEye); vec4 f = texture(uFar, vAt); vec3 c = f.rgb; float clear = 1. - f.a * .7;
  c = mix(c, vec3(1.), smoothstep(.99955, .99972, dot(d, uSun)) * clear * step(0., d.y + .02) * (1. - uNight));
  c = mix(c, vec3(.97, 1., .93), smoothstep(.99963, .99976, dot(d, uMoon)) * clear * step(0., d.y + .02) * uNight);
  if (uNight > .01 && d.y > 0.) {
    vec2 g = d.xz / (d.y + .35) * 46.; float s = hash(floor(g));
    c += uNight * step(.985, s) * smoothstep(.42, 0., length(fract(g) - .5)) * (.35 + .65 * fract(s * 91.)) * smoothstep(.06, .4, d.y) * clear;
  }
  o = vec4(c + (hash(gl_FragCoord.xy) - .5) / 200., 1.);
}`
  const FULL = `#version 300 es
precision highp float; uniform mat4 uBack; out vec3 vRay; out vec2 vAt;
void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vec4 a = uBack * vec4(p, 1., 1.); vRay = a.xyz / a.w; vAt = p * .5 + .5; gl_Position = vec4(p, .99999, 1.); }`

  // Where a bird is, where it is heading, how big it is, how its wings stand, how much of its colours one sees and how
  // far it steps back. The answers go into a buffer, not into a picture.
  const FLY = `#version 300 es
precision highp float;
layout(location=0) in vec4 aRing; layout(location=1) in vec4 aNest; layout(location=2) in vec4 aOrbit; layout(location=3) in float aFlock;
uniform float T, G, uLone, uAway, uHush, uSize; uniform vec2 uPick, uOnes; uniform vec3 uShape, uEye; uniform vec4 uHawk;
out vec3 oAt; out vec3 oWay; out vec4 oDo;
vec3 swarm(vec4 r, float t){
  float a = r.x + t * .035;
  float swell = 1. + .42 * sin(a * 3. + t * .23) + .26 * sin(a * 5. - t * .19 + 1.);
  float d = uShape.x * (1. + .16 * uAway) + r.y * uShape.y * swell + uShape.x * (.075 * sin(a * 2. + t * .13) + .045 * sin(a * 7. - t * .31));
  float y = r.z * uShape.z * (2. - swell * .6) + uShape.x * (.10 * sin(a * 2. - t * .17 + 2.) + .045 * sin(a * 5. + t * .27 + r.y * 2.5));
  vec3 p = vec3(cos(a) * d, y - uShape.x * .24 * uAway, sin(a) * d);
  return p + 1.5 * vec3(sin(t * .9 + r.w * 3.), sin(t * .7 + r.w * 5.), cos(t * .8 + r.w * 4.));
}
vec3 nest(float t){
  float a = aOrbit.x + t * aOrbit.z, l = aOrbit.y;
  vec3 q = vec3(cos(a) * cos(l), sin(l) * .8 + .10 * sin(a * 2. + aNest.x), sin(a) * cos(l)) * aNest.w;
  float lean = .35 * sin(aNest.x * 1.7 + aNest.z); q = vec3(q.x, q.y * cos(lean) - q.z * sin(lean), q.y * sin(lean) + q.z * cos(lean));
  return aNest.xyz + q + vec3(0., 1.3 * sin(t * .5 + aNest.x), 0.);
}
// Birds make way for a hawk. It flies wherever the mouse points, so everything on that line is close to it.
vec3 dodge(vec3 p, float how){
  vec3 d = p - uEye; float z = dot(d, uHawk.xyz);
  if (uHawk.w < .001 || z < 1.) return p;
  vec3 v = d - uHawk.xyz * z; float l = length(v) + .001, r = z * .075 + 1.5;
  return p + v / l * r * 1.25 * uHawk.w * how * exp(-l * l / (r * r));
}
void main(){
  bool alone = uLone > .5;
  float e = alone ? 0. : smoothstep(0., 1., clamp((G - aOrbit.w) / .45, 0., 1.));
  vec3 p = swarm(aRing, T), q = swarm(aRing, T + .06);
  if (!alone) {
    vec3 lift = vec3(0., sin(e * 3.14159) * (10. + 8. * sin(aRing.w)), 0.);
    p = mix(p, nest(T), e) + lift; q = mix(q, nest(T + .06), e) + lift;
  }
  p = dodge(p, 1. - .7 * e); q = dodge(q, 1. - .7 * e);
  bool mine = alone ? aRing.x == uOnes.x || aRing.x == uOnes.y : abs(aFlock - uPick.x) < .5 || abs(aFlock - uPick.y) < .5;
  vec3 f = normalize(q - p + vec3(1e-5, 0., 0.)); f.y *= .6;
  float glide = smoothstep(-.35, .5, sin(T * .55 + aRing.w * 9.));
  oAt = p;
  oWay = normalize(f);
  // Nobody flies into our face.
  float close = smoothstep(3., 8., length(p - uEye));
  oDo = vec4(
    uSize * close * (alone ? (mine ? 3.4 : 1.) : mix(1., mine ? 2.65 : 2.15, e)),
    mix(.16, sin(T * (alone ? 9. : 6.5) + aRing.w * 7.) * .85, glide) + .10,
    alone ? (mine ? 2. : 0.) : smoothstep(.45, .95, e),
    mine ? 0. : uHush * (alone ? .74 : .55));
}`
  const BIRD_V = `#version 300 es
precision highp float;
layout(location=0) in vec4 aMesh; layout(location=1) in float aRole; layout(location=2) in vec3 aAt; layout(location=3) in vec3 aWay; layout(location=4) in vec4 aDo; layout(location=5) in float aCoat;
uniform mat4 uView, uProj; uniform vec3 uInk, uHot, uCoat[18];
out vec3 vAt; flat out vec3 vColor; flat out float vDim;
void main(){
  vec3 r = normalize(cross(vec3(0., 1., 0.), aWay)), u = cross(aWay, r);
  float reach = abs(aMesh.x), flap = aDo.y * aMesh.w;
  vec3 m = vec3(aMesh.x * (1. - .22 * abs(flap)), aMesh.y + flap * reach + .35 * flap * max(reach - .7, 0.), aMesh.z) * aDo.x;
  vAt = aAt + r * m.x + u * m.y + aWay * m.z;
  int k = int(aCoat + .5) * 3, w = int(aRole + .5);
  vec3 c = w == 0 ? uCoat[k] : w == 1 ? uCoat[k + 1] : w == 2 ? uCoat[k + 2] : w == 3 ? vec3(.09, .07, .05) : vec3(1.);
  vColor = aDo.z > 1.5 ? uHot : mix(uInk, c, aDo.z);
  vDim = aDo.w;
  gl_Position = uProj * uView * vec4(vAt, 1.);
}`
  const BIRD_F = `#version 300 es
precision highp float;
in vec3 vAt; flat in vec3 vColor; flat in float vDim; out vec4 o; uniform vec3 uEye, uShine; uniform float uFog;
${HAZE}
void main(){
  vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt))), d = vAt - uEye, lamp = mix(uSun, uMoon, uNight); float far = length(d); d /= far;
  if (dot(n, d) > 0.) n = -n;
  float s = max(dot(d, lamp), 0.); s *= s * s;
  vec3 c = vColor * (mix(vec3(.6), uTop, .22) + uShine * .46 * max(dot(n, normalize(lamp + vec3(0., .9, 0.))), 0.) + uGlow * .2 * s * s);
  vec3 h = haze(d);
  o = vec4(mix(mix(c, h, vDim), h, 1. - exp(-pow(far * uFog, 1.7))), 1.);
}`
  // A ribbon between two points: a crack between two flocks that disagree, or the way back to where a function lives.
  const LINE_V = `#version 300 es
precision highp float;
layout(location=0) in vec2 aEnd; layout(location=1) in vec3 aFrom; layout(location=2) in vec3 aTo; layout(location=3) in vec2 aKind;
uniform mat4 uView, uProj; uniform float T; uniform vec2 uRes; out float vAlong; out float vSide; out float vKind;
float h(float n){ return fract(sin(n) * 43758.5453); }
vec3 path(float s){
  vec3 d = aTo - aFrom; float l = length(d); vec3 p = mix(aFrom, aTo, s);
  p.y += sin(s * 3.14159) * l * (aKind.x < .5 ? .16 : .22);
  if (aKind.x < .5) {
    float b = floor(T * 6. + aKind.y * 9.) + aKind.y * 17., n = s * 15., i = floor(n), f = n - i;
    p += (mix(vec3(h(i + b), h(i * 3.1 + b), h(i * 7.7 + b)), vec3(h(i + 1. + b), h((i + 1.) * 3.1 + b), h((i + 1.) * 7.7 + b)), f) - .5) * min(6., l * .16) * sin(s * 3.14159);
  }
  return p;
}
void main(){
  float s = aEnd.x; vec4 a = uProj * uView * vec4(path(s), 1.), b = uProj * uView * vec4(path(s < .5 ? s + .02 : s - .02), 1.);
  vec2 d = (b.xy / b.w - a.xy / a.w) * uRes * (s < .5 ? 1. : -1.); d = normalize(d + 1e-5);
  float w = (aKind.x < .5 ? 4.6 : 1.5) * uRes.y / 900.;
  gl_Position = a + vec4(vec2(-d.y, d.x) * aEnd.y * w / uRes * 2. * a.w, 0., 0.);
  vAlong = s; vSide = aEnd.y; vKind = aKind.x;
}`
  const LINE_F = `#version 300 es
precision highp float; in float vAlong; in float vSide; in float vKind; out vec4 o; uniform vec3 uHot, uThread; uniform float uShow, T;
void main(){ float soft = vKind < .5 ? .35 * (1. - abs(vSide)) + 1. - smoothstep(.16, .42, abs(vSide)) : 1. - smoothstep(.45, 1., abs(vSide));
  float a = vKind < .5 ? uShow * soft : uShow * soft * (.25 + .75 * smoothstep(.0, .25, fract(vAlong * 2. - T * .35))) * .75;
  o = vec4(vKind < .5 ? uHot : uThread, a); }`

  const waste = [] // what has to go when somebody else gets the sky
  const program = (vs, fs, keep) => {
    const p = gl.createProgram()
    for (const [kind, text] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ]) {
      const s = gl.createShader(kind)
      gl.shaderSource(s, text)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
      gl.attachShader(p, s)
    }
    if (keep) gl.transformFeedbackVaryings(p, keep, gl.INTERLEAVED_ATTRIBS)
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
    waste.push(() => gl.deleteProgram(p))
    const at = {}
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i).name.replace('[0]', '')
      at[name] = gl.getUniformLocation(p, name)
    }
    return { p, at }
  }
  const fly = program(FLY, '#version 300 es\nprecision lowp float; void main(){}', ['oAt', 'oWay', 'oDo'])
  const birdy = program(BIRD_V, BIRD_F)
  const far = program(FULL, FAR)
  const near = program(FULL, NEAR)
  const lines = program(LINE_V, LINE_F)

  // ---------- one bird, flying towards +z ----------
  // x, y, z, and how much it moves with the wing. Then what colour: 0 body, 1 wing tip, 2 band, 3 beak, 4 face.
  const mesh = []
  const tri = (role, ...points) => points.forEach((p) => mesh.push(...p, role))
  const both = (role, ...points) => {
    tri(role, ...points)
    tri(role, ...points.map(([x, y, z, w]) => [-x, y, z, w]))
  }
  const drop = (role, z0, z1, w, h, y) => {
    const [front, back, mid] = [[0, y, z1, 0], [0, y, z0, 0], z0 + (z1 - z0) * 0.62]
    const [up, down, side] = [
      [0, y + h, mid, 0],
      [0, y - h * 0.9, mid, 0],
      [w, y, mid, 0],
    ]
    for (const end of [front, back]) {
      both(role, end, side, up)
      both(role, end, side, down)
    }
  }
  drop(0, -0.55, 0.62, 0.17, 0.17, 0)
  drop(0, 0.42, 0.86, 0.14, 0.15, 0.07)
  both(4, [0.05, 0.13, 0.78, 0], [0.142, 0.07, 0.68, 0], [0.06, 0.0, 0.8, 0])
  both(3, [0, 0.13, 0.82, 0], [0.06, 0.05, 0.8, 0], [0, -0.03, 0.98, 0])
  both(1, [0, 0.02, -0.42, 0], [0.13, 0.02, -0.5, 0], [0.04, 0, -1.65, 0])
  const [a1, a2, b1, b2, c1, c2, tip] = [
    [0.1, 0.06, 0.3, 1],
    [0.1, 0.06, -0.28, 1],
    [0.52, 0.06, 0.4, 1],
    [0.48, 0.06, -0.3, 1],
    [0.82, 0.06, 0.34, 1],
    [0.76, 0.06, -0.3, 1],
    [1.5, 0.06, -0.22, 1],
  ]
  both(0, a1, a2, b1)
  both(0, b1, a2, b2)
  both(2, b1, b2, c1)
  both(2, c1, b2, c2)
  both(1, c1, c2, tip)
  const fancy = mesh.length / 5
  // From far away nobody sees more than this.
  both(0, [0, 0, 0.75, 0], [0.12, 0, 0, 0], [0, 0, -0.95, 0])
  both(0, [0.03, 0.03, 0.34, 1], [0.03, 0.03, -0.26, 1], [0.72, 0.03, 0.26, 1])
  both(0, [0.72, 0.03, 0.26, 1], [0.36, 0.03, -0.27, 1], [1.4, 0.03, -0.2, 1])
  const plain = mesh.length / 5 - fancy

  const buffer = (data, use = gl.STATIC_DRAW) => {
    const b = gl.createBuffer()
    waste.push(() => gl.deleteBuffer(b))
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, data, use)
    return b
  }
  // [which attribute, how many numbers]. -1 is a gap.
  const attributes = (from, list, stride, each) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, from)
    let at = 0
    for (const [where, n] of list) {
      if (where >= 0) {
        gl.enableVertexAttribArray(where)
        gl.vertexAttribPointer(where, n, gl.FLOAT, false, stride * 4, at * 4)
        gl.vertexAttribDivisor(where, each)
      }
      at += n
    }
  }
  const array = (setup) => {
    const vao = gl.createVertexArray()
    waste.push(() => gl.deleteVertexArray(vao))
    gl.bindVertexArray(vao)
    setup?.()
    gl.bindVertexArray(null)
    return vao
  }
  const meshBuffer = buffer(new Float32Array(mesh))
  const body = (now) => {
    attributes(
      meshBuffer,
      [
        [0, 4],
        [1, 1],
      ],
      5,
      0,
    )
    attributes(
      now,
      [
        [2, 3],
        [3, 3],
        [4, 4],
      ],
      10,
      1,
    )
  }
  // First every bird of a crowd is worked out, then all of them are drawn.
  const crowd = (n, data, stride, list, coat) => {
    const source = buffer(data)
    const now = buffer(Math.max(1, n) * 40, gl.DYNAMIC_COPY)
    return {
      n,
      now,
      think: array(() => attributes(source, list, stride, 0)),
      show: array(() => {
        body(now)
        if (coat) attributes(source, coat, stride, 1)
      }),
    }
  }
  const loners = crowd(lone.length, loneData, 4, [[0, 4]])
  const flocked = crowd(
    flying.length,
    flockData,
    WIDTH,
    [
      [0, 4],
      [1, 4],
      [2, 4],
      [-1, 1],
      [3, 1],
    ],
    [
      [-1, 12],
      [5, 1],
    ],
  )
  const feedback = gl.createTransformFeedback()
  waste.push(() => gl.deleteTransformFeedback(feedback))
  const hawkBuffer = buffer(40, gl.DYNAMIC_DRAW)
  const hawkArray = array(() => body(hawkBuffer))

  const strip = []
  for (let i = 0; i <= 48; i++) strip.push(i / 48, -1, i / 48, 1)
  const stripBuffer = buffer(new Float32Array(strip))
  const lineBuffer = buffer(32, gl.DYNAMIC_DRAW)
  const lineArray = array(() => {
    attributes(stripBuffer, [[0, 2]], 2, 0)
    attributes(
      lineBuffer,
      [
        [1, 3],
        [2, 3],
        [3, 2],
      ],
      8,
      1,
    )
  })
  const nothing = array()

  // The small picture of the clouds.
  const small = gl.createTexture()
  const frame = gl.createFramebuffer()
  waste.push(
    () => gl.deleteTexture(small),
    () => gl.deleteFramebuffer(frame),
  )
  let room = ''
  const makeRoom = (w, h) => {
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, small)
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    if (room === `${w} ${h}`) return
    room = `${w} ${h}`
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, small, 0)
  }

  // ---------- the same sums, for the mouse and the names ----------
  const swarm = (i, t, away) => {
    const [x, y, z, w] = [ring[i * 4], ring[i * 4 + 1], ring[i * 4 + 2], ring[i * 4 + 3]]
    const { sin, cos } = Math
    const a = x + t * 0.035
    const swell = 1 + 0.42 * sin(a * 3 + t * 0.23) + 0.26 * sin(a * 5 - t * 0.19 + 1)
    const d =
      RING * (1 + 0.16 * away) +
      y * WIDE * swell +
      RING * (0.075 * sin(a * 2 + t * 0.13) + 0.045 * sin(a * 7 - t * 0.31))
    const up =
      z * HIGH * (2 - swell * 0.6) +
      RING * (0.1 * sin(a * 2 - t * 0.17 + 2) + 0.045 * sin(a * 5 + t * 0.27 + y * 2.5))
    return [
      cos(a) * d + 1.5 * sin(t * 0.9 + w * 3),
      up - RING * 0.24 * away + 1.5 * sin(t * 0.7 + w * 5),
      sin(a) * d + 1.5 * cos(t * 0.8 + w * 4),
    ]
  }
  // A bird in its flock, or one that has none.
  const row = new Map(flying.map((i, at) => [i, at * WIDTH]))
  const where = (i, t) => {
    if (!row.has(i)) return swarm(i, t, 1)
    const { sin, cos } = Math
    const [x, y, z, r, from, l, speed] = flockData.subarray(row.get(i) + 4, row.get(i) + 11)
    const a = from + t * speed
    const [q, u, w] = [cos(a) * cos(l) * r, (sin(l) * 0.8 + 0.1 * sin(a * 2 + x)) * r, sin(a) * cos(l) * r]
    const lean = 0.35 * sin(x * 1.7 + z)
    return [
      x + q,
      y + u * cos(lean) - w * sin(lean) + 1.3 * sin(t * 0.5 + x),
      z + u * sin(lean) + w * cos(lean),
    ]
  }
  const centre = (k, t) => {
    const f = nests[k]
    return [f.x, f.y + 1.3 * Math.sin(t * 0.5 + f.x), f.z]
  }

  // ---------- looking ----------
  const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const unit = (a) => {
    const l = Math.hypot(...a) || 1
    return [a[0] / l, a[1] / l, a[2] / l]
  }
  // cam: { yaw, pitch, far, at: [x, y, z], shift: [x, y], lens }. shift moves the picture aside to make room for words.
  const look = (cam, W, H) => {
    const eye = [
      cam.at[0] + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.far,
      cam.at[1] + Math.sin(cam.pitch) * cam.far,
      cam.at[2] + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.far,
    ]
    const f = unit(minus(cam.at, eye))
    const r = unit(cross(f, [0, 1, 0]))
    const u = cross(r, f)
    const view = [
      r[0],
      u[0],
      -f[0],
      0,
      r[1],
      u[1],
      -f[1],
      0,
      r[2],
      u[2],
      -f[2],
      0,
      -dot(r, eye),
      -dot(u, eye),
      dot(f, eye),
      1,
    ]
    const wide = W / H
    const s = 1 / Math.tan((cam.lens ?? 0.82) / 2)
    const [near, end] = [0.5, 900]
    const [sx, sy] = cam.shift ?? [0, 0]
    const proj = [
      s / wide,
      0,
      0,
      0,
      0,
      s,
      0,
      0,
      -sx,
      -sy,
      (end + near) / (near - end),
      -1,
      0,
      0,
      (2 * end * near) / (near - end),
      0,
    ]
    // From the picture back into the world, without the general way to turn a matrix around.
    const X = r.map((v) => (v * wide) / s)
    const Y = u.map((v) => v / s)
    const Z = f.map((v, i) => v - (r[i] * sx * wide) / s - (u[i] * sy) / s + eye[i])
    const back = [...X, 0, ...Y, 0, 0, 0, 0, 0, ...Z, 1]
    return { eye, view, proj, back, W, H, f, r, u, s, wide, sx, sy }
  }
  // Where a point of the world is in the picture, and how far away. Null if it is behind us.
  const project = (v, p) => {
    const d = minus(p, v.eye)
    const z = dot(d, v.f)
    if (z < 1) return null
    const x = (dot(d, v.r) * v.s) / v.wide / z + v.sx
    const y = (dot(d, v.u) * v.s) / z + v.sy
    return [((x + 1) / 2) * v.W, ((1 - y) / 2) * v.H, z]
  }

  // And the other way round: in which direction a point of the picture is. x and y go from 0 to 1.
  const towards = (v, x, y) => {
    const [a, b] = [((x * 2 - 1 - v.sx) * v.wide) / v.s, (1 - y * 2 - v.sy) / v.s]
    return unit(v.f.map((n, i) => n + v.r[i] * a + v.u[i] * b))
  }

  const rgb = (n) => [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
  const coats = new Float32Array(COATS.flat().flatMap(rgb))

  // A flock, or a bird given as ~bird.
  const end = (x, t, away) => (x < 0 ? swarm(~x, t, away) : centre(x, t))

  // t: seconds. gather: 0 everybody is in the swarm, 1 the flocks have formed. hour: the time of day.
  // show: how clearly one sees the rifts. pick: one flock or bird to look at, or two that do not agree.
  // hush: how far the others step back. lines: how clearly one sees what leads from there.
  // hawk: [x, y, strength, right, down], where it is in the picture, from 0 to 1, and where it is going.
  const draw = ({
    t,
    gather,
    cam,
    hour = 17.5,
    pick = [],
    hush = 1,
    lines: clear = hush,
    show = 0,
    hawk,
  }) => {
    const away = smooth(0, 1, gather)
    const [W, H] = [canvas.width, canvas.height]
    const v = look(cam, W, H)
    const l = light(hour)
    const all = {
      ...{
        uSun: l.sun,
        uMoon: l.moon,
        uTop: l.top,
        uMiddle: l.middle,
        uLow: l.low,
        uGlow: l.glow,
        uShade: l.shade,
      },
      ...{
        uBright: l.bright,
        uShine: l.shine,
        uInk: l.ink,
        uEye: v.eye,
        uHot: l.dark ? [1, 0.42, 0.34] : [0.86, 0.06, 0.12],
      },
    }
    const use = ({ p, at }) => {
      gl.useProgram(p)
      for (const name in all) if (at[name]) gl.uniform3fv(at[name], all[name])
      if (at.T) gl.uniform1f(at.T, t)
      if (at.uNight) gl.uniform1f(at.uNight, l.night)
      if (at.uView) gl.uniformMatrix4fv(at.uView, false, v.view)
      if (at.uProj) gl.uniformMatrix4fv(at.uProj, false, v.proj)
      if (at.uBack) gl.uniformMatrix4fv(at.uBack, false, v.back)
      return at
    }

    // Where is everybody?
    let at = use(fly)
    const [flocksIn, onesIn] = [
      pick.filter((x) => x >= 0),
      pick.filter((x) => x < 0).map((x) => ring[~x * 4]),
    ]
    const [hx, hy, fear = 0, right = 0, down = 0] = hawk ?? []
    const line = fear > 0.01 && towards(v, hx, hy)
    gl.uniform3f(at.uShape, RING, WIDE, HIGH)
    gl.uniform1f(at.G, gather * 1.55)
    gl.uniform1f(at.uAway, away)
    gl.uniform2f(at.uPick, flocksIn[0] ?? -9, flocksIn[1] ?? -9)
    gl.uniform2f(at.uOnes, onesIn[0] ?? -9, onesIn[1] ?? -9)
    gl.uniform1f(at.uHush, pick.length ? hush : 0)
    gl.uniform1f(at.uSize, 1.05)
    gl.uniform4f(at.uHawk, ...(line || [0, 0, 1]), fear)
    gl.enable(gl.RASTERIZER_DISCARD)
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback)
    for (const [i, c] of [flocked, loners].entries()) {
      if (!c.n) continue
      gl.uniform1f(at.uLone, i)
      gl.bindVertexArray(c.think)
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, c.now)
      gl.beginTransformFeedback(gl.POINTS)
      gl.drawArrays(gl.POINTS, 0, c.n)
      gl.endTransformFeedback()
    }
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null)
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null)
    gl.disable(gl.RASTERIZER_DISCARD)

    // The clouds, small.
    const less = Math.min(1, 640 / Math.max(W, H))
    const [w, h] = [W, H].map((n) => Math.max(2, Math.round(n * less)))
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
    makeRoom(w, h)
    gl.viewport(0, 0, w, h)
    use(far)
    gl.bindVertexArray(nothing)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)

    // The birds first, then the sky wherever nobody is.
    gl.viewport(0, 0, W, H)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    at = use(birdy)
    gl.uniform3fv(at.uCoat, coats)
    gl.uniform1f(at.uFog, (0.0042 / Math.sqrt(size)) * (W < H ? 0.72 : 1))
    const flock = (vao, first, corners, n) => {
      gl.bindVertexArray(vao)
      if (n) gl.drawArraysInstanced(gl.TRIANGLES, first, corners, n)
    }
    flock(flocked.show, 0, fancy, flocked.n)
    flock(loners.show, fancy, plain, loners.n)
    if (line) {
      const place = v.eye.map((n, i) => n + line[i] * cam.far * 0.55)
      const way = unit(v.f.map((n, i) => n * 0.35 + v.r[i] * right - v.u[i] * down))
      gl.bindBuffer(gl.ARRAY_BUFFER, hawkBuffer)
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([...place, ...way, fear * cam.far * 0.02, 0.12 + 0.3 * Math.sin(t * 5), 0, 0]),
        gl.DYNAMIC_DRAW,
      )
      flock(hawkArray, fancy, plain, 1)
    }
    use(near)
    gl.bindVertexArray(nothing)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    // The lines come last, because one can see through them.
    const list = []
    const between = (a, b, i) => list.push(...end(a, t, away), ...end(b, t, away), 0, i)
    if (pick.length > 1) between(pick[0], pick[1], 0)
    else if (pick[0] >= 0)
      for (const i of flocks[pick[0]].who) list.push(...centre(pick[0], t), ...swarm(i, t, away), 1, i)
    else if (!pick.length && show > 0.02)
      for (const [i, { a, b }] of rifts.slice(0, 16).entries()) between(a, b, i)
    if (list.length) {
      at = use(lines)
      gl.uniform2f(at.uRes, W, H)
      gl.uniform3fv(at.uThread, l.dark ? [1, 0.9, 0.6] : l.ink)
      gl.uniform1f(at.uShow, pick.length ? clear : show)
      gl.bindVertexArray(lineArray)
      gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      gl.depthMask(false)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, strip.length / 2, list.length / 8)
      gl.depthMask(true)
    }
    gl.bindVertexArray(null)
    return v
  }
  const close = () => waste.splice(0).forEach((f) => f())
  return { draw, light, project, end, where, nests, size, close }
}
