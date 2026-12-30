---
id: auth-password-rules
title: "Password: length, not special characters"
category: 10-security
kind: do
tags: ["security", "auth"]
links: ["accessible-auth", "password-hashing"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html"]
---

## Rule
Minimum 15 characters without MFA, 8 with MFA; maximum at least 64; no composition rules.

## Why
OWASP Authentication.

## Good
A passphrase with spaces is accepted.

## Bad
"8-12 characters, a digit and a capital".

## How to check
Try 64 characters and unicode.
