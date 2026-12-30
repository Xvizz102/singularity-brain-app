---
id: reduced-motion
title: "Respect prefers-reduced-motion"
category: 06-motion
kind: do
tags: ["motion", "a11y"]
links: ["no-autoplay-motion", "game-difficulty-options"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion"]
---

## Rule
On `reduce`, remove or replace motion, scaling and parallax.

## Why
Large motion causes vestibular symptoms.

## Good
`@media (prefers-reduced-motion: reduce) { .panel { animation: fade .2s } }`.

## Bad
Full-screen zoom with no off switch.

## How to check
Turn on "Reduce motion" in the OS.
