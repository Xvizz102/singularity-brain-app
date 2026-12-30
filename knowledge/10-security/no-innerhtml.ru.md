---
title: "Не вставляй чужое через innerHTML"
---

## Правило
`textContent`; если нужен HTML, DOMPurify.

## Почему
Прямой путь к XSS.

## Хорошо
`el.textContent = name`.

## Плохо
`el.innerHTML = comment`.

## Как проверить
grep `innerHTML|dangerouslySetInnerHTML`.
