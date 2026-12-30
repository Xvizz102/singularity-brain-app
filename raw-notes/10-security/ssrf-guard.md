---
id: ssrf-guard
title: "SSRF protection"
category: 10-security
kind: do
tags: ["security", "ssrf"]
links: ["validate-input-boundary"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html"]
---

## Rule
Only http/https, no redirects, block private and metadata addresses after DNS resolution.

## Why
The server visits the internal network on the attacker's behalf.

## Good
Every IP is checked and the connection goes to that IP.

## Bad
`fetch(req.body.url)`.

## How to check
Submit `http://169.254.169.254/`.
