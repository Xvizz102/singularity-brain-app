---
id: size-classes
title: "Lay out by window width class"
category: 02-layout
kind: do
tags: ["layout", "responsive"]
links: ["breakpoints", "reflow-320"]
sources: ["https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes"]
---

## Rule
Decide by window width, not device model: compact up to 600dp, medium 600-840dp, expanded from 840dp.

## Why
The window changes on the fly: split screen, foldables.

## Good
Bottom navigation in compact, side navigation in expanded.

## Bad
`if (isTablet)` by device name.

## How to check
Stretch the window from narrow to wide and watch whether the layout switches.
