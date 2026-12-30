---
id: test-would-fail
title: "A test must be able to fail"
category: 12-testing
kind: do
tags: ["testing"]
links: ["test-bug-first", "no-tautological-tests"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Rule
Break the code and make sure the test turns red.

## Why
Always green checks nothing.

## Good
Removed the check, the test failed.

## Bad
A test without assert.

## How to check
Invert a condition by hand.
