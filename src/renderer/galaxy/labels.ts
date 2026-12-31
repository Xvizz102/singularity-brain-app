import { type PerspectiveCamera, Vector3 } from 'three';

export type LabelKind = 'center' | 'category' | 'ring' | 'note' | 'agent';
export type LabelSpec = {
  key: string;
  kind: LabelKind;
  text: string;
  sub?: string;
  color?: string;
  anchor: Vector3;
  /** Для категории и центра мировой радиус отступа, для заметки диаметр её звезды. */
  lift: number;
  /** Больше значит важнее: при нехватке места остаётся важная. */
  priority: number;
  active?: boolean;
  /** Подпись может встать с любой стороны: так спутники подписаны, даже когда тесно. */
  loose?: boolean;
  /** Подпись уходит под орбиты этого радиуса. */
  reach?: number;
  /** Для центра: 0 плоский диск, 1 шар. */
  round?: number;
};

type Side = 'above' | 'below' | 'right' | 'left' | 'over';
type Item = { spec: LabelSpec; el: HTMLButtonElement; w: number; h: number; on: boolean; idle: number; side: Side };
/** Шар, который чужая подпись старается не закрывать. */
export type Block = { key: string; at: Vector3; radius: number; /** Закрывать нельзя совсем: это чёрная дыра. */ solid?: boolean };
/** Поверх своего скопления подпись встаёт, только когда вокруг занято. */
const SIDE_COST: Record<Side, number> = { above: 0, below: 0.05, right: 0.2, left: 0.2, over: 0.45 };
const SIDES: Side[] = ['above', 'below', 'right', 'left', 'over'];
const SHIP_SIDES: Side[] = ['below', 'above', 'right', 'left'];
export type Rect = { l: number; t: number; r: number; b: number };

const CSS = `
.gx-root{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;outline:none;background:#07040f}
.gx-root:focus-visible{outline:2px solid #cdb4ff;outline-offset:-2px}
.gx-root.gx-drag{cursor:grabbing}.gx-root.gx-hit{cursor:pointer}
.gx-root canvas{display:block;width:100%;height:100%}
.gx-labels{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.gx-l{position:absolute;left:0;top:0;margin:0;padding:3px 7px;border:0;border-radius:8px;background:none;color:#efe8ff;font-family:inherit;font-size:13px;font-weight:500;line-height:1.25;text-align:center;white-space:nowrap;opacity:0;transition:opacity .22s;cursor:inherit;will-change:transform;text-shadow:0 0 2px #07040f,0 0 4px #07040f,0 0 8px #07040f,0 0 14px #07040f}
.gx-intro .gx-l{opacity:0!important}
.gx-stick{position:absolute;left:-46px;top:-46px;width:92px;height:92px;border-radius:50%;background:rgba(150,110,255,.16);box-shadow:inset 0 0 0 1.5px rgba(214,190,255,.5);pointer-events:none}.gx-stick[hidden]{display:none}
.gx-stick i{position:absolute;left:24px;top:24px;width:44px;height:44px;border-radius:50%;background:rgba(220,200,255,.75)}
.gx-hint{position:absolute;left:50%;top:16%;transform:translateX(-50%);padding:6px 14px;border-radius:99px;background:rgba(24,12,54,.9);color:#fff;font-size:14px;opacity:0;transition:opacity .2s;pointer-events:none}.gx-hint.gx-on{opacity:1}
.gx-l.gx-on{opacity:1;pointer-events:auto;cursor:pointer}
.gx-l small{display:block;font-size:12px;font-weight:500;color:#ddd2f4}
.gx-l:focus-visible{outline:2px solid #fff}
.gx-category{font-size:14px;font-weight:650;white-space:normal;width:max-content;max-width:168px;text-wrap:balance}
.gx-compact .gx-category{font-size:12px;max-width:128px;padding:2px 4px}.gx-compact .gx-category small{display:none}
.gx-center{font-size:14px;font-weight:600;padding:5px 13px;border-radius:99px;background:rgba(38,18,84,.86);color:#fff;text-shadow:none}
.gx-note,.gx-ring{padding:1px 6px;background:rgba(9,5,22,.5);max-width:230px;overflow:hidden;text-overflow:ellipsis}
.gx-agent{font-size:12px;font-weight:600;padding:2px 8px;border-radius:99px;background:rgba(16,9,36,.86);max-width:190px;overflow:hidden;text-overflow:ellipsis;text-shadow:none}
.gx-l.gx-active{background:rgba(24,12,54,.92);color:#fff;text-shadow:none;max-width:280px;white-space:normal;padding:5px 11px}
@media(max-width:600px){.gx-l{font-size:12px}.gx-category{font-size:13px}.gx-center{font-size:13px}.gx-note,.gx-ring{max-width:150px}}
@media(prefers-reduced-motion:reduce){.gx-l{transition:none}}
`;

