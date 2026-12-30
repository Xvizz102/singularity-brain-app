---
id: test-new-logic
title: "Test in the same change"
category: 12-testing
kind: do
tags: ["testing"]
links: ["small-changes", "test-would-fail"]
sources: ["https://google.github.io/eng-practices/review/developer/small-cls.html"]
---

## Rule
New or changed logic arrives with a test.

## Why
"Later" never comes.

## Good
PR: code and test.

## Bad
"Tests as a separate task".

## How to check
The diff contains tests.
