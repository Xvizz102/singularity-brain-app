---
id: coordinator/split-and-review
name: split-and-review
description: Decides whether a request should be done directly, by one worker or by several, splits it without overlap, and checks the result once. Use when a request has more than one part or before reporting a worker's result to the user.
branch: coordinator
outputs: [split this between agents, split the work, check each result, between agents]
inputs: [the request, the files or areas it touches, the token or time limit]
tokens: 1364
sources:
  - https://www.anthropic.com/engineering/multi-agent-research-system
  - https://www.anthropic.com/engineering/building-effective-agents
---

# Split work and check it

## Use when / Do not use when
Use when a request has several parts, or a worker has just reported back.
Do not use to write the worker's message: that is `coordinator/write-task-brief`.

## Inputs
The request and the list of files or areas it touches. If you do not know the files, look first (list and search), then decide. If no limit was given, assume the user wants the cheapest way that works.

## Stop reading
Use Steps 1 to 3 to decide the split. Come back for Steps 4 to 6 only when a worker reports.

## Steps
1. Count the parts that produce separate results and touch separate files.
2. Pick the shape:

| Situation | Shape |
|---|---|
| Answer or edit you can finish in about 5 tool calls | do it yourself |
| One feature, parts depend on each other | 1 worker |
| 2 to 4 independent parts, separate files | 1 worker per part, in parallel |
| Broad research with independent questions | 2 to 4 workers, each with its own question |

   Why so few: an agent uses about 4 times the tokens of a chat, a multi-agent system about 15 times. Most coding tasks have fewer parallel parts than research. Extra workers pay off only when the parts are truly independent and the result is worth the cost.
3. Before starting, write one line per worker: what it delivers and which files it owns. If two lines share a file or a decision, merge them. Shared types or interfaces are fixed first, by you or by one worker, before the others start.
4. When a worker reports, check once, against the brief's Done when:
   - run the named command yourself, or open the changed files; do not accept "tests pass" without output;
   - compare changed files with Files owned;
   - look for what the report skips: assumptions, TODOs, stubbed data, disabled tests.
5. Send back only what fails a Done when line or breaks something. Name the line, the evidence and the expected result: "Done when 3 fails: at 360 px the button is off screen (screenshot). It must be fully visible." Send one correction round. If it fails again, take over, give it to a larger model, or tell the user.
6. Report to the user: what now works, what does not, what was assumed. Keep their language.

## Decisions
- If a part needs the result of another, run them in sequence and paste the first result into the second brief.
- If workers would need your whole conversation to do well, do not split.
- If a mistake would cost money, data or trust (auth, payments, deletion), have a second agent review it even when Done when passes.
- If the worker went past its Files owned, keep the change only if you can explain why it was needed.
- If two review rounds give the same complaint, the brief is wrong: fix the brief.

## Do not
- Do not spawn a worker for a lookup. The brief costs more than the answer.
- Do not give two workers the same open question. They return the same findings and you pay twice.
- Do not rewrite a worker's result in your own style when it passes. Style changes are not defects.
- Do not poll a running worker. Wait for its report.
- Do not report success that you did not check.

## Example
Request: "Add dark mode and fix the slow product list."
```
Parts: (a) dark mode: src/styles/*, ThemeToggle.tsx; (b) slow list: ProductList.tsx, api/products.ts.
Shared file? ProductList.css is used by both -> give all CSS to (a); (b) may not touch CSS.
Shape: 2 workers in parallel.
Review (b): report says "list is fast now". Done when: "first 50 rows render under 200 ms with 5,000 items".
No measurement in the report -> send back: "Done when 1 has no evidence. Add the measurement and paste its output."
```

## Done when
- [ ] Each worker has one deliverable and its own files.
- [ ] No two running workers can edit the same file.
- [ ] Every Done when line was checked by you, with output or a file you opened.
- [ ] At most one correction round per worker before escalating.
- [ ] The report to the user separates checked facts from assumptions.
