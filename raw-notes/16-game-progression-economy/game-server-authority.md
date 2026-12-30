---
id: game-server-authority
title: "The server decides currency and purchases"
category: 16-game-progression-economy
kind: do
tags: ["games", "security"]
links: ["validate-server-side", "game-track-currency"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html", "https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html"]
---

## Rule
In an online game the client sends an action, the server computes the amount.

## Why
Clients get hacked.

## Good
"Buy item_7".

## Bad
"Give me +1000 coins".

## How to check
A forged request is rejected.
