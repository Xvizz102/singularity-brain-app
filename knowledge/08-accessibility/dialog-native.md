---
id: dialog-native
title: "Модалка через dialog.showModal()"
category: 08-accessibility
kind: do
tags: ["a11y", "components"]
links: ["no-keyboard-trap"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog"]
---

## Правило
Нативный `<dialog>` с явной кнопкой закрытия.

## Почему
Фон становится inert, Escape работает сам.

## Хорошо
`dlg.showModal()`.

## Плохо
`div` с z-index, фон всё ещё фокусируется.

## Как проверить
Tab в открытой модалке не уходит на фон; Escape закрывает.
