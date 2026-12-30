---
id: ssrf-guard
title: "Защита от SSRF"
category: 10-security
kind: do
tags: ["security", "ssrf"]
links: ["validate-input-boundary"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html"]
---

## Правило
Только http/https, без редиректов, блок приватных и metadata адресов после резолва DNS.

## Почему
Сервер сходит во внутреннюю сеть за атакующего.

## Хорошо
Проверен каждый IP и соединение идёт на него.

## Плохо
`fetch(req.body.url)`.

## Как проверить
Подай `http://169.254.169.254/`.
