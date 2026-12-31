---
id: ref-dashboard
title: "Reference: dashboard"
category: 02-layout
kind: reference
tags: ["reference", "web"]
links: ["visual-hierarchy", "tabular-numbers", "size-classes", "empty-states", "skeleton-vs-spinner"]
sources: []
---

## Structure, top to bottom
Heading with period, 3 key numbers with change, one main chart, a "needs attention" list.

## Sizes and spacing
Metric grid gap 12px; card padding 16px.

## Fonts
Number 28px tabular-nums, caption 14px muted.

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
Empty: "No data for the period" and a period picker. Loading: blocks of the same size. Error: text and "Retry" inside the block, the others keep working.

## Phone and desktop
375: metrics stacked. 1440: three in a row, list beside the chart.

## Snippet
```html
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>дашборд</title>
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
.kpis{display:grid;gap:var(--s3);grid-template-columns:repeat(auto-fit,minmax(14rem,1fr))}
.num{font-size:1.75rem;font-variant-numeric:tabular-nums}
.cols{display:grid;gap:var(--s4)}@media(min-width:60rem){.cols{grid-template-columns:2fr 1fr}}
.bars{display:flex;align-items:end;gap:var(--s2);height:10rem}.bars i{flex:1;background:var(--accent);border-radius:4px 4px 0 0}
</style>
<main class="wrap stack">
  <div class="row between"><h1>Продажи</h1><label class="field">Период<select><option>Неделя</option><option>Месяц</option></select></label></div>
  <div class="kpis">
    <div class="card"><div class="muted">Выручка</div><div class="num">184 300 ₽</div><div class="ok">▲ на 12% выше</div></div>
    <div class="card"><div class="muted">Заказы</div><div class="num">96</div><div class="alert-text">▼ на 4% ниже</div></div>
    <div class="card"><div class="muted">Средний чек</div><div class="num">1 920 ₽</div><div class="muted">без изменений</div></div>
  </div>
  <div class="cols">
    <section class="card"><h2>По дням</h2><div class="bars" role="img" aria-label="Выручка по дням, максимум в субботу"><i style="height:40%"></i><i style="height:55%"></i><i style="height:48%"></i><i style="height:62%"></i><i style="height:70%"></i><i style="height:100%"></i><i style="height:66%"></i></div></section>
    <section class="card"><h2>Требует внимания</h2><ul><li>3 заказа без оплаты</li><li>Заканчивается зерно 1 кг</li></ul></section>
  </div>
</main>
</html>
```

## How to check
Change is labeled with a word or sign, not color alone.

## Source
Template built from the rules in `links`; it is a team sample, not a standard.
