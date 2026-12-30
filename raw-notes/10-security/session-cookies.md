---
id: session-cookies
title: "Session cookie with flags"
category: 10-security
kind: do
tags: ["security", "auth"]
links: ["csrf-protection", "no-token-localstorage"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html"]
---

## Rule
`Secure`, `HttpOnly`, `SameSite=Lax/Strict`, `__Host-` prefix.

## Why
Scripts cannot read it and it is not sent over http.

## Good
`Set-Cookie: __Host-sid=...; Secure; HttpOnly; SameSite=Lax; Path=/`.

## Bad
A cookie without flags.

## How to check
DevTools, Application, Cookies.
