---
id: test-integration-boundaries
title: "Integration tests at the seams"
category: 12-testing
kind: do
tags: ["testing"]
links: ["test-pyramid"]
sources: ["https://martinfowler.com/articles/practical-test-pyramid.html"]
---

## Rule
Wherever there is serialization: API, DB, queues, files. Not on production.

## Why
Mocks do not see the real format.

## Good
A test with a real DB in a container.

## Bad
The DB is always mocked.

## How to check
Every seam has a test.
