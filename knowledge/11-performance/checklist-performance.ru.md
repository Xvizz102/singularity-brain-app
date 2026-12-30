---
title: "Чек-лист: Производительность"
---

- [ ] **LCP не больше 2.5 s** (`lcp-25`): PageSpeed Insights, field data.
- [ ] **INP не больше 200 ms** (`inp-200`): web-vitals `onINP` в проде.
- [ ] **CLS не больше 0.1** (`cls-01`): DevTools, Layout shifts.
- [ ] **Резервируй место** (`cls-reserve-space`): Медленная сеть, смотри прыжки.
- [ ] **LCP-картинку грузи первой** (`lcp-image-priority`): Waterfall: hero стартует сразу.
- [ ] **Lazy только ниже первого экрана** (`lazy-below-fold`): Network при открытии без скролла.
- [ ] **Дроби задачи длиннее 50 ms** (`long-tasks`): Performance панель, красные long tasks.
- [ ] **Меньше JavaScript на старте** (`less-js`): Coverage в DevTools.
- [ ] **Бюджет в CI** (`performance-budget`): CI показывает размер бандла.
- [ ] **Мерь у настоящих пользователей** (`measure-p75`): Есть дашборд с p75.
- [ ] **Большие списки порциями** (`paginate-lists`): Засей 100 000 записей.
- [ ] **Без запросов в цикле** (`no-n-plus-one`): Включи лог SQL и посчитай.
- [ ] **Эталон: загрузка экрана** (`ref-loading`): Замена заглушек не сдвигает макет.
