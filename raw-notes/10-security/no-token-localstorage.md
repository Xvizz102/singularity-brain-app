---
id: no-token-localstorage
title: "No tokens in localStorage"
category: 10-security
kind: dont
tags: ["security", "auth"]
links: ["session-cookies"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html"]
---

## Rule
Session tokens never in localStorage or sessionStorage.

## Why
Any XSS reads them.

## Good
HttpOnly cookie.

## Bad
`localStorage.setItem('token', t)`.

## How to check
grep `localStorage` next to `token`.
