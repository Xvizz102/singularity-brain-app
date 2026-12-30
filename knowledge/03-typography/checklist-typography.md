---
id: checklist-typography
title: "Checklist: Typography"
category: 03-typography
kind: checklist
tags: ["checklist"]
links: ["type-scale", "body-size-16", "min-text-size", "relative-units", "fluid-type-clamp", "line-height", "text-spacing", "no-fixed-height-text", "line-length", "two-fonts-max", "font-loading", "tabular-numbers", "sentence-case"]
sources: []
---

- [ ] **A scale of 4-6 sizes** (`type-scale`): Collect the unique computed font-size values.
- [ ] **Body text 16px or larger** (`body-size-16`): Computed size of `p` and `input`.
- [ ] **Never below the platform minimum** (`min-text-size`): Check the smallest text on a real device.
- [ ] **Font sizes in rem** (`relative-units`): Double the browser font size: nothing is clipped.
- [ ] **clamp() for text: MAX at most 2.5 MIN** (`fluid-type-clamp`): MAX / MIN ≤ 2.5, and at 200% zoom text doubles.
- [ ] **Line height about 1.5 in body text** (`line-height`): Force 1.5: blocks do not overlap.
- [ ] **Withstand user text spacing** (`text-spacing`): Apply a text spacing bookmarklet and page through the screens.
- [ ] **Do not fix the height of text blocks** (`no-fixed-height-text`): 200% zoom and the longest translation.
- [ ] **Line of 45-75 characters** (`line-length`): Count the characters per line on a wide screen.
- [ ] **No more than two typefaces** (`two-fonts-max`): Count font requests in the Network tab.
- [ ] **Fonts in WOFF2 with font-display** (`font-loading`): Throttling in DevTools: text is visible immediately.
- [ ] **Tabular figures in tables and counters** (`tabular-numbers`): Change 111 to 888: the width is the same.
- [ ] **Sentence case in buttons and headings** (`sentence-case`): Search for `text-transform: uppercase` on long labels.
