---
id: never-weaken-tests
title: "Do not fix a test by removing the check"
category: 12-testing
kind: dont
tags: ["testing", "agent", "ai-slop"]
links: ["test-would-fail", "agent-report-honestly"]
sources: []
---

## Rule
No skip, weakened assert or fitting to the bug to get green.

## Why
The signal is off, the defect remains.

## Good
The code is fixed, or the expectation is proven wrong.

## Bad
`it.skip`, `expect(true).toBe(true)`.

## How to check
Test diff: are there fewer checks now.

## Source
Heuristic or team practice, not confirmed by a primary source.
