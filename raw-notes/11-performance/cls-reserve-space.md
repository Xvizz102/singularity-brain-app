---
id: cls-reserve-space
title: "Reserve space"
category: 11-performance
kind: do
tags: ["performance", "layout"]
links: ["cls-01", "font-loading"]
sources: ["https://web.dev/articles/optimize-cls", "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img"]
---

## Rule
`width`/`height` or `aspect-ratio` for images, `min-height` for embedded blocks.

## Why
Otherwise content moves after loading.

## Good
`<img width="800" height="450">`.

## Bad
`img` without dimensions.

## How to check
Slow network, watch for jumps.
