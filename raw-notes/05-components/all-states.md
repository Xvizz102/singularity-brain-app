---
id: all-states
title: "A component has all states"
category: 05-components
kind: do
tags: ["components", "states"]
links: ["empty-states", "loading-feedback", "disabled-avoid"]
sources: []
---

## Rule
default, hover, focus, active, disabled, loading, empty, error are described.

## Why
A forgotten state surfaces at the user's end.

## Good
A list with empty, loading and error views.

## Bad
Only the "happy path" mockup.

## How to check
Open every state in Storybook or by test.

## Source
Heuristic or team practice, not confirmed by a primary source.
