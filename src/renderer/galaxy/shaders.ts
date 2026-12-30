/** Дальнее бледнеет и синеет, ближнее ярче. uFog равен расстоянию общего вида. */
const AIR = /* glsl */ `
uniform float uFog;
float air(float depth) { return mix(1.35, 0.42, smoothstep(0.45, 1.95, depth / uFog)); }
vec3 airTint(vec3 c, float depth) { return mix(c, dot(c, vec3(0.34)) * vec3(0.62, 0.45, 1.5), 0.5 * smoothstep(0.9, 1.9, depth / uFog)); }
`;

/** Раскрытие скопления, вылет из центра при запуске и волна смены яркости. */
const MOVE = /* glsl */ `
attribute vec3 aShift; attribute float aCat, aWave, aFrom, aTo;
uniform float uOpenA, uOpenB, uCatA, uCatB, uIntro, uBlend, uWave;
vec3 moved(vec3 p) {
  float open = abs(aCat - uCatA) < 0.5 ? uOpenA : abs(aCat - uCatB) < 0.5 ? uOpenB : 0.0;
  return (p + aShift * open) * uIntro;
}
float levelNow() { return mix(aFrom, aTo, clamp(uBlend * (1.0 + uWave) - aWave * uWave, 0.0, 1.0)); }
`;

/** Половина сцены, которую рисуем: -1 за дырой, 1 перед ней, 0 всё сразу. */
const SIDE = /* glsl */ `
uniform float uSide, uHoleDepth;
bool wrongSide(float depth) { return uSide != 0.0 && (depth - uHoleDepth) * uSide > 0.0; }
`;

export const nodeVert = /* glsl */ `
attribute vec3 aColor; attribute float aSize, aSeed;
uniform float uScale, uTime, uMinPx, uMaxPx, uDpr;
varying vec3 vColor, vLight; varying float vLevel, vBall, vSeed;
${SIDE}${AIR}${MOVE}
void main() {
  vec4 mv = modelViewMatrix * vec4(moved(position), 1.0);
  float depth = -mv.z, level = levelNow();
  float px = aSize * uScale / max(depth, 0.1) * (0.8 + 0.2 * min(level, 2.5));
  // Вблизи звезда растёт всё медленнее и не заливает экран.
  px = px * uMaxPx / (px + uMaxPx);
  gl_PointSize = max(px, uMinPx);
  float twinkle = 0.88 + 0.12 * sin(uTime * (0.6 + aSeed) + aSeed * 40.0);
  // Мелкая точка не может быть меньше uMinPx, поэтому дальние гаснут яркостью.
  vColor = airTint(aColor, depth) * level * twinkle * air(depth) * clamp(px / uMinPx, 0.35, 1.0) * smoothstep(1.5, 5.0, depth);
  vLevel = level; vSeed = aSeed;
  // Притушенная звезда остаётся светом: непрозрачный шар на ярком фоне выглядел бы серым.
  vBall = smoothstep(24.0, 40.0, px / uDpr) * smoothstep(0.35, 0.8, level);
  // Источник света один на всех: чёрная дыра в центре мира.
  vLight = normalize((modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz - mv.xyz);
  gl_Position = projectionMatrix * mv;
  if (wrongSide(depth)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const nodeFrag = /* glsl */ `
