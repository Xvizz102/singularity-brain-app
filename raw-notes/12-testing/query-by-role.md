---
id: query-by-role
title: "Find elements by role and name"
category: 12-testing
kind: do
tags: ["testing", "a11y"]
links: ["name-role-value", "e2e-web-first"]
sources: ["https://testing-library.com/docs/queries/about/", "https://playwright.dev/docs/best-practices"]
---

## Rule
`getByRole`, `getByLabelText`; `data-testid` as a last resort.

## Why
The test also checks accessibility.

## Good
`getByRole('button',{name:'Войти'})`.

## Bad
`.btn-primary > span:nth-child(2)`.

## How to check
grep tests for CSS selectors.
