---
id: ts-indexed-access
title: "Enable noUncheckedIndexedAccess"
category: 09-architecture
kind: do
tags: ["code", "typescript"]
links: ["ts-strict"]
sources: ["https://www.typescriptlang.org/tsconfig/"]
---

## Rule
Not part of strict; enable it separately.

## Why
Reading by key honestly yields `T | undefined`.

## Good
`const x = map[key] ?? fallback`.

## Bad
`map[key].name` without a check.

## How to check
The flag is in tsconfig.
