---
id: coordinator/write-task-brief
name: write-task-brief
description: Writes the task message a coordinator sends to a worker agent so that a small model can finish it without asking anything. Use before every spawn_thread or spawn_agent call.
branch: coordinator
outputs: [task brief, message to the worker, brief for the agent, message you will send to the worker]
inputs: [the user's request in their words, what you already know about the project, the folder or files involved]
tokens: 1755
sources:
  - https://www.anthropic.com/engineering/multi-agent-research-system
  - https://www.anthropic.com/engineering/building-effective-agents
---

# Write a task brief

## Use when / Do not use when
Use when you are about to hand work to another agent.
Do not use to decide whether to split the work at all: read `coordinator/split-and-review` first. Do not use for a question you can answer yourself in under three tool calls.

## Inputs
You need: what the user wants to have at the end, where it goes, and what must not change. If the user did not say, assume: change only the files the task names, keep the existing stack, write text in the language of the existing product. Ask the user only when two readings lead to different deliverables.

## Stop reading
The template in Steps is enough to write a brief. Then call `route` once with the worker's task to get skill ids. Do not read those skills yourself; you pass their ids and section names to the worker.

## Steps
1. Restate the goal as one sentence that names the artifact and its user. Bad: "Improve onboarding." Good: "A new player gets their first reward within 60 seconds of joining the game."
2. Get skill ids: `route("<the worker's task in English>")`. Keep at most 2 skills.
3. Choose sections. A worker that builds needs `steps`, `decisions`, `do-not`, `done-when`. A worker that reviews needs `do-not`, `done-when`.
4. Write the brief with exactly these nine headings. The worker sees nothing of your conversation, so every fact it needs goes in.
   - **Goal**: the sentence from step 1.
   - **Context**: who it is for, what exists, what was tried, decisions already made. Paste exact names, versions, texts.
   - **Skill ids and sections**: e.g. `commercial/landing-page: steps, do-not, done-when`.
   - **Files owned**: paths the worker may change. Everything else is read-only.
   - **Constraints**: stack, size, language, forbidden tools or libraries.
   - **Output format**: what to return and how long, e.g. "list of changed files, then 3 lines: what works, what does not, what you assumed".
   - **Done when**: 3 to 7 checks. Each is a command, a number or something a person can see.
   - **Stop conditions**: when to quit and report instead of improvising: missing file, a check fails twice for the same reason, the work needs a file outside Files owned, an action that cannot be undone.
   - **Budget**: maximum tool calls. 10 for a lookup, 30 for one feature, 60 for a multi-file change (heuristic).
5. Choose the model (heuristic):
   - smallest model: the brief has a skill, named files and checkable results;
   - middle model: several files that must agree with each other, or debugging;
   - largest model: the goal is still unclear, architecture, visual design judgment, security review.
6. Reread the brief as someone who has never seen the project. Every word like "it", "the page", "as before" must be replaced by a name.

## Decisions
- If you cannot write a checkable Done when, the task is not ready: ask the user one question, or do a short lookup first.
- If two workers would edit the same file, give the file to one of them or run them one after the other.
- If no skill matches, say so in the brief and put your own 3 to 5 rules under Constraints.
- If the task is research, also name the sources to use and the sources to ignore.

## Do not
- Do not forward the user's message as the task. It assumes context the worker lacks.
- Do not write "research X" or "look into Y". Vague briefs make workers repeat each other's work and leave gaps (Anthropic saw exactly this with their research agents).
- Do not say "follow best practices". Name the skill section or the rule.
- Do not paste a whole skill into the brief. The id and section names cost a fraction of the tokens.
- Do not leave out what is already decided. The worker will decide it again, differently.

## Example
User said: "the signup page is bad, fix it".
```
Goal: The signup page of the Acme booking app gets an email and password account created on the first try on a 360 px wide phone.
Context: React 18 app. Page: src/pages/Signup.tsx. Users are salon owners, not technical. Support reports: people do not see why the button is disabled. API: POST /api/signup returns 400 {field, message}. Keep the current colors.
Skill ids and sections: commercial/landing-page: steps, do-not, done-when
Files owned: src/pages/Signup.tsx, src/pages/Signup.css, tests/signup.test.tsx
Constraints: no new dependencies. UI text in English.
Output format: changed files, then what you fixed, what you could not, what you assumed. Under 150 words.
Done when: `npm test signup` passes; every API error appears next to its field; the button is never disabled without a visible reason; no horizontal scroll at 360 px.
Stop conditions: the API shape differs from the above; a fix needs changes under src/api; the same test fails twice.
Budget: 30 tool calls.
```

## Done when
- [ ] The nine headings are present and none says "TBD".
- [ ] A person who never saw the chat could do the task from the brief alone.
- [ ] Each Done when line can be answered yes or no.
- [ ] Files owned lists real paths and overlaps no other running worker.
- [ ] Skills are given as id plus sections, not pasted.
