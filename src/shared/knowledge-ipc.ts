/**
 * IPC-каналы редактирования заметок. Вызовы из renderer в main (ipcRenderer.invoke), ошибки приходят исключением
 * с русским текстом. Граф, note:get и note:search отдают русские названия и тело; модели получают английские.
 */
import type { NoteKind, ProviderId } from './types';

export interface LangText { title: string; body: string }
export interface NoteMeta { category: string; kind: NoteKind; tags: string[]; links: string[]; sources: string[] }
/** builtin: как в поставке; edited: поверх встроенной лежит правка; own: заметка человека. */
export type NoteOrigin = 'builtin' | 'edited' | 'own';

export interface NoteDoc extends NoteMeta {
  id: string;
  ru: LangText;
  en: LangText;
  /** Русский текст меняли, а английский нет. */
  stale: boolean;
  origin: NoteOrigin;
  /** Встроенный вариант для сравнения. Есть только у edited. */
  original?: { ru: LangText; en: LangText };
  /** Встроенная заметка обновилась после правки: показать оба варианта. */
  baseChanged: boolean;
}

export interface ChangedNote { id: string; title: string; origin: 'edited' | 'own'; stale: boolean; baseChanged: boolean; at: number }
export interface NoteVersionInfo { versionId: string; at: number; title: string; action: 'create' | 'save' | 'remove' | 'reset' | 'restore' }
export interface NoteVersion extends NoteVersionInfo, NoteMeta { ru: LangText; en: LangText; stale: boolean }

export interface NoteProposal {
  id: string;
  createdAt: number;
  /** id агента приложения; внешний MCP-агент пишет 'mcp'. */
  agentId: string;
  /** new: такой заметки нет; edit: правка существующей. */
  type: 'new' | 'edit';
  noteId: string;
  meta: NoteMeta;
  /** Агент мог прислать только один язык. */
  ru?: LangText;
  en?: LangText;
  reason: string;
}

export interface NoteDraft extends Partial<Omit<NoteMeta, 'category'>> { ru: LangText; en?: LangText }

export interface KnowledgeChannels {
  'note:doc': { input: string; output: NoteDoc | null };
  'note:categories': { input: undefined; output: { id: string; title: string; titleEn: string }[] };
  /** en нет и русский изменён: английский помечается устаревшим. */
  'note:save': { input: NoteDraft & { id: string }; output: NoteDoc };
  /** id нет: делается из английского названия или случайный. */
  'note:create': { input: NoteDraft & { id?: string; category: string; kind: NoteKind }; output: NoteDoc };
  /** Свою заметку удаляет, встроенную скрывает (вернуть через note:reset). */
  'note:remove': { input: string; output: void };
  /** Вернуть встроенный вариант. */
  'note:reset': { input: string; output: NoteDoc };
  /** Правленые и свои заметки, свежие сверху. */
  'note:changed': { input: undefined; output: ChangedNote[] };
  /** Скрытые встроенные заметки. */
  'note:removed': { input: undefined; output: { id: string; title: string }[] };
  'note:versions': { input: string; output: NoteVersionInfo[] };
  'note:version': { input: { id: string; versionId: string }; output: NoteVersion };
  'note:restore': { input: { id: string; versionId: string }; output: NoteDoc };
  /** Предложенный английский текст. Ничего не сохраняет. requestId: uuid от страницы, нужен для отмены. */
  'note:translate': { input: { requestId: string; ru: LangText; provider: ProviderId; model: string }; output: LangText };
  'note:translateCancel': { input: string; output: void };
  'proposal:list': { input: undefined; output: NoteProposal[] };
  /** ru и en: поправки человека поверх предложенного. */
  'proposal:accept': { input: { proposalId: string; ru?: LangText; en?: LangText }; output: NoteDoc };
  'proposal:reject': { input: string; output: void };
}

/** Событие main → renderer: база или список предложений изменились (перечитать граф и открытое). */
export const KNOWLEDGE_EVENT = 'knowledge:changed';
export interface KnowledgeEvent { noteIds: string[]; proposals: number }
