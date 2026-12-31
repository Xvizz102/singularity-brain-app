---
id: no-any
title: "Do not silence types with any, as, ts-ignore"
category: 09-architecture
kind: dont
tags: ["code", "typescript", "ai-slop"]
links: ["ts-strict", "validate-input-boundary"]
sources: ["https://google.github.io/styleguide/tsguide.html"]
---

## Rule
`unknown` plus a check; `as` and `!` only with an explanation.

## Why
A silenced type comes back as a crash.

## Good
`if (isUser(data))`.

## Bad
`(data as any).user!.name`.

## How to check
`grep -rnE ": any|as any|@ts-ignore" src`.
