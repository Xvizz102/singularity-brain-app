---
id: shared/debug-failure
name: debug-failure
description: Reproduces a bug, narrows it down and fixes the cause instead of the symptom. Use for any crash, failing test, wrong output, build error or slowdown, before proposing a fix.
branch: shared
inputs: [symptom, how to trigger it, access to code and logs]
tokens: 1199
sources:
  - https://github.com/obra/superpowers/blob/522986dabe61efd8bee711a6ffe30df679cf6195/skills/systematic-debugging/SKILL.md
  - https://github.com/mattpocock/skills/blob/558baad362af1352fb24c7998d758ba15ed8d581/skills/engineering/diagnosing-bugs/SKILL.md
---

# Debug a failure to its root cause

## Use when / Do not use when
Use when something behaves differently from what was expected. Do not use it to add a feature, or to review code that is not failing (use `shared/review-code`).

## Inputs
- The exact symptom: full error text or wrong value, and the expected one.
- Steps that trigger it. If missing, ask for them or for a log.

## Stop reading
This file is enough.

## Steps
1. Read the whole error and stack trace. Note the first line in the project's own code.
2. Build one command that fails on this bug and will pass once it is fixed: a test, a script, a curl call. Run it. Without it you are guessing.
3. Check what changed: recent commits, dependencies, config, data, environment.
4. Shrink the case: remove inputs and steps one at a time, rerunning the command, until removing anything else makes the failure disappear.
5. Write up to three causes, most likely first. Each with a prediction: "if X is the cause, changing Y removes the failure".
6. Test one at a time, changing one thing. Log at the boundaries between parts to see where good data turns bad. Tag temporary logs `[DBG]`.
7. Follow the bad value back to where it is created. Fix there.
8. Turn the small case into a test. Watch it fail without the fix and pass with it.
9. Rerun the original trigger and the test suite. Delete `[DBG]` lines.

Where to look, by symptom:
- Crash with a stack trace: the first frame in your code, then who passed it the bad value.
- Worked yesterday: `git log` since then; `git bisect run <your command>` finds the commit.
- Works on one machine only: compare versions, environment variables, paths, line endings, encoding, time zone.
- Slow: measure first (timer or profiler), then halve the path until the time is located. Do not optimise by reading.
- Wrong data: print it at each boundary (input, parse, store, load, display) and find the first wrong one.

## Decisions
- If it fails only sometimes, raise the rate first: loop it 100 times, run in parallel, add delays. Do not reason from a 1% failure.
- If something similar works elsewhere in the project, list every difference before deciding which matters.
- If three fixes have failed, stop. Report what you tried and question the design.
- If you cannot reproduce it, say so, list what you tried and ask for a log or access. Do not patch blind.
- If the cause is outside your code (network, third party), add a timeout or retry and a clear message, and record why.

## Do not
- Do not wrap the failing line in try/catch to silence it: the bad state moves further from its cause.
- Do not change several things at once: you will not know which one worked.
- Do not edit the test until it passes. The test was the only witness.
- Do not paste secrets from logs; write `<REDACTED>`.

## Example
Symptom: "total is 0.30000000000000004, expected 0.3".
```
Command:  node -e "import('./cart.js').then(m=>console.log(m.total([0.1,0.2])))"
Cause 1:  prices are floating point. Prediction: integers in cents give 30.
Test:     total([10,20]) === 30            -> passes, cause confirmed
Fix:      store cents as integers, format only for display (cart.js, format.js)
Regress:  expect(total([10,20])).toBe(30)  -> red before, green after
```

## Done when
- The command from step 2 passes, and failed before the fix.
- You can state the cause in one sentence that explains the symptom.
- The suite passes and no `[DBG]` line is left: `grep -rn "\[DBG\]" .` returns nothing.
