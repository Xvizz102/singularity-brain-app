import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { KnowledgeBase } from '../src/knowledge/base';
import { loadKnowledge } from '../src/knowledge/load';
import { callKnowledgeTool } from '../src/tools/knowledge';

const FIXTURES = join(import.meta.dirname, 'fixtures/knowledge');

describe('база знаний', () => {
  const base = KnowledgeBase.load(FIXTURES);

  it('грузит заметки и собирает граф', () => {
    expect(base.errors).toEqual([]);
    const graph = base.graph();
    expect(graph.nodes).toHaveLength(3);
    expect(graph.categories.map((c) => c.count)).toEqual([2, 1]);
    expect(graph.edges).toHaveLength(1);
  });

  it('ищет и отдаёт заметки и чек-листы', () => {
    expect(base.search('отступы формы').length).toBeGreaterThan(0);
    expect(callKnowledgeTool(base, 'get_note', { id: 'spacing-scale' }).readIds).toEqual(['spacing-scale']);
    expect(JSON.parse(callKnowledgeTool(base, 'get_checklist', { task: 'контраст' }).text)[0].id).toBe('contrast-check');
    expect(callKnowledgeTool(base, 'get_note', { id: '../../etc/passwd' }).isError).toBe(true);
    expect(callKnowledgeTool(base, 'search_knowledge', { query: 1 }).isError).toBe(true);
    expect(callKnowledgeTool(base, 'constructor', {}).isError).toBe(true);
  });

  it('без подходящего чек-листа отдаёт пустой список и доступные, а не чужие', () => {
    for (const args of [{ task: 'zzzqqq' }, { category: '02-layout' }, { task: 'контраст', category: '02-layout' }]) {
      const result = callKnowledgeTool(base, 'get_checklist', args);
      const data = JSON.parse(result.text);
      expect(data.checklists).toEqual([]);
      expect(data.available.map((a: { id: string }) => a.id)).toEqual(['contrast-check']);
      expect(result.readIds).toEqual([]);
    }
  });

  it('берёт названия и цвета из categories.json и называет плохую запись', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kb-'));
    for (const category of ['02-layout', '05-color']) {
      mkdirSync(join(dir, category));
      writeFileSync(join(dir, category, `n${category.slice(0, 2)}.md`), `---\nid: n${category.slice(0, 2)}\ntitle: N\ncategory: ${category}\nkind: do\n---\ntext`);
    }
    writeFileSync(join(dir, 'categories.json'), JSON.stringify({ '02-layout': { title: 'Композиция', color: '#8f7bff' }, '05-color': { color: 'red' } }));
    const kb = KnowledgeBase.load(dir);
    expect(kb.categories().map((c) => c.title)).toEqual(['Композиция', 'Color']);
    expect(kb.categories()[0].color).toBe('#8f7bff');
    expect(kb.errors.join()).toContain('05-color');
    expect(KnowledgeBase.load(join(dir, 'нет'), true).errors).toHaveLength(1);
  });

  it('называет файл и причину для битой заметки', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kb-'));
    mkdirSync(join(dir, '01-x'));
    writeFileSync(join(dir, '01-x/broken.md'), '---\nid: [\n---\ntext');
    writeFileSync(join(dir, '01-x/link.md'), '---\nid: link\ntitle: L\ncategory: 01-x\nkind: do\nlinks: [nope]\n---\ntext');
    const { notes, errors } = loadKnowledge(dir);
    expect(notes).toHaveLength(1);
    expect(errors.join('\n')).toContain('01-x/broken.md');
    expect(errors.join('\n')).toContain('01-x/link.md: ссылка на несуществующую заметку «nope»');
  });
});
