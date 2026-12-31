import { AdditiveBlending, Color, type IUniform, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { type Layout, seeded } from './layout';
import type { Shape } from './types';

/** Сколько мест под скопления знает карта неправильной галактики. */
export const BLOBS = 64;

/** Свет формы: диск рисует карта, балдж и гало считаются формулой. bulge: яркость, радиус, сплюснутость. */
export type Glow = { disk: number; bulge: [number, number, number]; tone: string; /** Фиолетовая дымка прежнего вида. */ veil: number; web: number; /** Отход камеры и наименьший наклон общего вида. */ margin: number; tilt: number };
export const LOOKS: Record<Shape, Glow> = {
  spiral: { disk: 1, bulge: [1.7, 20, 0.66], tone: '#ffcf96', veil: 0.34, web: 0.5, margin: 1.12, tilt: 0.66 },
  barred: { disk: 1, bulge: [1.5, 19, 0.66], tone: '#ffc98c', veil: 0.34, web: 0.5, margin: 1.12, tilt: 0.66 },
  elliptical: { disk: 0.35, bulge: [1.6, 21, 0.62], tone: '#ffd3a0', veil: 0.12, web: 0.5, margin: 1.12, tilt: 0.3 },
  ring: { disk: 1, bulge: [1.25, 16, 0.8], tone: '#ffd9a4', veil: 0.34, web: 0.5, margin: 1.04, tilt: 0.6 },
  irregular: { disk: 1, bulge: [0.3, 30, 0.5], tone: '#ffe0c0', veil: 0.4, web: 0.55, margin: 0.98, tilt: 0.78 },
  clusters: { disk: 0, bulge: [0, 20, 1], tone: '#ffd9b0', veil: 1, web: 1, margin: 1, tilt: 0 },
};

/** Карта диска сверху, считается один раз на форму: r старые звёзды, g молодые, b пыль, a области рождения звёзд. */
export const mapFrag = /* glsl */ `
varying vec2 vUv;
uniform int uForm; uniform float uSize, uR0, uR1, uArms, uTan, uPhase; uniform vec3 uBlobs[${BLOBS}]; uniform int uCount;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; } return s; }
/** Тонкие ветвящиеся волокна. */
float veins(vec2 p) { float s = 0.0, a = 0.55; for (int i = 0; i < 5; i++) { float n = 1.0 - abs(noise(p) * 2.0 - 1.0); s += a * n * n; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return s; }
float bell(float x) { return exp(-x * x); }
void main() {
  vec2 p = (vUv - 0.5) * 2.0 * uSize;
  float R = length(p), a = atan(p.y, p.x);
  float soft = fbm(p * 0.028 + 5.0), mid = fbm(p * 0.075 + 40.0), fine = fbm(p * 0.21 + 90.0);
  // Комки молодых звёзд: мелкие и яркие, как на снимках.
  float knots = smoothstep(0.52, 0.80, noise(p * 0.26 + 9.0) * 0.55 + fine * 0.55);
  float nursery = smoothstep(0.60, 0.74, noise(p * 0.19 + 70.0) * 0.6 + noise(p * 0.47 + 20.0) * 0.4);
  vec4 m = vec4(0.0);
  if (uForm < 2) {
    bool barred = uForm == 1;
    float sinP = uTan / sqrt(1.0 + uTan * uTan);
    float lr = log(max(R, 1.0) / uR0) / uTan, step1 = 6.2831853 / uArms;
    float ph = a - lr - uPhase + (soft - 0.5) * 1.25 + (mid - 0.5) * 0.32;
    float n = floor(ph / step1 + 0.5), d = (ph - step1 * n) * R * sinP;
    float width = 5.5 + R * 0.062, rim = smoothstep(uR1 * 1.38, uR1 * 0.86, R + (soft - 0.5) * 50.0);
    float start = barred ? smoothstep(uR0 * 0.82, uR0 * 1.04, R) : smoothstep(16.0, 40.0, R);
    float arm = bell(d / width) * start, wide = bell(d / (width * 2.1)) * start;
    float disk = exp(-R / (uR1 * 0.62)) * rim;
    // Слабые промежуточные рукава: между главными у настоящих галактик не пусто.
    float half1 = ph + step1 * 0.5 + (soft - 0.5) * 1.1, dm = (half1 - step1 * floor(half1 / step1 + 0.5)) * R * sinP, minor = bell(dm / (width * 0.9)) * start * rim;
    // Шпоры: перистые веточки, которые отходят от рукава наружу.
    vec2 sheared = vec2(lr * 9.0 + d * 0.16, d * 0.10);
    float spur = veins(sheared + n * 13.0), feather = smoothstep(0.42, 0.85, spur) * wide;
    m.r = disk * (0.95 + 0.75 * wide) * (0.18 + 2.2 * mid * mid + 0.6 * mid * fine);
    m.g = rim * (arm * (0.22 + 1.25 * smoothstep(0.32, 0.70, mid) * (0.25 + 1.2 * fine)) + feather * 0.55 + arm * knots * 1.7 + minor * (0.10 + 0.75 * smoothstep(0.42, 0.75, mid) * fine)) * mix(1.15, 0.72, R / uR1);
    // Главная полоса пыли идёт по внутреннему краю рукава.
    float lane = bell((d + width * 0.62 + (fine - 0.5) * width * 0.9) / (width * 0.30)) * start;
    m.b = rim * (lane * (0.55 + 1.1 * mid) + smoothstep(0.50, 0.92, veins(sheared * vec2(0.8, 1.5) + 31.0)) * wide * 0.75 + smoothstep(0.46, 0.9, veins(p * 0.055)) * 0.85 * disk + bell((dm + width * 0.4) / (width * 0.28)) * start * mid * 0.55);
    m.a = rim * nursery * bell((d + width * 0.18) / (width * 0.62)) * start;
    if (barred) {
      float c = cos(uPhase), s = sin(uPhase);
      vec2 q = mat2(c, -s, s, c) * p;
      float along = smoothstep(uR0 * 1.08, uR0 * 0.72, abs(q.x)), body = bell(q.y / (13.0 - abs(q.x) * 0.045)) * along;
      // По бокам от перемычки звёзды вымело: без этой темноты она теряется.
      float swept = 1.0 - 0.80 * smoothstep(uR0 * 1.0, uR0 * 0.8, R) * (1.0 - body); m.rgb *= vec3(swept, swept, swept);
      m.r += body * (2.9 + 1.6 * mid);
      m.b += bell((q.y - sign(q.x) * (2.5 + abs(q.x) * 0.055) + (fine - 0.5) * 5.0) / 1.7) * along * smoothstep(14.0, 34.0, abs(q.x)) * 0.95;
      // Кольцо, в которое упирается перемычка.
      float hoop = bell((R - uR0 * (0.98 + 0.05 * sin(a * 2.0))) / 5.5);
      m.g += hoop * (0.18 + 0.8 * mid * fine); m.a += hoop * nursery * 0.7;
    }
  } else if (uForm == 3) {
    // Кольцевая: волна звездообразования разошлась от удара в центр, внутри остались спицы.
    float at = uR0 * (1.0 + 0.045 * sin(a * 2.0 + 0.6) + (soft - 0.5) * 0.16), d = R - at, w = uR0 * 0.115;
    float hoop = bell(d / w), wide = bell(d / (w * 2.1));
    float spokes = smoothstep(0.55, 0.95, veins(vec2(a * 2.6 + R * 0.012 + soft, R * 0.018))) * smoothstep(22.0, 42.0, R) * smoothstep(at, at * 0.7, R);
    m.r = wide * 0.55 * (0.6 + 0.8 * mid) + exp(-R / (uR0 * 0.30)) * 1.5 + spokes * 0.60 + 0.05 * smoothstep(at * 1.1, at * 0.8, R);
    m.g = hoop * (0.24 + 1.3 * smoothstep(0.30, 0.68, mid) * (0.4 + fine)) + hoop * knots * 1.5 + spokes * 0.12 + bell((R - uR0 * 0.50) / 5.0) * 0.10 * mid;
    m.b = bell((d + w * 0.72 + (fine - 0.5) * w) / (w * 0.30)) * (0.4 + mid) + smoothstep(0.55, 0.92, veins(p * 0.06 + 4.0)) * wide * 0.6;
    m.a = bell((d - w * 0.1) / (w * 0.6)) * nursery * 1.2;
  } else if (uForm == 4) {
    // Неправильная: свет собран вокруг скоплений и порван шумом.
    float body = 0.0, near = 0.0; vec2 q = p + (vec2(soft, fbm(p * 0.028 + 60.0)) - 0.5) * 46.0;
    for (int i = 0; i < ${BLOBS}; i++) { if (i >= uCount) break; vec3 b = uBlobs[i]; float k = bell(length(q - b.xy) / (b.z * 1.55)); body += k; near = max(near, k); }
    body = 1.0 - exp(-body * 1.1);
    m.r = body * 0.8 * (0.5 + mid) + bell(length((p - vec2(12.0, -4.0)) * vec2(1.0, 1.9)) / 66.0) * 1.1 * (0.4 + 1.1 * mid);
    m.g = body * (0.08 + 1.35 * smoothstep(0.34, 0.68, mid) * (0.3 + fine)) + near * knots * 1.4;
    m.b = smoothstep(0.46, 0.86, veins(p * 0.042 + 17.0)) * body * 1.15;
    m.a = near * nursery * 1.5;
  } else if (uForm == 2) {
    // У эллиптической остались лишь тонкие нити пыли у самого центра и слабые оболочки.
    float r2 = length(p * vec2(1.0, 1.12));
    m.r = 0.45 * exp(-r2 / 46.0) + 0.05 * smoothstep(0.80, 1.0, sin(r2 * 0.16 + soft * 3.0)) * smoothstep(uSize * 0.8, 40.0, r2);
    m.b = smoothstep(0.55, 0.92, veins(p * 0.05 + 8.0)) * bell((r2 - 40.0) / 13.0) * 1.1;
  }
  gl_FragColor = vec4(m);
}`;

const RAY = /* glsl */ `
varying vec2 vUv;
uniform mat4 uInvProj, uCamWorld; uniform vec3 uCamPos;
vec3 rayDir() { vec4 v = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); return normalize(mat3(uCamWorld) * (v.xyz / v.w)); }
float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

/**
 * Диск галактики как настоящее вещество: луч копит свет звёзд и поглощение пыли.
 * Поэтому с ребра видна тёмная полоса, а сверху рукава. uFront делит луч плоскостью центра на две половины.
 */
export const galaxyFrag = /* glsl */ `
${RAY}
uniform sampler2D tMapA, tMapB, tNoise;
uniform vec3 uTone, uGlow, uBulge;
uniform float uFront, uCenterDepth, uSizeA, uSizeB, uMix, uThick, uDisk, uDim, uTime, uShow, uNear;
vec4 look(sampler2D t, vec2 p, float size, float turn) {
  if (turn != 0.0) { float w = turn * 90.0 / (length(p) + 30.0), c = cos(w), s = sin(w); p = mat2(c, s, -s, c) * p; }
  vec2 uv = p / (2.0 * size) + 0.5, e = smoothstep(0.5, 0.46, abs(uv - 0.5));
  return textureLod(t, uv, 0.0) * e.x * e.y;
}
/** Интеграл плотности 1/(1+q²)² вдоль луча, точный: балджу не нужны шаги. */
float halo(float c2, float t) { float c = sqrt(c2); return t / (2.0 * c2 * (c2 + t * t)) + atan(t / c) / (2.0 * c2 * c); }
void main() {
  vec3 rd = rayDir(), ro = uCamPos;
  vec3 fwd = -uCamWorld[2].xyz;
  float mid = uCenterDepth / max(dot(rd, fwd), 0.05);
  float from = uFront > 0.5 ? 0.0 : max(mid, 0.0), to = uFront > 0.5 ? mid : 1e4;
  if (to <= from) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float closest = max(-dot(ro, rd), 0.0), miss = length(ro + rd * closest);
  // Перед центром вещество расступается: дыра и всё, что вместо неё, видны всегда.
  float clear = uFront > 0.5 ? smoothstep(16.0, 46.0, miss) : 1.0;

  vec3 light = vec3(0.0), trans = vec3(1.0);
  if (uDisk > 0.001) {
    float H = uThick * 2.7, far = max(uSizeA, uSizeB), y = abs(rd.y) < 1e-4 ? 1e-4 : rd.y;
    vec2 s = (vec2(-H, H) - ro.y) / y;
    float t0 = max(from, min(s.x, s.y)), t1 = min(to, max(s.x, s.y));
    float A = dot(rd.xz, rd.xz), B = dot(ro.xz, rd.xz), C = dot(ro.xz, ro.xz) - far * far, h = B * B - A * C;
    if (h > 0.0) { h = sqrt(h); t0 = max(t0, (-B - h) / A); t1 = min(t1, (-B + h) / A); } else t1 = -1.0;
    if (t1 > t0) {
      float dt = (t1 - t0) / float(STEPS), t = t0 + dt * dither(gl_FragCoord.xy);
      for (int i = 0; i < STEPS; i++, t += dt) {
        vec3 p = ro + rd * t;
        float R = length(p.xz);
        vec4 m = uMix <= 0.0 ? look(tMapA, p.xz, uSizeA, 0.0) : uMix >= 1.0 ? look(tMapB, p.xz, uSizeB, 0.0)
          : mix(look(tMapA, p.xz, uSizeA, uMix * 1.5), look(tMapB, p.xz, uSizeB, (uMix - 1.0) * 1.5), smoothstep(0.1, 0.9, uMix));
        // Слой дышит по высоте, иначе с ребра он выглядел бы ровной плитой.
        float n = textureLod(tNoise, p.xz * 0.011 + p.y * 0.017, 0.0).b, n2 = textureLod(tNoise, p.xz * 0.041 - p.y * 0.05, 0.0).b;
        float yy = (p.y + (n - 0.5) * uThick * 1.3) / uThick, ay = abs(yy);
        float body = smoothstep(18.0, 42.0, length(p)) * smoothstep(12.0, 115.0, t) * mix(0.12, 1.0, clear);
        float old = m.r * exp(-ay * 1.25), young = m.g * exp(-yy * yy * 2.6) * (0.55 + 0.9 * n2), red = m.a * exp(-yy * yy * 3.0);
        float dust = m.b * exp(-yy * yy * 7.0) * (0.45 + 1.1 * n2);
        vec3 e = mix(uTone, vec3(0.62, 0.64, 0.86), smoothstep(26.0, 105.0, R) * 0.9) * old * 0.37 + vec3(0.40, 0.60, 1.0) * young * 0.80 + vec3(1.0, 0.20, 0.42) * red * 1.05;
        // Пыль у центра подсвечена им.
        e += uGlow * (dust * 0.8 + young * 0.25 + old * 0.3) * 900.0 / (R * R + 500.0);
        vec3 k = exp(-dust * vec3(0.62, 0.92, 1.22) * dt * 1.05 * body);
        light += trans * e * body * uDisk * dt * 0.062;
        trans *= mix(vec3(1.0), k, uDisk);
      }
    }
  }
  if (uBulge.x > 0.001) {
    vec3 sq = vec3(1.0, 1.0 / uBulge.z, 1.0) / uBulge.y, o = ro * sq, d = rd * sq;
    float len = length(d), b = dot(o, d) / len, c2 = 1.0 + max(dot(o, o) - b * b, 0.0);
    float sum = halo(c2, to * len + b) - halo(c2, from * len + b);
    vec3 warm = mix(uTone, vec3(0.62, 0.50, 0.74), smoothstep(1.0, 3.6, sqrt(c2)));
    float open = uFront > 0.5 ? smoothstep(12.0, 52.0, miss) : 1.0;
    light += (0.5 + 0.5 * trans) * warm * sum * uBulge.x * open;
  }
  light *= uDim * uShow * uNear;
  gl_FragColor = vec4(light, mix(1.0, dot(trans, vec3(0.34)), uShow));
}`;

/** Останавливает превращение карт на полпути: видимая смесь становится началом следующего. */
export const freezeFrag = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMapA, tMapB; uniform float uSizeA, uSizeB, uMix;
vec4 look(sampler2D t, vec2 p, float size, float turn) {
  float w = turn * 90.0 / (length(p) + 30.0), c = cos(w), s = sin(w); p = mat2(c, s, -s, c) * p;
  vec2 uv = p / (2.0 * size) + 0.5, e = smoothstep(0.5, 0.46, abs(uv - 0.5));
  return texture2D(t, uv) * e.x * e.y;
}
void main() {
  vec2 p = (vUv - 0.5) * 2.0 * max(uSizeA, uSizeB);
  gl_FragColor = mix(look(tMapA, p, uSizeA, uMix * 1.5), look(tMapB, p, uSizeB, (uMix - 1.0) * 1.5), smoothstep(0.1, 0.9, uMix));
}`;

/** Половинное разрешение сглаживается четырьмя отсчётами: зерно от сдвига шагов пропадает. */
export const layFrag = /* glsl */ `
uniform sampler2D tLayer; uniform vec2 uTexel; varying vec2 vUv;
void main() {
  vec4 c = vec4(0.0);
  for (int i = 0; i < 4; i++) c += texture2D(tLayer, vUv + (vec2(float(i & 1), float(i >> 1)) * 1.5 - 0.75) * uTexel);
  gl_FragColor = c * 0.25;
}`;

const farVert = /* glsl */ `
attribute vec3 aCenter, aColor; attribute vec4 aInfo;
varying vec2 vP; varying vec3 vColor; varying vec4 vInfo; uniform float uScale, uDpr;
void main() {
  vP = position.xy; vColor = aColor; vInfo = aInfo;
  vec4 mv = modelViewMatrix * vec4(aCenter, 1.0);
  float size = max(aInfo.x, 5.0 * uDpr * -mv.z / uScale);
  mv.xy += position.xy * size;
  gl_Position = projectionMatrix * mv;
}`;
/** Дальние галактики и яркие звёзды с лучами дифракции, как в глубоких полях Хаббла и Уэбба. */
const farFrag = /* glsl */ `
varying vec2 vP; varying vec3 vColor; varying vec4 vInfo;
void main() {
  float r = length(vP); if (r > 1.0) discard;
  float c = cos(vInfo.y), s = sin(vInfo.y);
  vec2 q = mat2(c, -s, s, c) * vP;
  vec3 col;
  if (vInfo.w > 1.5) {
    float ray = 0.0;
    for (int i = 0; i < 3; i++) { float a = float(i) * 1.0472; vec2 d = vec2(cos(a), sin(a)); ray += exp(-abs(dot(vP, d)) * 60.0) * exp(-abs(dot(vP, vec2(-d.y, d.x))) * 5.0); }
    col = vColor * (exp(-r * r * 260.0) * 2.2 + exp(-r * r * 40.0) * 0.18 + ray * 0.30) * (1.0 - r);
  } else {
    q.y /= vInfo.z;
    float d = length(q), a = atan(q.y, q.x);
    float arms = vInfo.w < 0.5 ? 1.0 : 0.45 + 0.9 * pow(0.5 + 0.5 * cos(a * 2.0 - log(d + 0.05) * 5.0), 1.6);
    col = (vColor * exp(-d * 5.2) * arms * 0.75 + vec3(1.0, 0.82, 0.62) * exp(-d * d * 90.0) * 0.8) * smoothstep(1.0, 0.7, max(r, d));
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export function buildFarGalaxies(shared: Record<string, IUniform>): Mesh {
  const rnd = seeded('far'), plane = new PlaneGeometry(2, 2), g = new InstancedBufferGeometry(), N = 110;
  const at: number[] = [], col: number[] = [], info: number[] = [], c = new Color(), tints = ['#a8c4ff', '#ffd2a0', '#ffb48c', '#d8ddff', '#ffe6c4'];
  for (let i = 0; i < N; i++) {
    const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u), star = i < 9, big = Math.pow(rnd(), 5);
    at.push(Math.cos(a) * s * 700, u * 700, Math.sin(a) * s * 700);
    c.set(tints[Math.floor(rnd() * 5)]).multiplyScalar(star ? 0.75 : 0.35 + rnd() * 0.45);
    col.push(c.r, c.g, c.b);
    info.push(star ? 30 + rnd() * 26 : 5 + big * 24, rnd() * 6.28, 0.18 + rnd() * 0.8, star ? 2 : rnd() < 0.5 ? 1 : 0);
  }
  g.index = plane.index;
  g.setAttribute('position', plane.getAttribute('position'));
  g.setAttribute('aCenter', new InstancedBufferAttribute(new Float32Array(at), 3));
  g.setAttribute('aColor', new InstancedBufferAttribute(new Float32Array(col), 3));
  g.setAttribute('aInfo', new InstancedBufferAttribute(new Float32Array(info), 4));
  g.instanceCount = N;
  const m = new Mesh(g, new ShaderMaterial({ vertexShader: farVert, fragmentShader: farFrag, uniforms: shared, blending: AdditiveBlending, transparent: true, depthTest: false, depthWrite: false }));
  m.frustumCulled = false;
  return m;
}

const FORM_ID: Record<Shape, number> = { spiral: 0, barred: 1, elliptical: 2, ring: 3, irregular: 4, clusters: 5 };
/** Полуразмер карты: звёзды за последним скоплением ещё видны. */
export const mapSize = (l: Layout) => Math.max(l.extent, l.form.r1) * 1.45;
export function mapUniforms(l: Layout): Record<string, unknown> {
  const f = l.form, blobs = new Float32Array(BLOBS * 3);
  l.clusters.slice(0, BLOBS).forEach((c, i) => blobs.set([c.center[0], c.center[2], c.radius], i * 3));
  return { uForm: FORM_ID[f.shape], uSize: mapSize(l), uR0: f.r0, uR1: f.r1, uArms: f.arms, uTan: f.tan, uPhase: f.phase, uBlobs: blobs, uCount: Math.min(l.clusters.length, BLOBS) };
}
