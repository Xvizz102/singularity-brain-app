/** Выдуманное дерево скиллов для заглушки: форма та же, что в SKILL-TREE.md, тексты короткие. */
import type { NoteDoc } from '../src/shared/knowledge-ipc';
import type { Graph } from '../src/shared/types';

const BRANCHES: [string, string, string, string[]][] = [
  ['coordinator', 'For the coordinator', '#dcbcff', ['Split work between agents', 'Pick a branch', 'Write a task for a worker', 'Choose a model', 'Review once']],
  ['official', 'Official sites', '#7cc7ff', ['Company site', 'Bank or clinic page', 'Government service form', 'Product documentation', 'Annual report page', 'Contact and map page', 'Vacancy page']],
  ['commercial', 'Shops and SaaS', '#ffc46b', ['Landing page', 'Product card', 'Checkout form', 'Pricing table', 'SaaS dashboard', 'Portfolio', 'Menu page for a cafe', 'Email capture', 'Blog article']],
  ['entertainment', 'Games and fun', '#ff94c8', ['First five minutes of a game', 'Voxel world in Godot', 'Physics feel with Jolt', 'Mobile controls', 'Economy balance', 'Store page', 'Fan site', 'Interactive promo']],
  ['shared', 'Shared by all', '#74e6dc', ['Spacing scale', 'Alignment grid', 'Focus ring on dark', 'Contrast check', 'Security headers', 'Image budget', 'Keyboard paths', 'Unit test plan', 'Interface copy', 'Motion timing', 'Folder layout']],
];
const PARTS: [string, (t: string) => string][] = [
  ['Use when', (t) => `- The task asks for: ${t.toLowerCase()}.\n- The result must hold up on a phone and with a keyboard.\n\nDo not use when only one property changes: edit it in place.`],
  ['Inputs', () => '- Page goal in one sentence. If missing, assume "read and act".\n- Brand colors. If missing, use `tokens.css`.'],
  ['Stop reading', () => 'This file is enough to start. Open `references/examples.md` only when the first check fails twice.'],
  ['Steps', () => '1. Set the base step to 4 px and use only 4, 8, 12, 16, 24, 32, 48.\n2. Put 8 px between a label and its field, 24 px between groups.\n3. Keep one column up to 640 px, then two.\n4. Take a screenshot at 360 px and compare it with the example.'],
  ['Decisions', () => '| If | Then |\n| --- | --- |\n| The list has over 7 items | Group them |\n| The text is longer than 75 characters a line | Narrow the column |'],
  ['Do not', () => '- Do not use random values such as 13 px: the rhythm breaks and nobody can repeat it.\n- Do not center long text.'],
  ['Example', () => '```css\n.card { padding: 16px; display: grid; gap: 8px; }\n.cards { display: grid; gap: 24px; }\n```'],
  ['Done when', () => '- [ ] Every gap is on the scale.\n- [ ] Nothing overflows at 360 px.\n- [ ] Tab order follows the reading order.'],
];
const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export const docs = new Map<string, NoteDoc>();
for (const [category, , , titles] of BRANCHES) for (const [i, title] of titles.entries()) {
  const name = slug(title), id = `${category}/${name}`, near = [titles[(i + 1) % titles.length], titles[(i + 3) % titles.length]].map((t) => `${category}/${slug(t)}`).filter((x) => x !== id);
  const links = [...new Set([...near, ...(category === 'shared' ? [] : ['shared/spacing-scale', 'shared/contrast-check'])])];
  const sections = PARTS.map(([head, text], k) => ({ id: `${id}#${slug(head)}`, title: head, body: text(title), tokens: 60 + ((i * 37 + k * 91) % 260) }));
  const description = `Builds "${title.toLowerCase()}" with exact numbers and a check at the end. Use when the task names it or shows a similar screen.`;
  docs.set(id, {
    id, category, name, title, description, inputs: ['goal', 'brand colors'], sources: ['https://www.w3.org/TR/WCAG22/', 'https://m3.material.io/foundations/layout/applying-layout'],
    tokens: sections.reduce((n, s) => n + s.tokens, 180), sections, references: [{ id: `${id}/references/examples`, title: 'More examples', tokens: 1240 }], links, backlinks: [],
    text: `---\nname: ${name}\ndescription: ${description}\nbranch: ${category}\ninputs: [goal, brand colors]\nsources:\n  - https://www.w3.org/TR/WCAG22/\n---\n\n${sections.map((s) => `## ${s.title}\n${s.body}`).join('\n\n')}\n`,
    origin: 'builtin', baseChanged: false, issues: [],
  });
}
for (const d of docs.values()) for (const l of d.links) docs.get(l)?.backlinks.push(d.id);
export const categories = () => BRANCHES.map(([id, title, color]) => { const own = [...docs.values()].filter((d) => d.category === id); return { id, title, color, count: own.length, tokens: own.reduce((n, d) => n + d.tokens, 0) }; });
export const graph = (): Graph => ({
  center: { id: 'center', title: 'Singularity Brain' }, categories: categories().map(({ tokens: _t, ...c }) => c),
  nodes: [...docs.values()].flatMap((d) => [{ id: d.id, title: d.title, category: d.category, kind: 'skill' as const }, ...d.sections.map((s) => ({ id: s.id, title: s.title, category: d.category, kind: 'section' as const }))]),
  edges: [...docs.values()].flatMap((d) => [...d.links.map((to) => ({ from: d.id, to })), ...d.sections.map((s) => ({ from: d.id, to: s.id }))]),
});
