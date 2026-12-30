---
id: agent-hard-rules-hooks
title: "Жёсткие запреты делай механикой"
category: 13-agent
kind: do
tags: ["agent", "process"]
links: ["agent-confirm-irreversible"]
sources: ["https://code.claude.com/docs/en/best-practices"]
---

## Правило
Что нельзя нарушать, ставь в hooks и deny, а не только в текст.

## Почему
Текст это просьба.

## Хорошо
Hook запрещает push в main.

## Плохо
«ПОЖАЛУЙСТА НИКОГДА» капсом.

## Как проверить
Попробуй нарушить.
