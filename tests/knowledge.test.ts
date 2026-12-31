import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { KnowledgeBase } from '../src/knowledge/base';
import { checkTree, loadTree, tokens } from '../src/knowledge/tree';
import { callKnowledgeTool } from '../src/tools/knowledge';
import { skillText, tree } from './knowledge-fixture';

const SHIPPED = join(import.meta.dirname, '../knowledge');

describe('поставка', () => {
  const loaded = loadTree(SHIPPED);
  const base = new KnowledgeBase(loaded);

  it('укладывается в пределы и индексы совпадают с папками', () => {
    expect(checkTree(loaded)).toEqual([]);
    expect(loaded.skills.map((s) => s.id).sort()).toEqual([
      'commercial/client-quote', 'commercial/landing-page', 'coordinator/split-and-review', 'coordinator/write-skill', 'coordinator/write-task-brief', 'entertainment/game-first-five-minutes',
      'official/company-site', 'official/public-notice', 'shared/report-from-notes', 'shared/rules-to-code', 'shared/write-decision-brief',
    ]);
  });

  it('только на английском', () => {
    expect(loaded.skills.filter((s) => /[а-яё]/i.test(s.text)).map((s) => s.id)).toEqual([]);
  });

  it('route находит каждый пробный скилл за один вызов и до 1000 токенов', () => {
    const cases: [string, string][] = [
      ['Build a website for a dental clinic company', 'official/company-site'],
      ['Landing page so people sign up for our invoicing app', 'commercial/landing-page'],
      ['New players quit our game during the tutorial in the first minutes', 'entertainment/game-first-five-minutes'],
      ['Write the task message for a worker agent', 'coordinator/write-task-brief'],
      ['Should I split this request between several agents and how to review their result', 'coordinator/split-and-review'],
    ];
    for (const [task, id] of cases) {
      const result = callKnowledgeTool(base, 'route', { task });
      expect(JSON.parse(result.text).skills[0]?.id, task).toBe(id);
      expect(tokens(result.text)).toBeLessThan(1000);
    }
  });

  it('без уверенности отдаёт индекс, а не первый попавшийся скилл', () => {
    const data = JSON.parse(callKnowledgeTool(base, 'route', { task: 'zzz qqq' }).text);
    expect(data.skills).toEqual([]);
    expect(data.index).toContain('`official`');
  });
});

describe('read_skill', () => {
  const base = KnowledgeBase.load(tree());

  it('отдаёт названные разделы и говорит, что осталось', () => {
    const r = callKnowledgeTool(base, 'read_skill', { id: 'official/company-site', sections: ['do-not'] });
    expect(r.text).toMatch(/^Read official\/company-site: do-not \(~\d+ tokens\)\. Not read: use-when/);
    expect(r.text).not.toContain('exact number');
    expect(r.readIds).toEqual(['official/company-site', 'official/company-site#do-not']);
  });

  it('повтор в том же ходу это одна строка', () => {
    const seen = new Set<string>();
    const args = { id: 'official/company-site', sections: ['steps'] };
    callKnowledgeTool(base, 'read_skill', args, seen);
    expect(callKnowledgeTool(base, 'read_skill', args, seen).text).toBe('already read: official/company-site steps');
    expect(callKnowledgeTool(base, 'read_skill', { id: 'official/company-site' }, seen).text).not.toContain('exact number');
  });

  it('чужие id и аргументы отклоняются', () => {
    for (const [name, args] of [['read_skill', { id: '../../etc/passwd' }], ['read_skill', { id: 'official/company-site', sections: ['nope'] }], ['route', { task: 1 }], ['constructor', {}]] as const) {
      expect(callKnowledgeTool(base, name, args).isError, name).toBe(true);
    }
  });

  it('граф: ветка, скилл, раздел', () => {
    const graph = base.graph();
    expect(graph.categories.map((c) => c.id)).toEqual(['official', 'entertainment']);
    expect(graph.nodes.filter((n) => n.kind === 'skill')).toHaveLength(2);
    expect(graph.edges).toContainEqual({ from: 'official/company-site', to: 'official/company-site#steps' });
  });
});

describe('проверка пределов', () => {
  it('называет скилл и причину', () => {
    const dir = tree({
      'official/company-site/SKILL.md': skillText('official', 'company-site', 'd').replace('## Example\nExample text.\n', ''),
      'official/short/SKILL.md': '---\nid: official/short\nname: short\ndescription: d\nbranch: official\ninputs: [a]\n---\n\ntext',
      'official/broken/SKILL.md': 'no frontmatter',
      'official/company-site/references/extra.md': '# Extra\ntext',
    });
    const errors = checkTree(loadTree(dir)).join('\n');
    expect(errors).toContain('official/company-site: Нет разделов: example');
    expect(errors).toContain('official/company-site: references/extra.md');
    expect(errors).toContain('official/short: Тело около');
    expect(errors).toContain('official/broken: SKILL.md has no frontmatter');
    expect(errors).toContain('official/INDEX.md: нет строки про official/short');
  });
});
