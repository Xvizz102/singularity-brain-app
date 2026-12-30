---
id: no-secrets-in-repo
title: "Секреты не в репозитории"
category: 10-security
kind: dont
tags: ["security", "secrets"]
links: ["config-in-env", "rotate-leaked-secret"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html", "https://12factor.net/config"]
---

## Правило
Ключи и пароли не коммитятся и не попадают в клиентский бандл.

## Почему
История git и бандл читаются всеми, у кого есть копия.

## Хорошо
Секрет в менеджере секретов, в репо `.env.example`.

## Плохо
`const API_KEY = "sk-..."`.

## Как проверить
`gitleaks detect` в CI.
