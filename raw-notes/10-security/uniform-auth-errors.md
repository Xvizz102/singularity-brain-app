---
id: uniform-auth-errors
title: "One sign-in error for all cases"
category: 10-security
kind: do
tags: ["security", "auth"]
links: ["rate-limit-login"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html"]
---

## Rule
Same text and response code for a wrong login and a wrong password.

## Why
Otherwise existing accounts get enumerated.

## Good
"Wrong login or password".

## Bad
"No such user".

## How to check
Compare the responses for both cases.
