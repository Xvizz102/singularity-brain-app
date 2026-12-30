---
id: two-fonts-max
title: "Не больше двух гарнитур"
category: 03-typography
kind: do
tags: ["typography", "performance"]
links: ["font-loading", "performance-budget"]
sources: ["https://web.dev/articles/performance-budgets-101"]
---

## Правило
Одна для интерфейса, при нужде вторая для заголовков или кода; начертаний минимум.

## Почему
Каждый файл шрифта стоит трафика; число веб-шрифтов стоит держать в бюджете.

## Хорошо
Inter 400/600 и моноширинный.

## Плохо
Четыре семейства по пять начертаний.

## Как проверить
Посчитай запросы шрифтов во вкладке Network.
