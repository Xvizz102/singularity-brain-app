---
id: semantic-tokens
title: "Colors through semantic tokens"
category: 04-color
kind: do
tags: ["color", "tokens"]
links: ["design-tokens", "dark-mode"]
sources: []
---

## Rule
Components refer to `--color-danger`, not to hex.

## Why
Theme and edits change in one place.

## Good
`color: var(--text-muted)`.

## Bad
14 different hex grays across files.

## How to check
`grep -rE "#[0-9a-fA-F]{3,6}" src/components`.

## Source
Heuristic or team practice, not confirmed by a primary source.
