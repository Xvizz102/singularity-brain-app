---
id: native-elements-first
title: "Native HTML before ARIA"
category: 08-accessibility
kind: do
tags: ["a11y", "html"]
links: ["reuse-before-build", "name-role-value"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA"]
---

## Rule
`<button>`, `<a href>`, `<input>`, `<nav>` instead of divs with roles.

## Why
The first rule of ARIA; bad ARIA is worse than none.

## Good
`<button type="button">`.

## Bad
`<div role="button">` without keyboard support.

## How to check
Search for `onClick` on `div` and `span`.
