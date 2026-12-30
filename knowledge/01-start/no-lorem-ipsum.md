---
id: no-lorem-ipsum
title: "Leave no lorem ipsum or placeholders"
category: 01-start
kind: dont
tags: ["start", "ai-slop"]
links: ["real-content-first", "no-fake-social-proof"]
sources: []
---

## Rule
The finished result has no lorem ipsum, no "Feature 1", no empty `href="#"`.

## Why
It is the most visible sign that nobody read the screen.

## Good
"Reports arrive on Mondays at 9:00".

## Bad
"Lorem ipsum dolor sit amet", a button with `href="#"`.

## How to check
`grep -riE "lorem|href=\"#\"|Feature [0-9]" src`.

## Source
Heuristic or team practice, not confirmed by a primary source.
