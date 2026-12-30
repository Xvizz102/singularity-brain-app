---
id: code-find-by-error
title: "By error: search the invariant part"
category: 23-agent-search
kind: do
tags: ["search", "code", "debug"]
links: ["agent-root-cause"]
sources: ["https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md"]
---

## Rule
Drop paths, numbers and names, search the constant piece with `-F`.

## Why
The text is assembled from a template, so the whole line is not in the code.

## Good
`rg -nF 'битая ссылка' knowledge/validate.py`.

## Bad
Searching the whole log line with path and number.

## How to check
The place where the message is formed is found.
