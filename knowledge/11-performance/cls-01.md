---
id: cls-01
title: "CLS at most 0.1"
category: 11-performance
kind: do
tags: ["performance", "web-vitals"]
links: ["cls-reserve-space"]
sources: ["https://web.dev/articles/vitals", "https://web.dev/articles/optimize-cls"]
---

## Rule
p75; above 0.25 is poor.

## Why
A jumping page leads to mis-taps.

## Good
All space is reserved.

## Bad
A banner inserted at the top.

## How to check
DevTools, Layout shifts.
