---
id: checklist-motion
title: "Чек-лист: Анимация"
category: 06-motion
kind: checklist
tags: ["checklist"]
links: ["reduced-motion", "animate-transform-opacity", "css-over-js", "short-durations", "motion-purpose", "no-autoplay-motion", "flash-limit", "no-fade-everything", "no-scroll-hijack", "no-layout-animation"]
sources: []
---

- [ ] **Уважай prefers-reduced-motion** (`reduced-motion`): Включи «Reduce motion» в ОС.
- [ ] **Анимируй transform и opacity** (`animate-transform-opacity`): Performance панель: нет Layout на каждом кадре.
- [ ] **Сначала CSS-анимации** (`css-over-js`): Поиск `setInterval` рядом со `style`.
- [ ] **Интерфейсные переходы 150-300 мс** (`short-durations`): Открой и закрой 10 раз подряд: не раздражает.
- [ ] **Движение объясняет изменение** (`motion-purpose`): Для каждой анимации назови, что она сообщает.
- [ ] **Не крути бесконечное без паузы** (`no-autoplay-motion`): Подожди 5 секунд: есть ли управление.
- [ ] **Не мигай чаще 3 раз в секунду** (`flash-limit`): Запиши видео и посчитай кадры вспышек.
- [ ] **Не анимируй появление всего при скролле** (`no-fade-everything`): Быстро прокрути страницу: ничего не ждёшь.
- [ ] **Не перехватывай скролл** (`no-scroll-hijack`): PageDown, пробел и тачпад работают как везде.
- [ ] **Не двигай макет по hover** (`no-layout-animation`): Наведи мышь: соседи неподвижны.
