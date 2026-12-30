import { parse, stringify } from 'yaml';

/** Единственный разбор SKILL.md: им пользуются свои скиллы, импорт и база. */
export interface SkillText { name: string; description: string; body: string }

/** YAML-заголовок и тело. meta содержит все поля: id, branch, inputs, sources и любые другие. */
export function parseFrontmatter(source: string): { meta: Record<string, unknown>; body: string } {
  const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(source);
  if (!match) throw new Error('SKILL.md has no frontmatter');
  const meta: unknown = parse(match[1]) ?? {};
  if (typeof meta !== 'object' || Array.isArray(meta)) throw new Error('SKILL.md frontmatter must be a mapping');
  return { meta: meta as Record<string, unknown>, body: match[2].trim() };
}

export function parseSkill(source: string, fallbackName = ''): SkillText {
  const { meta, body } = parseFrontmatter(source);
  const name = String(meta.name ?? fallbackName).replace(/\s+/g, ' ').trim();
  const description = String(meta.description ?? '').replace(/\s+/g, ' ').trim();
  if (!name || !description) throw new Error('SKILL.md needs name and description');
  return { name: name.slice(0, 80), description: description.slice(0, 1024), body: body.slice(0, 60_000) };
}

export const formatSkill = ({ name, description, body }: SkillText): string =>
  `---\n${stringify({ name, description }, { lineWidth: 0 })}---\n\n${body}\n`;
