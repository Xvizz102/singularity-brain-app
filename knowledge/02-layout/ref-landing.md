---
id: ref-landing
title: "Reference: landing page"
category: 02-layout
kind: reference
tags: ["reference", "web"]
links: ["one-primary-action", "no-identical-feature-grid", "real-content-first", "no-fake-social-proof", "line-length"]
sources: []
---

## Structure, top to bottom
Header (name, "Sign in"). Hero: a factual headline, one explanatory line, one primary button, a real screenshot. Three unequal "problem and how it is solved" blocks. Price. Footer.

## Sizes and spacing
Sections 48px; two-column hero from 52rem; text up to 60ch.

## Fonts
H1 `clamp(1.75rem, 1.2rem + 2.4vw, 3rem)`, text 16px.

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
Screenshot with reserved space (aspect-ratio); no testimonials until there are some.

## Phone and desktop
375: one column, screenshot below the button. 1440: text left, screenshot right.

## Snippet
```html
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>лендинг</title>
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
h1.hero-title{font-size:clamp(1.75rem,1.2rem + 2.4vw,3rem)}
header.top{display:flex;justify-content:space-between;align-items:center}
.hero{display:grid;gap:var(--s5);padding-block:var(--s7)}
@media(min-width:52rem){.hero{grid-template-columns:1fr 1fr;align-items:center}}
.shot{aspect-ratio:16/10;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:var(--s4)}
.features{display:grid;gap:var(--s5)}.wrap>section+section,.wrap>footer{margin-top:var(--s7)}
</style>
<div class="wrap">
  <header class="top"><strong>Смета.Фото</strong><a href="/login">Войти</a></header>
  <section class="hero">
    <div class="stack"><h1 class="hero-title">Смета на ремонт из фото комнаты за 2 минуты</h1>
      <p class="muted">Для мастеров: снимаете стены, получаете список материалов с ценами.</p>
      <div class="row"><button class="btn">Сделать первую смету</button></div></div>
    <div class="shot" role="img" aria-label="Экран сметы: кухня, 14 позиций, 48 200 ₽"><strong>Кухня, 12 м²</strong><p>Краска 9 л · 4 100 ₽</p><p>Плитка 7 м² · 11 900 ₽</p></div>
  </section>
  <section class="features">
    <div><h2>Замеры без рулетки</h2><p>По двум фото считаем площадь стен, окна вычитаем.</p></div>
    <div><h2>Цены вашего города</h2><p>Меняете поставщика, смета пересчитывается.</p></div>
  </section>
  <section><h2>490 ₽ в месяц</h2><p class="muted">Первые три сметы бесплатно.</p></section>
  <footer class="muted">Условия · Конфиденциальность</footer>
</div>
</html>
```

## How to check
One filled button on the first screen; the product name cannot be swapped for another without rewriting.

## Source
Template built from the rules in `links`; it is a team sample, not a standard.
