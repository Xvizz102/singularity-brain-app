---
id: lazy-below-fold
title: "Lazy only below the first screen"
category: 11-performance
kind: do
tags: ["performance", "images"]
links: ["lcp-image-priority"]
sources: ["https://web.dev/articles/browser-level-image-lazy-loading"]
---

## Rule
`loading="lazy"` outside the first screen, with dimensions.

## Why
It saves traffic but slows things on the first screen.

## Good
The gallery at the bottom is lazy.

## Bad
Lazy on everything.

## How to check
Network on open without scrolling.
