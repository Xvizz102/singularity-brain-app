import type { CameraMode } from '../galaxy/types';
import { $, h, icon, type IconName } from './dom';

const MODES: { id: CameraMode; title: string; hint: string; icon: IconName }[] = [
  { id: 'orbit', title: 'Орбита', hint: 'Вращение вокруг центра', icon: 'orbit' },
  { id: 'free', title: 'Свободная', hint: 'Полёт куда угодно', icon: 'fly' },
  { id: 'follow', title: 'Слежение', hint: 'Держит выбранную заметку или летит за открытым агентом', icon: 'target' },
  { id: 'cinema', title: 'Кино', hint: 'Плавный облёт', icon: 'film' },
];
export const FREE_KEYS: [string, string][] = [['W A S D', 'лететь'], ['Q E', 'ниже и выше'], ['Shift', 'быстрее'], ['Мышь', 'осмотреться'], ['Колесо', 'скорость'], ['Esc', 'выйти']];

const isMode = (value: string | null): value is CameraMode => MODES.some((m) => m.id === value);

/** Переключатель камеры внизу сцены. Режим и чувствительность живут между запусками. */
export class CameraBar {
  mode: CameraMode;
  speed = Number(localStorage.getItem('camera-speed')) || 1;
  /** Показывать ли работающих агентов кораблями. */
  ships = localStorage.getItem('ships') !== 'off';
  private buttons: HTMLButtonElement[];
  private fleet = h('button', { type: 'button', title: 'Показывать работающих агентов кораблями', on: { click: () => this.setShips(!this.ships) } }, icon('ship'), h('span', { class: 'keep' }, 'Агенты'));
  private keys = h('div', { id: 'camera-keys', hidden: true }, ...FREE_KEYS.map(([key, text]) => h('span', {}, h('b', {}, key), ` ${text}`)));

  constructor(private apply: (mode: CameraMode) => void, private fly: () => void) {
    const stored = localStorage.getItem('camera-mode');
    this.mode = isMode(stored) ? stored : 'orbit';
    this.buttons = MODES.map((m) => h('button', { type: 'button', title: m.hint, on: { click: () => this.choose(m.id) } }, icon(m.icon), h('span', {}, m.title)));
    $('camera').append(this.keys, h('div', { class: 'modes', role: 'group', 'aria-label': 'Камера' }, ...this.buttons, h('i', { class: 'split-line' }), this.fleet));
    this.draw();
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => this.draw());
  }

  /** Сцена сама сменила режим, например по Escape. */
  sync(mode: CameraMode): void {
    this.mode = mode;
    localStorage.setItem('camera-mode', mode);
    this.draw();
  }

  setShips(on: boolean): void {
    this.ships = on;
    localStorage.setItem('ships', on ? 'on' : 'off');
    this.draw();
    this.fly();
  }

  setSpeed(speed: number): void {
    this.speed = speed;
    localStorage.setItem('camera-speed', String(speed));
  }

  /** Без 3D камеры нет, и переключать нечего. */
  show(on: boolean): void { $('camera').hidden = !on; }

  private choose(mode: CameraMode): void {
    this.sync(mode);
    this.apply(mode);
  }

  private draw(): void {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, cinema = this.buttons[3];
    cinema.disabled = calm;
    cinema.title = calm ? 'Выключено: в системе включено «Уменьшить движение»' : MODES[3].hint;
    MODES.forEach((m, i) => this.buttons[i].setAttribute('aria-pressed', String(m.id === this.mode)));
    this.fleet.setAttribute('aria-pressed', String(this.ships));
    this.keys.hidden = this.mode !== 'free';
  }
}
