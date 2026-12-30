---
id: status-messages
title: "Announce statuses without moving focus"
category: 08-accessibility
kind: do
tags: ["a11y"]
links: ["loading-feedback"]
sources: ["https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html"]
---

## Rule
Results via `role="status"`, an urgent error via `role="alert"`.

## Why
WCAG 4.1.3.

## Good
"5 results found" in `role=status`.

## Bad
A toast perceivable only by sight.

## How to check
NVDA or VoiceOver: the status is spoken.
