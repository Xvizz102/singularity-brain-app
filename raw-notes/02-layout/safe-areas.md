---
id: safe-areas
title: "Respect cutouts and system bars"
category: 02-layout
kind: do
tags: ["layout", "mobile"]
links: ["thumb-zone", "game-safe-area"]
sources: []
---

## Rule
Interactive elements do not go under the status bar, notch or home indicator.

## Why
Otherwise the button is hidden or the system captures the tap.

## Good
`padding-bottom: env(safe-area-inset-bottom)`.

## Bad
A "Buy" button under the gesture bar.

## How to check
Check on a device or simulator with a cutout in both orientations.

## Source
Heuristic or team practice, not confirmed by a primary source.
