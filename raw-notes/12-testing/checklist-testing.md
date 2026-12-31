---
id: checklist-testing
title: "Checklist: Testing"
category: 12-testing
kind: checklist
tags: ["checklist"]
links: ["test-new-logic", "test-would-fail", "test-bug-first", "test-pyramid", "test-public-interface", "test-integration-boundaries", "query-by-role", "e2e-web-first", "no-sleep-in-tests", "e2e-critical-only", "isolated-tests", "no-external-in-tests", "never-weaken-tests", "no-tautological-tests"]
sources: []
---

- [ ] **Test in the same change** (`test-new-logic`): The diff contains tests.
- [ ] **A test must be able to fail** (`test-would-fail`): Invert a condition by hand.
- [ ] **Bug in a test first** (`test-bug-first`): In history the test was failing.
- [ ] **Many unit, few e2e** (`test-pyramid`): Run time and file ratio.
- [ ] **Test behavior, not internals** (`test-public-interface`): A refactor without behavior change does not turn tests red.
- [ ] **Integration tests at the seams** (`test-integration-boundaries`): Every seam has a test.
- [ ] **Find elements by role and name** (`query-by-role`): grep tests for CSS selectors.
- [ ] **Auto-retrying expectations** (`e2e-web-first`): The `no-floating-promises` lint rule.
- [ ] **No sleep in tests** (`no-sleep-in-tests`): grep `waitForTimeout|sleep`.
- [ ] **E2E for main scenarios** (`e2e-critical-only`): No e2e that repeats unit tests.
- [ ] **Tests do not depend on each other** (`isolated-tests`): Run one test alone and in random order.
- [ ] **Do not test other people's services** (`no-external-in-tests`): Run without internet.
- [ ] **Do not fix a test by removing the check** (`never-weaken-tests`): Test diff: are there fewer checks now.
- [ ] **A test does not repeat the implementation** (`no-tautological-tests`): The assert has no call to the logic under test.
