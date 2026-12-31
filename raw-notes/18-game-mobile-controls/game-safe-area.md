---
id: game-safe-area
title: "Controls outside cutout and gestures"
category: 18-game-mobile-controls
kind: do
tags: ["games", "mobile", "layout"]
links: ["safe-areas"]
sources: ["https://developer.apple.com/design/human-interface-guidelines/game-controls"]
---

## Rule
Do not place buttons under the Dynamic Island or Home indicator.

## Why
The system will capture the gesture.

## Good
Inset by safe area.

## Bad
A button at the very bottom.

## How to check
Simulator with a cutout, both orientations.
