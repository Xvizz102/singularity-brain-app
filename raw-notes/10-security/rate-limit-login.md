---
id: rate-limit-login
title: "Throttle guessing per account"
category: 10-security
kind: do
tags: ["security", "auth"]
links: ["uniform-auth-errors"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html"]
---

## Rule
A failure counter per account, growing delay.

## Why
An IP-only limit is bypassed by a botnet.

## Good
The delay doubles.

## Bad
Unlimited attempts.

## How to check
20 wrong passwords in a row.
