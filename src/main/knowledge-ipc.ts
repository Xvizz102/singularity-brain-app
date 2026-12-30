/** IPC редактирования заметок (типы в shared/knowledge-ipc.ts). */
import { z } from 'zod';
import type { Provider } from '../chat/types';
import { metaShape, slugSchema, textSchema, type KnowledgeStore } from '../knowledge/store';
import { translateNote } from '../knowledge/translate';
import type { KnowledgeEvent } from '../shared/knowledge-ipc';
import { NOTE_KINDS, type NoteKind, type ProviderId } from '../shared/types';

export interface KnowledgeIpcDeps {
  store: () => KnowledgeStore;
  provider: (id: ProviderId) => Provider;
  providerId: z.ZodType<ProviderId>;
  changed: (event: KnowledgeEvent) => void;
}

type Handle = <S extends z.ZodType>(channel: string, schema: S, fn: (input: z.infer<S>) => unknown) => void;

export function registerKnowledgeIpc(handle: Handle, deps: KnowledgeIpcDeps): void {
  const store = () => deps.store();
  const kind = z.enum(NOTE_KINDS as [NoteKind, ...NoteKind[]]);
  const draft = { ru: textSchema, en: textSchema.optional(), kind: kind.optional(), ...metaShape };
  const requestId = z.string().uuid();
  const running = new Map<string, AbortController>();
  const notify = (noteIds: string[]) => deps.changed({ noteIds, proposals: store().proposals().length });
  const touched = <T extends { id: string }>(doc: T): T => {
    notify([doc.id]);
    return doc;
  };

  handle('note:doc', slugSchema, (id) => store().doc(id));
  handle('note:categories', z.undefined(), () => store().categories());
  handle('note:save', z.object({ id: slugSchema, ...draft }), (input) => touched(store().save(input)));
  handle('note:create', z.object({ ...draft, id: slugSchema.optional(), category: z.string().max(80), kind }), (input) => touched(store().create(input)));
  handle('note:remove', slugSchema, (id) => { store().remove(id); notify([id]); });
  handle('note:reset', slugSchema, (id) => touched(store().reset(id)));
  handle('note:changed', z.undefined(), () => store().changedNotes());
  handle('note:removed', z.undefined(), () => store().removed());
  handle('note:versions', slugSchema, (id) => store().versions(id));
  handle('note:version', z.object({ id: slugSchema, versionId: z.string().max(40) }), ({ id, versionId }) => store().version(id, versionId));
  handle('note:restore', z.object({ id: slugSchema, versionId: z.string().max(40) }), ({ id, versionId }) => touched(store().restore(id, versionId)));
  handle(
    'note:translate',
    z.object({ requestId, ru: textSchema, provider: deps.providerId, model: z.string().min(1).max(200) }),
    async (input) => {
      const abort = new AbortController();
      running.get(input.requestId)?.abort();
      running.set(input.requestId, abort);
      try {
        return await translateNote(deps.provider(input.provider), input.model, input.ru, abort.signal);
      } finally {
        if (running.get(input.requestId) === abort) running.delete(input.requestId);
      }
    },
  );
  handle('note:translateCancel', requestId, (id) => running.get(id)?.abort());
  handle('proposal:list', z.undefined(), () => store().proposals());
  handle(
    'proposal:accept',
    z.object({ proposalId: z.string().uuid(), ru: textSchema.optional(), en: textSchema.optional() }),
    ({ proposalId, ru, en }) => touched(store().accept(proposalId, { ru, en })),
  );
  handle('proposal:reject', z.string().uuid(), (id) => { store().reject(id); notify([]); });
}