/** Предел размера звезды в CSS-пикселях; шейдер сжимает размер той же формулой. */
export const MAX_STAR_PX = 150;

let sheet: CSSStyleSheet | null = null;
let users = 0;

/** adoptedStyleSheets работает при строгом CSP, где тег <style> запрещён. */
export function attachStyles(): () => void {
  if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); }
  if (users++ === 0) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  return () => {
    if (--users === 0) document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
  };
}

/** Какая доля меньшей из фигур закрыта: круг приближён квадратом. */
function cover(b: Rect, d: { x: number; y: number; r: number }): number {
  const ox = Math.min(b.r, d.x + d.r) - Math.max(b.l, d.x - d.r), oy = Math.min(b.b, d.y + d.r) - Math.max(b.t, d.y - d.r);
  return ox > 0 && oy > 0 ? (ox * oy) / Math.min((b.r - b.l) * (b.b - b.t), 4 * d.r * d.r) : 0;
}

export class Labels {
  readonly layer = document.createElement('div');
  private items = new Map<string, Item>();
  private view: Rect = { l: 0, t: 0, r: 0, b: 0 };
  private p = new Vector3();

  constructor(parent: HTMLElement) {
    this.layer.className = 'gx-labels';
    parent.append(this.layer);
  }

  /** Решает, какие подписи помещаются. Вызывается несколько раз в секунду, не каждый кадр. */
  arrange(specs: LabelSpec[], blocks: Block[], camera: PerspectiveCamera, w: number, h: number, view: Rect, hidden: (p: Vector3) => boolean): void {
    const wanted = new Set<string>();
    const taken: Rect[] = [];
    this.view = view;
    const discs = blocks.flatMap((b) => {
      const p = this.p.copy(b.at).applyMatrix4(camera.matrixWorldInverse), depth = -p.z;
      if (depth < 1) return [];
      const r = (b.radius * camera.projectionMatrix.elements[5] * h * 0.5) / depth;
      p.applyMatrix4(camera.projectionMatrix);
      return [{ key: b.key, solid: b.solid, x: (p.x * 0.5 + 0.5) * w, y: (0.5 - p.y * 0.5) * h, r }];
    });
    // Уже видимая подпись получает фору, иначе соседи мигают по очереди.
    specs.sort((a, b) => b.priority + (this.items.get(b.key)?.on ? 4 : 0) - a.priority - (this.items.get(a.key)?.on ? 4 : 0));
    for (const spec of specs) {
      wanted.add(spec.key);
      const item = this.item(spec);
      const at = this.place(item, camera, w, h);
      let ok = false;
      if (at && !hidden(spec.anchor)) {
        const now = item.side;
        let best: { side: Side; box: Rect; cost: number } | null = null;
        for (const side of spec.kind === 'category' ? SIDES : spec.kind === 'agent' || spec.loose ? SHIP_SIDES : (['below'] as const)) {
          item.side = side;
          const [x, y] = this.place(item, camera, w, h)!;
          const box = { l: x - 5, t: y - 3, r: x + item.w + 5, b: y + item.h + 3 };
          if (y < view.t + 2 || y + item.h > view.b - 2) continue;
          if (taken.some((t) => box.l < t.r && box.r > t.l && box.t < t.b && box.b > t.t)) continue;
          // Прежняя сторона получает фору: иначе подпись прыгает, пока сцена вращается.
          let cost = (side === now && item.on ? -0.35 : 0) + SIDE_COST[side];
          for (const d of discs) if (d.key !== spec.key) { const c = cover(box, d); cost += d.solid && c > 0.04 && !spec.active && spec.kind !== 'agent' ? 9 : c; }
          if (cost > 8) continue;
          if (spec.kind === 'ring' && cost > 0.15) continue;
          if (!best || cost < best.cost) best = { side, box, cost };
        }
        item.side = best?.side ?? now;
        if (best) { taken.push(best.box); ok = true; }
        // Сама выбранная звезда тоже занята: чужая подпись её не закроет.
        if (best && spec.active) taken.push({ l: (best.box.l + best.box.r) / 2 - 20, r: (best.box.l + best.box.r) / 2 + 20, t: best.box.t - 44, b: best.box.t });
      }
      this.show(item, ok);
    }
    for (const [key, item] of this.items) {
      if (wanted.has(key)) { item.idle = 0; continue; }
      this.show(item, false);
      if (++item.idle > 4) { item.el.remove(); this.items.delete(key); }
    }
  }

