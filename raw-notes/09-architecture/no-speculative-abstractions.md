---
id: no-speculative-abstractions
title: "Do not build for the future"
category: 09-architecture
kind: dont
tags: ["code", "ai-slop"]
links: ["no-feature-creep", "module-boundaries"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Rule
An abstraction appears when there is a second use.

## Why
Over-engineering costs more to read than adding later costs.

## Good
A function.

## Bad
`AbstractUserServiceFactory` with one implementation.

## How to check
An interface has fewer than two implementations and no test double: remove it.
