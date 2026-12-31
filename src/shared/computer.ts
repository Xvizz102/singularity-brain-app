/**
 * «Весь компьютер»: каналы для окна. Отвечать на разрешения из окна нельзя, их показывает главный процесс.
 * Набор выключен, пока человек не включит его в проекте и не подтвердит это в системном диалоге.
 */
import type { Id } from './agents';

/** Папка, выданная «всегда». */
export interface ComputerGrant { root: string; write: boolean }
export interface ComputerState { enabled: boolean; grants: ComputerGrant[] }
/** Строка журнала. */
export interface ComputerAction { id: Id; at: number; projectId: Id; agentId: Id; tool: string; target: string; result: 'done' | 'denied' | 'failed' }
export interface ComputerUndo { id: Id; at: number; kind: 'write' | 'move' | 'trash'; path: string; reverted?: boolean }

export interface ComputerChannels {
  'computer:get': { input: Id; output: ComputerState };
  /** Включение спрашивает человека; выключение сразу. */
  'computer:setEnabled': { input: { projectId: Id; on: boolean }; output: ComputerState };
  'computer:revoke': { input: { projectId: Id; root: string }; output: ComputerState };
  'computer:log': { input: Id; output: ComputerAction[] };
  'computer:undos': { input: Id; output: ComputerUndo[] };
  'computer:undo': { input: { projectId: Id; id: Id }; output: ComputerUndo[] };
}
