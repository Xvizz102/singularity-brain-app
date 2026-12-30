---
id: test-bug-first
title: "Bug in a test first"
category: 12-testing
kind: do
tags: ["testing", "debug"]
links: ["test-would-fail", "agent-root-cause"]
sources: ["https://martinfowler.com/articles/practical-test-pyramid.html"]
---

## Rule
Reproduce it with a low-level test, then fix.

## Why
It proves the cause and keeps the bug from returning.

## Good
Red test, fix, green.

## Bad
Editing by guesswork.

## How to check
In history the test was failing.
