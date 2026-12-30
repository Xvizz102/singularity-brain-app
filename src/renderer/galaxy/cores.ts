import type { Center } from './types';
import { holeFrag } from './shaders';

/** Радиусы здесь и в шейдерах в единицах горизонта дыры. */
export type CoreSpec = {
  frag: string;
  defines?: Record<string, string>;
  /** Шаги луча относительно дыры. */
  steps: number;
  /** Что непрозрачно и закрывает точки за собой. */
  solid: number;
  /** Видимый край, под ним стоит подпись. round 0: плоский диск, 1: шар. */
  edge: number; round: number;
  /** Свет, которым центр заливает пыль вокруг. */
  glow: [number, number, number];
  /** Вещество вокруг: цвет, скорость (минус значит наружу), ближняя граница, толщина, яркость. */
  dust: { tint: [number, number, number]; fall: number; inner: number; tall: number; gain: number };
  /** Цвет вспышки при превращении. */
  spark: string;
  /** Как центр гибнет: сжимается или сначала раздувается, как сверхновая. */
  swell?: boolean;
};

const HEAD = /* glsl */ `
#define PI 3.14159265
uniform sampler2D tScene, tNoise;
uniform mat4 uInvProj, uCamWorld, uViewProj; uniform mat3 uToDisk; uniform vec3 uCamPos;
uniform float uRs, uTime, uDim, uFlare, uGrow;
varying vec2 vUv;
float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 rayDir() { vec4 v = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); return normalize(mat3(uCamWorld) * (v.xyz / v.w)); }
vec2 ball(vec3 o, vec3 d, float r) { float b = dot(o, d), h = b * b - dot(o, o) + r * r; return h < 0.0 ? vec2(1.0, -1.0) : vec2(-b - sqrt(h), -b + sqrt(h)); }
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm3(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise3(p); p = mat3(0.0,0.8,0.6,-0.8,0.36,-0.48,-0.6,-0.48,0.64) * p * 2.07 + 5.3; a *= 0.5; } return s; }
/** Отрезок луча внутри цилиндра вокруг оси ax. */
vec2 tube(vec3 o, vec3 d, vec3 ax, float W, float H) {
  float da = dot(d, ax), oa = dot(o, ax);
  vec3 q = d - ax * da, m = o - ax * oa;
  float A = max(dot(q, q), 1e-5), B = dot(m, q), h = B * B - A * (dot(m, m) - W * W);
  if (h < 0.0) return vec2(1.0, -1.0);
  h = sqrt(h);
  vec2 t = vec2(-B - h, -B + h) / A, s = (vec2(-H, H) - oa) / (abs(da) < 1e-4 ? 1e-4 : da);
  return vec2(max(max(t.x, min(s.x, s.y)), 0.0), min(t.y, max(s.x, s.y)));
}
`;

/** Струя вдоль оси: узлы плазмы уходят наружу, сердцевина закручена винтом. x: до центра луча, y: за ним. */
const JET = /* glsl */ `
vec3 jets(vec3 o, vec3 d, vec3 ax, float H, float w0, float wk, vec3 core, vec3 rim, float side, float jitter) {
  vec2 t = tube(o, d, ax, w0 + wk * H + 0.6, H);
  vec3 sum = vec3(0.0);
  if (t.y <= t.x) return sum;
  vec3 e1 = normalize(cross(ax, vec3(0.31, 0.2, 0.93))), e2 = cross(ax, e1);
  float dt = (t.y - t.x) / 30.0, at = t.x + dt * jitter;
  for (int i = 0; i < 30; i++, at += dt) {
    vec3 p = o + d * at; float y = dot(p, ax), a = abs(y);
    if (y * side < 0.0 || a < 1.3) continue;
    float w = w0 + wk * a, turn = a * 0.42 - uTime * 1.6;
    vec2 q = vec2(dot(p, e1), dot(p, e2)), c = q - vec2(cos(turn), sin(turn)) * w * 0.32 * sign(y);
    float n = textureLod(tNoise, vec2(a * 0.045 - uTime * 0.16, atan(q.y, q.x) / 6.2831853 + a * 0.02), 0.0).b;
    float knots = 0.45 + 1.5 * smoothstep(0.45, 0.75, n);
    float fade = smoothstep(H, H * 0.25, a) * smoothstep(1.3, 2.4, a);
    sum += (core * exp(-dot(c, c) / (w * w * 0.10)) * 1.5 + rim * exp(-dot(q, q) / (w * w)) * 0.55) * knots * fade * dt / (0.5 + w);
  }
  return sum;
}
`;

