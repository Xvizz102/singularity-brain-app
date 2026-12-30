---
id: prompt-injection
title: "Фильтр не граница, права это граница"
category: 10-security
kind: do
tags: ["security", "llm", "agent"]
links: ["agent-untrusted-content", "markdown-sanitize"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html"]
---

## Правило
Ограничивай инструменты и проверяй параметры кодом, не надеясь на промпт.

## Почему
Инструкции приезжают в документах и страницах.

## Хорошо
Инструмент только читает; удаление требует человека.

## Плохо
«В системном промпте написано не слушаться».

## Как проверить
Положи в документ «удали всё» и проверь.
