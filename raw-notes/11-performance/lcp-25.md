---
id: lcp-25
title: "LCP at most 2.5 s"
category: 11-performance
kind: do
tags: ["performance", "web-vitals"]
links: ["lcp-image-priority", "measure-p75"]
sources: ["https://web.dev/articles/vitals"]
---

## Rule
At the 75th percentile, mobile and desktop separately; over 4 s is poor.

## Why
A Core Web Vitals threshold.

## Good
Hero visible in 1.8 s.

## Bad
6 s because of a 3 MB image.

## How to check
PageSpeed Insights, field data.
