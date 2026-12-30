---
id: shared/verify-done
name: verify-done
description: Checks that each claim in a report is backed by fresh output. Use before saying anything works, passes, is fixed or is finished, including when another agent reports success.
branch: shared
inputs: [the original request, the changes made]
tokens: 1135
sources:
  - https://github.com/obra/superpowers/blob/522986dabe61efd8bee711a6ffe30df679cf6195/skills/verification-before-completion/SKILL.md
---

# Verify before saying it is done

## Use when / Do not use when
Use right before reporting a result. To judge someone's code quality, use `shared/review-code`.

## Inputs
- The request as written.
- The diff or files produced.

## Stop reading
This file is enough.

## Steps
1. Reread the request and list every requirement as a line.
2. For each line name the proof: a command, a file, a screenshot, a source.
3. Run the proofs now, after the last change. Read the whole output and the exit code.
4. Look at the diff: nothing unrelated, no debug output, no secrets, no disabled tests.
5. Report each line as done with proof, not done with the reason, or not checked with the reason.

## Decisions
- "Tests pass" needs the test run: 0 failures. A passing linter is not a build, and a build is not a working feature.
- "Bug fixed" needs the original trigger run again, not only new tests.
- For anything visual, open it and look. Code that compiles can render a blank page.
- If another agent says it succeeded, check the diff and run the check yourself.
- If you cannot run a proof (no key, no device), say exactly that. Never imply it passed.
- If you changed anything after a check, that check is stale: run it again.

How to get proof by kind of work:
- Code: run the project's test, type check and build commands (read them from its config).
- A script or command: run it on real input and on empty input.
- A server or API: call it and read status and body.
- A screen: open it, click the changed control, take a screenshot.
- A document: reread it against the request; open every link you added.
- A config or migration: apply it to a copy, then read back the result.
- A regression test: undo the fix, see the test fail, restore the fix.

## Do not
- Do not write "should work", "probably fixed" or "looks good" as a result. They hide that nothing was run.
- Do not report only the successes. A failure you saw and did not mention makes the report false.
- Do not treat a stub or placeholder as finished: say it is a stub.

## Example
```
Done:       export to PDF. Ran the app, exported "Ünïcode notes.md", opened the file, text is correct.
Done:       tests. `npm test`: 214 passed, 0 failed (after the last edit).
Not done:   page numbers. The library needs a separate footer pass.
Not checked: macOS. I only have Linux.
```

Weak report and what it should have said:
```
Weak:  "I fixed the upload bug, everything should work now."
Full:  "Upload of a 0-byte file no longer crashes: reproduced before the fix, ran the same call after, got
        400 'file is empty'. npm test: 88 passed, 0 failed. Not checked: files over 2 GB, no space to make one."
```
Before sending, search your report for "should", "probably", "seems", "I believe". For each, either run the proof or say it is not checked.

When the proof is slow or costly, run the narrowest check that covers the change, say which one, and say what the full check would add.

Keep the proofs short in the report: the command, the count or status it printed, and nothing else. Offer the full log if asked. A reader should see at a glance what is done, what is not, and what nobody has checked.

## Done when
- Every requirement has one of the three statuses.
- Every "done" points to output produced after the last change.
