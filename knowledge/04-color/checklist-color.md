---
id: checklist-color
title: "Чек-лист: Цвет"
category: 04-color
kind: checklist
tags: ["checklist"]
links: ["text-contrast", "nontext-contrast", "color-not-only", "semantic-tokens", "dark-mode", "limited-palette", "one-accent", "no-gray-on-gray", "no-purple-gradient", "no-glow-glass"]
sources: []
---

- [ ] **Контраст текста 4.5:1** (`text-contrast`): Contrast checker по каждой паре токенов, в обеих темах.
- [ ] **Контраст элементов управления 3:1** (`nontext-contrast`): Измерь рамку, иконку и фокус.
- [ ] **Цвет не единственный сигнал** (`color-not-only`): Переведи скриншот в grayscale: состояния различимы.
- [ ] **Цвета через семантические токены** (`semantic-tokens`): `grep -rE "#[0-9a-fA-F]{3,6}" src/components`.
- [ ] **Тёмная тема из настроек системы** (`dark-mode`): Переключи тему ОС и пройди все экраны, включая формы.
- [ ] **Нейтрали, один акцент, статусы** (`limited-palette`): Посчитай хроматические цвета на экране.
- [ ] **Акцент означает «можно нажать»** (`one-accent`): Всё акцентное на экране интерактивно или выделено.
- [ ] **Не делай бледный текст на бледном фоне** (`no-gray-on-gray`): axe или Lighthouse: contrast.
- [ ] **Не бери фиолетовый градиент по умолчанию** (`no-purple-gradient`): Можешь объяснить одной фразой, почему именно эти цвета.
- [ ] **Не навешивай свечение и стекло** (`no-glow-glass`): Отключи эффекты: если стало понятнее, не возвращай.
