---
id: ref-table
title: "Reference: table"
category: 05-components
kind: reference
tags: ["reference", "web"]
links: ["tabular-numbers", "paginate-lists", "empty-states", "reflow-320", "alignment-grid"]
sources: []
---

## Structure, top to bottom
Heading, search, table with caption, pagination.

## Sizes and spacing
Cells 12px 16px, row at least 44px.

## Fonts
14px, numbers right-aligned tabular-nums.

## Colors
Light theme.
| Color | Background | Contrast | Required |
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

## States
Empty: "Nothing found" and "Reset filter". Loading: placeholder rows. Error: a row with "Retry".

## Phone and desktop
375: the table scrolls inside a wrapper with `tabindex="0"`, the page does not move. 1440: full width.

## Snippet
```html
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>таблица</title>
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
.scroll{overflow-x:auto;border:1px solid var(--border);border-radius:var(--radius)}
table{border-collapse:collapse;width:100%;min-width:34rem;font-size:.875rem}
th,td{padding:var(--s3) var(--s4);text-align:left;border-bottom:1px solid var(--border)}
td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}caption{text-align:left;padding:var(--s3) var(--s4)}th,td:first-child{white-space:nowrap}
</style>
<main class="wrap stack">
  <h1>Заказы</h1>
  <label class="field">Поиск по номеру или имени<input type="search"></label>
  <div class="scroll" tabindex="0" role="region" aria-label="Таблица заказов">
    <table><caption class="muted">96 заказов за неделю</caption>
      <tr><th>Номер</th><th>Клиент</th><th>Статус</th><th class="n">Сумма</th></tr>
      <tr><td>1042</td><td>Анна Петрова</td><td>✓ Оплачен</td><td class="n">1 920 ₽</td></tr>
      <tr><td>1041</td><td>Константин Преображенский</td><td>⏳ Ждёт оплаты</td><td class="n">12 400 ₽</td></tr>
    </table>
  </div>
  <nav class="row" aria-label="Страницы"><button class="btn ghost">Назад</button><span>1 из 5</span><button class="btn ghost">Дальше</button></nav>
</main>
</html>
```

## How to check
No horizontal page scroll at 375.

## Source
Template built from the rules in `links`; it is a team sample, not a standard.