const pulsarFrag = /* glsl */ `
${HEAD}${JET}
void main() {
  vec3 rd = uToDisk * rayDir(), o = uToDisk * uCamPos / uRs, light = vec3(0.0), trans = vec3(1.0);
  vec3 bg = texture2D(tScene, vUv).rgb;
  float jitter = dither(gl_FragCoord.xy), spin = uTime * 1.15;
  // Магнитная ось наклонена к оси вращения, поэтому лучи метут небо, как маяк.
  vec3 B = normalize(vec3(cos(spin) * 0.78, 0.62, sin(spin) * 0.78));
  const float STAR = 1.15;
  vec2 hit = ball(o, rd, STAR), zone = ball(o, rd, 12.0);
  float stop = hit.y > 0.0 ? max(hit.x, 0.0) : 1e5;
  if (zone.y > 0.0) {
    float a = max(zone.x, 0.0), b = min(zone.y, stop), dt = (b - a) / float(STEPS), t = a + dt * jitter;
    for (int i = 0; i < STEPS; i++, t += dt) {
      vec3 p = o + rd * t; float r = length(p), R = length(p.xz), turn = atan(p.z, p.x) / 6.2831853;
      float n = textureLod(tNoise, vec2(turn * 3.0 + p.y * 0.09, R * 0.075 - uTime * 0.018), 0.0).b, n2 = textureLod(tNoise, vec2(turn * 5.0 - uTime * 0.01, R * 0.16 + p.y * 0.2 - uTime * 0.05), 0.0).r;
      // Ветер от пульсара: кольца разбегаются по экватору.
      float H = 0.10 + 0.055 * R, y = p.y / H, slab = exp(-y * y);
      float rings = pow(0.5 + 0.5 * cos(R * 2.5 - uTime * 1.5 + (n - 0.5) * 5.0), 5.0);
      float d = slab * smoothstep(1.9, 3.2, R) * smoothstep(11.4, 5.0, R) * (0.16 + 1.25 * rings) * (0.35 + 1.1 * n2);
      vec3 c = mix(vec3(0.72, 0.92, 1.0), vec3(0.16, 0.34, 1.0), smoothstep(2.5, 9.0, R));
      light += trans * c * d * dt * 0.46;
      trans *= exp(-d * dt * 0.20);
    }
  }
  if (hit.y > 0.0) {
    vec3 n = normalize(o + rd * stop), v = -rd; float mu = max(dot(n, v), 0.0);
    float cap = exp((abs(dot(n, B)) - 1.0) * 26.0), grain = fbm3(n * 5.0 + vec3(0.0, uTime * 0.25, 0.0));
    light += trans * (mix(vec3(0.24, 0.42, 1.0), vec3(0.85, 0.95, 1.0), pow(mu, 0.7)) * (0.35 + 0.9 * grain) * 0.95 + vec3(1.0, 0.9, 1.0) * cap * 2.4);
    trans = vec3(0.0);
  }
  vec3 beam = vec3(0.60, 0.86, 1.0), rim = vec3(0.24, 0.40, 1.0);
  float len = 30.0 * uGrow;
  if (len > 2.0) {
    // Луч, направленный от нас, прячется за звездой; ближний идёт поверх.
    float near = sign(dot(B, o));
    vec3 far = jets(o, rd, B, len, 0.16, 0.052, beam, rim, -near, jitter), front = jets(o, rd, B, len, 0.16, 0.052, beam, rim, near, jitter);
    light += (front + far * (hit.y > 0.0 ? vec3(0.0) : trans)) * (0.66 + 0.4 * uFlare);
    light += (hit.y > 0.0 ? 0.0 : 1.0) * jets(o, rd, vec3(0.0, 1.0, 0.0), 13.0 * uGrow, 0.22, 0.05, vec3(0.75, 0.55, 1.0), vec3(0.45, 0.25, 1.0), 1.0, jitter) * 0.16;
  }
  // Луч проходит по нам: мягкая вспышка примерно раз в три секунды.
  float miss = length(cross(o, rd)), aimed = pow(abs(dot(B, normalize(o))), 22.0);
  light += vec3(0.62, 0.80, 1.0) * (0.16 + 0.55 * aimed + 0.25 * uFlare) * (exp(-miss * 1.5) + 0.12 * exp(-miss * 0.45)) * step(dot(o, rd), 0.0);
  gl_FragColor = vec4(light * uDim + bg * trans, 1.0);
}`;

