---
id: checklist-performance
title: "Checklist: Performance"
category: 11-performance
kind: checklist
tags: ["checklist"]
links: ["lcp-25", "inp-200", "cls-01", "cls-reserve-space", "lcp-image-priority", "lazy-below-fold", "long-tasks", "less-js", "performance-budget", "measure-p75", "paginate-lists", "no-n-plus-one", "ref-loading"]
sources: []
---

- [ ] **LCP at most 2.5 s** (`lcp-25`): PageSpeed Insights, field data.
- [ ] **INP at most 200 ms** (`inp-200`): web-vitals `onINP` in production.
- [ ] **CLS at most 0.1** (`cls-01`): DevTools, Layout shifts.
- [ ] **Reserve space** (`cls-reserve-space`): Slow network, watch for jumps.
- [ ] **Load the LCP image first** (`lcp-image-priority`): Waterfall: the hero starts immediately.
- [ ] **Lazy only below the first screen** (`lazy-below-fold`): Network on open without scrolling.
- [ ] **Split tasks longer than 50 ms** (`long-tasks`): Performance panel, red long tasks.
- [ ] **Less JavaScript at startup** (`less-js`): Coverage in DevTools.
- [ ] **Budget in CI** (`performance-budget`): CI shows the bundle size.
- [ ] **Measure on real users** (`measure-p75`): There is a p75 dashboard.
- [ ] **Big lists in pages** (`paginate-lists`): Seed 100,000 records.
- [ ] **No queries in a loop** (`no-n-plus-one`): Turn on the SQL log and count.
- [ ] **Reference: screen loading** (`ref-loading`): Replacing placeholders does not shift the layout.
