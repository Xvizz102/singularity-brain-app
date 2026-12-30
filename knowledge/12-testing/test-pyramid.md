---
id: test-pyramid
title: "Many unit, few e2e"
category: 12-testing
kind: do
tags: ["testing"]
links: ["test-public-interface", "e2e-critical-only"]
sources: ["https://martinfowler.com/articles/practical-test-pyramid.html"]
---

## Rule
Fast small tests are the most numerous, end-to-end ones are a handful.

## Why
E2E are slow and brittle.

## Good
Calculation rules in unit tests.

## Bad
Every branch through the browser.

## How to check
Run time and file ratio.
