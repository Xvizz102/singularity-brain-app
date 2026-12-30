---
id: markdown-sanitize
title: "Санируй вывод модели и Markdown"
category: 10-security
kind: do
tags: ["security", "xss", "llm"]
links: ["no-innerhtml", "prompt-injection"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html", "https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html"]
---

## Правило
HTML из Markdown чистится; внешние картинки из ответов модели не грузятся сами.

## Почему
Картинка с данными в URL уносит секрет.

## Хорошо
Рендер через sanitizer и allowlist URL.

## Плохо
Ответ модели прямо в DOM.

## Как проверить
Вставь `<img src=x onerror=alert(1)>`.
