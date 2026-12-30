import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export const skillText = (branch: string, name: string, description: string, extra = '') => `---
id: ${branch}/${name}
name: ${name}
description: ${description}
branch: ${branch}
inputs: [company name]
sources:
  - https://example.com/a
---

# ${name}

## Use when / Do not use when
Use it. ${extra}

## Inputs
Name.

## Stop reading
Steps are enough.

## Steps
1. ${'Do the thing with an exact number 16. '.repeat(70)}

## Decisions
If in doubt, ask.

## Do not
Do not guess.

## Example
Example text.

## Done when
- [ ] It works.
`;

/** Две ветки по скиллу. */
export function tree(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'kt-'));
  const all = {
    'INDEX.md': '# Tree\n- `official` sites\n- `entertainment` games',
    'official/INDEX.md': '- company website → `official/company-site`',
    'official/company-site/SKILL.md': skillText('official', 'company-site', 'Builds the website of a company'),
    'entertainment/INDEX.md': '- first minutes of a game → `entertainment/game-start`',
    'entertainment/game-start/SKILL.md': skillText('entertainment', 'game-start', 'Designs the tutorial and first minutes of a game'),
    ...files,
  };
  for (const [path, text] of Object.entries(all)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}
