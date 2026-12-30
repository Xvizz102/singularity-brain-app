---
id: shared/clarify-request
name: clarify-request
description: Finds out what the person actually wants before anything is built, by asking a few questions with a proposed answer attached. Use when the request is unclear, when you are not sure what the user wants, or when audience, purpose or success test is missing.
branch: shared
inputs: [the request as written, project context]
tokens: 1266
sources:
  - https://github.com/addyosmani/agent-skills/blob/abeb209c43eb9fff62ab078d48c16d8d11d6257c/skills/interview-me/SKILL.md
  - https://github.com/mattpocock/skills/blob/558baad362af1352fb24c7998d758ba15ed8d581/skills/productivity/grilling/SKILL.md
  - https://github.com/obra/superpowers/blob/522986dabe61efd8bee711a6ffe30df679cf6195/skills/brainstorming/SKILL.md
---

# Clarify a vague request

## Use when / Do not use when
Use when two reasonable readings of the request lead to different work. Do not use for a clear mechanical task (rename, typo, "run the tests"), when the person asked for speed, or when nobody can answer (scheduled run): then state your assumption and go on with the reversible part.

## Inputs
- The request, word for word.
- Whatever the project already shows. Read it first.

## Stop reading
This file is enough.

## Steps
1. Look up every fact you can find yourself: files, config, existing screens, earlier messages. Facts are your job. Choices belong to the person.
2. Write your best guess of the request in one sentence.
3. Check what is missing: who it is for, why now, what counts as success, the binding constraint, what is out of scope.
4. Ask the question whose answer changes the most. Attach your recommended answer and word it so that "yes" accepts it.
5. After each answer, update the guess. Ask the next question only if its answer would still change what you do.
6. Restate and wait for a yes:
```
Outcome:      <what exists afterwards>
For whom:     <who uses it>
Success:      <how we check it>
Constraint:   <the limit that matters>
Not doing:    <what is left out>
```

## Decisions
- If a question depends on the answer to another, ask them one at a time. Independent small questions may go together, three at most.
- If the person says "you decide", decide, say what you chose in one line, and continue.
- If the answer is a buzzword ("modern", "scalable", "like everyone does it"), ask for one concrete example of good.
- If there are two or three real approaches, show them with one trade-off each and name the one you recommend.
- If a wrong guess is cheap to undo, do not ask: proceed and say what you assumed.
- If the person describes a solution ("add a button that emails the report"), ask once what problem it solves. Keep their solution if it still fits.
- If two goals pull apart (quick or thorough, simple or flexible), name the two and ask which wins.
- If answers contradict each other, quote both and ask which holds. Do not pick silently.
- If the request is large, settle the first slice that is useful on its own and list the rest under "Not doing".

## Do not
- Do not send a list of ten questions. People skim it and answer the easy ones.
- Do not ask what you could have read. It costs the person time and shows you did not look.
- Do not ask open questions with no proposal ("what do you want it to look like?"). Correcting a guess is far easier than inventing an answer.
- Do not start building while a choice that changes the result is open.

## Example
Request: "make me a dashboard".
```
I read the repo: it stores orders in SQLite, there is no admin screen.
Q1. Is this for you, to see each morning whether yesterday's orders look normal?
    I assume yes: one screen, today against the same weekday last week.
> "no, the warehouse needs to know what to pack"
Q2. Then it is a packing list, not charts: open orders, oldest first, with a "packed" button. Right?
> "yes"
Outcome: a list of unpacked orders.  For whom: warehouse staff on a tablet.
Success: every paid order appears within a minute.  Constraint: no new server.
Not doing: charts, sales figures.
```
The first guess was wrong, and it cost one message.

Second example, where asking would be noise: "the export button does nothing, fix it". The goal, the user and the success test are all there. Open the code and fix it.

## Done when
- The person confirmed the five-line restatement, or you stated your assumptions in writing.
- Every question you asked changed or confirmed something in the result.
