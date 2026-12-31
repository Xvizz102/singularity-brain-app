---
id: focus-not-obscured
title: "Focus not hidden under a header"
category: 08-accessibility
kind: do
tags: ["a11y", "keyboard"]
links: ["focus-visible"]
sources: ["https://www.w3.org/TR/WCAG22/#focus-not-obscured-minimum"]
---

## Rule
A focused element is not entirely covered by sticky panels.

## Why
WCAG 2.4.11.

## Good
`scroll-padding-top` equals the header height.

## Bad
Focus slides under a cookie banner.

## How to check
Tab through the page with the banner open.
