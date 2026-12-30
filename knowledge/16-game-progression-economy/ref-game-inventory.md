---
id: ref-game-inventory
title: "Reference: inventory"
category: 16-game-progression-economy
kind: reference
tags: ["reference", "games"]
links: ["game-color-not-only", "long-strings", "keyboard-all", "game-readable-silhouettes"]
sources: []
---

## Structure, top to bottom
Heading with fill level, filter, grid of cells, panel of the selected item with actions.

## Sizes and spacing
Cell at least 64px, gap 8px.

## Fonts
Quantity 14px, name in the panel 20px.

## Colors
Dark game theme.
| Color | Background | Contrast | Required |
|---|---|---|---|
| `--text` #f2f4f8 | `--bg` #12151c | 16.59:1 | 4.5:1 |
| `--text` #f2f4f8 | `--surface` #1e2430 | 14.12:1 | 4.5:1 |
| `--muted` #b4bccb | `--bg` #12151c | 9.56:1 | 4.5:1 |
| `--muted` #b4bccb | `--surface` #1e2430 | 8.14:1 | 4.5:1 |
| `--on-accent` #1a1400 | `--accent` #ffd166 | 12.73:1 | 4.5:1 |
| `--accent` #ffd166 | `--bg` #12151c | 12.67:1 | 4.5:1 |
| `--danger` #ff8a80 | `--bg` #12151c | 8.00:1 | 4.5:1 |
| `--success` #7ee2a0 | `--bg` #12151c | 11.54:1 | 4.5:1 |
| `--line` #76819c | `--bg` #12151c | 4.69:1 | 3:1 |

## States
Empty cells are visible; selected: 3px border and `aria-pressed`; rarity labeled with a word.

## Phone and desktop
375: panel below the grid. 1440: on the right.

## Snippet
```html
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>инвентарь</title>
<style>
:root{--bg:#12151c;--surface:#1e2430;--panel:#1e2430;--text:#f2f4f8;--muted:#b4bccb;--border:#3a4254;--line:#76819c;--accent:#ffd166;--on-accent:#1a1400;--danger:#ff8a80;--success:#7ee2a0;--radius:8px;--s2:.5rem;--s3:.75rem;--s4:1rem;--s5:1.5rem;--s6:2rem;--s7:3rem;color-scheme:dark}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:1rem/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
h1{font-size:1.75rem;line-height:1.2;margin:0}h2{font-size:1.25rem;line-height:1.25;margin:0}p,ul{margin:0}a{color:var(--accent)}
.wrap{max-width:72rem;margin:auto;padding:var(--s4)}.stack>*+*{margin-top:var(--s4)}.row{display:flex;flex-wrap:wrap;gap:var(--s3);align-items:center}.between{justify-content:space-between}.end{align-items:flex-end}
.btn{min-height:44px;min-width:44px;padding:0 var(--s4);border:1px solid var(--accent);border-radius:var(--radius);background:var(--accent);color:var(--on-accent);font:inherit;font-weight:600}
.ghost{background:transparent;color:var(--accent)}.danger{background:var(--bg);border-color:var(--danger);color:var(--danger)}
.field{display:flex;flex-direction:column;gap:.25rem}input,select,textarea{min-height:44px;max-width:100%;padding:0 var(--s3);border:1px solid var(--line);border-radius:var(--radius);background:var(--bg);color:var(--text);font:inherit}textarea{padding-block:var(--s2)}
.card{border:1px solid var(--border);border-radius:var(--radius);padding:var(--s4)}.muted{color:var(--muted);font-size:.875rem}.ok{color:var(--success)}.alert-text{color:var(--danger);font-size:.875rem}.alert{border-left:4px solid var(--danger);padding:var(--s3) var(--s4);color:var(--danger)}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.inv{display:grid;gap:var(--s4)}@media(min-width:52rem){.inv{grid-template-columns:2fr 1fr;align-items:start}}
.cells{display:grid;grid-template-columns:repeat(auto-fill,minmax(4rem,1fr));gap:var(--s2)}
.cell{aspect-ratio:1;background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:var(--radius);font-size:1.5rem}
.cell[aria-pressed=true]{border:3px solid var(--accent)}
</style>
<main class="wrap stack"><h1>Рюкзак 3 / 12</h1><div class="inv">
  <div class="cells"><button class="cell" aria-pressed="true" aria-label="Карп, 4 штуки">🐟</button><button class="cell" aria-pressed="false" aria-label="Червь, 12 штук">🪱</button><button class="cell" aria-pressed="false" aria-label="Ключ">🗝</button><button class="cell" aria-label="Пусто">·</button><button class="cell" aria-label="Пусто">·</button><button class="cell" aria-label="Пусто">·</button></div>
  <aside class="card stack"><h2>Карп ×4</h2><p class="muted">Обычный · 10 монет за штуку</p><button class="btn">Продать всё за 40</button></aside></div></main>
</html>
```

## How to check
Selection and action are reachable from the keyboard.

## Source
Template built from the rules in `links`; it is a team sample, not a standard.
