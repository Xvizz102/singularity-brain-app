---
id: least-privilege-db
title: "Minimum database rights for the app"
category: 10-security
kind: do
tags: ["security"]
links: ["parameterized-queries"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html"]
---

## Rule
A separate per-application user without DBA.

## Why
Limits the damage from a hole.

## Good
Only SELECT/INSERT on the needed tables.

## Bad
Connecting as `postgres`.

## How to check
Look at the grants.
