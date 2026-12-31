/**
 * Дерево скиллов: INDEX.md, <ветка>/INDEX.md, <ветка>/<скилл>/SKILL.md и references/*.md.
 * Пределы и разделы заданы в SKILL-TREE.md; checkSkill проверяет их для поставки и для правок человека.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { NoteIssue } from '../shared/knowledge-ipc';
import { parseFrontmatter, parseSkill } from '../shared/skill-md';

export const BRANCHES = ['coordinator', 'official', 'commercial', 'entertainment', 'shared'] as const;
export const SECTIONS = ['use-when', 'inputs', 'stop-reading', 'steps', 'decisions', 'do-not', 'example', 'done-when'] as const;
export const LIMITS = { rootIndex: 400, branchIndex: 600, bodyMin: 800, bodyMax: 2500, reference: 2000, references: 3 };
export const SKILL_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_FILE = 64 * 1024;

/** Оценка без токенизатора: на английском Markdown выходит около 2.9 знака на токен. */
export const tokens = (text: string): number => Math.ceil(text.length / 2.9);

export interface Part { id: string; title: string; body: string; tokens: number }
export interface Skill {
  /** «ветка/имя». */
  id: string; branch: string; name: string; title: string; description: string;
  inputs: string[]; sources: string[];
  /** Что скилл сдаёт, как это называет заказчик: по этим словам route выбирает скилл. */
  outputs: string[];
  /** SKILL.md целиком. */
  text: string;
  body: string;
  tokens: number;
  sections: Part[];
  references: Part[];
}
export interface Branch { id: string; index: string }
export interface Tree { index: string; branches: Branch[]; skills: Skill[]; errors: string[] }

const slug = (title: string): string => title.toLowerCase().split('/')[0].trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** «## Use when / Do not use when» даёт раздел use-when. */
function split(body: string): Part[] {
  return body.split(/^(?=## )/m).filter((block) => block.startsWith('## ')).map((block) => {
    const title = block.slice(3, block.indexOf('\n') >>> 0).trim();
    return { id: slug(title), title, body: block.trim(), tokens: tokens(block.trim()) };
  });
}

const list = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);

export function readSkill(id: string, text: string, references: Part[] = []): Skill {
  const { name, description, body } = parseSkill(text);
  const { meta } = parseFrontmatter(text);
  const [branch] = id.split('/');
  return {
    id, branch, name, description, text, body, references,
    title: /^# (.+)$/m.exec(body)?.[1].trim() ?? name,
    inputs: list(meta.inputs), sources: list(meta.sources), outputs: list(meta.outputs),
    tokens: tokens(body), sections: split(body),
  };
}

export function checkSkill(skill: Skill): NoteIssue[] {
  const issues: NoteIssue[] = [];
  const error = (text: string) => issues.push({ level: 'error', text });
  const { meta } = parseFrontmatter(skill.text);
  if (meta.id !== skill.id || meta.branch !== skill.branch || `${skill.branch}/${skill.name}` !== skill.id) {
    error(`Во frontmatter нужны id: ${skill.id}, branch: ${skill.branch} и name, равный имени папки`);
  }
  if (skill.tokens < LIMITS.bodyMin || skill.tokens > LIMITS.bodyMax) {
    error(`Тело около ${skill.tokens} токенов, нужно от ${LIMITS.bodyMin} до ${LIMITS.bodyMax}`);
  }
  const have = new Set(skill.sections.map((s) => s.id));
  const missing = SECTIONS.filter((s) => !have.has(s));
  if (missing.length) error(`Нет разделов: ${missing.join(', ')}`);
  if (!skill.inputs.length) error('Во frontmatter нет inputs');
  if (skill.sources.some((s) => !s.startsWith('https://'))) error('Источники должны быть https');
  if (!skill.sources.length) issues.push({ level: 'warn', text: 'Нет источников: факты считаются эвристикой' });
  if (skill.references.length > LIMITS.references) error(`Файлов references больше ${LIMITS.references}`);
  for (const ref of skill.references) {
    if (ref.tokens > LIMITS.reference) error(`${ref.id}: больше ${LIMITS.reference} токенов`);
    if (!skill.body.includes(ref.id)) error(`${ref.id}: в SKILL.md не сказано, когда его открывать`);
  }
  return issues;
}

