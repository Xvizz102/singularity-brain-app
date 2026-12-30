---
id: lazy-below-fold
title: "Lazy только ниже первого экрана"
category: 11-performance
kind: do
tags: ["performance", "images"]
links: ["lcp-image-priority"]
sources: ["https://web.dev/articles/browser-level-image-lazy-loading"]
---

## Правило
`loading="lazy"` вне первого экрана, с размерами.

## Почему
Экономит трафик, но на первом экране замедляет.

## Хорошо
Галерея внизу lazy.

## Плохо
Lazy на всём подряд.

## Как проверить
Network при открытии без скролла.
