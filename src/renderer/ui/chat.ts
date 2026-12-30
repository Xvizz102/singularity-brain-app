import type { Agent, AgentInfo, Id, SwarmSettings } from '../../shared/agents';
import type { ChatMessage, ErrorKind } from '../../shared/types';
import { renderMarkdown } from '../markdown';
import type { World } from '../world';
import { $, brain, copyButton, errorNode, h, icon, iconButton, label, stateMark, STATES, tokens } from './dom';
import { explain, type ModelPicker, modelLabel, modelText } from './models';
import { stepsBlock } from './steps';
import { modeSwitch, plainSwarm, swarmFields, swarmLine } from './swarm';

const box = $('messages');
const input = $<HTMLTextAreaElement>('input');

const EXAMPLES: Record<string, string[]> = {
  coordinator: ['Разбей задачу на треды и запусти их', 'Сделай посадочную страницу с формой заявки', 'Придумай первые пять минут моей игры'],
  thread: ['Прочитай файлы проекта и предложи план', 'Подбери скилл из базы для этой задачи'],
};

interface Hooks { settings(): void; open(id: Id): void; asked(id: Id): void; remove(id: Id): void; crew(): void; limit(): void; create(): void }

/** Чат выбранного агента: координатора, треда или субагента. */
export class ChatPanel {
  private agent: Agent | null = null;
  /** Отправлено, пока агент был занят: прочитает после текущего хода. */
  private queued = new Map<Id, string[]>();
  private drafts = new Map<Id, string>();
  /** Разовый выбор режима у поля ввода. Нет записи: как в проекте. */
  private modes = new Map<Id, SwarmSettings>();
  private liveNode: HTMLElement | null = null;
  private frame = 0;
  private stick = true;
  private run = 0;

