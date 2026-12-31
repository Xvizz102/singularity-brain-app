import type { Center, Shape } from './types';

/** Списки для меню выбора: порядок и названия готовы к показу. */
export const SHAPES: readonly { id: Shape; title: string }[] = [
  { id: 'spiral', title: 'Спиральная' },
  { id: 'barred', title: 'Спиральная с перемычкой' },
  { id: 'elliptical', title: 'Эллиптическая' },
  { id: 'ring', title: 'Кольцевая' },
  { id: 'irregular', title: 'Неправильная' },
  { id: 'clusters', title: 'Скопления' },
];
export const CENTERS: readonly { id: Center; title: string }[] = [
  { id: 'hole', title: 'Чёрная дыра' },
  { id: 'quasar', title: 'Квазар' },
  { id: 'pulsar', title: 'Пульсар' },
  { id: 'magnetar', title: 'Магнетар' },
  { id: 'white', title: 'Белая дыра' },
  { id: 'giant', title: 'Сверхгигант' },
];
export const isShape = (v: unknown): v is Shape => SHAPES.some((s) => s.id === v);
export const isCenter = (v: unknown): v is Center => CENTERS.some((c) => c.id === v);
