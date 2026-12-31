---
id: no-feature-creep
title: "Do not add what was not asked"
category: 01-start
kind: dont
tags: ["start", "ai-slop"]
links: ["define-user-and-task", "no-speculative-abstractions"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Rule
Do what was requested; name extra ideas separately, do not build them in.

## Why
Extras must be tested and maintained, and they bury the main thing.

## Good
Asked for a login form: a login form.

## Bad
Login form plus dashboard, dark theme and chat.

## How to check
Every element of the diff is explained by words from the task.
