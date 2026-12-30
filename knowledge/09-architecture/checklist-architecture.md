---
id: checklist-architecture
title: "Чек-лист: Архитектура кода"
category: 09-architecture
kind: checklist
tags: ["checklist"]
links: ["ts-strict", "ts-indexed-access", "no-any", "named-exports", "small-changes", "review-looks-for", "no-speculative-abstractions", "comments-why", "no-narrating-comments", "no-dead-code", "no-swallowed-errors", "no-fake-fallback", "no-invented-api", "config-in-env", "module-boundaries", "validate-input-boundary", "consistent-style"]
sources: []
---

- [ ] **TypeScript в strict** (`ts-strict`): `npx tsc --showConfig | grep strict`.
- [ ] **Включи noUncheckedIndexedAccess** (`ts-indexed-access`): Флаг есть в tsconfig.
- [ ] **Не глуши типы any, as и ts-ignore** (`no-any`): `grep -rnE ": any|as any|@ts-ignore" src`.
- [ ] **Именованные экспорты и const** (`named-exports`): ESLint `no-var`, `prefer-const`, `import/no-default-export`.
- [ ] **Маленький самодостаточный дифф** (`small-changes`): `git diff --stat`.
- [ ] **Ревью по списку** (`review-looks-for`): По каждому пункту есть ответ.
- [ ] **Не строй на будущее** (`no-speculative-abstractions`): У интерфейса меньше двух реализаций и нет теста-подмены: убрать.
- [ ] **Комментарий объясняет почему** (`comments-why`): Удали комментарий: потерялось ли что-то.
- [ ] **Без комментариев-рассказов агента** (`no-narrating-comments`): grep по `FIXED|Updated|Now we`.
- [ ] **Не оставляй мёртвый код** (`no-dead-code`): `knip` или `ts-prune`, lint unused.
- [ ] **Не глотай ошибки** (`no-swallowed-errors`): ESLint `no-empty`, поиск пустых catch.
- [ ] **Не подменяй сбой выдуманными данными** (`no-fake-fallback`): Отключи сеть.
- [ ] **Не пиши API по памяти** (`no-invented-api`): `tsc` и один настоящий запуск.
- [ ] **Конфиг вне кода** (`config-in-env`): grep по `http://`, `key`, `password`.
- [ ] **Логика отдельно от UI и ввода-вывода** (`module-boundaries`): Можно ли тестировать правило без рендера.
- [ ] **Разбирай данные на границе** (`validate-input-boundary`): Пошли мусор в каждый вход.
- [ ] **Стиль задаёт линтер** (`consistent-style`): Дифф содержит только смысловые строки.
