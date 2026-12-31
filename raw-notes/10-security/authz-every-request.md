---
id: authz-every-request
title: "Check rights to the specific object every time"
category: 10-security
kind: do
tags: ["security", "authz"]
links: ["validate-server-side"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html"]
---

## Rule
Deny by default; check that this user may access exactly this record.

## Why
Changing the id in the URL opens someone else's data.

## Good
`where: { id, ownerId: user.id }`.

## Bad
`findById(req.params.id)`.

## How to check
Test: user B requests object A and is refused.
