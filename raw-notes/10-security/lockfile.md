---
id: lockfile
title: "Lockfile in the repository"
category: 10-security
kind: do
tags: ["security", "supply-chain"]
links: ["verify-dependency-exists"]
sources: []
---

## Rule
Commit the lockfile, use `npm ci` in CI.

## Why
The build takes the same versions.

## Good
`npm ci`.

## Bad
`npm install` without a lock.

## How to check
CI fails on mismatch.

## Source
Heuristic or team practice, not confirmed by a primary source.
