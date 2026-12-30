---
id: agent-small-steps
title: "Steps that each leave a working build"
category: 13-agent
kind: do
tags: ["agent"]
links: ["small-changes"]
sources: ["https://google.github.io/eng-practices/review/developer/small-cls.html"]
---

## Rule
Change, check, move on.

## Why
Easy to find what broke it.

## Good
Migration one module at a time.

## Bad
30 files and the first build at the end.

## How to check
Every commit passes CI.