uniform sampler2D tNoise; uniform float uTime;
varying vec3 vColor, vLight; varying float vLevel, vBall, vSeed;
void main() {
  vec2 p = (gl_PointCoord - 0.5) * vec2(2.0, -2.0);
  float r = length(p);
  if (r > 1.0) discard;
  float edge = 1.0 - r;
  vec3 white = vec3(1.0, 0.95, 0.98);
  vec3 halo = vColor * (exp(-r * r * 7.0) * mix(0.30, 0.62, vBall) * edge + pow(edge, 3.0) * 0.18);
  vec3 spark = mix(vColor, white * max(vLevel, 0.0), 0.72) * exp(-r * r * 46.0) * 1.9;
  // Крупная звезда становится шаром: раскалённая середина, тёмный край, пятна и более яркая сторона к чёрной дыре.
  const float R = 0.27;
  float a = smoothstep(R, R - 0.03, r) * vBall;
  vec3 ball = vec3(0.0);
  if (a > 0.0) {
    vec3 n = vec3(p / R, sqrt(max(1.0 - r * r / (R * R), 0.0)));
    float lit = smoothstep(-0.9, 0.9, dot(n, vLight));
    vec2 uv = vec2(atan(n.x, n.z) * 0.16 + uTime * 0.008 + vSeed, n.y * 0.24 + vSeed * 3.0);
    float spots = smoothstep(0.25, 0.75, texture2D(tNoise, uv).b);
    vec3 hot = mix(vColor * 0.75, white * max(vLevel, 0.35) * 1.25, pow(n.z, 1.7) * 0.8);
    ball = hot * (0.30 + 0.80 * lit) * (0.55 + 0.75 * spots);
  }
  gl_FragColor = vec4(mix(halo + spark, ball + halo * 0.25, a), a);
}`;

export const dustVert = /* glsl */ `
attribute vec3 aColor; attribute float aSize, aSeed;
uniform float uScale, uTime, uMinPx, uSwirl, uDim, uIntro;
varying vec3 vColor;
${SIDE}${AIR}
void main() {
  vec3 p = position;
  float show = 1.0;
  if (uSwirl > 0.0) {
    // Вещество падает по спирали: position хранит (угол, высота, фаза).
    float k = fract(position.z + uTime * uSwirl * (0.6 + aSeed * 0.8));
    float r = mix(44.0, 9.5, pow(k, 0.8));
    float a = position.x + 62.0 / sqrt(r) + uTime * 0.05;
    p = vec3(cos(a) * r, position.y * (0.25 + r * 0.055), sin(a) * r);
    show = smoothstep(0.0, 0.12, k) * smoothstep(1.0, 0.93, k) * (0.55 + 1.5 * k * k);
  }
  vec4 mv = modelViewMatrix * vec4(p * mix(0.4, 1.0, uIntro), 1.0);
  float depth = -mv.z, px = aSize * uScale / max(depth, 0.1);
  gl_PointSize = clamp(px, uMinPx, 14.0);
  float twinkle = 0.75 + 0.25 * sin(uTime * (0.4 + aSeed * 1.3) + aSeed * 60.0);
  vColor = airTint(aColor, depth) * twinkle * uDim * show * air(depth) * clamp(px / uMinPx, 0.3, 1.0) * smoothstep(2.0, 12.0, depth);
  gl_Position = projectionMatrix * mv;
  if (wrongSide(depth)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const dustFrag = /* glsl */ `
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vColor * exp(-r * r * 3.0) * smoothstep(1.0, 0.6, r) * 1.15, 1.0);
}`;

export const edgeVert = /* glsl */ `
attribute vec3 aColor; attribute float aT, aBase, aDir;
varying vec3 vColor; varying float vT, vLevel, vDepth, vBase;
${AIR}${MOVE}
void main() {
  vec4 mv = modelViewMatrix * vec4(moved(position), 1.0);
  vDepth = -mv.z; vBase = aBase; vLevel = levelNow();
  // Импульс бежит от заметки под курсором, а не от начала линии.
  vT = aDir < 0.0 ? 1.0 - aT : aT;
  vColor = airTint(aColor, vDepth) * air(vDepth);
  gl_Position = projectionMatrix * mv;
}`;

export const edgeFrag = /* glsl */ `
uniform float uTime;
varying vec3 vColor; varying float vT, vLevel, vDepth, vBase;
${SIDE}
void main() {
  if (wrongSide(vDepth)) discard;
  float ends = 0.45 + 0.55 * abs(vT * 2.0 - 1.0);
  float lit = max(vLevel - 1.0, 0.0);
  float d = fract(vT - uTime * 0.55), e = fract(vT - uTime * 0.55 + 0.5);
  float pulse = lit * (pow(d, 14.0) * 2.6 + pow(e, 22.0) * 1.3);
  float a = vBase * min(vLevel, 1.0) * ends + lit * 0.26 + pulse;
  gl_FragColor = vec4(mix(vColor, vec3(1.0, 0.92, 1.0), min(lit * 0.35 + pulse, 1.0)) * a * smoothstep(1.0, 9.0, vDepth), 1.0);
}`;

/** Облака: дымка скоплений и слои туманности. Квадраты всегда повёрнуты к камере. */
export const hazeVert = /* glsl */ `
attribute vec3 aCenter, aColor; attribute float aRadius, aSeed, aCat;
uniform float uIntro, uOpenA, uOpenB, uCatA, uCatB;
varying vec3 vColor; varying vec2 vP; varying float vSeed;
${SIDE}
void main() {
  vec4 mv = modelViewMatrix * vec4(aCenter * uIntro, 1.0);
  float depth = -mv.z, open = abs(aCat - uCatA) < 0.5 ? uOpenA : abs(aCat - uCatB) < 0.5 ? uOpenB : 0.0;
  vP = position.xy; vSeed = aSeed;
  vColor = aColor * smoothstep(0.35, 1.5, depth / aRadius) * (1.0 + open * 2.2);
  mv.xy += position.xy * aRadius * (1.0 + open * 0.2);
  gl_Position = projectionMatrix * mv;
  if (wrongSide(depth)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const hazeFrag = /* glsl */ `
uniform float uDim, uTime; uniform sampler2D tNoise;
varying vec3 vColor; varying vec2 vP; varying float vSeed;
void main() {
  float e = max(1.0 - length(vP), 0.0);
  float c = cos(vSeed * 6.28), s = sin(vSeed * 6.28);
  vec2 q = mat2(c, -s, s, c) * vP * 0.33 + vSeed * 7.0;
  float n = texture2D(tNoise, q + uTime * 0.0012).b * 0.65 + texture2D(tNoise, q * 2.1 - uTime * 0.002).b * 0.35;
  gl_FragColor = vec4(vColor * e * e * smoothstep(0.26, 0.74, n) * 2.0 * uDim, 1.0);
}`;

export const quadVert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Туманность считается один раз в текстуру, а не каждый кадр. */
export const nebulaFrag = /* glsl */ `
varying vec2 vUv;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat3(0.0,0.8,0.6,-0.8,0.36,-0.48,-0.6,-0.48,0.64) * p * 2.03 + 7.1; a *= 0.5; } return s; }
void main() {
  float lon = (vUv.x - 0.5) * 6.2831853, lat = (vUv.y - 0.5) * 3.1415927;
  vec3 d = vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon));
  float a = fbm(d * 2.1 + 3.0), b = fbm(d * 3.4 + a * 1.6 + 11.0);
  vec3 c = vec3(0.0055, 0.0035, 0.019);
  c += vec3(0.020, 0.005, 0.080) * smoothstep(0.30, 0.80, a);
  c += vec3(0.002, 0.005, 0.085) * smoothstep(0.38, 0.85, b);
  c += vec3(0.060, 0.010, 0.085) * pow(smoothstep(0.44, 0.90, a * 0.55 + b * 0.5), 2.0);
  gl_FragColor = vec4(c, 1.0);
}`;

export const skyVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww;
}`;

