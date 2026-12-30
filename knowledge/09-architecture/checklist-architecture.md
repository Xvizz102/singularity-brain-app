---
id: checklist-architecture
title: "Checklist: Code architecture"
category: 09-architecture
kind: checklist
tags: ["checklist"]
links: ["ts-strict", "ts-indexed-access", "no-any", "named-exports", "small-changes", "review-looks-for", "no-speculative-abstractions", "comments-why", "no-narrating-comments", "no-dead-code", "no-swallowed-errors", "no-fake-fallback", "no-invented-api", "config-in-env", "module-boundaries", "validate-input-boundary", "consistent-style"]
sources: []
---

- [ ] **TypeScript in strict mode** (`ts-strict`): `npx tsc --showConfig | grep strict`.
- [ ] **Enable noUncheckedIndexedAccess** (`ts-indexed-access`): The flag is in tsconfig.
- [ ] **Do not silence types with any, as, ts-ignore** (`no-any`): `grep -rnE ": any|as any|@ts-ignore" src`.
- [ ] **Named exports and const** (`named-exports`): ESLint `no-var`, `prefer-const`, `import/no-default-export`.
- [ ] **Small self-contained diff** (`small-changes`): `git diff --stat`.
- [ ] **Review against a list** (`review-looks-for`): Every item has an answer.
- [ ] **Do not build for the future** (`no-speculative-abstractions`): An interface has fewer than two implementations and no test double: remove it.
- [ ] **A comment explains why** (`comments-why`): Delete the comment: was anything lost.
- [ ] **No agent narration comments** (`no-narrating-comments`): grep for `FIXED|Updated|Now we`.
- [ ] **Leave no dead code** (`no-dead-code`): `knip` or `ts-prune`, lint unused.
- [ ] **Do not swallow errors** (`no-swallowed-errors`): ESLint `no-empty`, search for empty catch blocks.
- [ ] **Do not replace a failure with made-up data** (`no-fake-fallback`): Turn the network off.
- [ ] **Do not write APIs from memory** (`no-invented-api`): `tsc` and one real run.
- [ ] **Config outside the code** (`config-in-env`): grep for `http://`, `key`, `password`.
- [ ] **Logic separate from UI and I/O** (`module-boundaries`): Can the rule be tested without rendering.
- [ ] **Parse data at the boundary** (`validate-input-boundary`): Send garbage into every input.
- [ ] **The linter sets the style** (`consistent-style`): The diff contains only meaningful lines.
