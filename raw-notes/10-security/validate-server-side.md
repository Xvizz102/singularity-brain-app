---
id: validate-server-side
title: "Checks on the server"
category: 10-security
kind: do
tags: ["security"]
links: ["authz-every-request", "validate-input-boundary"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html"]
---

## Rule
Client checks are only for convenience; the server decides again.

## Why
The client is under the attacker's control.

## Good
The server recalculates the order price.

## Bad
The price arrives from the form and is accepted.

## How to check
Forge the request with curl.
