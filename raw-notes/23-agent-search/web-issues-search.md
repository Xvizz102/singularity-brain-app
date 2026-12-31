---
id: web-issues-search
title: "Search a library error in issues"
category: 23-agent-search
kind: do
tags: ["search", "web", "github"]
links: ["code-find-by-error"]
sources: ["https://docs.github.com/en/search-github/searching-on-github/searching-issues-and-pull-requests"]
---

## Rule
`repo:автор/проект is:issue in:title,body "кусок ошибки"`, check closed ones too.

## Why
A closed issue often contains the fixed version.

## Good
`repo:microsoft/playwright is:issue "Executable doesn't exist"`.

## Bad
Filing a duplicate without searching.

## How to check
The end of the discussion and the version with the fix were read.
