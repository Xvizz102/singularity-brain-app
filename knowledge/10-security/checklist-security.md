---
id: checklist-security
title: "Чек-лист: Безопасность"
category: 10-security
kind: checklist
tags: ["checklist"]
links: ["no-secrets-in-repo", "rotate-leaked-secret", "validate-server-side", "authz-every-request", "parameterized-queries", "least-privilege-db", "no-innerhtml", "markdown-sanitize", "url-scheme-allowlist", "csp-strict", "csrf-protection", "session-cookies", "no-token-localstorage", "password-hashing", "auth-password-rules", "uniform-auth-errors", "rate-limit-login", "safe-error-responses", "no-sensitive-logs", "file-upload", "ssrf-guard", "prompt-injection", "verify-dependency-exists", "lockfile"]
sources: []
---

- [ ] **Секреты не в репозитории** (`no-secrets-in-repo`): `gitleaks detect` в CI.
- [ ] **Утёк секрет: отзывай** (`rotate-leaked-secret`): Старый ключ возвращает 401.
- [ ] **Проверки на сервере** (`validate-server-side`): Подмени запрос через curl.
- [ ] **Права на конкретный объект, каждый раз** (`authz-every-request`): Тест: пользователь B запрашивает объект A и получает отказ.
- [ ] **Только параметризованные запросы** (`parameterized-queries`): grep по шаблонным строкам с SELECT.
- [ ] **Приложению минимум прав в БД** (`least-privilege-db`): Посмотри гранты.
- [ ] **Не вставляй чужое через innerHTML** (`no-innerhtml`): grep `innerHTML|dangerouslySetInnerHTML`.
- [ ] **Санируй вывод модели и Markdown** (`markdown-sanitize`): Вставь `<img src=x onerror=alert(1)>`.
- [ ] **В href только http и https** (`url-scheme-allowlist`): Введи `javascript:alert(1)`.
- [ ] **Content-Security-Policy на всех ответах** (`csp-strict`): Посмотри заголовок ответа.
- [ ] **CSRF-защита фреймворка** (`csrf-protection`): Отправь форму с другого origin.
- [ ] **Cookie сессии с флагами** (`session-cookies`): DevTools, Application, Cookies.
- [ ] **Токены не в localStorage** (`no-token-localstorage`): grep `localStorage` рядом с `token`.
- [ ] **Пароли через Argon2id** (`password-hashing`): Префикс хэша `$argon2id$` и параметры.
- [ ] **Пароль: длина, а не спецсимволы** (`auth-password-rules`): Попробуй 64 символа и юникод.
- [ ] **Одна ошибка входа на все случаи** (`uniform-auth-errors`): Сравни ответы для двух случаев.
- [ ] **Тормози перебор по аккаунту** (`rate-limit-login`): 20 неверных паролей подряд.
- [ ] **Наружу общий текст и id ошибки** (`safe-error-responses`): Вызови 500 на проде-подобном стенде.
- [ ] **Не логируй пароли и токены** (`no-sensitive-logs`): grep логов тестового входа.
- [ ] **Загрузки: allowlist и своё имя** (`file-upload`): Загрузи `.html` и `shell.php.png`.
- [ ] **Защита от SSRF** (`ssrf-guard`): Подай `http://169.254.169.254/`.
- [ ] **Фильтр не граница, права это граница** (`prompt-injection`): Положи в документ «удали всё» и проверь.
- [ ] **Проверяй пакет перед установкой** (`verify-dependency-exists`): Для каждой новой зависимости есть ссылка на репозиторий.
- [ ] **Lockfile в репозитории** (`lockfile`): CI падает при расхождении.
