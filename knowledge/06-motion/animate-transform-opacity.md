---
id: animate-transform-opacity
title: "Animate transform and opacity"
category: 06-motion
kind: do
tags: ["motion", "performance"]
links: ["no-layout-animation", "cls-reserve-space"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/CSS_JavaScript_animation_performance", "https://web.dev/articles/optimize-cls"]
---

## Rule
Do not animate `top`, `left`, `width`, `height`, `margin`.

## Why
Transform can run off the main thread and causes no layout shifts.

## Good
`transform: translateY(8px)`.

## Bad
`transition: all .3s` with a changing `height`.

## How to check
Performance panel: no Layout on every frame.
