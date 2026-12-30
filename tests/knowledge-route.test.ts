import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { KnowledgeBase } from '../src/knowledge/base';

// Обычные формулировки задач: первым должен прийти нужный скилл, а не соседний.
const TASKS: [string, string][] = [
  ['plan the steps for adding PDF export before writing code', 'coordinator/plan-work'],
  ['the user asked for "a dashboard" and it is unclear what they want', 'shared/clarify-request'],
  ['the app crashes with an error when I open settings, fix the bug', 'shared/debug-failure'],
  ['add unit tests for the discount function', 'shared/write-tests'],
  ['I am about to report that the fix is done and passes', 'shared/verify-done'],
  ['review this pull request diff before merge', 'shared/review-code'],
  ['check the login and file upload for security holes', 'shared/security-review'],
  ['design a settings screen for the desktop app', 'shared/design-ui'],
  ['rewrite this email to customers so it does not sound like a machine', 'shared/write-plain-text'],
  ['find out from official docs whether this API version supports streaming', 'shared/research-question'],
  ['write a proposal document for moving to object storage', 'shared/write-document'],
  ['analyze this CSV of sales and tell me why revenue dropped', 'shared/analyze-data'],
  ['write a task message for a worker agent', 'coordinator/write-task-brief'],
  ['decide whether to split this work between several agents', 'coordinator/split-and-review'],
  ['build a website for a dental clinic company', 'official/company-site'],
  ['make a landing page that sells our SaaS product', 'commercial/landing-page'],
  ['design the first five minutes of a mobile game', 'entertainment/game-first-five-minutes'],
];

describe('route по всей поставке', () => {
  const base = KnowledgeBase.load(join(__dirname, '..', 'knowledge'), true);
  it.each(TASKS)('%s', (task, id) => {
    expect(base.route(task).skills[0]?.id).toBe(id);
  });
});
