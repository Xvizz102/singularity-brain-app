---
id: no-layout-animation
title: "Do not move layout on hover"
category: 06-motion
kind: dont
tags: ["motion", "performance"]
links: ["animate-transform-opacity"]
sources: ["https://web.dev/articles/optimize-cls"]
---

## Rule
Animate layout changes only in response to a tap or key, not hover.

## Why
Neighbors jump and CLS grows.

## Good
Hover changes color or `transform`.

## Bad
A card grows in height and pushes the grid.

## How to check
Hover with the mouse: neighbors stay still.
