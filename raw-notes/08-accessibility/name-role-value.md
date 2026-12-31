---
id: name-role-value
title: "An icon button has a name"
category: 08-accessibility
kind: do
tags: ["a11y"]
links: ["native-elements-first", "alt-text"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA", "https://www.w3.org/TR/WCAG22/#non-text-content"]
---

## Rule
Visible text or `aria-label`.

## Why
Otherwise a screen reader just says "button".

## Good
`<button aria-label="Закрыть">`.

## Bad
`<button><svg/></button>`.

## How to check
Accessibility tree: no empty names.
