---
id: csp-strict
title: "Content-Security-Policy on all responses"
category: 10-security
kind: do
tags: ["security", "xss", "headers"]
links: ["no-innerhtml"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html"]
---

## Rule
Nonce with `strict-dynamic`, `object-src 'none'`, `base-uri 'none'`.

## Why
A second line of defense against XSS.

## Good
`Report-Only` first, then enforce.

## Bad
`script-src * 'unsafe-inline' 'unsafe-eval'`.

## How to check
Look at the response header.
