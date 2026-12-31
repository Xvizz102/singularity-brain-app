import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { askSentences, outputScore } from '../src/knowledge/ask';
import { KnowledgeBase } from '../src/knowledge/base';

const base = KnowledgeBase.load(join(__dirname, '../knowledge'), true);
const orders = JSON.parse(readFileSync(join(__dirname, 'fixtures/route-orders.json'), 'utf8')) as { task: string; skill: string | null }[];

describe('route на длинных заказах', () => {
  it.each(orders.map((o) => [o.task.slice(0, 60), o] as const))('%s', (_title, { task, skill }) => {
    expect(base.route(task).skills[0]?.id ?? null).toBe(skill);
  });

  it('берёт просьбу, а не цитаты из материала', () => {
    const ask = askSentences("Here are my notes.\nSales: 'Please write it is fine.'\nTurn them into a handover for Morag.");
    expect(ask).toEqual(['Turn them into a handover for Morag.']);
  });

  it('название результата находится с чужими словами между частями', () => {
    expect(outputScore(['recall email'], ['We need the recall notice email.']).hits).toEqual(['recall email']);
    expect(outputScore(['recall email'], ['Recall what I said.', 'Send an email.']).score).toBe(0);
  });
});
