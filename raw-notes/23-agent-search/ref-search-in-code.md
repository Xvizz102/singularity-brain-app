---
id: ref-search-in-code
title: "Search reference: where an error comes from"
category: 23-agent-search
kind: reference
tags: ["reference", "search"]
links: ["code-find-by-error", "code-find-callers", "code-git-history"]
sources: []
---

## Question
"The base check prints „битая ссылка“. Where is it from and when did it appear?"

## Steps
1. `rg -nF 'битая ссылка' knowledge` finds the line in `knowledge/validate.py`.
2. `rg -n -B1 'битая ссылка' knowledge/validate.py` shows the condition `if link not in seen`.
3. `git log -S'битая ссылка' --oneline -- knowledge/validate.py` names the commit that added the check.

## Answer
`knowledge/validate.py` prints the error when `links` has an id that is not in the base. Source: the code line itself and the commit from step 3.

## How to check
The commands repeat in the repository and give the same places.
