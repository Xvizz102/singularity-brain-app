---
id: small-changes
title: "Small self-contained diff"
category: 09-architecture
kind: do
tags: ["code", "process"]
links: ["review-looks-for", "agent-small-steps"]
sources: ["https://google.github.io/eng-practices/review/developer/small-cls.html"]
---

## Rule
One change at a time; about 100 lines is normal, 1000 is usually too many.

## Why
Small changes get careful review and painless rollback.

## Good
Refactoring separate, feature separate.

## Bad
40 files of "fixed everything".

## How to check
`git diff --stat`.