export const skyFrag = /* glsl */ `
uniform sampler2D tSky; varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  gl_FragColor = vec4(texture2D(tSky, vec2(atan(d.z, d.x) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.1415927 + 0.5)).rgb, 1.0);
}`;

/** Чёрная дыра: лучи идут по геодезическим Шварцшильда, единица длины равна радиусу горизонта.
 *  Диск объёмный: плотность копится вдоль луча, поэтому его форма честно меняется с любой стороны. */
export const holeFrag = /* glsl */ `
#define RI 10.5
#define DISK_IN 2.3
#define DISK_OUT 9.2
uniform sampler2D tScene, tNoise;
uniform mat4 uInvProj, uCamWorld, uViewProj;
uniform mat3 uToDisk;
uniform vec3 uCamPos;
uniform float uRs, uTime, uDim, uFlare;
varying vec2 vUv;

float halfHeight(float r) { return 0.10 + 0.085 * (r - DISK_IN); }
/** Плазма: полосы вдоль орбиты, сдвинутые по высоте, чтобы слои не совпадали. */
float plasma(float r, float turn, float y) {
  float a = textureLod(tNoise, vec2(r * 0.085 + y * 0.10, turn * 2.0 + log(r) * 0.55), 0.0).r;
  float b = textureLod(tNoise, vec2(r * 0.21 - y * 0.22 + 0.3, turn * 3.0 + log(r) * 0.9 + 0.17), 0.0).g;
  float c = textureLod(tNoise, vec2(turn * 1.0 + log(r) * 0.45, r * 0.06 + y * 0.12), 0.0).b;
  return a * 0.34 + b * 0.18 + c * 0.48;
}
float density(vec3 p, float r) {
  float x = (r - DISK_IN) / (DISK_OUT - DISK_IN);
  if (x < 0.0 || x > 1.0) return 0.0;
  float y = p.y / halfHeight(r);
  if (abs(y) > 2.2) return 0.0;
  // Внутренние слои обгоняют внешние. Две фазы сменяют друг друга, чтобы полосы не закручивались без конца.
  float turn = atan(p.z, p.x) / 6.2831853, w = 0.95 / pow(r, 1.5), T = 24.0;
  float f1 = fract(uTime / T), f2 = fract(uTime / T + 0.5);
  float n = mix(plasma(r, turn - f1 * T * w, y), plasma(r + 4.7, turn - f2 * T * w, y), abs(f1 * 2.0 - 1.0));
  float clumps = smoothstep(0.30 + 0.12 * abs(y), 0.68, n);
  return clumps * exp(-y * y * 1.25) * smoothstep(0.0, 0.05, x) * pow(1.0 - x, 0.95);
}
float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

void main() {
  vec4 v4 = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 dirW = normalize(mat3(uCamWorld) * (v4.xyz / v4.w));
  vec3 rd = uToDisk * dirW, ro = uToDisk * uCamPos / uRs;
  float b = dot(ro, rd), h = b * b - dot(ro, ro) + RI * RI;
  if (h < 0.0 || -b + sqrt(h) < 0.0) { gl_FragColor = vec4(texture2D(tScene, vUv).rgb, 1.0); return; }
  float jitter = dither(gl_FragCoord.xy);
  vec3 p = ro + rd * max(-b - sqrt(h), 0.0), v = rd, light = vec3(0.0);
  vec3 L = cross(p, v);
  float h2 = dot(L, L), impact = sqrt(h2), trans = 1.0;
  bool captured = false;
  for (int i = 0; i < STEPS; i++) {
    float r = length(p);
    if (r < 1.0) { captured = true; break; }
    if (i > 0 && r > RI && dot(p, v) > 0.0) break;
    // В пустоте шагаем широко, у диска мелко: до слоя остаётся gap.
    float gap = abs(p.y) - 1.7 * halfHeight(clamp(length(p.xz), DISK_IN, DISK_OUT));
    float dt = clamp(min(r * STEP_K * 1.5, max(gap / max(abs(v.y), 0.25), 0.0) * 0.8 + r * STEP_K * 0.42), 0.035, 1.3);
    if (i == 0) dt *= jitter;
    v += -1.5 * h2 * p / (r * r * r * r * r) * dt;
    vec3 q = p + v * dt;
    if (gap < 0.25) {
      vec3 m = mix(p, q, jitter);
      float R = length(m.xz), d = density(m, R);
      if (d > 0.003) {
        vec3 dir = normalize(v);
        vec3 vel = normalize(cross(m, vec3(0.0, 1.0, 0.0))) * sqrt(0.5 / max(R - 1.0, 0.5));
        float g = sqrt(1.0 - dot(vel, vel)) / (1.0 + dot(vel, dir)), beam = pow(g, 3.2);
        // Свет идёт от внутренней кромки: сгустки ближе к дыре затеняют то, что за ними.
        vec3 inward = m * (1.0 - 0.42 / R);
        float shade = exp(-2.6 * density(inward, length(inward.xz)));
        float x = (R - DISK_IN) / (DISK_OUT - DISK_IN);
        vec3 c = mix(vec3(1.0, 0.74, 1.0), vec3(0.56, 0.15, 1.0), smoothstep(0.0, 0.30, x));
        c = mix(c, vec3(0.20, 0.07, 0.90), smoothstep(0.25, 0.9, x));
        c = mix(c, vec3(1.0, 0.86, 1.0), clamp((beam - 1.35) * 0.40, 0.0, 0.9));
        float heat = (0.35 + 2.3 * pow(1.0 - x, 2.6)) * (0.30 + 1.0 * shade) * beam * (1.0 + uFlare * 0.7);
        float a = 1.0 - exp(-d * dt * 3.4);
        light += trans * a * min(c * heat * 1.55, vec3(3.6, 3.0, 3.6));
        trans *= 1.0 - a * 0.92;
        if (trans < 0.02) break;
      }
    }
    // Гало и слабые струи вдоль оси вращения.
    float axis = dot(p.xz, p.xz);
    light += trans * dt * smoothstep(RI, 2.0, r) * (vec3(0.30, 0.09, 0.85) * 0.016 / (1.0 + p.y * p.y * 1.6)
      + vec3(0.42, 0.22, 1.0) * (0.050 + 0.10 * uFlare) * exp(-axis * 5.0 / (0.4 + abs(p.y) * 0.22)) * smoothstep(1.2, 2.6, abs(p.y)));
    p = q;
  }
  if (!captured && length(p) < 2.2) captured = true;
  // Тонкое кольцо фотонов у края тени.
  if (h2 > 1.0) light += trans * vec3(1.0, 0.75, 1.0) * 0.55 * exp(-pow((impact - 2.66) * 16.0, 2.0));
  light *= uDim;
  if (!captured && trans > 0.02) {
    // Куда луч ушёл на самом деле, оттуда и берём фон. К краю области искажение плавно сходит на нет.
    vec3 outW = normalize(mix(normalize(v) * uToDisk, dirW, smoothstep(RI * 0.24, RI * 0.72, impact)));
    vec4 c = uViewProj * vec4(outW, 0.0);
    if (c.w > 0.0) {
      vec2 uv = c.xy / c.w * 0.5 + 0.5;
      uv = 1.0 - abs(1.0 - mod(uv, 2.0));
      light += trans * texture2D(tScene, uv).rgb * smoothstep(2.65, 3.3, impact);
    }
  }
  gl_FragColor = vec4(light, 1.0);
}`;

