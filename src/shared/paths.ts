import { homedir } from 'node:os';
import { join } from 'node:path';

/** Общая папка приложения и отдельно запущенного MCP-сервера. Секретов в ней нет. */
export const sharedDir = (): string => process.env.SINGULARITY_HOME || join(homedir(), '.singularity-brain');
export const scriptsDir = (): string => join(sharedDir(), 'scripts');
export const sharedConfigPath = (): string => join(sharedDir(), 'config.json');
export const activityPath = (): string => join(sharedDir(), 'activity.jsonl');
export const overlayDir = (key: string): string => join(sharedDir(), 'overlay', key);
