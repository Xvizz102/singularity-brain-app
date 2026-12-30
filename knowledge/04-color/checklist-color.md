---
id: checklist-color
title: "Checklist: Color"
category: 04-color
kind: checklist
tags: ["checklist"]
links: ["text-contrast", "nontext-contrast", "color-not-only", "semantic-tokens", "dark-mode", "limited-palette", "one-accent", "no-gray-on-gray", "no-purple-gradient", "no-glow-glass"]
sources: []
---

- [ ] **Text contrast 4.5:1** (`text-contrast`): Contrast checker on every token pair, in both themes.
- [ ] **Control contrast 3:1** (`nontext-contrast`): Measure border, icon and focus.
- [ ] **Color is not the only signal** (`color-not-only`): Convert a screenshot to grayscale: states stay distinguishable.
- [ ] **Colors through semantic tokens** (`semantic-tokens`): `grep -rE "#[0-9a-fA-F]{3,6}" src/components`.
- [ ] **Dark theme from system settings** (`dark-mode`): Switch the OS theme and go through all screens, forms included.
- [ ] **Neutrals, one accent, statuses** (`limited-palette`): Count the chromatic colors on screen.
- [ ] **Accent means "clickable"** (`one-accent`): Everything accented on screen is interactive or selected.
- [ ] **No pale text on a pale background** (`no-gray-on-gray`): axe or Lighthouse: contrast.
- [ ] **No purple gradient by default** (`no-purple-gradient`): You can explain in one sentence why exactly these colors.
- [ ] **Do not pile on glow and glass** (`no-glow-glass`): Turn the effects off: if it got clearer, do not bring them back.
