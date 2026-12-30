---
id: parameterized-queries
title: "Parameterized queries only"
category: 10-security
kind: do
tags: ["security", "injection"]
links: ["validate-input-boundary"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html"]
---

## Rule
Values are bound; column names and ASC/DESC from an allowlist.

## Why
Concatenation is SQL injection.

## Good
`db.query('select * from u where id=$1',[id])`.

## Bad
``db.query(`... where id=${id}`)``.

## How to check
grep for template strings with SELECT.
