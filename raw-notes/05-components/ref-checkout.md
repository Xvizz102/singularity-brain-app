---
id: ref-checkout
title: "Reference: checkout"
category: 05-components
kind: reference
tags: ["reference", "web"]
links: ["redundant-entry", "short-forms", "autocomplete-tokens", "validate-server-side", "no-fake-fallback"]
sources: []
---

## Structure, top to bottom
Step "2 of 3", order total, address (already entered), payment method, button with the amount.

## Sizes and spacing
Form 30rem, summary aside 18rem from 52rem.

## Fonts
Total 20px tabular.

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
Payment in progress: "Processing…", resubmit blocked. Declined: reason and another method. Data is kept.

## Phone and desktop
375: summary above the form. 1440: summary on the right.

## Snippet
```html
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>оформление заказа</title>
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
.co{display:grid;gap:var(--s5)}@media(min-width:52rem){.co{grid-template-columns:30rem 18rem;justify-content:center;align-items:start}.sum{order:2}}
fieldset{border:0;padding:0;margin:0}.check{display:flex;gap:var(--s3);align-items:center;min-height:44px}.check input{flex:none;width:24px;height:24px;min-height:0}
</style>
<main class="wrap co">
  <aside class="card sum"><h2>Ваш заказ</h2><p>Кофе, 2 × 890 ₽</p><p>Доставка 250 ₽</p><strong>Итого 2 030 ₽</strong></aside>
  <form class="stack"><p class="muted">Шаг 2 из 3</p><h1>Оплата</h1>
    <label class="check"><input type="checkbox" checked>Адрес оплаты как у доставки: Ленина, 5</label>
    <fieldset><legend>Способ</legend><label class="check"><input type="radio" name="p" checked>Картой онлайн</label><label class="check"><input type="radio" name="p">При получении</label></fieldset>
    <button class="btn">Оплатить 2 030 ₽</button></form>
</main>
</html>
```

## How to check
No field is asked twice; the server computes the amount.

## Source
Template built from the rules in `links`; it is a team sample, not a standard.
