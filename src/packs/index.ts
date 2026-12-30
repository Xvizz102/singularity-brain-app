import { join } from 'node:path';
import type { ToolPack } from '../shared/agents';
import { SkillStore } from '../skills/store';
import { clean, Installer } from './install';
import { registerIpc, type Handle } from './ipc';
import { PackLibrary } from './library';
import { defaultSources } from './search';
import { createToolPack, type PacksDeps } from './tools';

/** После сбоя проект может быть изменён наполовину. */
export async function offerRollback(d: PacksDeps): Promise<void> {
  for (const { plan } of d.installer.unfinished()) {
    const detail = `${clean(plan.dir, 300)}\n${clean(plan.changes.join(', '), 500)}\nПриложение закрылось посреди установки.`;
    if (!(await d.confirm(`Откатить незаконченную установку ${clean(plan.name, 80)}?`, detail, 'Откатить'))) continue;
    try {
      await d.installer.rollback(plan.id);
      d.emit({ type: 'changed', what: 'installs' });
    } catch (e) {
      await d.confirm('Откатить не получилось', clean((e as Error).message, 1000), 'Понятно');
    }
  }
}

export type PacksHost = Pick<PacksDeps, 'projectDir' | 'mayInstall' | 'tainted' | 'confirm' | 'emit' | 'complete'> & { dataDir: string; handle: Handle };

/** Единственная точка подключения: регистрирует IPC и отдаёт набор инструментов исполнителю. */
export function setupPacks({ dataDir, handle, ...host }: PacksHost): ToolPack {
  const skills = new SkillStore(join(dataDir, 'skills'));
  const deps: PacksDeps = {
    ...host,
    skills,
    packs: new PackLibrary(join(dataDir, 'packs'), skills),
    installer: new Installer({ journal: join(dataDir, 'installs') }),
    sources: defaultSources(),
  };
  registerIpc(handle, deps);
  void offerRollback(deps);
  return createToolPack(deps);
}
