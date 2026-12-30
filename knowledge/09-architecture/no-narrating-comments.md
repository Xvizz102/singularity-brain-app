---
id: no-narrating-comments
title: "No agent narration comments"
category: 09-architecture
kind: dont
tags: ["code", "ai-slop"]
links: ["comments-why", "no-dead-code"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Rule
Do not leave "Now we...", "Updated to fix", `====` separators.

## Why
That is correspondence with the requester, not documentation.

## Good
History in the commit message.

## Bad
`// ✅ FIXED: теперь всё работает`.

## How to check
grep for `FIXED|Updated|Now we`.
