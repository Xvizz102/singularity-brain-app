---
id: no-keyboard-trap
title: "No focus traps"
category: 08-accessibility
kind: dont
tags: ["a11y", "keyboard"]
links: ["keyboard-all", "dialog-native"]
sources: ["https://www.w3.org/TR/WCAG22/#no-keyboard-trap"]
---

## Rule
Every component can be left with the keyboard.

## Why
WCAG 2.1.2.

## Good
A modal closes on Escape.

## Bad
Tab cycles forever inside a map widget.

## How to check
Tab and Shift+Tab through the whole page.
