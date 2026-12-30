import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { KnowledgeStore } from '../src/knowledge/store';
import { skillText, tree } from './knowledge-fixture';

const ID = 'official/company-site';
const setup = () => {
  const dir = tree();
  const overlay = mkdtempSync(join(tmpdir(), 'ov-'));
  return { dir, overlay, store: new KnowledgeStore(dir, overlay) };
};
const edited = skillText('official', 'company-site', 'Builds the website of a company', 'Edited by a human.');

describe('слои правок', () => {
  it('правка ложится поверх, переживает обновление базы и показывает оба варианта', () => {
    const { dir, overlay, store } = setup();
    const file = join(dir, ID, 'SKILL.md');
    const before = readFileSync(file, 'utf8');
    const saved = store.save({ id: ID, text: edited });
    expect(saved).toMatchObject({ origin: 'edited', baseChanged: false, original: before });
    expect(saved.text).toContain('Edited by a human.');
    expect(readFileSync(file, 'utf8')).toBe(before);
    expect(store.changedNotes()).toMatchObject([{ id: ID, origin: 'edited' }]);

    writeFileSync(file, `${before}\nNew line from an update.\n`);
    const updated = new KnowledgeStore(dir, overlay).doc(ID)!;
    expect(updated.text).toContain('Edited by a human.');
    expect(updated.baseChanged).toBe(true);
    expect(updated.original).toContain('New line from an update.');
    expect(store.reset(ID).origin).toBe('builtin');
  });

  it('пределы не мешают сохранить, но видны рядом', () => {
    const { store } = setup();
    const doc = store.save({ id: ID, text: '---\nid: official/company-site\nname: company-site\ndescription: d\nbranch: official\n---\n\nshort' });
    expect(doc.issues.filter((i) => i.level === 'error').length).toBeGreaterThan(0);
    expect(() => store.save({ id: ID, text: 'no frontmatter' })).toThrow();
    expect(() => store.save({ id: ID, text: edited.replace('name: company-site', 'name: other') })).toThrow();
  });

  it('создаёт, удаляет, скрывает и восстанавливает из истории', () => {
    const { store } = setup();
    const own = store.create({ category: 'commercial', text: skillText('commercial', 'my-skill', 'Sells candles online') });
    expect(own).toMatchObject({ id: 'commercial/my-skill', origin: 'own' });
    expect(store.base().route('sell candles online').skills[0]?.id).toBe(own.id);
    store.remove(own.id);
    expect(store.doc(own.id)).toBeNull();
    const [last] = store.versions(own.id);
    expect(last.action).toBe('remove');
    expect(store.restore(own.id, last.versionId).text).toBe(own.text);

    store.remove(ID);
    expect(store.removed().map((s) => s.id)).toEqual([ID]);
    expect(() => store.propose({ id: ID, text: edited, reason: 'r' }, 'a')).toThrow(/скрыт/);
    expect(store.reset(ID).origin).toBe('builtin');
    expect(() => store.doc('../x') ?? store.save({ id: '../x', text: edited })).toThrow();
    expect(() => store.version(ID, '../../x')).toThrow();
  });

  it('предложение агента не попадает в базу без согласия', () => {
    const { overlay, store } = setup();
    const text = skillText('official', 'bank-site', 'Builds a bank website');
    const proposal = store.propose({ id: 'official/bank-site', text, reason: 'r' }, 'agent-1');
    expect(proposal.type).toBe('new');
    expect(store.doc('official/bank-site')).toBeNull();
    expect(existsSync(join(overlay, 'skills'))).toBe(false);
    expect(store.accept(proposal.id).origin).toBe('own');
    expect(store.proposals()).toEqual([]);
    expect(() => store.propose({ id: 'x/../y', text, reason: 'r' }, 'a')).toThrow();
    expect(() => store.propose({ id: 'official/other', text, reason: 'r' }, 'a')).toThrow();
  });

  it('другой процесс видит правки после refresh', () => {
    const { dir, overlay, store } = setup();
    const other = new KnowledgeStore(dir, overlay);
    store.save({ id: ID, text: edited });
    expect(other.refresh().skill(ID)!.text).toContain('Edited by a human.');
  });
});
