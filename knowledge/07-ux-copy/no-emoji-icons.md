---
id: no-emoji-icons
title: "No emoji as icons"
category: 07-ux-copy
kind: dont
tags: ["copy", "ai-slop"]
links: ["no-identical-feature-grid"]
sources: []
---

## Rule
One set of SVG icons with labels or accessible names.

## Why
Emoji look different everywhere and screen readers read them literally.

## Good
SVG with `aria-label`.

## Bad
"🚀 Fast ✨ Smart 🔒 Secure".

## How to check
Search the markup for emoji.

## Source
Heuristic or team practice, not confirmed by a primary source.