function read(path: string, errors: string[]): string {
  if (!existsSync(path)) return '';
  const stat = statSync(path);
  if (stat.isFile() && stat.size <= MAX_FILE) return readFileSync(path, 'utf8');
  errors.push(`${path}: не файл или больше 64 КБ`);
  return '';
}

const dirs = (path: string): string[] =>
  existsSync(path) ? readdirSync(path, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : [];

/** Читает скиллы из <dir>/<ветка>/<имя>/. Битые пропускаются и попадают в errors. */
export function loadSkills(dir: string, errors: string[]): Skill[] {
  const skills: Skill[] = [];
  for (const branch of dirs(dir)) {
    if (!(BRANCHES as readonly string[]).includes(branch)) {
      errors.push(`${branch}: неизвестная ветка, есть ${BRANCHES.join(', ')}`);
      continue;
    }
    for (const name of dirs(join(dir, branch))) {
      const id = `${branch}/${name}`;
      const source = read(join(dir, id, 'SKILL.md'), errors);
      const refDir = join(dir, id, 'references');
      const references = (existsSync(refDir) ? readdirSync(refDir).filter((f) => f.endsWith('.md')).sort() : []).map((file) => {
        const body = read(join(refDir, file), errors).trim();
        return { id: `references/${file}`, title: /^# (.+)$/m.exec(body)?.[1] ?? file, body, tokens: tokens(body) };
      });
      try {
        if (!SKILL_ID.test(id)) throw new Error('имя папки: a-z, 0-9 и дефисы');
        skills.push(readSkill(id, source, references));
      } catch (e) {
        errors.push(`${id}: ${(e as Error).message}`);
      }
    }
  }
  return skills;
}

export function loadTree(dir: string): Tree {
  if (!existsSync(dir)) return { index: '', branches: [], skills: [], errors: [`Папка базы не найдена: ${dir}`] };
  const errors: string[] = [];
  const skills = loadSkills(dir, errors);
  const branches = BRANCHES.filter((id) => skills.some((s) => s.branch === id) || existsSync(join(dir, id, 'INDEX.md')))
    .map((id) => ({ id, index: read(join(dir, id, 'INDEX.md'), errors).trim() }));
  return { index: read(join(dir, 'INDEX.md'), errors).trim(), branches, skills, errors };
}

/** Проверка всей поставки: пределы скиллов и индексов, совпадение индексов с папками. */
export function checkTree(tree: Tree): string[] {
  const errors = [...tree.errors];
  for (const skill of tree.skills) errors.push(...checkSkill(skill).filter((i) => i.level === 'error').map((i) => `${skill.id}: ${i.text}`));
  if (!tree.index || tokens(tree.index) > LIMITS.rootIndex) errors.push(`INDEX.md: нужен и не длиннее ${LIMITS.rootIndex} токенов`);
  const ids = new Set(tree.skills.map((s) => s.id));
  for (const branch of tree.branches) {
    if (!branch.index || tokens(branch.index) > LIMITS.branchIndex) errors.push(`${branch.id}/INDEX.md: нужен и не длиннее ${LIMITS.branchIndex} токенов`);
    if (!tree.index.includes(`\`${branch.id}\``)) errors.push(`INDEX.md: нет ветки ${branch.id}`);
    for (const skill of tree.skills.filter((s) => s.branch === branch.id)) {
      if (!branch.index.includes(`\`${skill.id}\``)) errors.push(`${branch.id}/INDEX.md: нет строки про ${skill.id}`);
    }
  }
  for (const text of [...tree.branches.map((b) => b.index), ...tree.skills.map((s) => s.body)]) {
    for (const [, id] of text.matchAll(/`((?:coordinator|official|commercial|entertainment|shared)\/[a-z0-9-]+)`/g)) {
      if (!ids.has(id)) errors.push(`Ссылка на несуществующий скилл ${id}`);
    }
  }
  return errors;
}
