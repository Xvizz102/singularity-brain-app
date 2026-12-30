---
id: ref-navigation
title: "Reference: navigation"
category: 02-layout
kind: reference
tags: ["reference", "web"]
links: ["size-classes", "safe-areas", "focus-visible", "name-role-value", "target-size"]
sources: []
---

## Structure, top to bottom
"Skip to content" link, nav with 4 sections, current one marked with `aria-current`, then main.

## Sizes and spacing
Item at least 44px. Sidebar 14rem.

## Fonts
16px.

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
Current: background, weight and `aria-current="page"`. Focus is visible.

## Phone and desktop
375: bottom bar. From 52rem: left sidebar.

## Snippet
```html
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>навигация</title>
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
.app{min-height:100dvh;display:flex;flex-direction:column}main{flex:1;padding:var(--s4)}
.nav{order:2;display:flex;justify-content:space-around;border-top:1px solid var(--border);padding-bottom:env(safe-area-inset-bottom)}
.nav a{min-height:44px;display:flex;align-items:center;padding:0 var(--s3);border-radius:var(--radius)}
.nav a[aria-current]{background:var(--surface);font-weight:600}
@media(min-width:52rem){.app{flex-direction:row}.nav{order:0;flex-direction:column;justify-content:flex-start;width:14rem;border:0;border-right:1px solid var(--border);padding:var(--s3)}}
.skip{position:absolute;left:-999px}.skip:focus{left:var(--s2);top:var(--s2);background:var(--bg)}
</style>
<div class="app"><a class="skip" href="#c">К содержимому</a>
  <nav class="nav" aria-label="Разделы"><a href="/" aria-current="page">Заказы</a><a href="/c">Клиенты</a><a href="/s">Склад</a><a href="/o">Настройки</a></nav>
  <main id="c"><h1>Заказы</h1><p>Содержимое раздела.</p></main></div>
</html>
```

## How to check
From the keyboard the skip link comes first.

## Source
Template built from the rules in `links`; it is a team sample, not a standard.
