---
id: ref-product-card
title: "Reference: product card"
category: 05-components
kind: reference
tags: ["reference", "web"]
links: ["alt-text", "cls-reserve-space", "one-primary-action", "long-strings", "color-not-only"]
sources: []
---

## Structure, top to bottom
Photo, name, price, availability, variant choice, "Add to cart".

## Sizes and spacing
Card 20rem, padding 16px, photo 1:1.

## Fonts
Name 20px, price 28px tabular.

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
Out of stock: "Notify me when available" button. Added: status and a cart link. No photo: a placeholder of the same size.

## Phone and desktop
375: full width. 1440: grid `auto-fill minmax(16rem,1fr)`.

## Snippet
```html
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>карточка товара</title>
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
.grid{display:grid;gap:var(--s4);grid-template-columns:repeat(auto-fill,minmax(16rem,1fr))}
.photo{aspect-ratio:1;background:var(--surface);border-radius:var(--radius);display:grid;place-items:center}
.price{font-size:1.75rem;font-variant-numeric:tabular-nums}
</style>
<main class="wrap grid">
  <article class="card stack">
    <div class="photo" role="img" aria-label="Пачка кофе «Эфиопия», 250 г">☕</div>
    <h2>Кофе «Эфиопия Иргачеффе», светлая обжарка</h2>
    <div class="price">890 ₽</div><div class="ok">✓ В наличии</div>
    <label class="field">Помол<select><option>Зерно</option><option>Для фильтра</option></select></label>
    <button class="btn">В корзину</button>
  </article>
</main>
</html>
```

## How to check
A long name wraps, the price does not drift.

## Source
Template built from the rules in `links`; it is a team sample, not a standard.
