---
id: no-external-in-tests
title: "Do not test other people's services"
category: 12-testing
kind: dont
tags: ["testing"]
links: ["isolated-tests"]
sources: ["https://playwright.dev/docs/best-practices"]
---

## Rule
Mock third-party responses.

## Why
Their outage turns your CI red.

## Good
`page.route` with a response.

## Bad
A test calls the real payment API.

## How to check
Run without internet.
