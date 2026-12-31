---
id: form-labels
title: "Every field has a visible label"
category: 05-components
kind: do
tags: ["components", "forms", "a11y"]
links: ["no-placeholder-label", "autocomplete-tokens"]
sources: ["https://www.nngroup.com/articles/web-form-design/", "https://www.w3.org/TR/WCAG22/#labels-or-instructions"]
---

## Rule
`<label for>` above or beside the field.

## Why
WCAG 3.3.2; the label must not disappear while typing.

## Good
`<label for="email">Почта</label>`.

## Bad
Placeholder only.

## How to check
Clicking the label focuses the field.
