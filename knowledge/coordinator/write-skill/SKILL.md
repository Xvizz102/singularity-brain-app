---
id: coordinator/write-skill
name: write-skill
description: Writes a new skill for the knowledge base and checks that it actually improves the model that will use it. Use when a task keeps coming back and a weaker model gets it wrong.
branch: coordinator
outputs: [new skill, skill file, SKILL.md]
inputs: [the kind of task, two or three real orders with what the client would reject, which model will use the skill]
tokens: 1400
sources:
  - https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
---

# Write a skill

## Use when / Do not use when
Use when a model fails a recurring kind of task and you can show the failure.
Do not use for a task the model already passes: in our runs a small model passed every test on code from a clear description without any skill.

## Inputs
Real orders, the answers the model gave without a skill, and what was wrong in each. Without a shown failure there is nothing to write.

## Stop reading
Steps are enough to write. Run Done when before you propose the skill.

## Steps
1. Run the task without a skill first, three times. List what fails. No failure means no skill.
2. Sort the failures. Missing knowledge or a house convention: a skill can fix it. Sums, dates, counting: a script checks only what the model already listed. Not thinking of what an expert would think of: text rarely fixes it, use a stronger model.
3. Write `description` and `outputs` as the client would name the thing ("recall email", "handover"). Search uses these words.
4. Body: only what closes a listed failure. Order: inputs and which source wins when two disagree; steps; decisions; do-not; one short example of the hard step; Done when.
5. State what to include with the reason. Do not add rules that compress ("85% of the limit", "one line each") unless length was a listed failure: ours made answers drop explanations.
6. Test on orders you did not see while writing, written by someone who has not seen the skill, with criteria fixed before the runs. Compare blind, each pair twice with the order swapped.
7. Delete every part whose removal does not change the result.

## Decisions
- A skill that does not beat no-skill on fresh orders is not saved.
- Route the task to a stronger model when the failures are reasoning, not knowledge.
- A wrong skill is worse than none: if the match is unsure, give the model the names and let it choose.

## Do not
- Do not tune the skill on the orders you test it with.
- Do not judge by your own reading of one answer.
- Do not promise that a skill lifts a small model to a large one: our five rounds did not show it.
- Do not paste general advice the model already follows.

## Example
Failure seen in 3 of 3 runs: "the team wished to mention a discount, and it went into a safety recall."
Skill line that addresses it: "Marketing offers and vendor mentions are not facts for the reader. Leave them out of a safety notice."
Not addressed by text, send to a stronger model: a date deadline that follows from three separate rules.

## Done when
- [ ] Each rule in the skill points at a failure you saw.
- [ ] Fresh orders, blind pairs: with the skill beats without it in most pairs.
- [ ] Body under 2500 tokens and `npm run validate:knowledge` passes.