  constructor(private world: World, private picker: ModelPicker, private on: Hooks) {
    label($('send'), 'send', 'Отправить', 'Enter');
    label($('stop'), 'stop', 'Остановить агента');
    $('to-end').append(icon('down'), 'К последнему');
    $('composer').addEventListener('submit', (e) => { e.preventDefault(); void this.submit(); });
    input.addEventListener('input', () => { this.grow(); this.buttons(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); void this.submit(); }
    });
    $('stop').addEventListener('click', () => { if (this.agent) void brain.stopAgent(this.agent.id); input.focus(); });
    $('model-button').addEventListener('click', () => {
      const agent = this.info;
      if (agent) this.picker.open($('model-button'), agent.model, (model) => void this.setModel(agent.id, model), input);
    });
    $('to-end').addEventListener('click', () => { this.stick = true; this.scroll(); });
    box.addEventListener('scroll', () => {
      this.stick = box.scrollHeight - box.scrollTop - box.clientHeight < 48;
      $('to-end').hidden = this.stick;
    });
    // Панель меняет ширину, и текст переносится иначе: низ переписки остаётся внизу.
    new ResizeObserver(() => { if (this.stick) this.scroll(); }).observe(box);
    world.on((change) => {
      if (!this.agent) return;
      if (change.type === 'list') this.frameOfChat();
      else if (change.type === 'live' && change.agentId === this.agent.id) this.updateLive();
      else if (change.type === 'turn' && change.agentId === this.agent.id) void this.reload();
    });
  }

  get id(): Id | undefined { return this.agent?.id; }
  private get info(): AgentInfo | undefined { return this.agent ? this.world.agents.get(this.agent.id) : undefined; }

  async open(id: Id): Promise<void> {
    const run = ++this.run;
    if (this.agent) this.drafts.set(this.agent.id, input.value);
    const agent = await brain.openAgent(id);
    if (run !== this.run) return;
    this.agent = agent;
    this.stick = true;
    input.value = this.drafts.get(id) ?? '';
    this.grow();
    this.render();
    this.world.see(id);
  }

  /** Агента удалили или его ещё нет. */
  clear(): void { this.run++; this.agent = null; this.render(); }

  /** Ход закончился: история уже сохранена в главном процессе. */
  private async reload(): Promise<void> {
    const id = this.agent!.id;
    const agent = await brain.openAgent(id);
    if (this.agent?.id !== id || !agent) return;
    this.agent = agent;
    this.queued.delete(id);
    this.render();
    this.world.see(id);
    $('status').textContent = this.info?.state === 'done' || this.info?.state === 'idle' ? 'Ответ готов' : '';
  }

  private async setModel(id: Id, model: AgentInfo['model']): Promise<void> {
    this.picker.remember(model);
    this.world.addAgents([await brain.setModel({ agentId: id, model })]);
  }

  private grow(): void {
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, innerHeight * 0.35)}px`;
  }

  /** Поставить текст в поле ввода, не отправляя. */
  suggest(text: string): void { input.value = text; this.grow(); this.buttons(); input.focus(); }

  private async submit(): Promise<void> {
    const text = input.value.trim(), agent = this.info;
    if (!text || !agent) return;
    if (!agent.model.model) { this.picker.open($('model-button'), agent.model, (model) => void this.setModel(agent.id, model), input); return; }
    input.value = '';
    this.grow();
    if (agent.state === 'working') this.queued.set(agent.id, [...(this.queued.get(agent.id) ?? []), text]);
    else this.agent!.messages.push({ role: 'user', content: text });
    this.world.failures.delete(agent.id);
    this.stick = true;
    this.on.asked(agent.id);
    const swarm = this.canSwarm(agent) ? this.mode(agent) : undefined;
    this.modes.delete(agent.id);
    this.render();
    try {
      await brain.sendTo({ agentId: agent.id, text, ...(swarm && { swarm }) });
    } catch (e) {
      this.world.apply({ type: 'error', agentId: agent.id, kind: 'other', message: String((e as Error)?.message ?? e) });
    }
  }

  private canSwarm(agent: AgentInfo): boolean { return agent.role !== 'subagent' && agent.permission !== 'plan' && this.world.swarmOf(agent.id)?.state !== 'running'; }
  private mode(agent: AgentInfo): SwarmSettings { return this.modes.get(agent.id) ?? this.world.project(agent.projectId)?.swarm ?? plainSwarm; }
  /** Переключатель «Обычный / Рой» и строка настроек роя над полем. */
  private swarm(agent: AgentInfo): void {
    const can = this.canSwarm(agent), mode = this.mode(agent), row = $('swarm-row');
    const set = (next: SwarmSettings) => { this.modes.set(agent.id, next); };
    $('mode').hidden = !can;
    row.hidden = !can || !mode.on;
    // Пока человек печатает число, поле не пересоздаётся.
    if ($('composer').querySelector('#mode :focus, #swarm-row :focus') && $('mode').dataset.on === String(mode.on)) return;
    const focused = $('mode').contains(document.activeElement);
    $('mode').dataset.on = String(mode.on);
    $('mode').replaceChildren(modeSwitch(mode.on, (on) => { set({ ...this.mode(agent), on }); this.swarm(agent); }));
    row.replaceChildren(...(mode.on ? swarmFields('swarm', mode, set) : []));
    if (focused) $('mode').querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
  }

  // --- Шапка, поле ввода и всё, что зависит от состояния ---
  private frameOfChat(): void {
    const agent = this.info;
    if (!agent) return;
    this.head(agent);
    this.crew(agent);
    this.attention(agent);
    this.buttons();
    this.swarm(agent);
    $('model-button').replaceChildren(h('span', {}, ...modelText(agent.model)), icon('down'));
    $('model-button').title = `${$('model-button').textContent}. Сменить модель этого агента`;
    input.placeholder = agent.state === 'needs_you' && !this.world.approvalOf(agent.id) ? 'Ваш ответ агенту'
      : agent.role === 'coordinator' ? 'Опишите задачу для проекта' : 'Напишите агенту';
    if (agent.state === 'working' && !this.liveNode) this.render();
  }

  private head(agent: AgentInfo): void {
    const parents = this.world.path(agent.id).slice(0, -1), project = this.world.project(agent.projectId);
    const back = parents.at(-1);
    $('chat-bar').replaceChildren(
      ...(back ? [iconButton('back', `Вернуться: ${back.role === 'coordinator' ? 'координатор' : back.title}`, () => this.on.open(back.id))] : []),
      h('div', { class: 'who' },
        h('h2', {}, stateMark(agent), h('span', { title: agent.title }, this.world.name(agent))),
        h('p', {}, [this.world.pending(agent) ? 'Ждёт своих агентов' : STATES[agent.state], agent.role === 'coordinator' ? 'координатор' : `${agent.role === 'subagent' ? 'субагент' : 'тред'} в «${project?.name ?? ''}»`].join(', '))),
      ...(agent.role === 'coordinator' ? [] : [iconButton('trash', 'Удалить', () => this.on.remove(agent.id))]),
      h('button', { type: 'button', class: 'icon', id: 'hide-chat', 'data-hide-chat': '' }, icon('hide')));
    label($('hide-chat'), 'hide', 'Свернуть чат');
  }

  /** Дети этого агента одной строкой: у координатора только занятые, их полный список слева. */
  private crew(agent: AgentInfo): void {
    const kids = this.world.children(agent.id).filter((a) => a.state === 'working' || a.state === 'needs_you' || agent.role !== 'coordinator');
    const shown = kids.slice(0, 2);
    $('crew').replaceChildren(...shown.map((a) => h('button', { type: 'button', title: `${this.world.name(a)}: ${STATES[a.state].toLowerCase()}`, on: { click: () => this.on.open(a.id) } }, stateMark(a, this.world.fresh(a)), h('span', {}, this.world.name(a)))),
      ...(kids.length > shown.length ? [h('button', { type: 'button', class: 'link', on: { click: this.on.crew } }, `ещё ${kids.length - shown.length}`)] : []));
  }

  /** Полоса над полем ввода: что нужно от человека. */
  private attention(agent: AgentInfo): void {
    const approval = this.world.approvalOf(agent.id), hive = this.world.swarmOf(agent.id);
    const strip = (cls: string, title: string, text: string | Node, ...buttons: Node[]) =>
      h('div', { class: `ask ${cls}`, role: 'status' }, h('div', {}, h('b', {}, title), h('p', {}, text)), buttons.length > 0 && h('div', { class: 'row' }, ...buttons));
    $('attention').replaceChildren(...(
      agent.state === 'needs_you' ? [approval
        ? strip('', 'Ждёт разрешения в системном окне', this.world.request(agent.id)!)
        : strip('', 'Агент ждёт ответа', this.world.questions.get(agent.id) ?? 'Напишите его в поле ниже, и работа продолжится.')]
      : hive?.state === 'running' && hive.leadId === agent.id ? [strip('calm', 'Рой работает', swarmLine(this.world, hive), h('button', { type: 'button', on: { click: this.on.crew } }, 'Кто что делает'), h('button', { type: 'button', class: 'danger', on: { click: () => void brain.stopSwarm(hive.id) } }, 'Стоп'))]
      : agent.state === 'failed' && !this.world.failures.has(agent.id) ? [strip('calm', 'Прервался из-за ошибки', 'Переписка сохранена, можно попробовать ещё раз.', h('button', { type: 'button', on: { click: () => void brain.resumeAgent(agent.id) } }, 'Продолжить'))]
      : agent.state === 'stopped' ? [strip('calm', 'Остановлен', 'Переписка сохранена, можно продолжить с того же места.', h('button', { type: 'button', on: { click: () => void brain.resumeAgent(agent.id) } }, 'Продолжить'))]
      : []));
  }

  /** Пока агент занят и поле пустое, на месте отправки стоит остановка. */
  private buttons(): void {
    const info = this.info, working = Boolean(info && (info.state === 'working' || (info.state === 'needs_you' && this.world.approvalOf(info.id)) || (info.role !== 'coordinator' && this.world.pending(info)))), empty = !input.value.trim();
    $('stop').hidden = !(working && empty);
    $('send').hidden = working && empty;
    $('composer').hidden = !this.agent;
  }

  // --- Переписка ---
  private message(m: ChatMessage): HTMLElement {
    if (m.role === 'user') {
      const from = m.from ? this.world.agents.get(m.from) : undefined;
      if (!m.from) return h('article', { class: 'user', 'aria-label': 'Вы' }, m.content);
      // Итог субагента длинный, и человеку он нужен по клику, а не целиком в переписке.
      return h('article', { class: 'peer', 'aria-label': `Сообщение от агента ${from ? this.world.name(from) : ''}` }, h('details', {},
        h('summary', {}, from ? stateMark(from) : icon('tree'), h('span', {}, from ? from.role === 'coordinator' ? 'Задача от координатора' : `${this.world.name(from)} сообщает` : 'Сообщение другого агента')),
        h('div', { class: 'markdown' }, renderMarkdown(m.content)),
        from && h('button', { type: 'button', on: { click: () => this.on.open(from.id) } }, 'Открыть агента')));
    }
    return h('article', { class: 'assistant', 'aria-label': 'Ответ' },
      !!m.steps?.length && stepsBlock(m.steps, false, false),
      h('div', { class: 'markdown' }, renderMarkdown(m.content)),
      h('footer', {}, copyButton('Копировать ответ', () => m.content), m.model && h('small', {}, modelLabel(m.model))));
  }

  private render(): void {
    this.liveNode = null;
    const { agent } = this, info = this.info;
    if (!agent || !info) {
      for (const id of ['chat-bar', 'crew', 'attention']) $(id).replaceChildren();
      box.replaceChildren(this.world.projects.length
        ? h('div', { class: 'empty' }, h('h2', {}, 'Агент не выбран'), h('p', {}, 'Выберите проект или тред в списке слева.'))
        : h('div', { class: 'empty' }, h('h2', {}, 'Начните с проекта'), h('p', {}, 'Опишите задачу, а координатор разделит её между агентами. Их работа будет видна здесь и в галактике.'), h('button', { type: 'button', class: 'primary', on: { click: this.on.create } }, 'Создать проект')));
      return this.buttons();
    }
    const failure = this.world.failures.get(agent.id), working = info.state === 'working';
    const nodes: HTMLElement[] = agent.messages.map((m) => this.message(m));
    if (working || this.world.live.has(agent.id)) nodes.push((this.liveNode = h('article', { class: 'assistant live', 'aria-label': 'Ответ идёт' })));
    for (const text of this.queued.get(agent.id) ?? []) nodes.push(h('article', { class: 'user queued', 'aria-label': 'Вы, в очереди' }, text, h('small', {}, 'Прочитает после текущего шага')));
    if (failure) nodes.push(this.failure(failure, info));
    if (!nodes.length) nodes.push(this.empty(info));
    box.replaceChildren(...nodes);
    this.drawLive();
    this.frameOfChat();
    this.scroll();
  }

  /** Поток приходит чаще кадров, поэтому перерисовываем только идущий ответ и не чаще раза в кадр. */
  private updateLive(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => {
      if (!this.liveNode) return this.render();
      this.drawLive();
      if (this.stick) this.scroll();
    });
  }

  private drawLive(): void {
    if (!this.agent || !this.liveNode) return;
    const live = this.world.live.get(this.agent.id) ?? { text: '', steps: [] };
    const open = this.liveNode.querySelector('details')?.open ?? false;
    const waiting = !live.text && !live.steps.some((s) => s?.state === 'run');
    this.liveNode.replaceChildren(
      ...(live.steps.length ? [stepsBlock(live.steps.filter(Boolean), true, open)] : []),
      ...(live.text ? [h('div', { class: 'markdown' }, renderMarkdown(live.text))] : []),
      ...(waiting ? [h('p', { class: 'thinking' }, h('span', { class: 'spin' }), 'Думает над ответом')] : []),
    );
  }

  private scroll(): void {
    if (this.stick) box.scrollTop = box.scrollHeight;
    $('to-end').hidden = this.stick;
  }

  private failure(f: { kind: ErrorKind; message: string }, agent: AgentInfo): HTMLElement {
    const again = (text: string, cls = '') => h('button', { type: 'button', class: cls, on: { click: () => { this.world.failures.delete(agent.id); this.render(); void brain.resumeAgent(agent.id); } } }, text);
    // Предел проекта и пауза это не лимит провайдера: сменой модели их не обойти.
    if (f.kind === 'project-limit') {
      const { input: read, output } = this.world.usage(agent.projectId), limit = this.world.project(agent.projectId)?.tokenLimit;
      return h('div', { class: 'trouble', role: 'alert' }, h('b', {}, 'Проект потратил все токены'),
        h('p', {}, `Израсходовано ${tokens(read + output)}${limit ? ` при пределе ${tokens(limit)}` : ''}. Поднимите предел в настройках проекта, потом нажмите «Продолжить».`),
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'primary', on: { click: this.on.limit } }, 'Поднять предел'), again('Продолжить')));
    }
    if (f.kind === 'swarm-limit') {
      return h('div', { class: 'trouble', role: 'alert' }, h('b', {}, 'Рой потратил свой предел токенов'), h('p', {}, 'Сделанное сохранено. Чтобы доделать, поднимите предел роя у поля ввода и напишите ещё раз.'));
    }
    if (f.kind === 'paused') {
      return h('div', { class: 'trouble', role: 'alert' }, h('b', {}, 'Агенты взяли паузу'), h('p', {}, 'Они долго работали без вас. Проверьте, туда ли всё идёт, и продолжите.'), h('div', { class: 'row' }, again('Продолжить', 'primary')));
    }
    const t = explain(f.kind, agent.model.provider, f.message);
    const plain = f.kind === 'other' ? errorNode(f.message) : t.text;
    return h('div', { class: 'trouble', role: 'alert' }, h('b', {}, t.title), h('div', { class: 'why' }, plain),
      h('div', { class: 'row' },
        t.action === 'settings' && h('button', { type: 'button', class: 'primary', on: { click: this.on.settings } }, 'Открыть ключи'),
        t.action === 'models' && h('button', { type: 'button', class: 'primary', on: { click: () => $('model-button').click() } }, 'Выбрать модель'),
        again('Повторить')));
  }

  private empty(agent: AgentInfo): HTMLElement {
    const coordinator = agent.role === 'coordinator';
    return h('div', { class: 'empty' }, h('h2', {}, coordinator ? 'С чего начнём' : 'Тред готов к работе'),
      h('p', {}, coordinator
        ? 'Координатор ответит сам или раздаст работу тредам. Они появятся слева и полетят кораблями по галактике.'
        : 'Опишите задачу. Агент возьмёт нужные скиллы из базы и покажет каждый шаг.'),
      ...(EXAMPLES[agent.role] ?? []).map((text) => h('button', { type: 'button', on: { click: () => this.suggest(text) } }, text)));
  }
}
