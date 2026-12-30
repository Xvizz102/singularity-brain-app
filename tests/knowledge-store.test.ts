import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Provider } from '../src/chat/types';
import { KnowledgeBase } from '../src/knowledge/base';
import { stem } from '../src/knowledge/stem';
import { KnowledgeStore } from '../src/knowledge/store';
import { translateNote } from '../src/knowledge/translate';
import { callKnowledgeTool } from '../src/tools/knowledge';

const FIXTURES = join(import.meta.dirname, 'fixtures/knowledge');
const temp = () => mkdtempSync(join(tmpdir(), 'kn-'));
const setup = () => {
  const dir = temp();
  cpSync(FIXTURES, dir, { recursive: true });
  const overlay = temp();
  return { dir, overlay, store: new KnowledgeStore(dir, overlay) };
};
const ru = { title: 'Новый шаг отступов', body: 'Бери отступы из шкалы.' };

describe('два языка', () => {
  it('основы слов сводят формы вместе', () => {
    for (const forms of [['отступ', 'отступы', 'отступами', 'отступов'], ['кнопка', 'кнопки', 'кнопками'], ['button', 'buttons']]) {
      expect(new Set(forms.map(stem)).size, forms.join()).toBe(1);
    }
  });

  it('встроенная база: у каждой заметки есть пара, модели получают английский, человек русский', () => {
    const base = KnowledgeBase.load(join(import.meta.dirname, '../knowledge'), true);
    expect(base.errors).toEqual([]);
    expect(base.notes.filter((n) => !/[а-я]/i.test(n.ru.body))).toEqual([]);
    expect(JSON.parse(callKnowledgeTool(base, 'get_note', { id: 'spacing-scale' }).text).title).toBe('Spacing only from the scale');
    expect(base.graph().nodes.find((n) => n.id === 'spacing-scale')?.title).toBe('Отступы только из шкалы');
    for (const query of ['отступами', 'spacing']) expect(base.search(query).map((h) => h.id)).toContain('spacing-scale');
    expect(base.search('отступ', { lang: 'ru' })[0].title).toMatch(/[а-я]/i);
  });
});

describe('слои правок', () => {
  it('правка ложится поверх, переживает обновление базы и показывает оба варианта', () => {
    const { dir, overlay, store } = setup();
    const file = join(dir, '02-layout/spacing-scale.md');
    const before = readFileSync(file, 'utf8');
    const saved = store.save({ id: 'spacing-scale', ru });
    expect(saved).toMatchObject({ origin: 'edited', stale: true, baseChanged: false, ru });
    expect(readFileSync(file, 'utf8')).toBe(before);
    const read = JSON.parse(callKnowledgeTool(store.base(), 'get_note', { id: 'spacing-scale' }).text);
    expect(read.current_ru).toEqual(ru);

    writeFileSync(file, `${before}\n\nNew line from an update.`);
    const updated = new KnowledgeStore(dir, overlay).doc('spacing-scale')!;
    expect(updated.ru).toEqual(ru);
    expect(updated.baseChanged).toBe(true);
    expect(updated.original!.en.body).toContain('New line from an update.');

    const synced = store.save({ id: 'spacing-scale', ru, en: { title: 'Spacing', body: 'Use the scale.' } });
    expect(synced.stale).toBe(false);
    expect(store.changedNotes()).toMatchObject([{ id: 'spacing-scale', title: ru.title, origin: 'edited', stale: false }]);
    expect(store.changedNotes()[0].at).toBeGreaterThan(0);
    expect(store.reset('spacing-scale').origin).toBe('builtin');
  });

  it('создаёт, удаляет, скрывает и восстанавливает из истории', () => {
    const { store } = setup();
    const own = store.create({ category: '02-layout', kind: 'do', ru, en: { title: 'My own rule', body: 'Do it.' } });
    expect(own).toMatchObject({ id: 'my-own-rule', origin: 'own', stale: false });
    store.remove(own.id);
    expect(store.doc(own.id)).toBeNull();
    const [last] = store.versions(own.id);
    expect(last.action).toBe('remove');
    expect(store.restore(own.id, last.versionId).ru).toEqual(ru);

    store.remove('spacing-scale');
    expect(store.removed().map((n) => n.id)).toEqual(['spacing-scale']);
    expect(() => store.propose({ noteId: 'spacing-scale', category: '02-layout', kind: 'do', ru, reason: 'r' }, 'a')).toThrow(/скрыта/);
    expect(store.reset('spacing-scale').origin).toBe('builtin');
    expect(() => store.doc('../x') ?? store.save({ id: '../x', ru })).toThrow();
    expect(() => store.version('spacing-scale', '../../x')).toThrow();
  });

  it('предложение агента не попадает в базу без согласия', () => {
    const { overlay, store } = setup();
    const proposal = store.propose({ noteId: 'new-rule', category: '02-layout', kind: 'do', en: { title: 'T', body: 'B' }, reason: 'r' }, 'agent-1');
    expect(store.doc('new-rule')).toBeNull();
    expect(existsSync(join(overlay, 'notes'))).toBe(false);
    expect(store.accept(proposal.id, { ru }).ru).toEqual(ru);
    expect(store.proposals()).toEqual([]);
    expect(() => store.propose({ noteId: 'x', reason: 'r' }, 'a')).toThrow();
    expect(() => store.propose({ noteId: '../x', ru, reason: 'r' }, 'a')).toThrow();
  });

  it('другой процесс видит правки после refresh', () => {
    const { dir, overlay, store } = setup();
    const other = new KnowledgeStore(dir, overlay);
    store.save({ id: 'spacing-scale', ru });
    expect(other.refresh().get('spacing-scale')!.ru).toEqual(ru);
  });

  it('перевод разбирает ответ модели и ничего не сохраняет', async () => {
    const model = (answer: string): Provider => ({ listModels: async () => [], run: async (o) => o.onText(answer) });
    const signal = new AbortController().signal;
    expect(await translateNote(model('Spacing\n\n## Rule\nUse it.'), 'm', ru, signal)).toEqual({ title: 'Spacing', body: '## Rule\nUse it.' });
    await expect(translateNote(model('only a title'), 'm', ru, signal)).rejects.toThrow();
  });
});
