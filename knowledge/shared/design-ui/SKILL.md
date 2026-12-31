---
id: shared/design-ui
name: design-ui
description: Designs and builds a screen that fits its subject, works with keyboard and phone, and does not look like a generic template. Use for any new or reworked page, panel or component.
branch: shared
inputs: [who uses the screen, their main job on it, existing styles]
tokens: 1228
sources:
  - https://github.com/anthropics/skills/blob/719bc4d770751e89b8937629f83a2f87bcdef070/skills/frontend-design/SKILL.md
  - https://github.com/vercel-labs/web-interface-guidelines/blob/434b7f91364665f2f733b310ec54809bf8f37937/command.md
---

# Design an interface screen

## Use when / Do not use when
Use for app screens and components. For a company site use `official/company-site`; for a selling page use `commercial/landing-page`.

## Inputs
- User and the one job this screen does. If unknown, propose it in a line.
- Existing colours, fonts, components. If the project has them, reuse them; do not invent a second system.

## Stop reading
This file is enough.

## Steps
1. Write the content first with real words and realistic data, including a very long name and an empty list.
2. Rank it: the one thing seen first, the one main action.
3. Plan tokens: 4-6 colours, one or two typefaces, a type scale, a spacing scale (4, 8, 12, 16, 24, 32, 48).
4. Sketch the layout in a few lines of ASCII and compare two options.
5. Check the plan: would you have produced the same for any other product? If yes, take something from this subject instead.
6. Build. Semantic elements first: `button` for actions, `a` for navigation, `label` for inputs.
7. Add states: empty, loading, error, long text, disabled.
8. Screenshot at 360 px and 1440 px wide and look. Fix, then screenshot again.

## Decisions
- Text contrast at least 4.5:1, large text and control borders 3:1. Touch targets at least 44 by 44 px.
- Line length under 80 characters. Body text 16 px or more.
- Animate only `transform` and `opacity`, and stop under `prefers-reduced-motion`.
- Destructive action: confirm it or offer undo.
- Over about 50 rows: virtualize the list.
- Error text says what happened and what to do. Buttons name the result: "Save changes", not "Submit".
- If the brief names a look, follow it even if it is a common one.
- Forms: one column, label above the field, the right `type` so phones show the right keyboard, errors next to the field, focus on the first error, typed values kept after a failed submit.
- Lists: decide sort order and what a row does when clicked.
- Anything over 1 second shows progress; anything that saved says so.
- Colour never carries meaning alone: add a word or a shape.
- Dark theme: set `color-scheme`, check contrast again, do not just invert.

## Do not
- Do not remove the focus outline without a visible replacement: keyboard users get lost.
- Do not block paste in inputs.
- Do not reach for the default kit (identical rounded cards, gradient washes, an all-caps label above every heading, a fade-in on every section). It reads as generated.
- Do not use placeholder text as the only label: it vanishes on typing.
- Do not add a second bold element. One thing stands out, the rest stays quiet.

## Example
```
Screen: warehouse packing list.  Job: pack the oldest order now.
[ 12 waiting · oldest 41 min ]
| #1042  3 items   41 min   [Mark packed] |   <- oldest, large, only filled button
| #1043  1 item    12 min   [Mark packed] |
Empty:  "Nothing to pack. New paid orders appear here."
Error:  "Orders did not load. Check the network and press Retry."  [Retry]
```

Token plan to write before code:
```
colours: bg #FFFFFF, text #16181D, muted #5B6270, line #D9DCE1, action #1F5FD1, danger #B3261E
type:    system-ui; 14 / 16 / 20 / 28; weights 400 and 600
space:   4 8 12 16 24 32 48
```
These values are an example, not a house style: take colours from the product, then check each text pair for contrast. Use only listed values in the code; a new one-off value means the plan was missing something, so add it to the plan.

## Done when
- Tab reaches every control in order with a visible focus.
- No horizontal scroll at 360 px.
- All five states exist and were looked at.
