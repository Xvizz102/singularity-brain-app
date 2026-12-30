---
id: reuse-before-build
title: "Reuse existing before building your own"
category: 01-start
kind: do
tags: ["start", "design-system"]
links: ["design-tokens", "native-elements-first"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA"]
---

## Rule
Before writing a new component, check for a native element or a project component.

## Why
A native element already handles focus, keyboard and roles.

## Good
`<button>`, `<dialog>`, `<progress>`.

## Bad
A `div` with `onClick` and a hand-made ARIA progressbar.

## How to check
Every new component has a reason why the existing one did not fit.
