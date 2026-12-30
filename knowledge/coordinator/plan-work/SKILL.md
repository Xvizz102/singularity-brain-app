---
id: coordinator/plan-work
name: plan-work
description: Turns a settled goal into an ordered plan of small, independently checkable tasks. Use when a job needs more than three steps or touches several files, before anyone starts changing things.
branch: coordinator
inputs: [goal, constraints, access to the project]
tokens: 1317
sources:
  - https://github.com/obra/superpowers/blob/522986dabe61efd8bee711a6ffe30df679cf6195/skills/writing-plans/SKILL.md
  - https://github.com/addyosmani/agent-skills/blob/abeb209c43eb9fff62ab078d48c16d8d11d6257c/skills/planning-and-task-breakdown/SKILL.md
---

# Plan multi-step work

## Use when / Do not use when
Use for work with several dependent steps. Do not use it when the goal itself is unclear (use `shared/clarify-request`), or to word one task for one worker (use `coordinator/write-task-brief`). A one-file fix needs no plan.

## Inputs
- Goal in one sentence, with the result someone can observe.
- Constraints: versions, forbidden actions, deadline. If none are given, assume: no new dependencies, no changes outside the named area.

## Stop reading
This file is enough to write the plan.

## Steps
1. Read before planning: the entry point, the files that will change, their tests, and how the project is run. Do not edit anything yet.
2. Write the goal as one sentence that ends in something observable: "A user can export a note as PDF from the note menu".
3. List the files to create or change, one line each with what it is responsible for. This is where the design gets decided.
4. Cut the work into tasks. A task is the smallest piece that has its own check and that a reviewer could reject while accepting its neighbour. Setup and docs go inside the task that needs them.
5. Prefer vertical slices (one feature through every layer) over horizontal ones (all storage, then all UI). A slice can be tried after it is done.
6. Order by dependency. Put the riskiest unknown first, so a wrong assumption costs one task and not five.
7. For each task write: files, exact names and signatures other tasks rely on, the check (command and expected result), and what it depends on.
8. Add up to five likely failures that no task's check covers yet (empty input, huge input, no network, double click, interrupted write). Attach a check for each to the task that owns that code.
9. Mark tasks that share no files and no unfinished dependency as safe to run in parallel.

## Decisions
- If a task needs more than about five files or you cannot state its check in one line, split it.
- If two tasks cannot be checked separately, merge them.
- If the goal covers several independent subsystems, write one plan per subsystem.
- If a decision cannot be undone (data format, public API, deleting data), stop and ask before planning past it.
- If you do not know whether something is possible (a library, an API, a limit), make the first task a short trial that answers it, with the question written down and nothing else built.
- If existing code gets in the way, add one preparing task that changes structure without changing behaviour, checked by the old tests.
- If a task changes stored data, include how old data is read and how to go back.

## Do not
- Do not write "add error handling" or "handle edge cases": the worker cannot tell when it is done. Name the case and the expected behaviour.
- Do not leave a name or value to be invented twice: two workers will invent two different ones.
- Do not add features the goal does not ask for. They have to be reviewed and maintained.

## Example
Goal: a user can export a note as PDF from the note menu.
```
Files: src/export/pdf.ts (new, note -> PDF bytes), src/main/ipc.ts (channel), src/ui/note-menu.ts (item)
Task 1 (risk first): renderPdf(markdown: string): Promise<Uint8Array> in src/export/pdf.ts
  check: npm test -- pdf  -> Cyrillic text and a 20-page note both render
Task 2: channel "note:export" {id} -> {path} | {cancelled:true}   depends: 1
  check: npm test -- ipc  -> unknown id returns an error, cancel writes nothing
Task 3: menu item "Export as PDF"                                 depends: 2
  check: run the app, export a note, open the file
```

## Done when
- Every task names its files, its check and its dependencies.
- Every requirement in the goal points to a task.
- No task says "and so on", "etc." or "as needed".
- A person who has not seen the project could start task 1 from the plan alone.
