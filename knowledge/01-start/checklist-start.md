---
id: checklist-start
title: "Checklist: Getting started"
category: 01-start
kind: checklist
tags: ["checklist"]
links: ["define-user-and-task", "one-primary-action", "acceptance-criteria-first", "real-content-first", "mobile-first-scope", "reuse-before-build", "no-lorem-ipsum", "no-fake-social-proof", "no-feature-creep", "ref-base-tokens"]
sources: []
---

- [ ] **Name the user and their main task first** (`define-user-and-task`): The task description has a role, an action and a measurable success sign.
- [ ] **One primary action per screen** (`one-primary-action`): Count primary buttons on the first screen: one at most.
- [ ] **Define done criteria before code** (`acceptance-criteria-first`): Every criterion can be run or seen.
- [ ] **Design with real data** (`real-content-first`): Plug in the empty, single and maximum sets and the longest string.
- [ ] **Start with the narrow screen** (`mobile-first-scope`): Open at 320px: no horizontal scroll, no clipped actions.
- [ ] **Reuse existing before building your own** (`reuse-before-build`): Every new component has a reason why the existing one did not fit.
- [ ] **Leave no lorem ipsum or placeholders** (`no-lorem-ipsum`): `grep -riE "lorem|href=\"#\"|Feature [0-9]" src`.
- [ ] **Do not invent reviews or numbers** (`no-fake-social-proof`): Every number and quote has a source you can show.
- [ ] **Do not add what was not asked** (`no-feature-creep`): Every element of the diff is explained by words from the task.
- [ ] **Reference: base interface tokens** (`ref-base-tokens`): Components have no raw hex, only `var(--...)`.
