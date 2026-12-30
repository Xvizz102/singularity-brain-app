---
id: checklist-game-progression-economy
title: "Чек-лист: Игры: прогрессия и экономика"
category: 16-game-progression-economy
kind: checklist
tags: ["checklist"]
links: ["game-progression-needed", "game-early-levels-cheap", "game-economy-sources-sinks", "game-economy-model", "game-event-ev", "game-event-currency", "game-track-currency", "game-server-authority", "ref-game-inventory", "ref-game-level-select"]
sources: []
---

- [ ] **У игрока растёт что-то заметное** (`game-progression-needed`): Чем 10-я минута отличается от первой.
- [ ] **Первые уровни дешёвые** (`game-early-levels-cheap`): Таблица порогов вынесена из кода.
- [ ] **Считай источники и траты** (`game-economy-sources-sinks`): Баланс игрока по дням в симуляции.
- [ ] **Считай ожидаемую ценность дропа** (`game-economy-model`): Автотест: сумма шансов 100.
- [ ] **Ивент сравни с обычным днём** (`game-event-ev`): Расчёт EV лежит рядом с конфигом.
- [ ] **Отдельная валюта ивента** (`game-event-currency`): Ивентовая валюта не конвертируется обратно.
- [ ] **Логируй движение валюты** (`game-track-currency`): Баланс восстанавливается из событий.
- [ ] **Валюту и покупки решает сервер** (`game-server-authority`): Подменённый запрос отклонён.
- [ ] **Эталон: инвентарь** (`ref-game-inventory`): Выбор и действие доступны с клавиатуры.
- [ ] **Эталон: выбор уровня** (`ref-game-level-select`): Понятно, что открыть и как, без подсказок.
