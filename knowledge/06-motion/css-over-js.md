---
id: css-over-js
title: "CSS animations first"
category: 06-motion
kind: do
tags: ["motion", "performance"]
links: ["animate-transform-opacity"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/CSS_JavaScript_animation_performance"]
---

## Rule
CSS transitions/animations; JS via `requestAnimationFrame` only for complex cases.

## Why
MDN advises this; rAF pauses in a background tab, setInterval does not.

## Good
`transition: opacity 150ms`.

## Bad
`setInterval` moving `style.left`.

## How to check
Search for `setInterval` next to `style`.
