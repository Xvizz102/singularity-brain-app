---
id: password-hashing
title: "Hash passwords with Argon2id"
category: 10-security
kind: do
tags: ["security", "auth"]
links: ["auth-password-rules"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html"]
---

## Rule
Minimum m=19456 (19 MiB), t=2, p=1; not SHA-256.

## Why
Fast hashes get brute-forced.

## Good
`argon2id` with these parameters.

## Bad
`sha256(password)`.

## How to check
Hash prefix `$argon2id$` and the parameters.
