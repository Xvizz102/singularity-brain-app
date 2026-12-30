---
id: validate-server-side
title: "Проверки на сервере"
category: 10-security
kind: do
tags: ["security"]
links: ["authz-every-request", "validate-input-boundary"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html"]
---

## Правило
Клиентские проверки только для удобства; сервер решает заново.

## Почему
Клиент под контролем атакующего.

## Хорошо
Сервер пересчитывает цену заказа.

## Плохо
Цена приходит из формы и принимается.

## Как проверить
Подмени запрос через curl.
