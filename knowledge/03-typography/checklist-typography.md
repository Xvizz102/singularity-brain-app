---
id: checklist-typography
title: "Чек-лист: Типографика"
category: 03-typography
kind: checklist
tags: ["checklist"]
links: ["type-scale", "body-size-16", "min-text-size", "relative-units", "fluid-type-clamp", "line-height", "text-spacing", "no-fixed-height-text", "line-length", "two-fonts-max", "font-loading", "tabular-numbers", "sentence-case"]
sources: []
---

- [ ] **Шкала из 4-6 размеров** (`type-scale`): Собери уникальные computed font-size.
- [ ] **Основной текст 16px и крупнее** (`body-size-16`): Computed size у `p` и `input`.
- [ ] **Не меньше платформенного минимума** (`min-text-size`): Проверь самый мелкий текст на реальном устройстве.
- [ ] **Размеры шрифта в rem** (`relative-units`): Увеличь шрифт браузера вдвое: ничего не обрезано.
- [ ] **clamp() для текста: MAX не больше 2.5 MIN** (`fluid-type-clamp`): MAX / MIN ≤ 2.5, и при зуме 200% текст вырастает вдвое.
- [ ] **Интерлиньяж около 1.5 в тексте** (`line-height`): Выстави 1.5 принудительно: блоки не наезжают.
- [ ] **Выдерживай пользовательские интервалы** (`text-spacing`): Примени bookmarklet text spacing и пролистай экраны.
- [ ] **Не фиксируй высоту текстовых блоков** (`no-fixed-height-text`): Зум 200% и самый длинный перевод.
- [ ] **Строка 45-75 символов** (`line-length`): Посчитай символы в строке на широком экране.
- [ ] **Не больше двух гарнитур** (`two-fonts-max`): Посчитай запросы шрифтов во вкладке Network.
- [ ] **Шрифты в WOFF2 с font-display** (`font-loading`): Throttling в DevTools: текст виден сразу.
- [ ] **Моноширинные цифры в таблицах и счётчиках** (`tabular-numbers`): Смени 111 на 888: ширина та же.
- [ ] **Sentence case в кнопках и заголовках** (`sentence-case`): Поиск `text-transform: uppercase` на длинных подписях.
