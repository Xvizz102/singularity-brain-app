---
id: accessible-auth
title: "Allow pasting passwords and codes"
category: 08-accessibility
kind: do
tags: ["a11y", "auth"]
links: ["autocomplete-tokens", "auth-password-rules"]
sources: ["https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html"]
---

## Rule
Do not block paste or password managers; do not require retyping a code.

## Why
WCAG 3.3.8.

## Good
One code field with `autocomplete="one-time-code"`.

## Bad
`onpaste="return false"`.

## How to check
Paste a password from a manager.
