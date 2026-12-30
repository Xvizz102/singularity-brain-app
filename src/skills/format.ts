import { parse, stringify } from 'yaml';

export interface SkillText { name: string; description: string; body: string }

export function parseSkill(source: string, fallbackName = ''): SkillText {
  const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(source);
  if (!match) throw new Error('В SKILL.md нет frontmatter');
  const meta = (parse(match[1]) ?? {}) as Record<string, unknown>;
  const name = String(meta.name ?? fallbackName).replace(/\s+/g, ' ').trim();
  const description = String(meta.description ?? '').replace(/\s+/g, ' ').trim();
  if (!name || !description) throw new Error('В SKILL.md нужны name и description');
  return { name: name.slice(0, 80), description: description.slice(0, 1024), body: match[2].trim().slice(0, 60_000) };
}

export const formatSkill = ({ name, description, body }: SkillText): string =>
  `---\n${stringify({ name, description }, { lineWidth: 0 })}---\n\n${body}\n`;
