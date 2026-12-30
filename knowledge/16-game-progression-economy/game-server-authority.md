---
id: game-server-authority
title: "Валюту и покупки решает сервер"
category: 16-game-progression-economy
kind: do
tags: ["games", "security"]
links: ["validate-server-side", "game-track-currency"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html", "https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html"]
---

## Правило
В сетевой игре клиент присылает действие, сумму считает сервер.

## Почему
Клиент взламывают.

## Хорошо
«Купить item_7».

## Плохо
«Мне +1000 монет».

## Как проверить
Подменённый запрос отклонён.
