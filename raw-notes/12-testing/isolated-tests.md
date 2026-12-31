---
id: isolated-tests
title: "Tests do not depend on each other"
category: 12-testing
kind: do
tags: ["testing"]
links: ["no-external-in-tests"]
sources: ["https://playwright.dev/docs/best-practices"]
---

## Rule
Each one prepares its own state.

## Why
Ordering and parallelism break dependent tests.

## Good
`beforeEach` creates a user.

## Bad
The second test waits for data from the first.

## How to check
Run one test alone and in random order.
