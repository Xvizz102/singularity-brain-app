---
id: named-exports
title: "Named exports and const"
category: 09-architecture
kind: do
tags: ["code", "typescript"]
links: ["consistent-style"]
sources: ["https://google.github.io/styleguide/tsguide.html"]
---

## Rule
`export function`, `const` by default, no `var`.

## Why
Google TS Style requires it; the name does not drift on import.

## Good
`export const parse = ...`.

## Bad
`export default` and `var`.

## How to check
ESLint `no-var`, `prefer-const`, `import/no-default-export`.
