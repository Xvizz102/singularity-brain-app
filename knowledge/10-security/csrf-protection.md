---
id: csrf-protection
title: "Framework CSRF protection"
category: 10-security
kind: do
tags: ["security", "csrf"]
links: ["session-cookies"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html"]
---

## Rule
Enable the built-in one; state-changing methods are not GET.

## Why
A foreign site sends a request with the victim's cookie.

## Good
POST with a token and SameSite.

## Bad
`GET /delete?id=5`.

## How to check
Submit the form from another origin.
