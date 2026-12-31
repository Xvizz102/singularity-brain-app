---
id: shared/write-tests
name: write-tests
description: Adds tests that prove a behaviour and break when it breaks, writing them before the code where possible. Use when implementing a feature, fixing a bug, or covering untested code.
branch: shared
inputs: [behaviour to prove, test runner of the project]
tokens: 1145
sources:
  - https://github.com/obra/superpowers/blob/522986dabe61efd8bee711a6ffe30df679cf6195/skills/test-driven-development/SKILL.md
  - https://github.com/google/eng-practices/blob/3bb3ec25b3b0199f4940b1aa75f0ac5c5753301c/review/reviewer/looking-for.md
---

# Write tests that can fail

## Use when / Do not use when
Use for behaviour that code must keep. Skip for throwaway prototypes, generated code and pure configuration. For finding why something fails, use `shared/debug-failure` first.

## Inputs
- The behaviour in words: input, expected output, error cases.
- The project's test command and the style of its existing tests. Do not add a new test framework.

## Stop reading
This file is enough.

## Steps
1. List cases: the normal one, empty, the largest, invalid, and the one that broke before.
2. Write one test for one behaviour. Name it as a sentence: "rejects an expired token".
3. Run it. It must fail because the behaviour is missing, not because of a typo or a bad import.
4. Write the least code that passes it. Run again.
5. Clean up names and duplication while tests stay green. Then the next case.
6. Finish by running the whole project suite, not only your file.

## Decisions
- If the code already exists: write the test, then break the code on purpose (change a condition), see the test fail, restore.
- If the test passes on first run, it proves nothing yet. Fix the test or confirm by breaking the code.
- If you need many mocks, the unit is too tangled: pass the dependency in, or test one level higher.
- Mock only what is slow, random or outside your control (network, clock, payment). Never the thing under test.
- If the exact answer is unknown (ranking, maths), test a relation: sorting twice changes nothing, adding an item never lowers the total.
- A test that sometimes fails is a bug: remove its dependence on time, order or shared state.
- Choose the level by where the bug would live: pure logic gets a unit test; wiring between parts (database, files, IPC, HTTP) gets an integration test with the real thing in a temporary folder; only a few main user paths get end-to-end tests.
- For a bug fix, the first test reproduces the report with the reporter's own values.
- For errors, assert which error, not only that something threw: a typo throws too.
- Each test builds its own data and cleans up. Running tests in any order gives the same result.

## Do not
- Do not assert only that a mock was called: the real result can be wrong and the test stays green.
- Do not copy the implementation's formula into the expected value: both will be wrong together. Write the number.
- Do not skip, delete or loosen a failing test to get green. Report it.
- Do not wait with fixed sleeps; wait for the condition.

## Example
```ts
test('retries a failing call three times, then returns its result', async () => {
  let calls = 0;
  const flaky = async () => { if (++calls < 3) throw new Error('busy'); return 'ok'; };
  await expect(retry(flaky, 3)).resolves.toBe('ok');
  expect(calls).toBe(3);
});

test('gives the last error when every try fails', async () => {
  await expect(retry(async () => { throw new Error('down'); }, 3)).rejects.toThrow('down');
});
```
Real function, real counting, one behaviour each, and the failure path is covered.

Name what you did not cover (for example a real payment provider), so nobody reads green as more than it is.

## Done when
- Every listed case has a test.
- Each test was seen failing once for the right reason.
- The full suite command exits 0; any failure you did not cause is named in your report.
