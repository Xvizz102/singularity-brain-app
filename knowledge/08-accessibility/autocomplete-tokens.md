---
id: autocomplete-tokens
title: "Правильные autocomplete"
category: 08-accessibility
kind: do
tags: ["a11y", "forms"]
links: ["form-labels", "accessible-auth"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/autocomplete"]
---

## Правило
`email`, `current-password`, `new-password`, `one-time-code`, `street-address`.

## Почему
Автозаполнение и WCAG 1.3.5.

## Хорошо
`autocomplete="new-password"` при регистрации.

## Плохо
`autocomplete="off"` на всей форме.

## Как проверить
Браузер предлагает заполнить.
