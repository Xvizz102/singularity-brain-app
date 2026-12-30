---
id: container-queries
title: "Компонент подстраивается под контейнер"
category: 02-layout
kind: do
tags: ["layout", "responsive", "css"]
links: ["breakpoints"]
sources: ["https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries"]
---

## Правило
Для переиспользуемых компонентов используй `container-type: inline-size` и `@container`.

## Почему
Одна и та же карточка живёт в узкой колонке и в широкой.

## Хорошо
`@container (width > 700px) { .card { display: flex } }`.

## Плохо
Карточка в сайдбаре ломается, потому что смотрит на ширину окна.

## Как проверить
Положи компонент в колонку 300px при широком окне.
