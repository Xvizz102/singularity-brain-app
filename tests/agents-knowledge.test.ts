import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { RuntimeDeps } from '../src/agents/runtime';
import { KnowledgeStore } from '../src/knowledge/store';
import { ScriptStore } from '../src/scripts/store';
import { Toolbox } from '../src/tools/toolbox';
import { harness, idle, temp } from './agents-helpers';

/** Та же связка базы и агентов, что в main/index.ts. */
async function run(permission: 'edits' | 'plan') {
  const knowledge = new KnowledgeStore(join(import.meta.dirname, '../knowledge'), temp());
  const toolbox: RuntimeDeps['toolbox'] = ({ agentId, approve, canSave }) => new Toolbox({
    base: () => knowledge.base(), store: new ScriptStore(temp()), workerPath: '', scripts: false, canSave, approve,
    external: { specs: () => ({}), call: async () => ({ text: '', readIds: [] }), isAllowed: () => false },
    propose: canSave ? (args) => knowledge.propose(args, agentId) : undefined,
  });
  let names: string[] = [];
  let note = '';
  const h = harness(async (o) => {
    names = o.tools.map((t) => t.name);
    note = (await o.callTool('read_skill', { id: 'official/company-site' })).text;
    await o.callTool('propose_skill', { id: 'official/company-site', text: knowledge.base().skill('official/company-site')!.text, reason: 'r' });
  }, { toolbox });
  const project = h.runtime.createProject('p');
  h.runtime.updateProject(project.id, { permission });
  const thread = h.runtime.newThread(project.id, 't');
  await h.runtime.send(thread.id, 'go');
  await idle(h.runtime);
  return { names, note, proposals: knowledge.proposals(), thread };
}

describe('агенты проектов и база', () => {
  it('читают английский и предлагают от своего имени', async () => {
    const r = await run('edits');
    expect(r.note).toContain('# Company website');
    expect(r.proposals.map((p) => p.agentId)).toEqual([r.thread.id]);
  });

  it('в режиме plan предложения закрыты', async () => {
    const r = await run('plan');
    expect(r.names).not.toContain('propose_skill');
    expect(r.proposals).toEqual([]);
  });
});
