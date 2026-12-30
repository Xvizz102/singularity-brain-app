---
id: no-innerhtml
title: "Never insert foreign data via innerHTML"
category: 10-security
kind: dont
tags: ["security", "xss"]
links: ["csp-strict", "markdown-sanitize"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html"]
---

## Rule
`textContent`; if HTML is needed, DOMPurify.

## Why
A direct path to XSS.

## Good
`el.textContent = name`.

## Bad
`el.innerHTML = comment`.

## How to check
grep `innerHTML|dangerouslySetInnerHTML`.
