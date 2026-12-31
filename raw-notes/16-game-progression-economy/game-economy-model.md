---
id: game-economy-model
title: "Calculate the expected value of a drop"
category: 16-game-progression-economy
kind: do
tags: ["games", "economy"]
links: ["game-economy-sources-sinks", "game-event-ev"]
sources: ["https://create.roblox.com/docs/production/game-design/balance-virtual-economies"]
---

## Rule
Odds add up to 100%, EV equals the sum of "chance × value".

## Why
70% for 10, 20% for 20, 10% for 30 gives 14 per try.

## Good
Drop table and calculation in a test.

## Bad
Prices by eye.

## How to check
Autotest: odds sum to 100.