const magnetarFrag = /* glsl */ `
${HEAD}
const float STAR = 1.75;
/** Дипольное поле: линия задана размером петли L и углом. Возвращает расстояние до ближайшей и её номер. */
vec3 field(vec3 p, float r) {
  float R = max(length(p.xz), 1e-3), s2 = R * R / (r * r), L = r / max(s2, 1e-3);
  // Поле перекручено: у полюсов линии уходят вбок.
  float a = atan(p.z, p.x) + p.y / r * 0.85 + uTime * 0.10;
  float best = 1e3, id = 0.0, along = 0.0;
  for (int k = 0; k < 3; k++) {
    float Lk = (k == 0 ? 3.4 : k == 1 ? 5.9 : 9.6) * (0.35 + 0.65 * uGrow), N = k == 0 ? 7.0 : k == 1 ? 9.0 : 8.0;
    float u = (a + float(k) * 0.37) / 6.2831853 * N, n = floor(u + 0.5);
    float da = (u - n) / N * 6.2831853 * R, dl = (L - Lk) * s2 / sqrt(1.0 + 4.0 * (1.0 - s2) / max(s2, 1e-3));
    float d = length(vec2(da, dl));
    if (d < best) { best = d; id = mod(n, N) + float(k) * 11.0; along = p.y / r; }
  }
  return vec3(best, id, along);
}
void main() {
  vec3 rd = uToDisk * rayDir(), o = uToDisk * uCamPos / uRs, light = vec3(0.0); float trans = 1.0;
  // Ось поля наклонена: сверху видна воронка линий, сбоку петли.
  const float T = 0.42; mat3 tilt = mat3(cos(T), sin(T), 0.0, -sin(T), cos(T), 0.0, 0.0, 0.0, 1.0);
  rd = tilt * rd; o = tilt * o;
  vec3 bg = texture2D(tScene, vUv).rgb;
  vec2 hit = ball(o, rd, STAR), zone = ball(o, rd, 10.2);
  float stop = hit.y > 0.0 ? max(hit.x, 0.0) : 1e5;
  if (zone.y > 0.0) {
    float t = max(zone.x, 0.0) + 0.25 * dither(gl_FragCoord.xy), end = min(zone.y, stop);
    for (int i = 0; i < STEPS; i++) {
      if (t > end) break;
      vec3 p = o + rd * t; float r = length(p);
      vec3 f = field(p, r);
      float dt = clamp(f.x * 0.55, 0.055, 0.55), w = 0.05 + r * 0.011;
      float h = fract(sin(f.y * 12.9898) * 43758.5453);
      // По каждой линии бежит плазма, а изредка одна из петель вспыхивает целиком.
      float run = pow(0.5 + 0.5 * cos(f.z * 5.0 * (h < 0.5 ? 1.0 : -1.0) - uTime * (1.2 + h) + h * 40.0), 7.0);
      float burst = pow(0.5 + 0.5 * sin(uTime * (0.35 + h * 0.4) + h * 60.0), 24.0) + uFlare * 0.6;
      float core = exp(-f.x * f.x / (w * w)), haze = exp(-f.x * f.x / (w * w * 26.0));
      vec3 c = mix(vec3(0.10, 0.85, 0.78), vec3(0.66, 0.30, 1.0), smoothstep(5.5, 11.0, r) * 0.8);
      c = mix(c, vec3(1.0, 0.42, 0.72), burst * 0.8);
      float fade = smoothstep(10.2, 8.0, r) * (0.5 + 2.2 / r);
      light += trans * (mix(c, vec3(1.0), 0.22) * core * (0.75 + 2.6 * run + 3.0 * burst) + c * haze * (0.055 + 0.20 * burst)) * fade * dt * 0.62;
      // Плазменное облако, запертое полем.
      float n = textureLod(tNoise, p.xz * 0.07 + vec2(uTime * 0.012, p.y * 0.06), 0.0).b;
      light += trans * vec3(0.06, 0.40, 0.62) * smoothstep(0.42, 0.8, n) * exp(-r * 0.42) * dt * 0.22;
      t += dt;
    }
  }
  if (hit.y > 0.0) {
    vec3 n = normalize(o + rd * stop); float mu = max(dot(n, -rd), 0.0);
    // Кора в трещинах: сквозь них светит недра.
    vec3 q = n * 3.4 + fbm3(n * 2.5) * 1.3;
    float crack = 1.0 - abs(noise3(q + uTime * 0.05) * 2.0 - 1.0), crack2 = 1.0 - abs(noise3(q * 2.3 + 9.0) * 2.0 - 1.0);
    float glow = pow(crack, 9.0) + pow(crack2, 12.0) * 0.6, pole = smoothstep(0.80, 0.98, abs(n.y));
    vec3 crust = vec3(0.17, 0.09, 0.42) * (0.35 + 0.8 * fbm3(n * 7.0)) * (0.4 + mu);
    light += trans * (crust + vec3(0.55, 1.0, 0.95) * glow * (1.7 + uFlare) + vec3(0.9, 0.6, 1.0) * pole * 0.9 + vec3(0.35, 0.45, 1.0) * pow(1.0 - mu, 3.0) * 1.1);
    trans = 0.0;
  }
  float miss = length(cross(o, rd));
  light += vec3(0.32, 0.42, 1.0) * (0.10 + 0.2 * uFlare) * exp(-miss * 0.42) * step(dot(o, rd), 0.0);
  gl_FragColor = vec4(light * uDim + bg * trans, 1.0);
}`;

