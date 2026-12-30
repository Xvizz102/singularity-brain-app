---
id: no-swallowed-errors
title: "Do not swallow errors"
category: 09-architecture
kind: dont
tags: ["code", "ai-slop", "errors"]
links: ["safe-error-responses", "no-fake-fallback"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html"]
---

## Rule
`catch` either handles, or rethrows and logs.

## Why
A silent failure will be found by the user.

## Good
`catch (e) { log.error(e); showRetry() }`.

## Bad
`catch {}`.

## How to check
ESLint `no-empty`, search for empty catch blocks.
