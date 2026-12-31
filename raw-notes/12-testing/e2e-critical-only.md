---
id: e2e-critical-only
title: "E2E for main scenarios"
category: 12-testing
kind: do
tags: ["testing", "e2e"]
links: ["test-pyramid", "isolated-tests"]
sources: ["https://martinfowler.com/articles/practical-test-pyramid.html"]
---

## Rule
Sign-in, purchase, saving; edge cases lower down.

## Why
A high-level duplicate only slows things.

## Good
5 scenarios.

## Bad
300 browser tests of validation.

## How to check
No e2e that repeats unit tests.
