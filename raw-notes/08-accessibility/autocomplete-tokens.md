---
id: autocomplete-tokens
title: "Correct autocomplete"
category: 08-accessibility
kind: do
tags: ["a11y", "forms"]
links: ["form-labels", "accessible-auth"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/autocomplete"]
---

## Rule
`email`, `current-password`, `new-password`, `one-time-code`, `street-address`.

## Why
Autofill and WCAG 1.3.5.

## Good
`autocomplete="new-password"` at sign-up.

## Bad
`autocomplete="off"` on the whole form.

## How to check
The browser offers to fill in.
