---
id: rotate-leaked-secret
title: "Leaked secret: revoke it"
category: 10-security
kind: do
tags: ["security", "secrets"]
links: ["no-secrets-in-repo"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html"]
---

## Rule
First revoke, then issue a new one, then clean up.

## Why
Deleting a commit does not undo copies.

## Good
Key revoked within minutes.

## Bad
`git commit -m "remove key"`.

## How to check
The old key returns 401.
