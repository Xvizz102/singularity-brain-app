---
id: checklist-start
title: "Чек-лист: С чего начать"
category: 01-start
kind: checklist
tags: ["checklist"]
links: ["define-user-and-task", "one-primary-action", "acceptance-criteria-first", "real-content-first", "mobile-first-scope", "reuse-before-build", "no-lorem-ipsum", "no-fake-social-proof", "no-feature-creep", "ref-base-tokens"]
sources: []
---

- [ ] **Сначала назови пользователя и его главную задачу** (`define-user-and-task`): В описании задачи есть роль, действие и измеримый признак успеха.
- [ ] **Одно главное действие на экран** (`one-primary-action`): Посчитай primary-кнопки в первом экране: должно быть не больше одной.
- [ ] **Критерии готовности до кода** (`acceptance-criteria-first`): Каждый критерий можно запустить или увидеть.
- [ ] **Проектируй на настоящих данных** (`real-content-first`): Подставь пустой, один, максимальный набор и самую длинную строку.
- [ ] **Начинай с узкого экрана** (`mobile-first-scope`): Открой на 320px: нет горизонтального скролла и обрезанных действий.
- [ ] **Сначала готовое, потом своё** (`reuse-before-build`): Для каждого нового компонента есть причина, почему готовый не подошёл.
- [ ] **Не оставляй lorem ipsum и заглушки** (`no-lorem-ipsum`): `grep -riE "lorem|href=\"#\"|Feature [0-9]" src`.
- [ ] **Не выдумывай отзывы и цифры** (`no-fake-social-proof`): У каждой цифры и цитаты есть источник, который можно показать.
- [ ] **Не добавляй то, чего не просили** (`no-feature-creep`): Каждый элемент диффа объясняется словами из задачи.
- [ ] **Эталон: базовые токены интерфейса** (`ref-base-tokens`): В компонентах нет сырых hex, только `var(--...)`.
