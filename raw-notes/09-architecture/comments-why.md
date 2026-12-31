---
id: comments-why
title: "A comment explains why"
category: 09-architecture
kind: do
tags: ["code"]
links: ["no-narrating-comments"]
sources: ["https://google.github.io/eng-practices/review/reviewer/looking-for.html"]
---

## Rule
Reasons, constraints, links; not a retelling of the line.

## Why
What the code does is visible from the code.

## Good
`// API отдаёт секунды, а не мс`.

## Bad
`// увеличиваем i на 1`.

## How to check
Delete the comment: was anything lost.
