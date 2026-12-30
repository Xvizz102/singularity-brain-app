---
id: ts-strict
title: "TypeScript in strict mode"
category: 09-architecture
kind: do
tags: ["code", "typescript"]
links: ["no-any", "ts-indexed-access"]
sources: ["https://www.typescriptlang.org/tsconfig/"]
---

## Rule
`"strict": true` in tsconfig and `tsc --noEmit` in CI.

## Why
Catches null and implicit any before runtime.

## Good
`"strict": true`.

## Bad
`"strict": false` "temporarily".

## How to check
`npx tsc --showConfig | grep strict`.
