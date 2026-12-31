---
id: page-language
title: "Declare the page language"
category: 08-accessibility
kind: do
tags: ["a11y", "html"]
links: ["name-role-value"]
sources: ["https://www.w3.org/TR/WCAG22/#language-of-page"]
---

## Rule
`<html lang="ru">`.

## Why
WCAG 3.1.1; a screen reader picks the voice.

## Good
`lang="de"` on the German version.

## Bad
No `lang`.

## How to check
Look at the attribute on `html`.
