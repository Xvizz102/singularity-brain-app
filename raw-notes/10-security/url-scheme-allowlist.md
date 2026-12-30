---
id: url-scheme-allowlist
title: "Only http and https in href"
category: 10-security
kind: do
tags: ["security", "xss"]
links: ["no-innerhtml"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html"]
---

## Rule
Check the scheme of user-supplied URLs.

## Why
`javascript:` runs on click.

## Good
`['http:','https:'].includes(new URL(u).protocol)`.

## Bad
`<a href={user.website}>`.

## How to check
Enter `javascript:alert(1)`.
