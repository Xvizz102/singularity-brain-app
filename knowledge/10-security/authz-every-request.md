---
id: authz-every-request
title: "Права на конкретный объект, каждый раз"
category: 10-security
kind: do
tags: ["security", "authz"]
links: ["validate-server-side"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html"]
---

## Правило
Deny by default; проверяй, что этот пользователь может именно эту запись.

## Почему
Смена id в URL открывает чужое.

## Хорошо
`where: { id, ownerId: user.id }`.

## Плохо
`findById(req.params.id)`.

## Как проверить
Тест: пользователь B запрашивает объект A и получает отказ.
