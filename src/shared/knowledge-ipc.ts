/**
 * IPC-каналы редактирования скиллов. Вызовы из renderer в main (ipcRenderer.invoke), ошибки приходят исключением
 * с русским текстом. Сами скиллы на английском. id скилла: «ветка/имя», id раздела в графе: «ветка/имя#раздел».
 * Имена каналов остались note:*.
 */

/** builtin: как в поставке; edited: поверх встроенного лежит правка; own: скилл человека. */
export type NoteOrigin = 'builtin' | 'edited' | 'own';

/** Замечание проверки пределов SKILL-TREE.md: показать рядом с «Сохранить». Сохранению не мешает. */
export interface NoteIssue { level: 'error' | 'warn'; text: string }
/** id раздела: «ветка/имя#раздел», он же приходит в событиях чтения. tokens здесь и дальше это оценка. */
export interface NoteSection { id: string; title: string; body: string; tokens: number }
export interface NoteReference { id: string; title: string; tokens: number }

export interface NoteDoc {
  id: string;
  /** Ветка: coordinator, official, commercial, entertainment, shared. */
  category: string;
  name: string;
  title: string;
  description: string;
  inputs: string[];
  sources: string[];
  tokens: number;
  sections: NoteSection[];
  references: NoteReference[];
  /** id скиллов, упомянутых в тексте, и скиллов, которые упоминают этот. */
  links: string[];
  backlinks: string[];
  /** SKILL.md целиком, вместе с frontmatter: его и правит человек. */
  text: string;
  origin: NoteOrigin;
  /** Встроенный вариант для сравнения. Есть только у edited. */
  original?: string;
  /** Встроенный скилл обновился после правки: показать оба варианта. */
  baseChanged: boolean;
  issues: NoteIssue[];
}

export interface ChangedNote { id: string; title: string; origin: 'edited' | 'own'; baseChanged: boolean; at: number }
export interface NoteVersionInfo { versionId: string; at: number; title: string; action: 'create' | 'save' | 'remove' | 'reset' | 'restore' }
export interface NoteVersion extends NoteVersionInfo { text: string }

export interface NoteProposal {
  id: string;
  createdAt: number;
  /** id агента приложения; внешний MCP-агент пишет 'mcp'. */
  agentId: string;
  /** new: такого скилла нет; edit: правка существующего. */
  type: 'new' | 'edit';
  noteId: string;
  /** Предложенный SKILL.md целиком. */
  text: string;
  reason: string;
}

export interface KnowledgeChannels {
  'note:doc': { input: string; output: NoteDoc | null };
  /** Ветки дерева; tokens: сумма по скиллам. */
  'note:categories': { input: undefined; output: { id: string; title: string; count: number; tokens: number }[] };
  'note:save': { input: { id: string; text: string }; output: NoteDoc };
  /** id получается из ветки и name во frontmatter. */
  'note:create': { input: { category: string; text: string }; output: NoteDoc };
  /** Свой скилл удаляет, встроенный скрывает (вернуть через note:reset). */
  'note:remove': { input: string; output: void };
  /** Вернуть встроенный вариант. */
  'note:reset': { input: string; output: NoteDoc };
  /** Правленые и свои скиллы, свежие сверху. */
  'note:changed': { input: undefined; output: ChangedNote[] };
  /** Скрытые встроенные скиллы. */
  'note:removed': { input: undefined; output: { id: string; title: string }[] };
  'note:versions': { input: string; output: NoteVersionInfo[] };
  'note:version': { input: { id: string; versionId: string }; output: NoteVersion };
  'note:restore': { input: { id: string; versionId: string }; output: NoteDoc };
  'proposal:list': { input: undefined; output: NoteProposal[] };
  /** text: поправка человека поверх предложенного. */
  'proposal:accept': { input: { proposalId: string; text?: string }; output: NoteDoc };
  'proposal:reject': { input: string; output: void };
}

/** Событие main → renderer: база или список предложений изменились (перечитать граф и открытое). */
export const KNOWLEDGE_EVENT = 'knowledge:changed';
export interface KnowledgeEvent { noteIds: string[]; proposals: number }