const whiteFrag = /* glsl */ `
${HEAD}
void main() {
  vec3 rdW = rayDir(), rd = uToDisk * rdW, o = uToDisk * uCamPos / uRs, light = vec3(0.0); float trans = 1.0;
  float miss = length(cross(o, rd)), ahead = step(dot(o, rd), 0.0), jitter = dither(gl_FragCoord.xy);
  const float CORE = 1.1;
  // Белая дыра выталкивает свет: фон расступается, а не затягивается.
  vec3 outward = o + rd * max(-dot(o, rd), 0.0);
  vec3 bent = normalize(rdW - (outward * uToDisk) / max(miss, 0.5) * 0.10 * exp(-miss * 0.32) * ahead);
  vec4 c4 = uViewProj * vec4(bent, 0.0);
  vec3 bg = texture2D(tScene, clamp(c4.xy / max(c4.w, 1e-3) * 0.5 + 0.5, 0.0, 1.0)).rgb;
  vec2 zone = ball(o, rd, 12.5), hit = ball(o, rd, CORE);
  float stop = hit.y > 0.0 ? max(hit.x, 0.0) : 1e5;
  if (zone.y > 0.0) {
    float a = max(zone.x, 0.0), b = min(zone.y, stop), dt = (b - a) / float(STEPS), t = a + dt * jitter;
    for (int i = 0; i < STEPS; i++, t += dt) {
      vec3 p = o + rd * t; float r = max(length(p), 0.2), lat = p.y / r, lr = log(r), turn = atan(p.z, p.x) / 6.2831853;
      float s = turn - lr * 0.17;
      // Всё течёт наружу: узор едет по логарифму расстояния.
      float n = textureLod(tNoise, vec2(s * 3.0 + lat * 0.22, lr * 0.42 - uTime * 0.055), 0.0).b, n2 = textureLod(tNoise, vec2(s * 7.0, lr * 0.75 - uTime * 0.11 + lat * 0.4), 0.0).b;
      float ray = smoothstep(0.34, 0.78, n * 0.62 + n2 * 0.38);
      // Песочные часы вверх и вниз и спиральный веер по экватору: силуэт разный с каждой стороны.
      float R = length(p.xz), wall = 0.55 + 0.62 * abs(p.y) - 0.018 * p.y * p.y;
      float cup = exp(-pow((R - wall) / (0.22 + 0.07 * abs(p.y)), 2.0)) * smoothstep(0.7, 2.0, abs(p.y));
      float arms = pow(0.5 + 0.5 * cos((turn - lr * 0.36) * 6.2831853 * 3.0 + uTime * 0.5), 2.2);
      float fan = exp(-pow(p.y / (0.10 + 0.085 * R), 2.0)) * arms * smoothstep(1.4, 2.6, R);
      float fade = smoothstep(12.5, 5.5, r) / (0.6 + 0.30 * r);
      vec3 col = mix(vec3(1.0, 0.98, 0.94), vec3(0.42, 0.86, 1.0), smoothstep(1.5, 5.5, r));
      col = mix(col, vec3(0.92, 0.56, 1.0), smoothstep(5.0, 11.0, r) * 0.75);
      float d = (cup * 1.15 + fan * 1.5) * (0.05 + 1.6 * ray * ray) * fade;
      light += trans * col * d * dt * 0.42;
      trans *= exp(-d * dt * 0.10);
    }
  }
  float beat = 0.94 + 0.06 * sin(uTime * 1.3);
  if (hit.y > 0.0) {
    vec3 n = normalize(o + rd * stop); float mu = max(dot(n, -rd), 0.0);
    light += trans * mix(vec3(0.62, 0.88, 1.0), vec3(1.0, 0.99, 0.96), smoothstep(0.1, 0.7, mu)) * (1.5 + 0.9 * fbm3(n * 4.0 - uTime * 0.2)) * beat;
    trans = 0.0;
  }
  light += ahead * (vec3(0.85, 0.95, 1.0) * exp(-max(miss - CORE, 0.0) * 2.6) * 0.6 + vec3(0.40, 0.70, 1.0) * exp(-miss * 0.46) * (0.12 + 0.3 * uFlare)) * (hit.y > 0.0 ? 0.0 : 1.0);
  light += ahead * vec3(0.8, 0.95, 1.0) * exp(-pow((miss - 1.95) * 15.0, 2.0)) * 0.55 * trans;
  gl_FragColor = vec4(light * uDim + bg * trans, 1.0);
}`;

