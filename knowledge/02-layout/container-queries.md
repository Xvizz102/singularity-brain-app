---
id: container-queries
title: "Component adapts to its container"
category: 02-layout
kind: do
tags: ["layout", "responsive", "css"]
links: ["breakpoints"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries"]
---

## Rule
For reusable components use `container-type: inline-size` and `@container`.

## Why
The same card lives in a narrow column and in a wide one.

## Good
`@container (width > 700px) { .card { display: flex } }`.

## Bad
A sidebar card breaks because it reads the window width.

## How to check
Put the component in a 300px column inside a wide window.
