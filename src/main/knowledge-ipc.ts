/** IPC редактирования скиллов (типы в shared/knowledge-ipc.ts). */
import { z } from 'zod';
import { skillIdSchema, skillTextSchema, type KnowledgeStore } from '../knowledge/store';
import type { KnowledgeEvent } from '../shared/knowledge-ipc';

export interface KnowledgeIpcDeps {
  store: () => KnowledgeStore;
  changed: (event: KnowledgeEvent) => void;
}

type Handle = <S extends z.ZodType>(channel: string, schema: S, fn: (input: z.infer<S>) => unknown) => void;

export function registerKnowledgeIpc(handle: Handle, deps: KnowledgeIpcDeps): void {
  const store = () => deps.store();
  const notify = (noteIds: string[]) => deps.changed({ noteIds, proposals: store().proposals().length });
  const touched = <T extends { id: string }>(doc: T): T => {
    notify([doc.id]);
    return doc;
  };
  const version = z.object({ id: skillIdSchema, versionId: z.string().max(40) });

  handle('note:doc', skillIdSchema, (id) => store().doc(id));
  handle('note:categories', z.undefined(), () => store().categories());
  handle('note:save', z.object({ id: skillIdSchema, text: skillTextSchema }), (input) => touched(store().save(input)));
  handle('note:create', z.object({ category: z.string().max(40), text: skillTextSchema }), (input) => touched(store().create(input)));
  handle('note:remove', skillIdSchema, (id) => { store().remove(id); notify([id]); });
  handle('note:reset', skillIdSchema, (id) => touched(store().reset(id)));
  handle('note:changed', z.undefined(), () => store().changedNotes());
  handle('note:removed', z.undefined(), () => store().removed());
  handle('note:versions', skillIdSchema, (id) => store().versions(id));
  handle('note:version', version, ({ id, versionId }) => store().version(id, versionId));
  handle('note:restore', version, ({ id, versionId }) => touched(store().restore(id, versionId)));
  handle('proposal:list', z.undefined(), () => store().proposals());
  handle('proposal:accept', z.object({ proposalId: z.string().uuid(), text: skillTextSchema.optional() }),
    ({ proposalId, text }) => touched(store().accept(proposalId, text)));
  handle('proposal:reject', z.string().uuid(), (id) => { store().reject(id); notify([]); });
}
