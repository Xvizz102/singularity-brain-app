import {
  BackSide, Color, CustomBlending, HalfFloatType, type InstancedBufferGeometry, LinearFilter, Matrix3, Matrix4, Mesh, NoBlending, OneFactor, OrthographicCamera, PerspectiveCamera,
  PlaneGeometry, Quaternion, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, SrcAlphaFactor, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { Fleet } from './agents';
import { buildCoreDust, buildGraph, buildNebula, buildStars, CORE_DUST, disposeTree, DUST, type GraphObjects, type Shared } from './build';
import { CameraRig } from './camera';
import { CORE_SPECS } from './cores';
import { Effects } from './effects';
import { attachStyles, Labels, MAX_STAR_PX, type LabelSpec } from './labels';
import { type Layout, layoutGraph } from './layout';
import { nebulaFrag, noiseFrag, outputFrag, quadVert, skyFrag, skyVert } from './shaders';
import { COMPACT, fitHome, type Fit } from './fit';
import { Moons, MOONS, orbitOf } from './moons';
import { HOLD_S, Sparks } from './sparks';
import { isCenter, isShape } from './variants';
import { buildFarGalaxies, freezeFrag, galaxyFrag, layFrag, LOOKS, mapFrag, mapSize, mapUniforms } from './volume';
import type { CameraMode, Center, GalaxyEvents, GalaxyHandle, GalaxyOptions, Graph, Insets, Look, Quality, Shape } from './types';

export type * from './types';
export { CENTERS, isCenter, isShape, SHAPES } from './variants';

/** Радиус горизонта в единицах сцены. */
const RS = 3.2;
const FOV = 45;
/** Длительность пролёта при запуске. */
const INTRO_S = 2.8;
/** Превращение формы, гибель прежнего центра и рождение нового, секунды. */
const MORPH_S = 3, FADE_S = 0.85, BIRTH_S = 1.5;
const LABEL_MS = 130;
const IDLE_MS = 9000;

const TIERS: Record<Quality, { dpr: number; steps: number; stepK: number; bloom: boolean; dust: number; msaa: number; clouds: number; march: number; layer: number }> = {
  high: { dpr: 1.75, steps: 150, stepK: 0.09, bloom: true, dust: 1, msaa: 4, clouds: 30, march: 34, layer: 0.5 },
  medium: { dpr: 1.25, steps: 96, stepK: 0.13, bloom: true, dust: 0.65, msaa: 0, clouds: 18, march: 24, layer: 0.5 },
  lite: { dpr: 1, steps: 60, stepK: 0.19, bloom: false, dust: 0.35, msaa: 0, clouds: 8, march: 14, layer: 0.34 },
};
const LOWER: Record<Quality, Quality> = { high: 'medium', medium: 'lite', lite: 'lite' };

const plural = new Intl.PluralRules('ru');
const countRu = (n: number) =>
  `${n} ${({ one: 'скилл', few: 'скилла' } as Record<string, string>)[plural.select(n)] ?? 'скиллов'}`;

export function mountGalaxy(el: HTMLElement, graph: Graph, on: GalaxyEvents, options: GalaxyOptions = {}): GalaxyHandle {
  const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  let still = options.reducedMotion ?? motionQuery.matches;
  const formatCount = options.formatCount ?? countRu;

  const root = document.createElement('div');
  root.className = 'gx-root';
  root.tabIndex = 0;
  root.setAttribute('role', 'application');
  root.style.width = root.style.height = '100%';

  // Если WebGL недоступен, исключение уходит хосту до того, как мы тронули страницу.
  const renderer = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
  const detachStyles = attachStyles();
  renderer.autoClear = false;
  const canvas = renderer.domElement;
  root.append(canvas);
  el.append(root);

  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const software = /swiftshader|llvmpipe|basic render|software/i.test(gpu);
  const maxPoint = (gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array)[1];
  const auto = (options.quality ?? 'auto') === 'auto';
  let quality: Quality = auto
    ? software ? 'lite' : matchMedia('(pointer: coarse)').matches ? 'medium' : 'high'
    : (options.quality as Quality);

  const noiseTarget = new WebGLRenderTarget(256, 256, { depthBuffer: false, minFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping });
  const shared: Shared = {
    uTime: { value: 40 }, uScale: { value: 1 }, uSide: { value: 0 }, uHoleDepth: { value: 0 },
    uBlend: { value: 1 }, uMinPx: { value: 1.6 },
    uMaxPx: { value: MAX_STAR_PX }, uDim: { value: 1 }, uDpr: { value: 1 }, uFog: { value: 200 }, uIntro: { value: 1 }, uWave: { value: 0 },
    uOpenA: { value: 0 }, uOpenB: { value: 0 }, uCatA: { value: -1 }, uCatB: { value: -1 }, uMorph: { value: 1 }, uVeil: { value: 1 }, uWeb: { value: 1 }, tNoise: { value: noiseTarget.texture },
  };

  const camera = new PerspectiveCamera(FOV, 1, 0.5, 2000);
  const rig = new CameraRig(camera);
  rig.still = still;
  rig.sensitivity = options.cameraSpeed ?? 1;

  // --- Проходы ---
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new Mesh(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const pass = (fragmentShader: string, uniforms: ShaderMaterial['uniforms'], defines = {}) =>
    new ShaderMaterial({ vertexShader: quadVert, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, blending: NoBlending });
  const draw = (m: ShaderMaterial, target: WebGLRenderTarget | null) => {
    quad.material = m;
    renderer.setRenderTarget(target);
    renderer.render(quad, flat);
  };

  const skyTarget = new WebGLRenderTarget(1024, 512, { depthBuffer: false, type: HalfFloatType, minFilter: LinearFilter, wrapS: RepeatWrapping });
  const nebula = pass(nebulaFrag, {}), noise = pass(noiseFrag, {});
  // Карты диска: прежняя форма, новая и запасная для прерванного превращения.
  let [mapA, mapB, mapC] = [0, 1, 2].map(() => new WebGLRenderTarget(768, 768, { depthBuffer: false, type: HalfFloatType, minFilter: LinearFilter }));
  const mapPass = pass(mapFrag, Object.fromEntries(['uForm', 'uSize', 'uR0', 'uR1', 'uArms', 'uTan', 'uPhase', 'uBlobs', 'uCount'].map((k) => [k, { value: null }])));
  const drawMap = (target: WebGLRenderTarget) => {
    for (const [k, v] of Object.entries(mapUniforms(layout))) mapPass.uniforms[k].value = v;
    draw(mapPass, target);
  };
  const bake = () => { draw(noise, noiseTarget); draw(nebula, skyTarget); };
  const sky = new Mesh(new SphereGeometry(1, 48, 24), new ShaderMaterial({
    vertexShader: skyVert, fragmentShader: skyFrag, uniforms: { tSky: { value: skyTarget.texture }, uVeil: shared.uVeil }, side: BackSide, depthTest: false, depthWrite: false,
  }));
  sky.frustumCulled = false;
  const skyScene = new Scene();
  const stars = buildStars({ ...shared, uDim: { value: 1 } });
  const farGalaxies = buildFarGalaxies(shared);
  skyScene.add(sky, farGalaxies, stars);

  const scene = new Scene();
  const falling = { uFall: { value: 0 }, uInner: { value: 9.5 }, uTall: { value: 1 }, uGain: { value: 1 }, uTint: { value: new Vector3(1, 1, 1) } };
  const coreDust = buildCoreDust({ ...shared, ...falling }), clouds = buildNebula(shared);
  const fx = new Effects(shared, new Vector3());
  let sparkAt = -1;
  /** Место скилла или раздела: 'скилл#раздел' ведёт к спутнику, а если его не видно, к звезде. */
  const nodeOf = (id: string) => layout.index.get(id) ?? layout.index.get(id.split('#')[0]);
  const spotOf = (id: string): Vector3 | null => {
    const i = nodeOf(id);
    if (i === undefined) return null;
    return (layout.index.has(id) ? null : moons.find(i, id.slice(id.indexOf('#') + 1), layout)) ?? anchors[i];
  };
  /** Разделы, которые сейчас читают. */
  const litSections = new Map<string, number>();
  function glow<K>(map: Map<K, number>, key: K, ms: number): void {
    map.set(key, (map.get(key) ?? 0) + 1);
    later(() => { const n = (map.get(key) ?? 1) - 1; if (n > 0) map.set(key, n); else map.delete(key); refresh(); }, ms);
  }
  /** Вспышка не чаще трёх раз в секунду, свечение скилла есть всегда. */
  function touch(id: string, color: Color, size: number): number {
    const i = nodeOf(id)!, at = spotOf(id)!;
    glow(reading, i, 3200);
    if (!layout.index.has(id)) glow(litSections, id, 3200);
    refresh();
    pop(at, color, size);
    return i;
  }
  function pop(at: Vector3, color: Color, size: number): void {
    if (still || shared.uTime.value - sparkAt <= 0.36) return;
    sparkAt = shared.uTime.value;
    fx.shock(at, tint.copy(color), size);
  }
  const moons = new Moons(shared);
  const fleet = new Fleet(shared, {
    note: spotOf,
    still: () => still,
    arrive: (id, color) => {
      const i = touch(id, color, 13);
      followed = i;
      if (rig.mode === 'follow' && selected < 0 && guarded === null && !rig.flying) goTo(i);
    },
  });
  let busy = 0; // пока работает рой, свет диска тише: корабли и огоньки читаются поверх него
  const skillTint = new Color(), ray = new Vector3();
  const sparks = new Sparks(shared, {
    ship: (id) => { const s = fleet.ships.get(id); return s && !s.gone ? s : null; },
    target: (id) => { const s = fleet.ships.get(id); if (s) return s.gone ? null : s; const i = nodeOf(id), at = spotOf(id); return i === undefined || !at ? null : { at, color: skillTint.set(layout.clusters[layout.nodes[i].cat].color) }; },
    arrive: (to, color, home) => {
      const s = fleet.ships.get(to);
      if (s) pop(s.at, color, home ? 6 : 9); else touch(to, color, 11);
    },
    desk: (k, n, out) => {
      const v = view(), gap = Math.min(150, (v.w - 40) / n), x = v.cx + (k - (n - 1) / 2) * gap, y = v.top + 30;
      ray.set((x / width) * 2 - 1, 1 - (y / height) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
      return out.copy(camera.position).addScaledVector(ray, 30);
    },
    still: () => still,
  });
  let guarded: string | null = null; // корабль, за которым летит камера
  scene.add(clouds, coreDust);

  const behind = new WebGLRenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType });
  let frame = new WebGLRenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType });
  // --- Центр: у каждого вида свой шейдер, а входные данные общие ---
  let core: Center = isCenter(options.center) ? options.center : 'hole', wantedCore = core;
  let stage: 'whole' | 'dying' | 'rising' = 'whole', stageT = 1, coreReady = true;
  const coreUniforms = {
    tScene: { value: behind.texture }, uInvProj: { value: camera.projectionMatrixInverse }, uCamWorld: { value: camera.matrixWorld },
    uViewProj: { value: new Matrix4() }, uToDisk: { value: new Matrix3() }, uCamPos: { value: camera.position },
    uRs: { value: RS }, uTime: shared.uTime, uDim: { value: 1 }, uFlare: { value: 0 }, uGrow: { value: 1 }, tNoise: shared.tNoise,
  };
  const coreMaterials = new Map<Center, ShaderMaterial>();
  function coreMaterial(id: Center): ShaderMaterial {
    let m = coreMaterials.get(id);
    if (!m) {
      const spec = CORE_SPECS[id], t = TIERS[quality];
      m = pass(spec.frag, coreUniforms, { STEPS: Math.round(t.steps * spec.steps), STEP_K: t.stepK.toFixed(3), ...spec.defines });
      coreMaterials.set(id, m);
    }
    return m;
  }

  // --- Вещество галактики ---
  const layers = [0, 1].map(() => new WebGLRenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType, minFilter: LinearFilter }));
  const galaxy = pass(galaxyFrag, {
    tMapA: { value: null }, tMapB: { value: null }, tNoise: shared.tNoise, uInvProj: coreUniforms.uInvProj, uCamWorld: coreUniforms.uCamWorld, uCamPos: coreUniforms.uCamPos,
    uTone: { value: new Color() }, uGlow: { value: new Vector3() }, uBulge: { value: new Vector3() }, uFront: { value: 0 }, uCenterDepth: shared.uHoleDepth,
    uSizeA: { value: 1 }, uSizeB: { value: 1 }, uMix: { value: 1 }, uThick: { value: 5 }, uDisk: { value: 0 }, uDim: shared.uDim, uTime: shared.uTime, uShow: { value: 1 }, uNear: { value: 1 },
  }, { STEPS: 1 });
  const freeze = pass(freezeFrag, { tMapA: galaxy.uniforms.tMapA, tMapB: galaxy.uniforms.tMapB, uSizeA: galaxy.uniforms.uSizeA, uSizeB: galaxy.uniforms.uSizeB, uMix: galaxy.uniforms.uMix });
  const lay = pass(layFrag, { tLayer: { value: null }, uTexel: { value: new Vector2() } });
  // Слой несёт свет и прозрачность: он и светит, и заслоняет пылью то, что за ним.
  Object.assign(lay, { blending: CustomBlending, blendSrc: OneFactor, blendDst: SrcAlphaFactor, transparent: true });
  const output = pass(outputFrag, { tScene: { value: frame.texture } });
  const bloom = new UnrealBloomPass(new Vector2(64, 64), 0.2, 0.1, 0.85);
  // Белое свечение превращает космос в серый туман, поэтому широкие слои окрашены.
  bloom.bloomTintColors.forEach((t, i) => t.set(1 - i * 0.13, 1 - i * 0.2, 1));

  // --- Состояние ---
  let layout: Layout;
  let objects: GraphObjects | null = null;
  let anchors: Vector3[] = [], rest: Vector3[] = [];
  let selected = -1; // индекс точки: заметка или ядро категории
  let hovered = -1;
  let marked = new Set<number>();
  let width = 1, height = 1, framed = false;
  let insets: Insets = options.insets ?? { left: 0, right: 0, top: 0, bottom: 0 };
  let fit: Fit = { distance: 200, elevation: 0.7, shift: 0 };
  // Пока человек сам не приблизил и не наклонил вид, он подстраивается под размер окна и панелей.
  let wasCompact = false;
  let autoZoom = true, autoTilt = true;
  const offset = new Vector2(), offsetTo = new Vector2();
  let raf = 0, last = 0, labelsAt = 0, activeAt = 0, dirty = 3, disposed = false, lost = false;
  let intro = 0; // доля пролёта при запуске, 0 значит, что его нет
  let followed = -1; // за чем летит слежение, когда ничего не выбрано
  const centerAnchor = new Vector3(0, 0, 0);
  const labels = new Labels(root);
  const isNote = (i: number) => i >= 0 && i < layout.nodes.length;

  function applyTier(): void {
    const t = TIERS[quality];
    coreMaterials.forEach((m) => m.dispose());
    coreMaterials.clear();
    galaxy.defines = { STEPS: t.march };
    galaxy.needsUpdate = true;
    if (objects) objects.dust.geometry.setDrawRange(0, Math.floor(DUST * t.dust));
    coreDust.geometry.setDrawRange(0, Math.floor(CORE_DUST * t.dust));
    (clouds.geometry as InstancedBufferGeometry).instanceCount = t.clouds;
    resize();
  }

  function resize(): void {
    width = Math.max(root.clientWidth, 1);
    height = Math.max(root.clientHeight, 1);
    const t = TIERS[quality];
    // Предел по пикселям держит 4K-мониторы в том же бюджете, что и ноутбук.
    const dpr = Math.min(devicePixelRatio || 1, t.dpr, Math.sqrt(3.4e6 / (width * height)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    const w = Math.max(Math.floor(width * dpr), 1), h = Math.max(Math.floor(height * dpr), 1);
    behind.setSize(w, h);
    const lw = Math.max(Math.ceil(w * t.layer), 1), lh = Math.max(Math.ceil(h * t.layer), 1);
    for (const l of layers) l.setSize(lw, lh);
    lay.uniforms.uTexel.value.set(1 / lw, 1 / lh);
    const msaa = dpr < 1.6 ? t.msaa : 0;
    if (frame.samples !== msaa) {
      frame.dispose();
      frame = new WebGLRenderTarget(w, h, { depthBuffer: false, type: HalfFloatType, samples: msaa });
      output.uniforms.tScene.value = frame.texture;
    } else frame.setSize(w, h);
    bloom.setSize(w / 2, h / 2);
    camera.aspect = width / height;
    shared.uScale.value = (h * 0.5) / Math.tan((FOV * Math.PI) / 360);
    shared.uMinPx.value = 1.7 * dpr;
    shared.uDpr.value = dpr;
    shared.uMaxPx.value = Math.min(MAX_STAR_PX * dpr, maxPoint);
    reframe();
  }

  /** Середина и размер части окна, не закрытой панелями. */
  const view = () => {
    const w = Math.max(width - insets.left - insets.right, 160), h = Math.max(height - insets.top - insets.bottom, 160);
    return { w, h, left: insets.left, top: insets.top, cx: insets.left + w / 2, cy: insets.top + h / 2 };
  };

  function reframe(): void {
    if (!layout) return;
    const v = view();
    const compact = v.w < COMPACT;
    if (root.classList.toggle('gx-compact', compact) !== wasCompact) { wasCompact = compact; labels.remeasure(); }
    // Веток мало, а рукава длинные: в кадр входит вся форма, не только скопления.
    const rim = layout.clusters.length < 11 ? [0, 1, 2, 3].map((k) => ({ ...layout.clusters[0], radius: 1, center: [Math.cos(k * 1.571) * layout.form.r1, 0, Math.sin(k * 1.571) * layout.form.r1] as [number, number, number] })) : [];
    fit = fitHome([...layout.clusters, ...(layout.clusters.length ? rim : [])], { w: v.w, h: v.h, focal: height / 2 / Math.tan((FOV * Math.PI) / 360) }, LOOKS[shape].margin, LOOKS[shape].tilt);
    shared.uFog.value = fit.distance;
    rig.limits = { maxRadius: fit.distance * 1.35, extent: layout.extent, height, tan: Math.tan((FOV * Math.PI) / 360) };
    aim();
    if (!framed) { offset.copy(offsetTo); applyOffset(); goHome(true); framed = true; }
    if (still) follow(1);
    wake();
  }

  /** Куда на экране попадает точка, на которую смотрит камера. */
  function aim(): void {
    const v = view();
    offsetTo.set(width / 2 - v.cx, height / 2 - (v.cy + (selected < 0 ? fit.shift : 0)));
  }

  function applyOffset(): void {
    camera.setViewOffset(width, height, offset.x, offset.y, width, height);
    camera.updateProjectionMatrix();
  }

  /** Плавно доводит кадр до нужного после смены размеров панелей. */
  function follow(k: number): void {
    if (offset.distanceToSquared(offsetTo) > 0.04) { offset.lerp(offsetTo, k); wake(); }
    applyOffset();
    // Пока человек не трогал камеру, общий вид подстраивается под размер окна и панелей.
    if (rig.mode !== 'orbit' || selected >= 0 || (!autoZoom && !autoTilt)) return;
    const dr = autoZoom ? fit.distance - rig.radius.goal : 0, dp = autoTilt ? Math.PI / 2 - fit.elevation - rig.phi.goal : 0;
    if (Math.abs(dr) < 0.05 && Math.abs(dp) < 0.0005) return;
    rig.radius.goal += dr * k;
    rig.phi.goal += dp * k;
    wake();
  }

  function wake(): void { dirty = 3; }

  // --- Камера ---
  function fly(pos: Vector3, target: Vector3, instant: boolean): void {
    rig.go(pos, target, instant ? 'now' : 'flight');
    wake();
  }

  function homePosition(): Vector3 {
    const p = camera.position;
    return new Vector3().setFromSphericalCoords(fit.distance, Math.PI / 2 - fit.elevation, Math.atan2(p.x, p.z) || 0);
  }
  function goHome(instant = false): void {
    autoZoom = autoTilt = true;
    fly(homePosition(), new Vector3(), instant);
  }

  /** Где точки окажутся: во время превращения камера летит сразу туда. */
  const settled = () => (shared.uMorph.value < 1 ? rest : anchors);
  /** Отходим настолько, чтобы большинство соседей попало в кадр. */
  function noteDistance(i: number): number {
    const at = settled(), n = layout.nodes[i];
    // У скилла с разделами кадр держится на его орбитах: подписи спутников должны читаться.
    if (n.sections.length) return orbitOf(n.size, Math.min(n.sections.length, MOONS)) * 2.7;
    const d = layout.neighbors[i].map((n) => at[n].distanceTo(at[i])).sort((a, b) => a - b);
    return Math.min(Math.max((d[Math.floor(d.length * 0.7)] ?? 0) * 1.7, 27), 48);
  }

  function goTo(i: number): void {
    const target = settled()[i];
    const dist = isNote(i) ? noteDistance(i) : layout.clusters[i - layout.nodes.length].radius * 3.1;
    const v = view(), portrait = Math.max(1, Math.min(1.8, height / Math.min(v.w, v.h)));
    // Встаём снаружи: на фоне заметки видно чёрную дыру. Верхние скопления смотрим сверху, нижние снизу.
    const out = target.clone().normalize(), side = new Vector3(-out.z, 0, out.x);
    const dir = out.multiplyScalar(0.9).addScaledVector(side, isNote(i) ? 0.42 : 0.85).add(new Vector3(0, isNote(i) && layout.nodes[i].sections.length ? 1.0 : target.y < -8 ? -0.24 : 0.3, 0)).normalize();
    fly(target.clone().addScaledVector(dir, dist * portrait), target.clone(), false);
  }

  // --- Подсветка ---
  /** origin: точка, от которой расходится волна новой яркости. */
  function refresh(origin?: Vector3): void {
    const near = new Set<number>(isNote(selected) ? layout.neighbors[selected] : []);
    const hot = new Set<number>(isNote(hovered) ? layout.neighbors[hovered] : []);
    const catOf = (i: number) => (isNote(i) ? layout.nodes[i].cat : i - layout.nodes.length);
    const chosenCat = selected >= layout.nodes.length ? catOf(selected) : -1, overCat = hovered >= layout.nodes.length ? catOf(hovered) : -1;
    const focused = selected >= 0 || marked.size > 0, dimmed = focused || overCat >= 0;
    const back = focused ? 0.28 : 0.5;
    objects!.setLevels(
      (i) => {
        if (isNote(i) && i === selected) return 3;
        if (i === hovered) return 2.5;
        if (reading.has(i)) return 2.4;
        if (marked.has(i)) return 2.2;
        if (near.has(i)) return 2;
        if (hot.has(i)) return 1.7;
        if (catOf(i) === overCat) return 1.65;
        if (catOf(i) === chosenCat) return 1.3;
        return dimmed ? (isNote(i) && !layout.nodes[i].ring ? back : back + 0.12) : 1;
      },
      (a, b) => {
        const notes = isNote(a) && isNote(b);
        if (notes && isNote(hovered) && (a === hovered || b === hovered)) return 2;
        if (notes && isNote(selected) && (a === selected || b === selected)) return 1.9;
        if (catOf(a) === catOf(b)) {
          if (catOf(a) === overCat) return 1.32;
          if (catOf(a) === chosenCat) return 1.12;
        }
        return dimmed ? 0.3 : 1;
      },
      (i) => (origin ? Math.min(origin.distanceTo(anchors[i]) / 70, 1) : 0),
      isNote(hovered) ? hovered : selected,
    );
    shared.uWave.value = origin && !still ? 1.6 : 0;
    shared.uBlend.value = still ? 1 : 0;
    dimTarget = dimmed ? (focused ? 0.55 : 0.8) : 1;
    if (still) shared.uDim.value = dimTarget;
    open(overCat >= 0 ? overCat : chosenCat);
    labelsAt = 0;
    wake();
  }
  /** Заметка и сколько чтений её сейчас подсвечивают. */
  const reading = new Map<number, number>();

  // --- Эффекты ---
  const colorOf = (i: number) => tint.set(layout.clusters[isNote(i) ? layout.nodes[i].cat : i - layout.nodes.length].color);
  const tint = new Color(), rim = new Vector3(), LILAC = new Color('#cfa6ff');
  /** Луч выходит от края диска, а не из черноты. */
  const fromHole = (to: Vector3) => rim.copy(to).normalize().multiplyScalar(RS * Math.max(CORE_SPECS[core].solid * 1.03, 3));
  const sizeOf = (i: number) => (isNote(i) ? layout.nodes[i].size : 10);

  /** Раскрыть скопление; прежнее в это же время закрывается. */
  function open(cat: number): void {
    const { uCatA, uCatB, uOpenA, uOpenB } = shared;
    if (uCatA.value === cat) return;
    spread(uCatB.value, 0);
    const back = cat >= 0 && uCatB.value === cat ? uOpenB.value : 0;
    uCatB.value = uCatA.value; uOpenB.value = uOpenA.value;
    uCatA.value = cat; uOpenA.value = back;
  }
  /** Подписи и клики едут вместе со звёздами. */
  function spread(cat: number, amount: number): void {
    if (cat < 0) return;
    layout.nodes.forEach((n, i) => {
      if (n.cat !== cat || n.ring) return;
      const d = objects!.shift(i), p = objects!.place(i, anchors[i]);
      p.set(p.x + d[0] * amount, p.y + d[1] * amount, p.z + d[2] * amount);
    });
  }
  function animateOpen(s: number): void {
    const { uCatA, uCatB, uOpenA, uOpenB } = shared;
    for (const [cat, amount, to] of [[uCatB, uOpenB, 0], [uCatA, uOpenA, 1]] as const) {
      if (cat.value < 0 || Math.abs(amount.value - to) < 1e-3) continue;
      amount.value = still ? to : to + (amount.value - to) * Math.exp(-s * 7);
      if (Math.abs(amount.value - to) < 2e-3) amount.value = to;
      spread(cat.value, amount.value);
      wake();
    }
  }

  function setHover(i: number): void {
    if (i === hovered) return;
    hovered = i;
    root.classList.toggle('gx-hit', i >= 0);
    if (!still) fx.hover(i >= 0 && i !== selected ? anchors[i] : null, i >= 0 ? colorOf(i) : undefined, i >= 0 ? sizeOf(i) * 1.5 : 0);
    refresh();
  }

  let searchTimer = 0;
  let recentRead = new Set<number>();
  /** Лучи к найденному. С задержкой: пока человек печатает, сцена не мигает на каждую букву. */
  function announce(fresh: number[]): void {
    clearTimeout(searchTimer);
    if (still || !fresh.length) return;
    searchTimer = window.setTimeout(() => {
      const cap = quality === 'lite' ? 8 : 20;
      fresh.filter((i) => i < anchors.length && marked.has(i) && !recentRead.has(i)).slice(0, cap).forEach((i, k) => {
        const delay = k * 0.035;
        fx.beam(fromHole(anchors[i]), anchors[i], colorOf(i), { delay, travel: 0.55, life: 1.5, width: 0.4 });
        fx.flash(anchors[i], colorOf(i), 9, delay + 0.5);
      });
      flare = Math.max(flare, 0.5);
      wake();
    }, 240);
  }

  function read(ids: string[]): void {
    const list = [...new Set(ids.flatMap((id) => nodeOf(id) ?? []))];
    if (!list.length) return;
    recentRead = new Set([...recentRead, ...list]);
    list.forEach((i, k) => {
      if (!still && k < 12) {
        const delay = k * 0.14;
        fx.beam(fromHole(anchors[i]), anchors[i], colorOf(i).lerp(LILAC, 0.35), { delay, travel: 0.95, life: 5.5, width: 1.1 });
        fx.shock(anchors[i], colorOf(i), 15, delay + 0.85);
      }
      later(() => { if (i < anchors.length) { reading.set(i, (reading.get(i) ?? 0) + 1); refresh(); } }, still ? 0 : 850 + k * 140);
      later(() => { const n = (reading.get(i) ?? 1) - 1; if (n > 0) reading.set(i, n); else reading.delete(i); recentRead.delete(i); refresh(); }, 6200 + k * 140);
    });
    flare = 1;
    followed = list[list.length - 1];
    if (rig.mode === 'follow' && selected < 0) goTo(followed);
    wake();
  }
  const timers = new Set<number>();
  function later(run: () => void, ms: number): void {
    const t = window.setTimeout(() => { timers.delete(t); run(); }, ms);
    timers.add(t);
  }
  let flare = 0;

  // --- Режимы камеры ---
  const home = new Vector3();
  function setMode(mode: CameraMode, tell: boolean): void {
    const wanted = mode === 'cinema' && still ? rig.mode : mode;
    if (wanted !== mode) return on.camera?.(rig.mode);
    if (mode === rig.mode) return;
    const was = rig.mode;
    autoZoom = autoTilt = false;
    const back = selected >= 0 ? anchors[selected] : mode === 'follow' && followed >= 0 ? anchors[followed] : home;
    skipIntro();
    rig.setMode(mode, back);
    if (mode === 'follow' && was !== 'free' && back !== home) goTo(selected >= 0 ? selected : followed);
    root.dataset.camera = mode;
    stick.hidden = true;
    activeAt = performance.now();
    if (tell) on.camera?.(mode);
    wake();
  }
  function skipIntro(): void { if (intro) introSpeed = 7; }
  let introSpeed = 1;

  let dimTarget = 1;

  function choose(i: number, notify: boolean): void {
    const was = selected;
    guarded = null;
    selected = i;
    aim();
    if (still) follow(1);
    if (i < 0) { if (was >= 0 && rig.mode !== 'free') goHome(); } else goTo(i);
    if (!still) {
      fx.hover(null);
      fx.choose(isNote(i) ? anchors[i] : null, i >= 0 ? colorOf(i) : undefined, i >= 0 ? sizeOf(i) * 1.9 : 0);
      if (i >= 0 && i !== was) { fx.shock(anchors[i], colorOf(i), isNote(i) ? 24 : 34); flare = Math.max(flare, 0.6); }
    }
    refresh(i >= 0 ? anchors[i] : undefined);
    if (!notify) return;
    if (isNote(i)) on.select(layout.nodes[i].id);
    else if (isNote(was)) on.select(null);
  }

  // --- Подписи ---
  const holeView = new Vector3(), probe = new Vector3(), probe2 = new Vector3();
  /** Точка за тенью дыры: подписывать её нечестно, самой точки не видно. */
  function behindHole(p: Vector3): boolean {
    if (p === centerAnchor) return false;
    probe.copy(p).sub(camera.position);
    const len = probe.length();
    probe.divideScalar(len);
    const along = probe2.copy(camera.position).negate().dot(probe);
    return along > 0 && along < len && probe2.addScaledVector(probe, -along).length() < RS * CORE_SPECS[core].solid;
  }

  function arrange(): void {
    const specs: LabelSpec[] = [];
    // Близко ли камера: к выбранному, а в полёте к ближайшему скоплению.
    const reach = rig.mode === 'free'
      ? layout.clusters.reduce((d, _, j) => Math.min(d, camera.position.distanceTo(anchors[layout.nodes.length + j])), Infinity)
      : rig.radius.value;
    const wide = reach > (selected >= 0 ? Math.max(fit.distance * 0.5, 60) : 55);
    // Дальние скопления стоят теснее, поэтому на общем виде место сначала достаётся им.
    const overview = selected < 0 && wide;
    const note = (i: number, priority: number, active = false) => {
      const n = layout.nodes[i];
      specs.push({ key: 'n:' + n.id, kind: n.ring ? 'ring' : 'note', text: n.title, anchor: anchors[i], lift: n.size, priority, active, reach: active && i === selected && n.sections.length ? orbitOf(n.size, Math.min(n.sections.length, MOONS)) : 0 });
    };
    const used = new Set<number>();
    const once = (i: number, priority: number, active = false) => { if (!used.has(i)) { used.add(i); note(i, priority, active); } };
    if (isNote(selected)) once(selected, 1000, true);
    if (isNote(hovered)) once(hovered, 990, true);
    // Подпись дыры нужна только на общем виде: рядом с заметкой она мешает.
    if (selected < 0 && rig.mode !== 'free') specs.push({ key: 'center', kind: 'center', text: centerTitle, anchor: centerAnchor, lift: RS * CORE_SPECS[core].edge, round: CORE_SPECS[core].round, priority: 900 });
    if (isNote(selected)) layout.neighbors[selected].slice(0, 24).forEach((n, k) => once(n, 700 - k));
    const chosen = isNote(selected) ? selected : hovered;
    for (const m of moons.shown) if (m.node === chosen && m.show > 0.4) {
      const n = layout.nodes[m.node], part = n.sections[m.section];
      specs.push({ key: `s:${n.id}#${part.id}`, kind: 'note', text: part.title, anchor: m.at, lift: 0.4, loose: true, priority: 860 - m.section });
    }
    for (const p of sparks.pleas.values()) if (p.leg === 'wait') specs.push({ key: 'q:' + p.id, kind: 'agent', text: fleet.ships.get(p.id)?.agent.title ?? '', sub: 'ждёт ответа', color: '#ffb02e', anchor: p.at, lift: 0.1, priority: 980 });
    for (const s of fleet.ships.values()) if (!s.gone && !sparks.pleas.has(s.agent.id)) specs.push({ key: 'a:' + s.agent.id, kind: 'agent', text: s.agent.title, color: '#' + s.color.getHexString(), anchor: s.at, lift: 7.5, priority: 960 });
    let k = 0;
    for (const i of marked) { if (k++ >= 24) break; once(i, 720 - k); }
    layout.clusters.forEach((c, j) => {
      const i = layout.nodes.length + j, d = camera.position.distanceTo(anchors[i]);
      // Вблизи чужие категории на фоне только путают; своя нужна.
      if (!wide && selected !== i && hovered !== i && (selected >= 0 || d > 105)) return;
      const quiet = selected >= 0 && selected !== i;
      specs.push({ key: 'c:' + c.id, kind: 'category', text: c.title, sub: formatCount(c.count), color: c.color, anchor: anchors[i], lift: c.radius * 0.92, priority: (i === hovered ? 985 : quiet ? 300 : 800) + (overview ? d : -d) * 0.1 });
    });
    if (selected < 0 && !marked.size && !wasCompact) {
      layout.nodes.forEach((n, i) => { if (n.ring) once(i, 500 - camera.position.distanceTo(anchors[i]) * 0.1); });
    }
    // Вблизи подписываем ближайшие звёзды.
    if (!wide && !isNote(selected)) {
      const close: [number, number][] = [];
      layout.nodes.forEach((n, i) => {
        if (selected >= layout.nodes.length && n.cat !== selected - layout.nodes.length) return;
        const d = camera.position.distanceTo(anchors[i]);
        if (d < Math.max(62, selected >= layout.nodes.length ? reach * 1.6 : 0)) close.push([d, i]);
      });
      close.sort((a, b) => a[0] - b[0]).slice(0, 40).forEach(([d, i]) => once(i, 400 - d));
    }
    // Пустое место важнее близости: подпись обходит чужие скопления и саму дыру.
    const blocks = [...layout.clusters.map((c, j) => ({ key: 'c:' + c.id, at: anchors[layout.nodes.length + j], radius: c.radius * 0.8 })), { key: 'center', at: centerAnchor, radius: RS * 6, solid: true }];
    const v = view();
    labels.arrange(specs, blocks, camera, width, height, { l: v.left, t: v.top, r: v.left + v.w, b: v.top + v.h }, behindHole);
  }

  // --- Указатель ---
  const px = new Vector3();
  function pick(x: number, y: number, slack: number): number {
    let best = -1, score = Infinity;
    for (let i = 0; i < anchors.length; i++) {
      px.copy(anchors[i]).applyMatrix4(camera.matrixWorldInverse);
      const depth = -px.z;
      if (depth < 1.5) continue;
      px.applyMatrix4(camera.projectionMatrix);
      const d = Math.hypot((px.x * 0.5 + 0.5) * width - x, (0.5 - px.y * 0.5) * height - y);
      const big = !isNote(i) || layout.nodes[i].ring;
      const reach = slack + (big ? 6 : 0);
      // Приглушённые точки не перехватывают клик у подсвеченных.
      const s = d + depth * 0.02 - (big ? 4 : 0) - (marked.has(i) ? 6 : 0);
      if (d < reach && s < score && !behindHole(anchors[i])) { best = i; score = s; }
    }
    return best;
  }

  /** Мимо звёзд, но внутри скопления: это тоже попадание, в категорию. Только издалека, вблизи это мешало бы. */
  function pickAny(x: number, y: number, slack: number): number {
    const i = pick(x, y, slack);
    if (i >= 0 || selected >= 0 || rig.mode === 'free' || rig.radius.value < 90) return i;
    let best = -1, near = Infinity;
    layout.clusters.forEach((k, j) => {
      const at = layout.nodes.length + j;
      px.copy(anchors[at]).applyMatrix4(camera.matrixWorldInverse);
      const depth = -px.z;
      if (depth < k.radius || depth > near || behindHole(anchors[at])) return;
      px.applyMatrix4(camera.projectionMatrix);
      const r = (k.radius * 0.8 * height * 0.5) / Math.tan((FOV * Math.PI) / 360) / depth;
      if (Math.hypot((px.x * 0.5 + 0.5) * width - x, (0.5 - px.y * 0.5) * height - y) < r) { best = at; near = depth; }
    });
    return best;
  }

  function resolveKey(key: string): number {
    if (key.startsWith('n:')) return layout.index.get(key.slice(2)) ?? -1;
    if (key.startsWith('s:')) return layout.index.get(key.slice(2, key.indexOf('#'))) ?? -1;
    if (key.startsWith('c:')) { const j = layout.clusters.findIndex((c) => c.id === key.slice(2)); return j < 0 ? -1 : layout.nodes.length + j; }
    return -1;
  }
  /** Корабль под указателем: он меньше скоплений и движется, поэтому проверяется первым. */
  function pickShip(x: number, y: number, slack: number): string | null {
    let best: string | null = null, near = slack;
    for (const s of fleet.ships.values()) {
      if (s.gone) continue;
      px.copy(s.at).applyMatrix4(camera.matrixWorldInverse);
      if (px.z > -1.5 || behindHole(s.at)) continue;
      px.applyMatrix4(camera.projectionMatrix);
      const d = Math.hypot((px.x * 0.5 + 0.5) * width - x, (0.5 - px.y * 0.5) * height - y);
      if (d < near) { near = d; best = s.agent.id; }
    }
    for (const p of sparks.pleas.values()) {
      px.copy(p.at).project(camera);
      const d = Math.hypot((px.x * 0.5 + 0.5) * width - x, (0.5 - px.y * 0.5) * height - y);
      if (d < near + 4) { near = d; best = p.id; }
    }
    return best;
  }
  /** Спутник под указателем. */
  function pickMoon(x: number, y: number, slack: number): string | null {
    let best: string | null = null, near = slack;
    for (const m of moons.shown) {
      if (m.show < 0.4 || behindHole(m.at)) continue;
      px.copy(m.at).project(camera);
      const d = Math.hypot((px.x * 0.5 + 0.5) * width - x, (0.5 - px.y * 0.5) * height - y);
      if (d < near) { near = d; const n = layout.nodes[m.node]; best = n.id + '#' + n.sections[m.section].id; }
    }
    return best;
  }
  function openSection(key: string): void {
    const cut = key.indexOf('#'), i = layout.index.get(key.slice(0, cut)) ?? -1;
    if (i < 0) return;
    if (i !== selected) choose(i, true);
    on.section?.(key.slice(0, cut), key.slice(cut + 1));
  }
  const labelKey = (e: Event) => (e.target as HTMLElement).closest?.<HTMLElement>('[data-gx]')?.dataset.gx;

  type Pointer = { x: number; y: number; at: number; role: 'look' | 'move' | 'pan'; ox: number; oy: number };
  const pointers = new Map<number, Pointer>();
  let press: { x: number; y: number; t: number; key?: string } | null = null;
  let hover: { x: number; y: number; key?: string } | null = null;
  let external = false; // ореол поставил хост через hover(), мышь его не снимает
  const local = (e: MouseEvent) => { const b = root.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const stick = document.createElement('div');
  stick.className = 'gx-stick';
  stick.hidden = true;
  stick.append(document.createElement('i'));
  const hint = document.createElement('div');
  hint.className = 'gx-hint';
  root.append(stick, hint);
  let hintTimer = 0;
  function say(text: string): void {
    hint.textContent = text;
    hint.classList.add('gx-on');
    clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => hint.classList.remove('gx-on'), 1100);
  }

  /** Любое действие человека: полёт отдаёт управление, кино и пролёт заканчиваются. */
  function touched(): void {
    activeAt = performance.now();
    skipIntro();
    if (rig.mode === 'cinema') setMode('orbit', true);
    rig.grab();
    wake();
  }
  const STICK = 46;
  function pushStick(p: Pointer): void {
    let dx = p.x - p.ox, dy = p.y - p.oy;
    const len = Math.hypot(dx, dy);
    if (len > STICK) { dx *= STICK / len; dy *= STICK / len; }
    rig.move(dx / STICK, dy / STICK);
    stick.style.transform = `translate(${p.ox}px,${p.oy}px)`;
    (stick.firstChild as HTMLElement).style.transform = `translate(${dx}px,${dy}px)`;
    wake();
  }

  const stop = new AbortController();
  const listen = { signal: stop.signal };
  root.addEventListener('pointerdown', (e) => {
    const p = local(e), touch = e.pointerType === 'touch';
    if (!touch) root.focus({ preventScroll: true });
    const moving = [...pointers.values()].some((o) => o.role === 'move');
    const role = rig.mode === 'free' ? (touch && !moving && p.x < width * 0.45 ? 'move' : 'look') : e.button === 2 || e.shiftKey ? 'pan' : 'look';
    pointers.set(e.pointerId, { ...p, at: performance.now(), role, ox: p.x, oy: p.y });
    press = pointers.size === 1 && e.button === 0 ? { ...p, t: performance.now(), key: labelKey(e) } : null;
    // Захват на сцене: палец или мышь могут уйти за её край.
    root.setPointerCapture(e.pointerId);
    touched();
  }, listen);
  root.addEventListener('pointermove', (e) => {
    const p = local(e), was = pointers.get(e.pointerId), now = performance.now();
    if (!was) {
      if (e.pointerType !== 'touch') { hover = { ...p, key: labelKey(e) }; wake(); }
      return;
    }
    const slack = e.pointerType === 'touch' ? 10 : 5;
    if (press) {
      if (Math.hypot(p.x - press.x, p.y - press.y) <= slack) return;
      press = null;
      root.classList.add('gx-drag');
      // Порог не превращается в рывок: отсчёт начинается отсюда.
      Object.assign(was, p, { at: now });
      if (was.role === 'move') { stick.hidden = false; }
      return;
    }
    const dx = p.x - was.x, dy = p.y - was.y, dt = Math.min((now - was.at) / 1000, 0.1);
    if (rig.mode === 'free') {
      Object.assign(was, p, { at: now });
      if (was.role === 'move') pushStick(was); else rig.drag(dx, dy, dt);
    } else if (pointers.size === 2) {
      // Щипок: масштаб по расстоянию между пальцами, сдвиг по их середине.
      const other = [...pointers].find(([id]) => id !== e.pointerId)![1];
      const before = Math.hypot(was.x - other.x, was.y - other.y), after = Math.hypot(p.x - other.x, p.y - other.y);
      Object.assign(was, p, { at: now });
      autoZoom = false;
      if (before > 1 && after > 1) rig.zoom(before / after, (p.x + other.x) / 2 - (width / 2 - offset.x), (p.y + other.y) / 2 - (height / 2 - offset.y));
      rig.pan(dx / 2, dy / 2);
    } else {
      Object.assign(was, p, { at: now });
      if (was.role === 'pan') { autoZoom = autoTilt = false; rig.pan(dx, dy); } else { autoTilt = false; rig.drag(dx, dy, dt); }
    }
    activeAt = now;
    wake();
  }, listen);
  const release = (e: PointerEvent) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    if (p.role === 'move') { rig.move(0, 0); stick.hidden = true; }
    if (!pointers.size) { root.classList.remove('gx-drag'); if (p.role === 'look' && !press) rig.release((performance.now() - p.at) / 1000); }
    activeAt = performance.now();
    wake();
  };
  root.addEventListener('pointerup', (e) => {
    release(e);
    const p = press;
    press = null;
    if (!p || performance.now() - p.t > 600) return;
    const finger = e.pointerType === 'touch';
    const ship = p.key ? (/^[aq]:/.test(p.key) ? p.key.slice(2) : null) : pickShip(p.x, p.y, finger ? 26 : 17);
    if (ship !== null) return on.agent?.(ship);
    const moon = p.key ? (p.key.startsWith('s:') ? p.key.slice(2) : null) : pickMoon(p.x, p.y, finger ? 18 : 10);
    if (moon !== null) return openSection(moon);
    if (p.key === 'center') return choose(-1, true);
    const i = p.key ? resolveKey(p.key) : pickAny(p.x, p.y, e.pointerType === 'touch' ? 24 : 11);
    if (i < 0 && selected < 0) return;
    choose(i, true);
  }, listen);
  root.addEventListener('pointercancel', (e) => { press = null; release(e); }, listen);
  root.addEventListener('pointerleave', () => { hover = null; if (!external) setHover(-1); }, listen);
  root.addEventListener('contextmenu', (e) => e.preventDefault(), listen);
  root.addEventListener('wheel', (e) => {
    e.preventDefault();
    const turn = Math.min(Math.max(e.deltaY * (e.deltaMode === 1 ? 33 : 1), -240), 240);
    if (rig.mode === 'free') { if (turn) say(`Скорость ×${rig.shiftGear(turn < 0).toFixed(1)}`); return; }
    autoZoom = false;
    touched();
    const p = local(e);
    rig.zoom(Math.exp(turn * 0.0014), p.x - (width / 2 - offset.x), p.y - (height / 2 - offset.y));
  }, { ...listen, passive: false });
  // Мышь обработана выше; сюда доходит нажатие подписи с клавиатуры (detail === 0).
  root.addEventListener('click', (e) => {
    const key = labelKey(e);
    if (e.detail === 0 && key && /^[aq]:/.test(key)) return on.agent?.(key.slice(2));
    if (e.detail === 0 && key?.startsWith('s:')) return openSection(key.slice(2));
    if (e.detail === 0 && key) choose(key === 'center' ? -1 : resolveKey(key), true);
  }, listen);
  // Только корень сцены: клавиши из чата и поиска сюда не доходят. code не зависит от раскладки.
  root.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') {
      if (rig.mode === 'free' || rig.mode === 'cinema') { e.preventDefault(); e.stopPropagation(); return setMode('orbit', true); }
      if (selected >= 0) { e.preventDefault(); choose(-1, true); }
      return;
    }
    if (rig.mode === 'free') {
      if (rig.key(e.code, true)) { e.preventDefault(); skipIntro(); wake(); }
      return;
    }
    const turn = ({ ArrowLeft: [-0.16, 0], ArrowRight: [0.16, 0], ArrowUp: [0, -0.11], ArrowDown: [0, 0.11] } as Record<string, number[]>)[e.code];
    const zoom = e.key === '+' || e.code === 'Equal' || e.code === 'NumpadAdd' ? 0.86 : e.code === 'Minus' || e.code === 'NumpadSubtract' ? 1.16 : 0;
    if (!turn && !zoom) return;
    e.preventDefault();
    touched();
    if (zoom) { autoZoom = false; rig.zoom(zoom); }
    if (turn) { if (turn[1]) autoTilt = false; rig.turn(turn[0] * rig.sensitivity, turn[1] * rig.sensitivity); }
  }, listen);
  root.addEventListener('keyup', (e) => { rig.key(e.code, false); wake(); }, listen);
  const letGo = () => { rig.letGo(); stick.hidden = true; };
  root.addEventListener('blur', letGo, listen);
  addEventListener('blur', letGo, listen);
  motionQuery.addEventListener('change', (e) => { if (options.reducedMotion === undefined) { still = rig.still = e.matches; if (still && rig.mode === 'cinema') setMode('orbit', true); if (still) fx.clear(); refresh(); } }, listen);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }, listen);
  canvas.addEventListener('webglcontextrestored', () => { lost = false; bake(); drawMap(mapB); shared.uMorph.value = galaxy.uniforms.uMix.value = 1; setMood(1); follow3d(); wake(); }, listen);

  // --- Кадр ---
  // Диск закреплён в мире: сверху он кольцо, с ребра тонкая полоса, снизу видна обратная сторона.
  const toDisk = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0.12, 1, -0.07).normalize());
  coreDust.quaternion.copy(toDisk);
  coreUniforms.uToDisk.value.setFromMatrix4(new Matrix4().makeRotationFromQuaternion(toDisk)).transpose();

  const frames: number[] = [];
  let slowSince = 0;
  /** Снижает качество, если кадры стабильно не успевают. Обратно не поднимает, чтобы картинка не прыгала. */
  function govern(now: number, dt: number): void {
    if (dt > 400) { frames.length = 0; slowSince = 0; return; }
    frames.push(dt);
    if (frames.length > 90) frames.shift();
    if (!auto || quality === 'lite' || frames.length < 45) return;
    if (fps() >= 42) { slowSince = 0; return; }
    if (!slowSince) slowSince = now;
    if (now - slowSince > 900) { quality = LOWER[quality]; frames.length = 0; slowSince = 0; applyTier(); }
  }
  /** Медиана: одна заминка не портит оценку. */
  function fps(): number {
    if (!frames.length) return 0;
    const s = [...frames].sort((a, b) => a - b);
    return 1000 / s[s.length >> 1];
  }

  function render(): void {
    camera.updateMatrixWorld();
    coreUniforms.uViewProj.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    holeView.set(0, 0, 0).applyMatrix4(camera.matrixWorldInverse);
    shared.uHoleDepth.value = -holeView.z;
    const visible = -holeView.z > -RS * (core === 'quasar' || core === 'pulsar' ? 34 : 12);
    const first = visible ? behind : frame;
    // Обе половины вещества считаются до сборки кадра, чтобы не дёргать цели отрисовки.
    const g = galaxy.uniforms, misty = g.uDisk.value > 0.002 || g.uBulge.value.x > 0.002;
    g.uShow.value = shared.uIntro.value;
    // Вблизи свет диска слабее: заметки важнее тумана.
    g.uNear.value = 0.42 + 0.58 * Math.min(Math.max((camera.position.length() / fit.distance - 0.25) / 0.6, 0), 1);
    g.uNear.value *= 1 - 0.38 * busy;
    if (misty) for (const i of [0, 1]) { g.uFront.value = i; draw(galaxy, layers[i]); }
    const spread = (i: number, to: WebGLRenderTarget) => { if (misty) { lay.uniforms.tLayer.value = layers[i].texture; draw(lay, to); } };
    renderer.setRenderTarget(first);
    renderer.clear();
    shared.uSide.value = 0;
    // Звёзды почти не отстают от камеры: лёгкий параллакс, но долететь до них нельзя.
    stars.position.copy(camera.position).multiplyScalar(0.72);
    farGalaxies.position.copy(camera.position);
    renderer.render(skyScene, camera);
    spread(0, first);
    // uSide в шейдере: -1 оставляет дальнюю половину, 1 ближнюю.
    shared.uSide.value = visible ? -1 : 0;
    renderer.render(scene, camera);
    if (visible) {
      draw(coreMaterial(core), frame);
      spread(1, frame);
      shared.uSide.value = 1;
      renderer.render(scene, camera);
    }
    if (TIERS[quality].bloom) bloom.render(renderer, frame, frame, 0, false);
    draw(output, null);
  }

  function tick(now: number): void {
    if (disposed) return;
    raf = requestAnimationFrame(tick);
    const dt = last ? now - last : 16;
    last = now;
    if (lost) return;
    const s = Math.min(dt, 50) / 1000;
    if (!still) { shared.uTime.value += s; wake(); }
    const real = Math.min(dt, 100) / 1000;
    if (!still) follow(1 - Math.exp(-real * 6));
    if (intro) {
      intro = Math.min(intro + (real / INTRO_S) * introSpeed, 1);
      shared.uIntro.value = 1 - Math.pow(1 - intro, 3);
      if (intro === 1) { intro = 0; shared.uIntro.value = 1; }
      root.classList.toggle('gx-intro', intro > 0);
      labelsAt = 0;
    }
    // В покое галактика медленно вращается; в слежении камера плавно обходит заметку.
    const idle = !still && hovered < 0 && !pointers.size && now - activeAt > IDLE_MS;
    const drift = idle && rig.mode === 'orbit' && selected < 0 ? 0.024 : idle && rig.mode === 'follow' ? 0.05 : 0;
    if (rig.step(real, drift)) wake();
    transform(real);
    if (fleet.step(Math.min(real, 0.05), shared.uTime.value)) wake();
    if (guarded !== null) {
      const ship = fleet.ships.get(guarded);
      if (!ship || ship.gone) guarded = null; else rig.track(ship.at);
    }
    animateOpen(real);
    camera.updateMatrixWorld();
    moons.step(layout, anchors, camera, isNote(selected) ? selected : -1, shared.uTime.value, shared.uScale.value / shared.uDpr.value, colorOf, litSections);
    if (sparks.step(Math.min(real, 0.05))) wake();
    busy += (Math.min(fleet.ships.size / 6, 1) - busy) * (still ? 1 : 1 - Math.exp(-real * 1.6));
    if (flare > 0) { flare = still ? 0 : Math.max(flare - real * 0.55, 0); coreUniforms.uFlare.value = flare * flare; wake(); }
    fx.move(hovered >= 0 ? anchors[hovered] : null, isNote(selected) ? anchors[selected] : null);
    if (shared.uBlend.value < 1) { shared.uBlend.value = Math.min(shared.uBlend.value + real * (shared.uWave.value ? 1.15 : 4), 1); wake(); }
    if (Math.abs(shared.uDim.value - dimTarget) > 0.004) { shared.uDim.value += (dimTarget - shared.uDim.value) * (1 - Math.exp(-real * 5)); wake(); }
    if (hover && !pointers.size && !rig.flying) {
      const moon = hover.key ? null : pickMoon(hover.x, hover.y, 10), i = hover.key ? resolveKey(hover.key) : moon ? layout.index.get(moon.slice(0, moon.indexOf('#')))! : pickAny(hover.x, hover.y, 11);
      hover = null;
      external = false;
      setHover(i);
    }
    // Без движения рисуем только после изменений: батарея скажет спасибо.
    if (dirty <= 0) return;
    dirty--;
    render();
    if (now - labelsAt > LABEL_MS || dirty === 0) { labelsAt = now; arrange(); }
    labels.follow(camera, width, height);
    if (!still) govern(now, dt);
  }

  // --- Превращения ---
  let shape: Shape = isShape(options.shape) ? options.shape : 'spiral';
  /** Плавные параметры света: при смене формы и центра едут к новым значениям. */
  type Mood = { disk: number; bulge: Vector3; tone: Color; veil: number; web: number; thick: number };
  const moodOf = (): Mood => { const k = LOOKS[shape]; return { disk: k.disk, bulge: new Vector3(...k.bulge), tone: new Color(k.tone), veil: k.veil, web: k.web, thick: layout.form.thick }; };
  let moodFrom: Mood, moodTo: Mood;
  function setMood(k: number): void {
    const g = galaxy.uniforms, mix = (a: number, b: number) => a + (b - a) * k;
    g.uDisk.value = mix(moodFrom.disk, moodTo.disk);
    g.uThick.value = mix(moodFrom.thick, moodTo.thick);
    g.uBulge.value.lerpVectors(moodFrom.bulge, moodTo.bulge, k);
    g.uTone.value.lerpColors(moodFrom.tone, moodTo.tone, k);
    shared.uVeil.value = mix(moodFrom.veil, moodTo.veil);
    shared.uWeb.value = mix(moodFrom.web, moodTo.web);
  }
  const moodNow = (): Mood => { const g = galaxy.uniforms; return { disk: g.uDisk.value, bulge: g.uBulge.value.clone(), tone: g.uTone.value.clone(), veil: shared.uVeil.value, web: shared.uWeb.value, thick: g.uThick.value }; };
  function showMaps(): void {
    const g = galaxy.uniforms;
    g.tMapA.value = mapA.texture; g.tMapB.value = mapB.texture;
  }

  function changeShape(next: Shape): void {
    if (next === shape) return;
    shape = next;
    const g = galaxy.uniforms;
    if (g.uMix.value >= 1) { [mapA, mapB] = [mapB, mapA]; g.uSizeA.value = g.uSizeB.value; }
    else { draw(freeze, mapC); [mapA, mapC] = [mapC, mapA]; g.uSizeA.value = Math.max(g.uSizeA.value, g.uSizeB.value); }
    layout = layoutGraph(graphNow, shape);
    objects!.morph(layout);
    rest = restOf();
    drawMap(mapB);
    g.uSizeB.value = mapSize(layout);
    g.uMix.value = 0;
    showMaps();
    moodFrom = moodNow();
    moodTo = moodOf();
    if (still) { shared.uMorph.value = g.uMix.value = 1; setMood(1); follow3d(); }
    else { flare = Math.max(flare, 0.7); fx.clear(); if (isNote(selected)) fx.choose(anchors[selected], colorOf(selected), sizeOf(selected) * 1.9); }
    reframe();
    if (selected >= 0 && rig.mode !== 'free') goTo(selected);
    labelsAt = 0;
    wake();
  }
  const restOf = () => [...layout.nodes.map((n) => n.pos), ...layout.clusters.map((k) => k.center)].map((p) => new Vector3(...p));
  /** Подписи и клики идут за точками, пока те перетекают. */
  function follow3d(): void {
    for (let i = 0; i < anchors.length; i++) objects!.place(i, anchors[i]);
    spread(shared.uCatB.value, shared.uOpenB.value);
    spread(shared.uCatA.value, shared.uOpenA.value);
  }

  const spark = new Color(), origin = new Vector3(), tintTo = new Vector3(), glowTo = new Vector3();
  function changeCore(next: Center): void {
    if (next === wantedCore) return;
    wantedCore = next;
    if (still) { core = next; stage = 'whole'; stageT = 1; dressCore(1); wake(); return; }
    // Прерванное рождение сжимается обратно с того размера, до которого успело дорасти.
    if (stage === 'whole') { stage = 'dying'; stageT = 0; } else if (stage === 'rising' && next !== core) { stage = 'dying'; stageT = 1 - stageT; }
    // Шейдер собирается заранее, пока прежний центр гаснет: кадр не замирает.
    coreReady = false;
    const m = coreMaterial(next), probeScene = new Scene(), probeMesh = new Mesh(quad.geometry, m);
    probeScene.add(probeMesh);
    renderer.setRenderTarget(frame);
    const ready = () => { if (wantedCore === next) coreReady = true; };
    renderer.compileAsync(probeScene, flat).then(ready, ready);
    renderer.setRenderTarget(null);
    wake();
  }
  /** Пыль и отсвет вокруг центра подстраиваются под его вид. */
  function dressCore(k: number): void {
    const d = CORE_SPECS[stage === 'dying' ? wantedCore : core].dust, lerp = (u: { value: number }, to: number) => { u.value += (to - u.value) * k; };
    lerp(falling.uInner, d.inner); lerp(falling.uTall, d.tall); lerp(falling.uGain, d.gain);
    falling.uTint.value.lerp(tintTo.set(...d.tint), k);
    galaxy.uniforms.uGlow.value.lerp(glowTo.set(...CORE_SPECS[core].glow).multiplyScalar(stage === 'whole' ? 1 + flare : Math.max(stageT, 0.2)), k);
  }

  let fallRate = CORE_SPECS[core].dust.fall;
  function transform(dt: number): void {
    if (shared.uMorph.value < 1) {
      const m = Math.min(shared.uMorph.value + dt / MORPH_S, 1);
      shared.uMorph.value = galaxy.uniforms.uMix.value = m;
      setMood(m * m * (3 - 2 * m));
      follow3d();
      labelsAt = Math.min(labelsAt, last - LABEL_MS * 0.6);
      wake();
    }
    let size = 1, grow = 1, heat = 0;
    if (stage === 'dying') {
      stageT = Math.min(stageT + dt / FADE_S, 1);
      const k = stageT;
      if (CORE_SPECS[core].swell) size = k < 0.6 ? 1 + 0.2 * (k / 0.6) ** 2 : 1.2 * (1 - ((k - 0.6) / 0.4) ** 2);
      else size = 1 - k * k * k;
      grow = 1 - Math.min(k * 1.7, 1);
      heat = k * k * 0.7;
      if (k === 1 && coreReady) {
        core = wantedCore;
        stage = 'rising'; stageT = 0;
        spark.set(CORE_SPECS[core].spark);
        fx.shock(origin, spark, 64);
        flare = 1;
        labelsAt = 0;
      }
      wake();
    }
    if (stage === 'rising') {
      stageT = Math.min(stageT + dt / BIRTH_S, 1);
      const k = Math.min(stageT * 1.35, 1) - 1, g = Math.min(Math.max((stageT - 0.25) / 0.75, 0), 1);
      size = 1 + 2.2 * k * k * k + 1.2 * k * k;
      grow = g * g * (3 - 2 * g);
      heat = (1 - stageT) * 0.7;
      if (stageT === 1) stage = 'whole';
      wake();
    }
    coreUniforms.uRs.value = RS * Math.max(size, 0.03);
    coreUniforms.uGrow.value = grow;
    coreUniforms.uDim.value = (0.45 + 0.55 * shared.uDim.value) * (1 + heat);
    dressCore(still ? 1 : 1 - Math.exp(-dt * 2.6));
    if (!still) {
      fallRate += (CORE_SPECS[wantedCore].dust.fall - fallRate) * (1 - Math.exp(-dt * 1.8));
      falling.uFall.value += dt * 0.022 * fallRate;
    }
  }

  let graphNow: Graph = graph;
  let centerTitle = '';
  function setGraph(g: Graph): void {
    const keep = selected >= 0 ? (isNote(selected) ? 'n:' + layout.nodes[selected].id : 'c:' + layout.clusters[selected - layout.nodes.length].id) : '';
    const keepMarked = [...marked].map((i) => layout.nodes[i].id);
    graphNow = g;
    layout = layoutGraph(g, shape);
    centerTitle = g.center.title;
    centerId = g.center.id;
    rest = restOf();
    anchors = rest.map((p) => p.clone());
    shared.uMorph.value = galaxy.uniforms.uMix.value = 1;
    drawMap(mapB);
    galaxy.uniforms.uSizeA.value = galaxy.uniforms.uSizeB.value = mapSize(layout);
    showMaps();
    moodFrom = moodTo = moodOf();
    setMood(1);
    if (objects) { scene.remove(objects.group); disposeTree(objects.group); }
    objects = buildGraph(layout, shared);
    scene.add(objects.group, ...moons.meshes, ...fx.meshes, ...fleet.meshes, ...sparks.meshes);
    fx.clear();
    moons.clear();
    sparks.live.length = sparks.queue.length = 0;
    reading.clear();
    recentRead.clear();
    followed = -1;
    shared.uCatA.value = shared.uCatB.value = -1;
    shared.uOpenA.value = shared.uOpenB.value = 0;
    labels.clear();
    root.setAttribute('aria-label', `${centerTitle}: ${formatCount(layout.nodes.length)}. Стрелки вращают, плюс и минус приближают, Escape возвращает общий вид.`);
    hovered = -1;
    marked = new Set(keepMarked.flatMap((id) => layout.index.get(id) ?? []));
    const hadNote = keep.startsWith('n:');
    selected = keep ? resolveKey(keep) : -1;
    shared.uBlend.value = 1;
    applyTier();
    if (!still && isNote(selected)) fx.choose(anchors[selected], colorOf(selected), sizeOf(selected) * 1.9);
    refresh();
    if (hadNote && selected < 0) on.select(null);
    if (keep && selected < 0) goHome();
  }
  let centerId = '';

  bake();
  dressCore(1);
  camera.position.set(30, 60, 120);
  setGraph(graph);
  if (!still && options.intro !== false) {
    // Запуск: камера проходит низко над диском и отлетает, скопления разлетаются от дыры.
    intro = 1e-3;
    shared.uIntro.value = 0;
    root.classList.add('gx-intro');
    const to = homePosition();
    rig.go(new Vector3().setFromSphericalCoords(52, 1.36, Math.atan2(to.x, to.z) - 2.1), home, 'now');
    rig.go(to, home, 'intro');
  }
  if (options.cameraMode && options.cameraMode !== 'orbit') setMode(options.cameraMode, false);
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  document.fonts?.ready.then(() => { if (!disposed) { labels.remeasure(); wake(); } });
  raf = requestAnimationFrame(tick);

  return {
    focus(id) {
      if (id === centerId) return choose(-1, false);
      const n = nodeOf(id), i = n ?? resolveKey('c:' + id);
      if (i >= 0) choose(i, false);
    },
    highlight(ids) {
      const next = new Set(ids.flatMap((id) => nodeOf(id) ?? [])), fresh = [...next].filter((i) => !marked.has(i));
      marked = next;
      refresh();
      announce(fresh);
    },
    hover(id) {
      external = id !== null;
      hover = null;
      setHover(id === null ? -1 : nodeOf(id) ?? resolveKey('c:' + id));
    },
    read,
    setCameraMode(mode) { setMode(mode, false); },
    getCameraMode: () => rig.mode,
    setCameraSpeed(k) { rig.sensitivity = Math.min(Math.max(k || 1, 0.1), 5); },
    setLook(look) {
      if (isShape(look.shape)) changeShape(look.shape);
      if (isCenter(look.center)) changeCore(look.center);
    },
    getLook: (): Look => ({ shape, center: wantedCore }),
    setAgents(agents) { fleet.set(agents); sparks.waiting(agents.filter((a) => a.state === 'needs_you').map((a) => a.id)); labelsAt = 0; wake(); },
    signal(from, to) { if (to === null) sparks.raise(from, HOLD_S); else sparks.ask(from, to); wake(); },
    agentRead(id, noteIds) { fleet.read(id, noteIds); wake(); },
    focusAgent(id) {
      const ship = id === null ? undefined : fleet.ships.get(id);
      if (!ship) { guarded = null; return; }
      if (rig.mode === 'free' || rig.mode === 'cinema') setMode('orbit', true);
      if (selected >= 0) choose(-1, false);
      autoZoom = autoTilt = false;
      guarded = ship.agent.id;
      const out = ship.at.clone().setY(0).normalize().multiplyScalar(44).add(new Vector3(0, 20, 0));
      fly(ship.at.clone().add(out), ship.at.clone(), false);
    },
    setGraph,
    setInsets(next) { insets = next; reframe(); },
    reset() {
      if (rig.mode !== 'orbit') setMode('orbit', true);
      choose(-1, false);
      goHome();
    },
    stats: () => ({ fps: Math.round(fps()), quality, nodes: layout.nodes.length, renderer: gpu }),
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      stop.abort();
      observer.disconnect();
      clearTimeout(searchTimer);
      clearTimeout(hintTimer);
      timers.forEach((t) => clearTimeout(t));
      disposeTree(scene);
      disposeTree(skyScene);
      for (const d of [skyTarget, noiseTarget, behind, frame, ...layers, mapA, mapB, mapC, mapPass, galaxy, freeze, lay, ...coreMaterials.values(), nebula, noise, output, bloom, quad.geometry]) d.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      root.remove();
      detachStyles();
    },
  };
}
