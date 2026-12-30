import type { Cluster } from './layout';

export type Fit = {
  distance: number;
  /** Угол камеры над плоскостью галактики, радианы. */
  elevation: number;
  /** Насколько сдвинуть центр сцены по вертикали в пикселях, чтобы всё встало посередине. */
  shift: number;
};

/** Уже этого подписи мельче и без счётчика. */
export const COMPACT = 1100;
const TURNS = 24;

/**
 * Ближайшая точка, с которой все скопления видны целиком. Подписи у края сами прижимаются внутрь кадра.
 * margin отодвигает камеру ради рукавов за последним скоплением, tilt задаёт наименьший наклон, при котором форма читается.
 * Проверяем полный оборот: в покое галактика вращается, и ни одно скопление не должно выйти за край.
 */
export function fitHome(clusters: Cluster[], view: { w: number; h: number; focal: number }, margin = 1, tilt = 0): Fit {
  // Чем уже окно, тем выше камера: вид сверху занимает больше высоты.
  const elevation = Math.max(Math.asin(Math.min(Math.max((view.h / view.w) * 0.62, 0.36), 0.9)), tilt);
  const sin = Math.sin(elevation), cos = Math.cos(elevation);
  if (!clusters.length) return { distance: 130, elevation, shift: 0 };
  const bounds = (d: number) => {
    let side = 0, top = 0, bottom = 0;
    for (const { center: [x, y, z], radius } of clusters) {
      const flat = Math.hypot(x, z), start = Math.atan2(z, x), r = radius * 1.05;
      for (let i = 0; i < TURNS; i++) {
        const a = start + (i / TURNS) * Math.PI * 2, px = Math.cos(a) * flat, pz = Math.sin(a) * flat;
        const k = view.focal / Math.max(d - (pz * cos + y * sin), 1), up = y * cos - pz * sin;
        side = Math.max(side, Math.abs(px) * k + r * k + 6);
        top = Math.max(top, (up + r) * k + 10);
        bottom = Math.max(bottom, (r - up) * k + 10);
      }
    }
    return { side, top, bottom };
  };
  let near = 60, far = 4000;
  for (let i = 0; i < 26; i++) {
    const mid = (near + far) / 2, b = bounds(mid);
    if (b.side * 2 <= view.w && b.top + b.bottom <= view.h) far = mid; else near = mid;
  }
  // Крайнее положение полного оборота редкое: ради крупного вида позволяем ему чуть выйти за край.

  return { distance: far * margin, elevation, shift: shiftOf(bounds(far)) };
}
const shiftOf = (b: { top: number; bottom: number }) => (b.top - b.bottom) / 2;
