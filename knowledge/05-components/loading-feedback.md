---
id: loading-feedback
title: "Respond to an action within 100 ms"
category: 05-components
kind: do
tags: ["components", "states", "performance"]
links: ["skeleton-vs-spinner", "status-messages"]
sources: ["https://www.nngroup.com/articles/response-times-3-important-limits/"]
---

## Rule
A press is confirmed within 0.1 s; over 1 s show that work is in progress; over 10 s show progress and cancel.

## Why
These are Nielsen's three perception thresholds.

## Good
The button is pressed immediately, then a spinner.

## Bad
3 seconds of silence, the user clicks again.

## How to check
Throttling Slow 4G and click through.
