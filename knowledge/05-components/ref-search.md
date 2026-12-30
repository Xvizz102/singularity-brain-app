---
id: ref-search
title: "Эталон: поиск с результатами"
category: 05-components
kind: reference
tags: ["reference", "web"]
links: ["status-messages", "empty-states", "form-labels", "paginate-lists", "link-purpose"]
sources: []
---

## Структура сверху вниз
Поле поиска с кнопкой, фильтры, счётчик результатов, список (название-ссылка, строка описания, метаданные), «Показать ещё».

## Размеры и отступы
Колонка 44rem, между результатами 24px.

## Шрифты
Название 20px, описание 16, метаданные 14 muted.

## Цвета
Тема светлая.

| Цвет | Фон | Контраст | Нужно |
|---|---|---|---|
| `--text` #1f2328 | `--bg` #ffffff | 15.80:1 | 4.5:1 |
| `--text` #1f2328 | `--surface` #f6f8fa | 14.84:1 | 4.5:1 |
| `--muted` #59636e | `--bg` #ffffff | 6.11:1 | 4.5:1 |
| `--muted` #59636e | `--surface` #f6f8fa | 5.74:1 | 4.5:1 |
| `--on-accent` #ffffff | `--accent` #0b57d0 | 6.39:1 | 4.5:1 |
| `--accent` #0b57d0 | `--bg` #ffffff | 6.39:1 | 4.5:1 |
| `--danger` #b3261e | `--bg` #ffffff | 6.54:1 | 4.5:1 |
| `--success` #146c2e | `--bg` #ffffff | 6.53:1 | 4.5:1 |
| `--line` #818b98 | `--bg` #ffffff | 3.45:1 | 3:1 |

## Состояния
Пусто: что искали, как расширить, «Сбросить фильтры». Загрузка: статус «Ищем…». Ошибка: «Повторить».

## Телефон и компьютер
375: фильтры переносятся. 1440: колонка по центру.

## Фрагмент
```html
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>поиск с результатами</title>
<style>
:root{--bg:#ffffff;--surface:#f6f8fa;--panel:#f6f8fa;--text:#1f2328;--muted:#59636e;--border:#d1d9e0;--line:#818b98;--accent:#0b57d0;--on-accent:#ffffff;--danger:#b3261e;--success:#146c2e;--radius:8px;--s2:.5rem;--s3:.75rem;--s4:1rem;--s5:1.5rem;--s6:2rem;--s7:3rem;color-scheme:light}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:1rem/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
h1{font-size:1.75rem;line-height:1.2;margin:0}h2{font-size:1.25rem;line-height:1.25;margin:0}p,ul{margin:0}a{color:var(--accent)}
.wrap{max-width:72rem;margin:auto;padding:var(--s4)}.stack>*+*{margin-top:var(--s4)}.row{display:flex;flex-wrap:wrap;gap:var(--s3);align-items:center}.between{justify-content:space-between}.end{align-items:flex-end}
.btn{min-height:44px;min-width:44px;padding:0 var(--s4);border:1px solid var(--accent);border-radius:var(--radius);background:var(--accent);color:var(--on-accent);font:inherit;font-weight:600}
.ghost{background:transparent;color:var(--accent)}.danger{background:var(--bg);border-color:var(--danger);color:var(--danger)}
.field{display:flex;flex-direction:column;gap:.25rem}input,select,textarea{min-height:44px;max-width:100%;padding:0 var(--s3);border:1px solid var(--line);border-radius:var(--radius);background:var(--bg);color:var(--text);font:inherit}textarea{padding-block:var(--s2)}
.card{border:1px solid var(--border);border-radius:var(--radius);padding:var(--s4)}.muted{color:var(--muted);font-size:.875rem}.ok{color:var(--success)}.alert-text{color:var(--danger);font-size:.875rem}.alert{border-left:4px solid var(--danger);padding:var(--s3) var(--s4);color:var(--danger)}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.narrow{max-width:44rem}.search{display:flex;gap:var(--s2)}.search input{flex:1;min-width:0}
</style>
<main class="wrap narrow stack">
  <form class="search" role="search"><input type="search" aria-label="Поиск рецептов" value="суп"><button class="btn">Найти</button></form>
  <div class="row"><button class="btn ghost" aria-pressed="true">✓ До 30 минут</button><button class="btn ghost" aria-pressed="false">Без мяса</button></div>
  <p role="status" class="muted">Найдено 2 рецепта</p>
  <article><h2><a href="/1">Тыквенный суп-пюре</a></h2><p>Запечённая тыква, имбирь, сливки.</p><p class="muted">25 минут · 4 порции</p></article>
  <article><h2><a href="/2">Суп с чечевицей</a></h2><p>Красная чечевица и томаты.</p><p class="muted">30 минут · 3 порции</p></article>
</main>
</html>
```

## Как проверить
Число результатов объявляется через `role="status"`.

## Источник
Эталон собран по правилам из `links`; это образец команды, а не стандарт.
