---
id: alt-text
title: "alt by meaning, empty for decoration"
category: 08-accessibility
kind: do
tags: ["a11y", "images"]
links: ["no-text-in-image"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img", "https://www.w3.org/TR/WCAG22/#non-text-content"]
---

## Rule
A meaningful image gets a description of its function or content, a decorative one `alt=""`.

## Why
WCAG 1.1.1.

## Good
`alt="Открыть корзину"`.

## Bad
`alt="image123.png"` or no attribute.

## How to check
`img:not([alt])` in the console.
