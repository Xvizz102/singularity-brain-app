---
id: verify-dependency-exists
title: "Check a package before installing it"
category: 10-security
kind: do
tags: ["security", "supply-chain", "agent"]
links: ["lockfile", "no-invented-api"]
sources: []
---

## Rule
Name, author, repository, age and downloads in the registry.

## Why
A name invented by a model can be claimed by an attacker.

## Good
`npm view <pkg>` and open the repository.

## Bad
Install the first similar name.

## How to check
Every new dependency has a link to its repository.

## Source
Heuristic or team practice, not confirmed by a primary source.
