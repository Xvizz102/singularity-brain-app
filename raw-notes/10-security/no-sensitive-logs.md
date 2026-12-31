---
id: no-sensitive-logs
title: "Do not log passwords or tokens"
category: 10-security
kind: dont
tags: ["security", "logging"]
links: ["safe-error-responses"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html"]
---

## Rule
No passwords, no tokens, no session ids, no card data.

## Why
Logs are read by many and kept long.

## Good
`user=42 login=fail`.

## Bad
`log(req.body)` on login.

## How to check
grep the logs of a test login.
