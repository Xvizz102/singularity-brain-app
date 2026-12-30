---
id: checklist-accessibility
title: "Чек-лист: Доступность"
category: 08-accessibility
kind: checklist
tags: ["checklist"]
links: ["native-elements-first", "keyboard-all", "no-keyboard-trap", "focus-visible", "focus-not-obscured", "target-size", "alt-text", "no-text-in-image", "name-role-value", "status-messages", "dialog-native", "page-language", "redundant-entry", "accessible-auth", "autocomplete-tokens", "zoom-200", "link-purpose"]
sources: []
---

- [ ] **Нативный HTML раньше ARIA** (`native-elements-first`): Найди `onClick` на `div` и `span`.
- [ ] **Всё доступно с клавиатуры** (`keyboard-all`): Убери мышь и пройди главный сценарий.
- [ ] **Без ловушек фокуса** (`no-keyboard-trap`): Tab и Shift+Tab через всю страницу.
- [ ] **Виден фокус** (`focus-visible`): `grep -r "outline: *none"` и пройти Tab.
- [ ] **Фокус не спрятан под шапкой** (`focus-not-obscured`): Tab по странице с открытым баннером.
- [ ] **Цель минимум 24x24** (`target-size`): Измерь hit area в DevTools.
- [ ] **alt по смыслу, декору пустой** (`alt-text`): `img:not([alt])` в консоли.
- [ ] **Не вшивай текст в картинки** (`no-text-in-image`): Выдели текст мышью.
- [ ] **У кнопки-иконки есть имя** (`name-role-value`): Accessibility tree: нет пустых имён.
- [ ] **Объявляй статусы без смены фокуса** (`status-messages`): NVDA или VoiceOver: статус озвучен.
- [ ] **Модалка через dialog.showModal()** (`dialog-native`): Tab в открытой модалке не уходит на фон; Escape закрывает.
- [ ] **Указывай язык страницы** (`page-language`): Посмотри атрибут у `html`.
- [ ] **Не заставляй вводить дважды** (`redundant-entry`): Пройди оформление и отметь повторы.
- [ ] **Разрешай вставку пароля и кода** (`accessible-auth`): Вставь пароль из менеджера.
- [ ] **Правильные autocomplete** (`autocomplete-tokens`): Браузер предлагает заполнить.
- [ ] **Работает при 200%** (`zoom-200`): Ctrl и + до 200%.
- [ ] **Ссылка понятна сама** (`link-purpose`): Выпиши все ссылки списком.
