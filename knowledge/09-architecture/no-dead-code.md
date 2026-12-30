---
id: no-dead-code
title: "Leave no dead code"
category: 09-architecture
kind: dont
tags: ["code", "ai-slop"]
links: ["small-changes"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Rule
Delete commented-out code, unused code and stale TODOs.

## Why
git remembers everything.

## Good
The old function is removed together with its replacement.

## Bad
`handleSubmitOld`, `handleSubmitV2`, `handleSubmitFinal`.

## How to check
`knip` or `ts-prune`, lint unused.