  /** Каждый кадр двигает видимые подписи за их точками. */
  follow(camera: PerspectiveCamera, w: number, h: number): void {
    for (const item of this.items.values()) {
      if (!item.on) continue;
      const at = this.place(item, camera, w, h);
      // Точка ушла за край кадра: замершая подпись потом прыгнула бы к ней.
      item.el.style.visibility = at ? '' : 'hidden';
      if (at) item.el.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px)`;
    }
  }

  remeasure(): void {
    for (const item of this.items.values()) { item.w = item.el.offsetWidth; item.h = item.el.offsetHeight; }
  }

  clear(): void {
    this.items.clear();
    this.layer.replaceChildren();
  }

  private show(item: Item, on: boolean): void {
    if (item.on === on) return;
    item.on = on;
    item.el.classList.toggle('gx-on', on);
    item.el.tabIndex = on && item.spec.kind === 'category' ? 0 : -1;
  }

  private place(item: Item, camera: PerspectiveCamera, w: number, h: number): [number, number] | null {
    const { spec } = item;
    const p = this.p.copy(spec.anchor).applyMatrix4(camera.matrixWorldInverse);
    const depth = -p.z;
    if (depth < 1) return null;
    p.applyMatrix4(camera.projectionMatrix);
    if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return null;
    const sx = (p.x * 0.5 + 0.5) * w, sy = (0.5 - p.y * 0.5) * h;
    const raw = (spec.lift * camera.projectionMatrix.elements[5] * h * 0.5) / depth;
    if (spec.kind === 'center') {
      // Ниже ближнего края диска: чем выше камера, тем сильнее он раскрыт.
      const away = camera.position.distanceTo(spec.anchor), tilt = Math.abs(camera.position.y - spec.anchor.y) / away, up = Math.max(tilt, spec.round ?? 0);
      const near = Math.max(away - spec.lift * Math.sqrt(1 - up * up), 1), drop = (spec.lift * up * camera.projectionMatrix.elements[5] * h * 0.5) / near;
      return [sx - item.w / 2, sy + drop + 8];
    }
    if (spec.kind === 'agent') {
      const away = Math.min(Math.max(raw, 36), 80) * 0.55 + 3;
      const left = item.side === 'right' ? sx + away : item.side === 'left' ? sx - away - item.w : sx - item.w / 2;
      const top = item.side === 'above' ? sy - away - item.h : item.side === 'below' ? sy + away : sy - item.h / 2;
      return [Math.min(Math.max(left, this.view.l + 6), this.view.r - item.w - 6), top];
    }
    const star = spec.kind === 'note' || spec.kind === 'ring';
    const lift = star ? ((raw * MAX_STAR_PX) / (raw + MAX_STAR_PX)) * (spec.active ? 0.46 : 0.2) + 2 : Math.min(raw, h * 0.3);
    if (spec.reach) return [Math.min(Math.max(sx - item.w / 2, this.view.l + 6), this.view.r - item.w - 6), Math.min(sy + (spec.reach * camera.projectionMatrix.elements[5] * h * 0.5) / depth * 0.86 + 8, this.view.b - item.h - 6)];
    if (sx < this.view.l || sx > this.view.r || sy < this.view.t || sy > this.view.b) return null;
    const clampX = (x: number) => Math.min(Math.max(x, this.view.l + 6), this.view.r - item.w - 6);
    if (item.side === 'right' || item.side === 'left') {
      const x = clampX(item.side === 'right' ? sx + lift : sx - lift - item.w);
      return [x, sy - item.h / 2];
    }
    if (item.side === 'over') return [clampX(sx - item.w / 2), sy + 7];
    return [clampX(sx - item.w / 2), item.side === 'above' ? sy - lift - item.h : sy + lift];
  }

  private item(spec: LabelSpec): Item {
    let item = this.items.get(spec.key);
    if (!item) {
      const el = document.createElement('button');
      el.type = 'button';
      el.tabIndex = -1;
      el.dataset.gx = spec.key;
      el.append(spec.text);
      if (spec.sub) { const s = document.createElement('small'); s.textContent = spec.sub; el.append(s); }
      item = { spec, el, w: 0, h: 0, on: false, idle: 0, side: spec.kind === 'category' ? 'above' : 'below' };
      this.items.set(spec.key, item);
      this.layer.append(el);
      this.style(item);
    } else {
      const restyle = item.spec.active !== spec.active || item.spec.kind !== spec.kind;
      item.spec = spec;
      if (restyle) this.style(item);
    }
    return item;
  }

  private style(item: Item): void {
    const { el, spec } = item;
    el.className = `gx-l gx-${spec.kind}${spec.active ? ' gx-active' : ''}${item.on ? ' gx-on' : ''}`;
    if (spec.color) el.style.color = `color-mix(in srgb, ${spec.color} 42%, #fff)`;
    item.w = el.offsetWidth;
    item.h = el.offsetHeight;
  }
}
