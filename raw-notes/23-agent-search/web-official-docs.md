---
id: web-official-docs
title: "Find docs from the project root"
category: 23-agent-search
kind: do
tags: ["search", "web", "docs"]
links: ["web-package-search", "web-primary-source"]
sources: []
---

## Rule
Take the project domain from the package registry or repository, then `site:`.

## Why
Fake and mirror sites rank high.

## Good
`npm view zod homepage`, then `site:zod.dev`.

## Bad
The first site with a similar name.

## How to check
The domain is confirmed by the package or repository.

## Source
Heuristic or team practice, not confirmed by a primary source.
