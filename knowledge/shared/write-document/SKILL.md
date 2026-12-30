---
id: shared/write-document
name: write-document
description: Produces a proposal, spec, decision record or guide that a reader without your context can act on. Use when asked for a written document rather than a short message.
branch: shared
inputs: [reader, what they should decide or do, raw material, template if any]
tokens: 1120
sources:
  - https://github.com/anthropics/skills/blob/719bc4d770751e89b8937629f83a2f87bcdef070/skills/doc-coauthoring/SKILL.md
---

# Write a document a reader can use

## Use when / Do not use when
Use for documents that are kept or passed around. For a short message use `shared/write-plain-text`.

## Inputs
- Reader, the action expected from them, constraints, existing template. Ask for what is missing, at most five short questions.

## Stop reading
This file is enough.

## Steps
1. Collect everything first, unsorted: background, decisions, rejected options, limits, people's concerns.
2. Fix the outline: 3-5 sections. A decision record: decision needed, recommendation, options with cost, risks, next action.
3. Draft the hardest section first, usually the proposal. Write the summary last and place it first.
4. For each section: list candidate points, keep the ones the reader needs, then write.
5. Define each term once. Give numbers with units and dates.
6. Cold read: give only the document to a reader with no context (a fresh agent is fine) and ask: what is being asked, why, what happens next. Fix every wrong or missing answer.
7. Cut what did not serve any of those questions.

## Decisions
- Reader decides something: open with the recommendation.
- Reader performs steps: numbered steps with the expected result of each.
- Something is unknown: write "open question", who can answer and by when.
- Changing an existing document: edit the affected parts, do not rewrite the whole.
- Guide: state what the reader has before starting and how they know it worked; add the three failures people actually hit.
- Spec: goals, non-goals, behaviour including errors and empty cases, how it is accepted.
- Report on an incident: what happened with times, impact, cause, fix, what stops a repeat. No blame on people.
- Aim for one page; move evidence to an appendix.
- Headings say the finding ("Disk is full in four months"), not the topic ("Storage").

## Do not
- Do not narrate how you arrived there. The reader needs the result.
- Do not hide the cost or risk of the recommended option; it will come up later and damage trust.
- Do not fill template sections with nothing to say; delete them or write "none".

## Example
```
# Move images to object storage
Decision needed by 12 March: approve 2 days of work.
Recommendation: move them. The disk is 85% full and grows 4% a month (full in about 4 months).
Option A, bigger disk: 1 hour, same problem next year.
Option B, object storage: 2 days, roughly linear cost, needs a migration script.
Risk: old links break if the redirect is missed. Check: crawl the site after the move.
Next: Ana writes the script; open question: monthly budget (Ivan).
```

Cold-read prompt to give a fresh reader, with the document and nothing else:
```
Read the document below. Answer only from it, and say "not stated" when it is not there.
1. What am I being asked to decide or do, and by when?
2. Why now, and what happens if nothing is done?
3. What does it cost and what can go wrong?
4. Which words or claims did you not understand or not believe?
```
Every "not stated" is a gap in the document. Every wrong answer is a sentence that misleads; fix that sentence, do not add a second one explaining it.

## Done when
- A cold reader states the request and the next action correctly.
- No undefined term, no "TBD" without an owner.
