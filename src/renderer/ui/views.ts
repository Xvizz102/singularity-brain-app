import type { Id, Project } from '../../shared/agents';
import type { PackEvent } from '../../shared/packs';
import type { Change, World } from '../world';
import type { GalaxyHandle } from '../galaxy/types';
import { $, h, icon, type IconName } from './dom';
import type { ModelPicker } from './models';

export type View =
  | { name: 'galaxy' }
  | { name: 'agents'; all?: boolean }
  | { name: 'edits'; agentId?: Id }
  | { name: 'commands' }
  | { name: 'project'; focus?: 'limit' }
  | { name: 'notes'; edit?: string; create?: boolean; proposal?: string }
  | { name: 'skills'; id?: Id }
  | { name: 'plugins'; url?: string };

/** Что экран может попросить у приложения. */
export interface Context {
  world: World;
  picker: ModelPicker;
  project(): Project | undefined;
  open(agentId: Id): void;
  go(view: View): void;
  note(id: string): void;
  removeAgent(id: Id): Promise<void>;
  /** Проект удалён или в архиве: открыть другой. */
  gone(): void;
  galaxy(): GalaxyHandle | undefined;
  /** Число у раздела в левой панели. */
  badges(next: { proposals?: number; skills?: number }): void;
}
export interface Screen {
  draw(): void | Promise<void>;
  change?(change: Change): void;
  /** Проект сменился: экран проекта рисует новый. */
  switched?(): void;
  /** Скиллы, наборы или ход установки. */
  pack?(event: PackEvent): void;
  /** false: человек решил остаться, несохранённое не теряем. */
  leave?(): boolean;
}
export type Factory = (el: HTMLElement, context: Context, view: any) => Screen;

const TABS: { name: View['name']; title: string; icon: IconName }[] = [
  { name: 'galaxy', title: 'Галактика', icon: 'orbit' },
  { name: 'agents', title: 'Агенты', icon: 'tree' },
  { name: 'edits', title: 'Правки', icon: 'diff' },
  { name: 'commands', title: 'Команды', icon: 'terminal' },
  { name: 'project', title: 'Проект', icon: 'sliders' },
];

/** Середина окна: галактика или рабочий экран поверх неё. */
export class Views {
  view: View = { name: 'galaxy' };
  private screen: Screen | undefined;
  private buttons = TABS.map((t) => h('button', { type: 'button', title: t.title, on: { click: () => this.go({ name: t.name } as View) } }, icon(t.icon), h('span', {}, t.title), h('b', { hidden: true })));

  constructor(private context: Context, private screens: Record<Exclude<View['name'], 'galaxy'>, Factory>, private changed: (view: View) => void) {
    $('top').append(h('div', { class: 'modes', role: 'group', 'aria-label': 'Что показать' }, ...this.buttons));
    context.world.on((change) => { this.screen?.change?.(change); if (change.type === 'list') this.tabs(); });
    this.tabs();
  }

  go(view: View): boolean {
    if (this.screen?.leave && !this.screen.leave()) return false;
    this.view = view;
    this.screen = undefined;
    const el = $('work');
    el.replaceChildren();
    el.scrollTop = 0;
    if (view.name !== 'galaxy') {
      this.screen = this.screens[view.name](el, this.context, view);
      void this.screen.draw();
    }
    el.hidden = view.name === 'galaxy';
    this.tabs();
    this.changed(view);
    return true;
  }
  pack(event: PackEvent): void { this.screen?.pack?.(event); }
  switched(): void { this.screen?.switched?.(); this.tabs(); }

  private tabs(): void {
    const id = this.context.project()?.id;
    const busy = id ? this.context.world.working(id).length + this.context.world.waiting(id).length : 0;
    TABS.forEach((t, i) => {
      const button = this.buttons[i];
      button.setAttribute('aria-pressed', String(t.name === this.view.name));
      button.disabled = t.name !== 'galaxy' && !id;
      if (t.name !== 'agents') return;
      const badge = button.querySelector('b')!;
      badge.hidden = !busy;
      badge.textContent = String(busy);
    });
  }
}

/** Шапка рабочего экрана: заголовок, пояснение и действия справа. */
export const head = (title: string, lead: Node | string, ...actions: (Node | false | null | undefined)[]): HTMLElement =>
  h('header', { class: 'head' }, h('div', {}, h('h1', { tabIndex: -1 }, title), h('p', { class: 'soft' }, lead)), h('div', { class: 'row' }, ...actions));
export const blank = (glyph: IconName, title: string, text: string, ...actions: (Node | false)[]): HTMLElement =>
  h('div', { class: 'nothing' }, icon(glyph), h('h2', {}, title), h('p', {}, text), actions.length > 0 && h('div', { class: 'row' }, ...actions));
