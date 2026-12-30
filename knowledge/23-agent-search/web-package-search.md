---
id: web-package-search
title: "Check a package via the registry"
category: 23-agent-search
kind: do
tags: ["search", "web", "packages"]
links: ["verify-dependency-exists", "web-official-docs"]
sources: ["https://docs.npmjs.com/cli/v11/commands/npm-view"]
---

## Rule
`npm view имя version time.modified repository.url homepage`.

## Why
Shows whether the package is alive and whose it is.

## Good
`npm view zod version repository.url`.

## Bad
`npm i` by a name from memory.

## How to check
The repository from the registry exists and matches the expected one.
