import type { ChatMessage } from '../shared/types';

/** Инструменты, после которых в разговоре заведомо нет чужого текста. */
const CLEAN = new Set(['search_knowledge', 'get_note', 'list_categories', 'get_checklist', 'route', 'read_skill', 'propose_skill', 'own_skill_read', 'own_skill_create', 'own_skill_update', 'own_skill_feedback']);

/** Список разрешающий: незнакомый инструмент или сообщение от другого агента считаются чужим текстом. */
export const isTainted = (messages?: ChatMessage[]): boolean =>
  !messages || messages.some((m) => Boolean(m.from) || (m.steps ?? []).some((s) => !CLEAN.has(s.name)));
