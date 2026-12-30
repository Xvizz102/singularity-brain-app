---
id: safe-error-responses
title: "Return a generic message and an error id"
category: 10-security
kind: do
tags: ["security", "errors"]
links: ["no-swallowed-errors", "no-sensitive-logs"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html"]
---

## Rule
Stack trace only in the log; debug is off in production.

## Why
A trace reveals how the system is built.

## Good
`{"error":"internal","ref":"a1b2"}`.

## Bad
SQL error text in the response.

## How to check
Trigger a 500 on a production-like stand.
