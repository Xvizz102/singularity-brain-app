---
id: no-innerhtml
title: "Не вставляй чужое через innerHTML"
category: 10-security
kind: dont
tags: ["security", "xss"]
links: ["csp-strict", "markdown-sanitize"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html"]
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
