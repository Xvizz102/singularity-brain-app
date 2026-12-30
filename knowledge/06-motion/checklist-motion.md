---
id: checklist-motion
title: "Checklist: Motion"
category: 06-motion
kind: checklist
tags: ["checklist"]
links: ["reduced-motion", "animate-transform-opacity", "css-over-js", "short-durations", "motion-purpose", "no-autoplay-motion", "flash-limit", "no-fade-everything", "no-scroll-hijack", "no-layout-animation"]
sources: []
---

- [ ] **Respect prefers-reduced-motion** (`reduced-motion`): Turn on "Reduce motion" in the OS.
- [ ] **Animate transform and opacity** (`animate-transform-opacity`): Performance panel: no Layout on every frame.
- [ ] **CSS animations first** (`css-over-js`): Search for `setInterval` next to `style`.
- [ ] **Interface transitions 150-300 ms** (`short-durations`): Open and close 10 times in a row: it does not annoy.
- [ ] **Motion explains a change** (`motion-purpose`): For every animation name what it communicates.
- [ ] **No endless motion without pause** (`no-autoplay-motion`): Wait 5 seconds: is there a control.
- [ ] **No flashing more than 3 times a second** (`flash-limit`): Record video and count the flash frames.
- [ ] **Do not animate everything in on scroll** (`no-fade-everything`): Scroll the page fast: you wait for nothing.
- [ ] **Do not hijack scroll** (`no-scroll-hijack`): PageDown, space and touchpad work as everywhere.
- [ ] **Do not move layout on hover** (`no-layout-animation`): Hover with the mouse: neighbors stay still.
