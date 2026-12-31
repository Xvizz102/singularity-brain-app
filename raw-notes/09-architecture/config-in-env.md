---
id: config-in-env
title: "Config outside the code"
category: 09-architecture
kind: do
tags: ["code", "config"]
links: ["no-secrets-in-repo"]
sources: ["https://12factor.net/config"]
---

## Rule
Everything that differs between environments comes from environment variables.

## Why
Twelve-Factor test: could the repository be made public right now.

## Good
`process.env.DATABASE_URL`.

## Bad
A production database address in code.

## How to check
grep for `http://`, `key`, `password`.
