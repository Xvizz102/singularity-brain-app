---
id: fluid-type-clamp
title: "clamp() for text: MAX at most 2.5 MIN"
category: 03-typography
kind: do
tags: ["typography", "css", "responsive"]
links: ["relative-units"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/CSS/clamp", "https://www.smashingmagazine.com/2023/11/addressing-accessibility-concerns-fluid-type/"]
---

## Rule
In `clamp(MIN, VAL, MAX)` set MIN and MAX in rem, MAX at most 2.5 × MIN.

## Why
Text then passes WCAG 1.4.4 (200%) in modern browsers (Smashing Magazine). MDN adds the opposite advice: if you want the range itself to reach 200%, MAX at least 2 × MIN.

## Good
`clamp(1rem, 0.8rem + 1vw, 2rem)`.

## Bad
`clamp(1rem, 5vw, 4rem)`: the ceiling is 4 times the floor.

## How to check
MAX / MIN ≤ 2.5, and at 200% zoom text doubles.
