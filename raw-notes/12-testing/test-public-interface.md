---
id: test-public-interface
title: "Test behavior, not internals"
category: 12-testing
kind: do
tags: ["testing"]
links: ["module-boundaries", "test-pyramid"]
sources: ["https://martinfowler.com/articles/practical-test-pyramid.html"]
---

## Rule
Public interface only.

## Why
Tests of private parts break on refactoring.

## Good
`cart.total()`.

## Bad
`cart._recalcCache`.

## How to check
A refactor without behavior change does not turn tests red.
