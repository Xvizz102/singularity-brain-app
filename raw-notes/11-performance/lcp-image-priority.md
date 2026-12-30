---
id: lcp-image-priority
title: "Load the LCP image first"
category: 11-performance
kind: do
tags: ["performance", "images"]
links: ["lcp-25", "lazy-below-fold"]
sources: ["https://web.dev/articles/optimize-lcp"]
---

## Rule
A plain `img` in HTML with `fetchpriority="high"`, not lazy.

## Why
From CSS or JS the browser learns about it late.

## Good
`<img src="hero.webp" fetchpriority="high">`.

## Bad
`data-src` and lazy on the hero.

## How to check
Waterfall: the hero starts immediately.
