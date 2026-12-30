---
id: checklist-layout
title: "Checklist: Layout"
category: 02-layout
kind: checklist
tags: ["checklist"]
links: ["spacing-scale", "proximity-grouping", "size-classes", "breakpoints", "container-queries", "reflow-320", "visual-hierarchy", "alignment-grid", "safe-areas", "no-card-soup", "no-centered-everything", "no-identical-feature-grid", "ref-landing", "ref-dashboard", "ref-navigation", "ref-pricing"]
sources: []
---

- [ ] **Spacing only from the scale** (`spacing-scale`): Search the CSS for spacing values outside the scale.
- [ ] **Related closer, unrelated farther** (`proximity-grouping`): Squint or blur the screenshot: groups must be distinguishable.
- [ ] **Lay out by window width class** (`size-classes`): Stretch the window from narrow to wide and watch whether the layout switches.
- [ ] **Put breakpoints where content breaks** (`breakpoints`): Drag the window slowly: no width where things are squashed or stretched.
- [ ] **Component adapts to its container** (`container-queries`): Put the component in a 300px column inside a wide window.
- [ ] **No horizontal scroll at 320px** (`reflow-320`): DevTools, width 320: `document.documentElement.scrollWidth <= 320`.
- [ ] **Three levels of importance at most** (`visual-hierarchy`): In 5 seconds an outsider names the main thing on screen.
- [ ] **Shared alignment lines** (`alignment-grid`): Draw vertical guides on a screenshot and count them.
- [ ] **Respect cutouts and system bars** (`safe-areas`): Check on a device or simulator with a cutout in both orientations.
- [ ] **Do not wrap everything in cards** (`no-card-soup`): Remove the border: if no meaning is lost, it was extra.
- [ ] **Do not center all text** (`no-centered-everything`): Is there centered text longer than three lines.
- [ ] **No grid of three identical "features"** (`no-identical-feature-grid`): If you change the product name and the block still fits, redo it.
- [ ] **Reference: landing page** (`ref-landing`): One filled button on the first screen; the product name cannot be swapped for another without rewriting.
- [ ] **Reference: dashboard** (`ref-dashboard`): Change is labeled with a word or sign, not color alone.
- [ ] **Reference: navigation** (`ref-navigation`): From the keyboard the skip link comes first.
- [ ] **Reference: pricing** (`ref-pricing`): One button is filled; cancellation and period are stated before payment.
