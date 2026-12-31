---
id: dialog-native
title: "Modal via dialog.showModal()"
category: 08-accessibility
kind: do
tags: ["a11y", "components"]
links: ["no-keyboard-trap"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog"]
---

## Rule
Native `<dialog>` with an explicit close button.

## Why
The background becomes inert and Escape works by itself.

## Good
`dlg.showModal()`.

## Bad
A `div` with z-index, the background still focusable.

## How to check
Tab in an open modal does not go to the background; Escape closes it.