/** Шум для плазмы и облаков: бесшовный, считается один раз. */
export const noiseFrag = /* glsl */ `
varying vec2 vUv;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float tile(vec2 uv, vec2 n, float s) {
  vec2 p = uv * n, i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  #define H(o) hash(mod(i + o, n) + s)
  return mix(mix(H(vec2(0,0)), H(vec2(1,0)), f.x), mix(H(vec2(0,1)), H(vec2(1,1)), f.x), f.y);
}
void main() {
  float streak = 0.0, fine = 0.0, cloud = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    float k = pow(2.0, float(i));
    streak += a * tile(vUv, vec2(7.0, 3.0) * k, 11.0 * k);
    fine += a * tile(vUv, vec2(13.0, 3.0) * k, 57.0 + 7.0 * k);
    cloud += a * tile(vUv, vec2(4.0) * k, 91.0 + 5.0 * k);
    a *= 0.5;
  }
  gl_FragColor = vec4(streak, fine, cloud, 1.0);
}`;

export const outputFrag = /* glsl */ `
uniform sampler2D tScene; varying vec2 vUv;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec3 c = texture2D(tScene, vUv).rgb;
  c = 1.0 - exp(-c * 1.35);
  vec2 q = vUv - 0.5;
  c *= 1.0 - dot(q, q) * 0.7;
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  c = max(mix(vec3(dot(c, vec3(0.3, 0.5, 0.2))), c, 1.28), 0.0);
  c = mix(c, c * c * (3.0 - 2.0 * min(c, 1.0)), 0.35);
  gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

export const spriteVert = /* glsl */ `
attribute vec3 aCenter, aColor; attribute float aStart, aLife, aKind, aSize;
uniform float uTime, uScale, uMaxPx, uDpr;
varying vec2 vP; varying vec3 vColor; varying float vAge, vKind, vDepth;
void main() {
  float age = uTime - aStart;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vP = position.xy; vColor = aColor; vKind = aKind; vAge = age; vDepth = 0.0;
  if (age < 0.0 || age > aLife) return;
  vec4 mv = modelViewMatrix * vec4(aCenter, 1.0);
  float depth = max(-mv.z, 0.1), size = aSize;
  if (aKind > 2.5) {
    // Ореол и орбиты держатся размера самой звезды на экране.
    float px = aSize * uScale / depth;
    px = px * uMaxPx / (px + uMaxPx);
    size = clamp(px * 0.95, 26.0 * uDpr, 66.0 * uDpr) * depth / uScale;
  }
  if (aKind > 1.5 && aKind < 2.5) mv = modelViewMatrix * vec4(aCenter + vec3(position.x, position.x * 0.12, position.y) * size, 1.0);
  else mv.xy += position.xy * size;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

export const spriteFrag = /* glsl */ `
uniform float uTime;
varying vec2 vP; varying vec3 vColor; varying float vAge, vKind, vDepth;
${SIDE}
float orbit(vec2 p, float tilt, float turn, float speed) {
  float c = cos(tilt), s = sin(tilt);
  vec2 q = mat2(c, -s, s, c) * p;
  q.y /= 0.42;
  float line = exp(-pow((length(q) - 0.74) * 24.0, 2.0));
  float d = fract((atan(q.y, q.x) / 6.2831853) - uTime * speed + turn);
  return line * (0.16 + 1.5 * pow(d, 7.0));
}
void main() {
  if (wrongSide(vDepth)) discard;
  float r = length(vP);
  if (r > 1.0) discard;
  vec3 c = vec3(0.0), white = vec3(1.0, 0.93, 1.0);
  if (vKind < 0.5) {
    float k = vAge / 0.75, f = (1.0 - k) * (1.0 - k);
    float rays = exp(-abs(vP.x) * 38.0) * exp(-abs(vP.y) * 3.4) + exp(-abs(vP.y) * 38.0) * exp(-abs(vP.x) * 3.4);
    c = (white * exp(-r * r * 30.0) * 2.2 + mix(vColor, white, 0.4) * rays * 0.9 + vColor * exp(-r * r * 6.0) * 0.5) * f * (1.0 - r);
  } else if (vKind < 2.5) {
    float k = clamp(vAge / (vKind < 1.5 ? 1.1 : 1.5), 0.0, 1.0), at = 0.96 * (1.0 - pow(1.0 - k, 3.0));
    float w = mix(26.0, 60.0, k), front = r - at;
    float ring = exp(-pow(front * w, 2.0)) + 0.28 * exp(front * 9.0) * step(front, 0.0);
    c = mix(vColor, white, 0.35 * (1.0 - k)) * ring * pow(1.0 - k, 1.6) * (vKind < 1.5 ? 0.9 : 0.7);
  } else if (vKind < 3.5) {
    float show = smoothstep(0.0, 0.18, vAge);
    float a = fract(uTime * 0.75), b = fract(uTime * 0.75 + 0.5);
    float rings = exp(-pow((r - mix(0.34, 0.95, a)) * 22.0, 2.0)) * (1.0 - a) + exp(-pow((r - mix(0.34, 0.95, b)) * 22.0, 2.0)) * (1.0 - b);
    c = (vColor * exp(-r * r * 5.0) * (0.55 + 0.15 * sin(uTime * 5.0)) * (1.0 - r) + mix(vColor, white, 0.4) * rings * 0.8) * show;
  } else {
    c = mix(vColor, white, 0.55) * (orbit(vP, 0.5, 0.0, 0.32) + orbit(vP, -0.75, 0.4, 0.24)) * smoothstep(0.1, 0.6, vAge);
  }
  gl_FragColor = vec4(c, 1.0);
}`;

export const beamVert = /* glsl */ `
attribute vec3 aA, aB, aMid, aColor; attribute float aStart, aLife, aTravel, aWidth;
uniform float uTime, uScale, uDpr;
varying float vT, vSide, vAge, vLife, vTravel, vDepth; varying vec3 vColor;
void main() {
  float t = position.x, u = 1.0 - t;
  vT = t; vSide = position.y; vAge = uTime - aStart; vLife = aLife; vTravel = aTravel; vColor = aColor; vDepth = 0.0;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (vAge < 0.0 || vAge > aLife) return;
  vec4 mv = modelViewMatrix * vec4(u * u * aA + 2.0 * u * t * aMid + t * t * aB, 1.0);
  vec3 dir = (modelViewMatrix * vec4(2.0 * u * (aMid - aA) + 2.0 * t * (aB - aMid), 0.0)).xyz;
  vDepth = max(-mv.z, 0.1);
  // Направление ленты на экране с поправкой на перспективу.
  vec2 s = dir.xy * vDepth + mv.xy * dir.z;
  s /= max(length(s), 1e-4);
  mv.xy += vec2(-s.y, s.x) * position.y * max(aWidth, 3.0 * uDpr * vDepth / uScale);
  gl_Position = projectionMatrix * mv;
}`;

export const beamFrag = /* glsl */ `
varying float vT, vSide, vAge, vLife, vTravel, vDepth; varying vec3 vColor;
uniform float uTime;
${SIDE}
void main() {
  if (wrongSide(vDepth)) discard;
  float head = vAge / vTravel, gap = head - vT;
  if (gap < 0.0) discard;
  float s = vSide * vSide;
  float tail = exp(-gap * 3.2), left = 1.0 - smoothstep(vTravel, vLife, vAge);
  float spark = pow(fract(vT * 3.0 - uTime * 1.1), 16.0);
  float a = (exp(-s * 5.0) * (0.22 + 0.9 * tail + spark * 0.8) + exp(-s * 40.0) * 0.8 * (0.3 + tail)) * left;
  a += exp(-gap * gap * 1800.0) * exp(-s * 2.0) * 2.2 * step(head, 1.05);
  gl_FragColor = vec4(mix(vColor, vec3(1.0, 0.94, 1.0), 0.35 * tail + 0.3 * exp(-s * 40.0)) * a * smoothstep(1.0, 10.0, vDepth), 1.0);
}`;
