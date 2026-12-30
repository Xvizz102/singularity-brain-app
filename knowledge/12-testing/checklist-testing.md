---
id: checklist-testing
title: "Чек-лист: Тестирование"
category: 12-testing
kind: checklist
tags: ["checklist"]
links: ["test-new-logic", "test-would-fail", "test-bug-first", "test-pyramid", "test-public-interface", "test-integration-boundaries", "query-by-role", "e2e-web-first", "no-sleep-in-tests", "e2e-critical-only", "isolated-tests", "no-external-in-tests", "never-weaken-tests", "no-tautological-tests"]
sources: []
---

- [ ] **Тест в том же изменении** (`test-new-logic`): Дифф содержит тесты.
- [ ] **Тест обязан уметь падать** (`test-would-fail`): Инвертируй условие вручную.
- [ ] **Баг сначала в тесте** (`test-bug-first`): В истории тест падал.
- [ ] **Много unit, мало e2e** (`test-pyramid`): Время прогона и соотношение файлов.
- [ ] **Тестируй поведение, не внутренности** (`test-public-interface`): Рефакторинг без изменения поведения не красит тесты.
- [ ] **Интеграционные тесты на стыках** (`test-integration-boundaries`): У каждого стыка есть тест.
- [ ] **Ищи элементы по роли и имени** (`query-by-role`): grep по CSS-селекторам в тестах.
- [ ] **Ожидания с автоповтором** (`e2e-web-first`): Линтер `no-floating-promises`.
- [ ] **Без sleep в тестах** (`no-sleep-in-tests`): grep `waitForTimeout|sleep`.
- [ ] **E2E на главные сценарии** (`e2e-critical-only`): Нет e2e, повторяющих unit.
- [ ] **Тесты не зависят друг от друга** (`isolated-tests`): Запусти один тест и в случайном порядке.
- [ ] **Не тестируй чужие сервисы** (`no-external-in-tests`): Прогон без интернета.
- [ ] **Не чини тест удалением проверки** (`never-weaken-tests`): Дифф тестов: не стало ли меньше проверок.
- [ ] **Тест не повторяет реализацию** (`no-tautological-tests`): В assert нет вызова проверяемой логики.
