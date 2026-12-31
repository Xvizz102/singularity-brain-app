---
id: no-tautological-tests
title: "A test does not repeat the implementation"
category: 12-testing
kind: dont
tags: ["testing", "ai-slop"]
links: ["test-would-fail"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Rule
The expected value is written by hand, not by the same formula.

## Why
The error is copied to both sides.

## Good
`expect(vat(100)).toBe(19)`.

## Bad
`expect(vat(x)).toBe(x*RATE)`.

## How to check
The assert has no call to the logic under test.