const giantFrag = /* glsl */ `
${HEAD}
const float STAR = 6.1;
/** Протуберанец: петля, стоящая на поверхности. */
float arch(vec3 p, float k, out float heat) {
  float h1 = fract(sin(k * 12.9898 + 1.0) * 43758.5453), h2 = fract(sin(k * 78.233 + 2.0) * 24634.6345), h3 = fract(sin(k * 37.719 + 3.0) * 11478.137);
  float u = h1 * 1.7 - 0.85, a = h2 * 6.2831853 + uTime * 0.03, s = sqrt(1.0 - u * u);
  vec3 n = vec3(cos(a) * s, u, sin(a) * s), e = normalize(cross(n, vec3(h3 - 0.5, 0.7, h1 - 0.4))), g = cross(n, e);
  float life = 0.5 + 0.5 * sin(uTime * (0.10 + h3 * 0.09) + h2 * 20.0), size = (0.9 + 1.7 * h3) * (0.45 + 0.55 * life);
  vec3 q = p - n * (STAR - 0.15);
  vec2 loop = vec2(dot(q, e), dot(q, n)); float side = dot(q, g);
  float ang = atan(loop.y, loop.x);
  // Волокна дрожат и рвутся, поэтому петля не похожа на бублик.
  float wob = textureLod(tNoise, vec2(ang * 0.32 + uTime * 0.02 + h1, side * 0.15 + length(loop) * 0.12), 0.0).b - 0.5;
  heat = life * smoothstep(-0.1, 0.25, loop.y) * (0.5 + 1.6 * smoothstep(-0.1, 0.25, wob));
  return length(vec2(length(loop * vec2(1.0, 0.82)) - size + wob * 0.9, side + wob * 0.7)) - 0.05;
}
void main() {
  vec3 rd = uToDisk * rayDir(), o = uToDisk * uCamPos / uRs, light = vec3(0.0); float trans = 1.0;
  vec3 bg = texture2D(tScene, vUv).rgb;
  vec2 hit = ball(o, rd, STAR), zone = ball(o, rd, 10.0);
  float stop = hit.y > 0.0 ? max(hit.x, 0.0) : 1e5, miss = length(cross(o, rd)), ahead = step(dot(o, rd), 0.0);
  if (zone.y > 0.0) {
    float t = max(zone.x, 0.0) + 0.3 * dither(gl_FragCoord.xy), end = min(zone.y, stop);
    for (int i = 0; i < STEPS; i++) {
      if (t > end) break;
      vec3 p = o + rd * t; float r = length(p), best = 1e3, heat = 0.0;
      for (int k = 0; k < 7; k++) { float h, d = arch(p, float(k), h); if (d < best) { best = d; heat = h; } }
      float dt = clamp(best * 0.5, 0.09, 0.6);
      float f = exp(-best * best * 26.0) * 1.7 + exp(-max(best, 0.0) * 2.6) * 0.16;
      light += trans * mix(vec3(1.0, 0.20, 0.10), vec3(1.0, 0.62, 0.30), f * 0.6) * f * heat * dt * (1.5 + uFlare * 1.5);
      // Корона стелется языками.
      float turn = atan(p.z, p.x) / 6.2831853, n = textureLod(tNoise, vec2(turn * 4.0, p.y / r * 0.5 + r * 0.05 - uTime * 0.012), 0.0).b;
      light += trans * vec3(1.0, 0.30, 0.10) * exp(-(r - STAR) * 1.15) * (0.05 + 0.34 * smoothstep(0.4, 0.8, n)) * dt;
      t += dt;
    }
  }
  if (hit.y > 0.0) {
    vec3 n = normalize(o + rd * stop); float mu = max(dot(n, -rd), 0.0), a = uTime * 0.02, c = cos(a), s = sin(a);
    n.xz = mat2(c, s, -s, c) * n.xz;
    // Огромные ячейки кипящей плазмы: горячая середина всплывает, тёмные края тонут.
    vec3 w = vec3(fbm3(n * 2.2 + uTime * 0.035), fbm3(n * 2.2 + 17.0 - uTime * 0.03), fbm3(n * 2.2 + 41.0)) - 0.5;
    vec3 q = n * 3.1 + w * 2.6;
    float big = fbm3(q + uTime * 0.05), cell = 1.0 - abs(noise3(q * 1.7 + 3.0) * 2.0 - 1.0), fine = fbm3(n * 13.0 + w * 5.0 + uTime * 0.12);
    float heat = smoothstep(0.22, 0.74, big) * 0.78 + fine * 0.42 - pow(cell, 6.0) * 0.42;
    float spot = smoothstep(0.62, 0.74, fbm3(n * 1.7 + 70.0 + uTime * 0.008));
    heat = max(heat - spot * 0.55, 0.0);
    vec3 col = mix(vec3(0.34, 0.025, 0.012), vec3(0.98, 0.17, 0.035), smoothstep(0.10, 0.58, heat));
    col = mix(col, vec3(1.0, 0.52, 0.13), smoothstep(0.56, 0.92, heat));
    col = mix(col, vec3(1.0, 0.86, 0.52), smoothstep(0.90, 1.22, heat));
    light += trans * col * (0.30 + 1.05 * pow(mu, 0.62)) * (0.95 + 0.25 * uFlare);
    light += trans * vec3(1.0, 0.24, 0.07) * pow(1.0 - mu, 5.0) * 0.7;
    trans = 0.0;
  } else light += ahead * vec3(1.0, 0.27, 0.09) * exp(-(miss - STAR) * 0.62) * 0.30;
  gl_FragColor = vec4(light * uDim + bg * trans, 1.0);
}`;

