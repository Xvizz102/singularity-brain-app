---
id: copy-localizable
title: "Strings without concatenation"
category: 07-ux-copy
kind: do
tags: ["copy", "i18n"]
links: ["long-strings"]
sources: []
---

## Rule
Whole phrases in resources, numbers and dates via `Intl`.

## Why
Word order and plurals differ between languages.

## Good
`new Intl.PluralRules('ru')`.

## Bad
`"Удалено " + n + " файл(ов)"`.

## How to check
Plug in 1, 2, 5, 21.

## Source
Heuristic or team practice, not confirmed by a primary source.
