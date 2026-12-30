---
id: file-upload
title: "Загрузки: allowlist и своё имя"
category: 10-security
kind: do
tags: ["security", "upload"]
links: ["validate-input-boundary"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html"]
---

## Правило
Разрешённые расширения, проверка сигнатуры, UUID-имя, хранение вне webroot, лимит размера.

## Почему
Content-Type подделывается.

## Хорошо
`uploads-bucket/<uuid>.png`.

## Плохо
`public/uploads/` + оригинальное имя.

## Как проверить
Загрузи `.html` и `shell.php.png`.