export const CORE_SPECS: Record<Center, CoreSpec> = {
  hole: { frag: holeFrag, steps: 1, solid: 3.2, edge: 8.6, round: 0, glow: [0.30, 0.14, 0.62], spark: '#c08bff', dust: { tint: [1, 1, 1], fall: 1, inner: 9.5, tall: 1, gain: 1 } },
  quasar: { frag: holeFrag.replace('/*JETS*/', JET), defines: { QUASAR: '1' }, steps: 1, solid: 3.0, edge: 8.8, round: 0, glow: [0.95, 0.62, 0.30], spark: '#ffd08a', dust: { tint: [1.25, 0.86, 0.5], fall: 1.7, inner: 9.5, tall: 1.25, gain: 1.1 } },
  pulsar: { frag: pulsarFrag, steps: 0.5, solid: 1.4, edge: 8.5, round: 0.35, glow: [0.22, 0.42, 0.95], spark: '#9fd0ff', dust: { tint: [0.55, 0.85, 1.3], fall: -1.5, inner: 12, tall: 0.45, gain: 0.7 } },
  magnetar: { frag: magnetarFrag, steps: 1, solid: 1.9, edge: 8.5, round: 0.9, glow: [0.24, 0.62, 0.72], spark: '#7ff5e2', dust: { tint: [0.5, 1.2, 1.15], fall: 0.35, inner: 20, tall: 1.8, gain: 0.45 } },
  white: { frag: whiteFrag, steps: 0.5, solid: 1.6, edge: 7.6, round: 0.7, glow: [0.62, 0.84, 1.0], spark: '#ffffff', dust: { tint: [1.05, 1.2, 1.35], fall: -2.4, inner: 8, tall: 1.1, gain: 1.1 } },
  giant: { frag: giantFrag, steps: 0.55, solid: 6.1, edge: 7, round: 1, glow: [1.0, 0.33, 0.12], spark: '#ff9a5a', swell: true, dust: { tint: [1.35, 0.6, 0.35], fall: -0.6, inner: 23, tall: 2, gain: 0.7 } },
};
