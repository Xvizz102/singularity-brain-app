---
id: dark-mode
title: "Dark theme from system settings"
category: 04-color
kind: do
tags: ["color", "css"]
links: ["semantic-tokens", "text-contrast"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-color-scheme"]
---

## Rule
Use `prefers-color-scheme` and the `color-scheme` property, switch tokens, check contrast separately.

## Why
The user has already chosen a theme.

## Good
`:root { color-scheme: light dark }`.

## Bad
Inversion by filter, or white background only.

## How to check
Switch the OS theme and go through all screens, forms included.
