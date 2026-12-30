import { join } from 'node:path';
import type { ToolPack } from '../shared/agents';
import { SkillStore } from '../skills/store';
import { Installer } from './install';
import { registerIpc, type Handle } from './ipc';
import { PackLibrary } from './library';
import { defaultSources } from './search';
import { createToolPack, type PacksDeps } from './tools';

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
  return createToolPack(deps);
}
