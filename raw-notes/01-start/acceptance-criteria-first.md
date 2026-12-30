---
id: acceptance-criteria-first
title: "Define done criteria before code"
category: 01-start
kind: do
tags: ["start", "testing"]
links: ["define-user-and-task", "agent-define-done"]
sources: ["https://code.claude.com/docs/en/best-practices"]
---

## Rule
Before implementing, list pass/fail checks: tests, build, screenshot.

## Why
Without a check, "done" means "looks done".

## Good
"`npm test` passes, the form submits from the keyboard, LCP ≤ 2.5 s".

## Bad
"Make it nice and make it work".

## How to check
Every criterion can be run or seen.
