---
id: ref-form
title: "Reference: form with errors"
category: 05-components
kind: reference
tags: ["reference", "web"]
links: ["form-single-column", "error-next-to-field", "keep-input-on-error", "validate-after-input", "short-forms"]
sources: []
---

## Structure, top to bottom
Heading, error summary with links, fields in one column, hint under the label, button on the left.

## Sizes and spacing
Column 30rem, gap 16px; field width follows answer length.

## Fonts
Label 16px, hint 14px muted, error 14px danger.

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
Error: danger border, text starting with "Error:", `aria-invalid`, `aria-describedby`. Entered values are kept.

## Phone and desktop
Same at 375 and 1440.

## Snippet
```html
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>форма с ошибками</title>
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
.form{max-width:30rem}input[aria-invalid="true"]{border:2px solid var(--danger)}.short{max-width:12rem}
</style>
<main class="wrap form stack">
  <h1>Доставка</h1>
  <div class="alert" role="alert"><strong>Исправьте 1 ошибку</strong><br><a href="#zip">Индекс: введите 6 цифр</a></div>
  <form class="stack">
    <label class="field">Улица и дом<input autocomplete="street-address" value="Ленина, 5"></label>
    <label class="field short">Индекс<span class="muted">6 цифр</span><input id="zip" autocomplete="postal-code" inputmode="numeric" value="12" aria-invalid="true" aria-describedby="zip-err"><span class="alert-text" id="zip-err">Ошибка: введите 6 цифр</span></label>
    <div><button class="btn">Продолжить</button></div>
  </form>
</main>
</html>
```

## How to check
Submit empty: focus lands on the summary, the link leads to the field.

## Source
Template built from the rules in `links`; it is a team sample, not a standard.
