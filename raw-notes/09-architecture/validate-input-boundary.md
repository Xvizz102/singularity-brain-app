---
id: validate-input-boundary
title: "Parse data at the boundary"
category: 09-architecture
kind: do
tags: ["code", "security"]
links: ["validate-server-side", "no-any"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html"]
---

## Rule
Everything from outside passes a schema; on failure it is rejected as a whole.

## Why
Inside, the code can trust the types.

## Good
`const order = OrderSchema.parse(body)`.

## Bad
`const order = body as Order`.

## How to check
Send garbage into every input.
