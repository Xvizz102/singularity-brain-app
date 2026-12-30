---
id: web-operators
title: "Operators: quotes, site:, minus, dates"
category: 23-agent-search
kind: do
tags: ["search", "web"]
links: ["web-phrase-query", "web-check-date"]
sources: ["https://support.google.com/websearch/answer/2466433?hl=en"]
---

## Rule
`"точная фраза"`, `site:домен`, `-слово`, `filetype:pdf`, `after:2026-01-01`; no space after the colon.

## Why
They cut noise before reading.

## Good
`site:developer.mozilla.org "prefers-reduced-motion"`.

## Bad
`site: developer.mozilla.org motion`.

## How to check
Operators do not work in every search tool: check that the domains in results are right.
